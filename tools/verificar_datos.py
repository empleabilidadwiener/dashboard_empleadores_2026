#!/usr/bin/env python3
"""Verificador independiente de la dashboard (no usa nada del código JavaScript).

Lee la base con pandas, recalcula los indicadores por su cuenta y los compara con lo que exporta
la dashboard (tools/exportar_resultados.mjs). Si algo no coincide, termina con error.

Uso:
    node tools/exportar_resultados.mjs > /tmp/resultados_js.json
    python3 tools/verificar_datos.py /tmp/resultados_js.json
"""
import json
import re
import sys
import unicodedata
from pathlib import Path

import pandas as pd

RAIZ = Path(__file__).resolve().parent.parent
BASE = RAIZ / "data" / "base_empleadores.xlsx"

FACULTADES = {
    "Ciencias de la Salud": ["Enfermería", "Farmacia y Bioquímica", "Medicina Humana", "Nutrición y Dietética",
                             "Obstetricia", "Odontología", "Psicología",
                             "Tecnología Médica en Laboratorio Clínico y Anatomía Patológica",
                             "Tecnología Médica en Terapia Física y Rehabilitación"],
    "Negocios": ["Administración en Turismo y Hotelería", "Administración y Dirección de Empresas",
                 "Administración y Marketing", "Administración y Negocios Internacionales", "Contabilidad y Auditoría"],
    "Ingeniería": ["Ingeniería de Sistemas e Informática", "Ingeniería Industrial y de Gestión Empresarial"],
    "Derecho y Ciencia Política": ["Derecho y Ciencia Política"],
}


def norm(s):
    s = unicodedata.normalize("NFD", str(s)).encode("ascii", "ignore").decode().lower()
    return re.sub(r"\s+", " ", s).strip()


def columna(df, patron):
    cols = [c for c in df.columns if re.search(patron, norm(c))]
    if len(cols) != 1:
        raise SystemExit(f"Se esperaba 1 columna para /{patron}/ y hay {len(cols)}: {cols}")
    return cols[0]


def valor(v):
    if pd.isna(v):
        return ""
    return re.sub(r"\s+", " ", str(v)).strip()


def pct(n, total):
    return round(n / total * 100 + 1e-9, 1) if total else 0.0


def indicadores(df, cols):
    n = len(df)
    sat = df[cols["sat"]].map(valor)
    comp = df[cols["comp"]].map(valor)
    rec = df[cols["rec"]].map(valor)
    fac = df[cols["fac"]].map(valor).str.replace(r"^\d+\s+", "", regex=True)
    sat_n = int(sat.isin(["Satisfecho", "Muy satisfecho"]).sum())
    comp_n = int(comp.isin(["Cumple las expectativas", "Supera las expectativas"]).sum())
    rec_n = int((rec == "Sí").sum())
    gestion = ~fac.str.startswith("No he realizado")
    fac_base = int(gestion.sum())
    fac_n = int(fac[gestion].isin(["Fácil", "Muy fácil"]).sum())
    competencias = {}
    tot_top2 = 0
    for nombre, c in cols["competencias"].items():
        v = df[c].map(valor)
        k = int(v.isin(["Bueno", "Excelente"]).sum())
        tot_top2 += k
        competencias[nombre] = [k, int((v != "").sum()), pct(k, int((v != "").sum()))]
    tot = n * len(cols["competencias"])
    return {
        "n": n,
        "satisfaccion_top2": [sat_n, n, pct(sat_n, n)],
        "comparacion_top2": [comp_n, n, pct(comp_n, n)],
        "recontratacion_si": [rec_n, n, pct(rec_n, n)],
        "facilidad_top2": [fac_n, fac_base, pct(fac_n, fac_base)],
        "competencias_global": [tot_top2, tot, pct(tot_top2, tot)],
        "competencias": competencias,
        "satisfaccion_promedio": promedio(df[cols["sat"]], SATISFACCION),
        "competencias_promedio": promedio(pd.concat([df[c] for c in cols["competencias"].values()]), COMPETENCIA),
    }


SATISFACCION = ["Muy insatisfecho", "Insatisfecho", "Ni satisfecho ni insatisfecho", "Satisfecho", "Muy satisfecho"]
COMPETENCIA = ["Muy bajo", "Bajo", "Aceptable", "Bueno", "Excelente"]


def promedio(serie, escala):
    v = serie.map(valor).map(lambda x: escala.index(x) + 1 if x in escala else None).dropna()
    return [round(float(v.mean()) + 1e-9, 2) if len(v) else None, int(len(v))]


def comparar(nombre, py, js, errores):
    for clave, esperado in py.items():
        obtenido = js.get(clave)
        if clave == "competencias":
            for comp, (k, base, p) in esperado.items():
                kj, bj, pj = obtenido[comp]
                if (k, base) != (kj, bj) or abs(p - pj) > 0.051:
                    errores.append(f"{nombre} · {comp}: Python {k}/{base} {p}% vs dashboard {kj}/{bj} {pj}%")
        elif clave in ("n", "satisfaccion_promedio", "competencias_promedio"):
            if esperado != obtenido:
                errores.append(f"{nombre} · n: Python {esperado} vs dashboard {obtenido}")
        else:
            k, base, p = esperado
            kj, bj, pj = obtenido
            if (k, base) != (kj, bj) or abs(p - pj) > 0.051:
                errores.append(f"{nombre} · {clave}: Python {k}/{base} {p}% vs dashboard {kj}/{bj} {pj}%")


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    js = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    df = pd.read_excel(BASE, sheet_name=0)
    cols = {
        "sat": columna(df, r"7\. satisfaccion general"),
        "comp": columna(df, r"^8\..*en comparacion"),
        "rec": columna(df, r"^11\..*volver a contratar"),
        "fac": columna(df, r"^12\..*facil o dificil"),
        "nivel": columna(df, r"^1\..*nivel academico"),
        "tiempo": columna(df, r"^4\..*cuanto tiempo"),
        "sector": columna(df, r"sector economico"),
        "relacion": columna(df, r"^5\..*relacion laboral"),
        "contacto": columna(df, r"^13\..*contacto"),
        "fecha": columna(df, r"^marca temporal$"),
        "competencias": {re.search(r"\[([^\]]+)\]\s*$", str(c)).group(1).strip(): c
                         for c in df.columns if norm(c).startswith("instruccion:")},
    }
    carrera_cols = {}
    for c in df.columns:
        m = re.match(r"^carrera\s*\d+_(.+)$", norm(c))
        if m:
            carrera_cols[m.group(1).rstrip(". ")] = c

    errores = []
    comparar("General", indicadores(df, cols), js["general"], errores)
    for fac, carreras in FACULTADES.items():
        mascara_fac = pd.Series(False, index=df.index)
        for carrera in carreras:
            col = carrera_cols[norm(carrera)]
            mascara = df[col].map(valor) != ""
            mascara_fac |= mascara
            sub = df[mascara]
            if len(sub) == 0:
                if carrera in js["carreras"]:
                    errores.append(f"{carrera}: Python 0 menciones, la dashboard tiene página")
                continue
            comparar(carrera, indicadores(sub, cols), js["carreras"][carrera], errores)
        comparar(f"Facultad {fac}", indicadores(df[mascara_fac], cols), js["facultades"][fac], errores)

    # Cruces entre preguntas (conteos de cada celda) y respuestas por semana, sobre la base completa
    limpia = lambda c: df[c].map(valor).str.replace(r"\.$", "", regex=True)
    preguntas = {
        "nivel": limpia(cols["nivel"]), "tiempo": limpia(cols["tiempo"]), "sector": limpia(cols["sector"]),
        "relacion": limpia(cols["relacion"]), "satisfaccion": limpia(cols["sat"]), "comparacion": limpia(cols["comp"]),
        "recontratacion": limpia(cols["rec"]),
        "facilidad": df[cols["fac"]].map(valor).str.replace(r"^\d+\s+", "", regex=True)
                     .str.replace(r"^No he realizado ninguna gestión.*$", "No he realizado ninguna gestión", regex=True),
        "contacto": df[cols["contacto"]].map(valor),
    }
    for clave, filas_js in js["cruces"].items():
        fila, col = clave.split(" x ")
        escala = js["escalas"][col]
        tabla = pd.crosstab(preguntas[fila], preguntas[col])
        for etiqueta, conteos in filas_js.items():
            esperado = [int(tabla.loc[etiqueta, e]) if etiqueta in tabla.index and e in tabla.columns else 0 for e in escala]
            if esperado != conteos:
                errores.append(f"Cruce {clave} · {etiqueta}: Python {esperado} vs dashboard {conteos}")
        total_py = int(preguntas[col].isin(escala).sum())
        total_js = sum(sum(c) for c in filas_js.values())
        if total_py != total_js:
            errores.append(f"Cruce {clave}: Python suma {total_py} vs dashboard {total_js}")
    fechas = pd.to_datetime(df[cols["fecha"]])
    lunes = (fechas - pd.to_timedelta(fechas.dt.weekday, unit="D")).dt.strftime("%Y-%m-%d")
    conteo_semana = lunes.value_counts()
    # Eje continuo: todas las semanas entre la primera y la última, con 0 si no hubo respuestas
    todas = pd.date_range(min(conteo_semana.index), max(conteo_semana.index), freq="7D").strftime("%Y-%m-%d")
    semanas_py = {k: int(conteo_semana.get(k, 0)) for k in todas}
    if semanas_py != js["semanas"]:
        errores.append(f"Respuestas por semana: Python {semanas_py} vs dashboard {js['semanas']}")

    if errores:
        print("DIFERENCIAS ENCONTRADAS:")
        print("\n".join(errores))
        sys.exit(1)
    print(f"OK: {len(js['carreras'])} carreras, {len(js['facultades'])} facultades, el total general (con puntajes "
          f"promedio), {len(js['cruces'])} cruces y las respuestas por semana coinciden con el cálculo independiente en Python.")


if __name__ == "__main__":
    main()
