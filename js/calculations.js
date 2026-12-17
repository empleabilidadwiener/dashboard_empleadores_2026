// js/calculations.js — Cálculos puros de la dashboard (sin DOM), probados en tests/.
//
// Reglas que siguen todos los gráficos:
//  - Cada distribución reporta el conteo (n) y la base (total) además del porcentaje.
//  - Los porcentajes redondeados de una misma distribución suman exactamente 100 (método del
//    mayor residuo), para que no aparezcan barras apiladas de 99 % o 101 %.
//  - El "Top-2" (p. ej. Bueno + Excelente) se redondea primero como grupo y luego se reparte
//    entre sus partes, para que la suma de los segmentos coincida con el valor de la tabla.
//
// Funciona en el navegador (window.Calc) y en Node (module.exports).

(function (root) {
  'use strict';

  // ------------------------------------------------------------------
  // Redondeo
  // ------------------------------------------------------------------
  /** Porcentaje exacto (0–100) o null si la base es 0. */
  function pct(n, total) {
    if (!total) return null;
    return (n / total) * 100;
  }

  /**
   * Redondea una lista de conteos a porcentajes con `decimales` que suman exactamente `objetivo`
   * (100 por defecto). Método del mayor residuo, con una regla extra: categorías con el mismo
   * conteo reciben siempre el mismo porcentaje (un empate nunca se parte). Si las unidades que
   * faltan no alcanzan para todo un grupo empatado, pasan al siguiente residuo más alto. Solo
   * cuando no queda otra forma de sumar el objetivo se rompe un empate (por orden de aparición).
   */
  function roundLargestRemainder(counts, decimales = 1, objetivo = 100) {
    const total = counts.reduce((a, b) => a + b, 0);
    if (!total) return counts.map(() => 0);
    const escala = Math.pow(10, decimales);
    const unidades = Math.round(objetivo * escala);
    const exactos = counts.map(c => (c / total) * unidades);
    const base = exactos.map(e => Math.floor(e + 1e-9));
    let resto = unidades - base.reduce((a, b) => a + b, 0);
    const residuo = (i) => exactos[i] - base[i];
    // Grupos de índices con el mismo conteo y residuo > 0, de mayor a menor residuo
    const grupos = new Map();
    counts.forEach((c, i) => { if (residuo(i) > 1e-9) { if (!grupos.has(c)) grupos.set(c, []); grupos.get(c).push(i); } });
    const ordenGrupos = [...grupos.values()].sort((a, b) => (residuo(b[0]) - residuo(a[0])) || (a[0] - b[0]));
    // Se eligen grupos enteros cuyos tamaños sumen exactamente lo que falta, prefiriendo los de
    // mayor residuo; alcanzable[k] = sumas posibles con los grupos desde k en adelante.
    const alcanzable = [];
    alcanzable[ordenGrupos.length] = new Set([0]);
    for (let k = ordenGrupos.length - 1; k >= 0; k--) {
      const s = new Set(alcanzable[k + 1]);
      alcanzable[k + 1].forEach(v => { if (v + ordenGrupos[k].length <= resto) s.add(v + ordenGrupos[k].length); });
      alcanzable[k] = s;
    }
    if (resto > 0 && alcanzable[0].has(resto)) {
      ordenGrupos.forEach((g, k) => {
        if (resto >= g.length && alcanzable[k + 1].has(resto - g.length)) { g.forEach(i => { base[i] += 1; }); resto -= g.length; }
      });
    } else {
      for (const g of ordenGrupos) {
        if (resto <= 0) break;
        if (g.length <= resto) { g.forEach(i => { base[i] += 1; }); resto -= g.length; }
      }
    }
    // Sin alternativa: se rompe el empate del grupo con mayor residuo (y luego cualquiera)
    const orden = counts.map((_, i) => i).sort((a, b) => (residuo(b) - residuo(a)) || (a - b));
    for (let k = 0; k < orden.length && resto > 0; k++) {
      if (residuo(orden[k]) > 1e-9) { base[orden[k]] += 1; resto -= 1; }
    }
    for (let k = 0; k < orden.length && resto > 0; k++) { base[orden[k]] += 1; resto -= 1; }
    return base.map(b => b / escala);
  }

  /**
   * Redondeo jerárquico: primero el grupo `grupo` (índices) contra el resto, luego cada lado
   * por dentro. Así top-2 redondeado = suma de sus segmentos redondeados, y todo suma 100.
   */
  function roundHierarchical(counts, grupo, decimales = 1) {
    const total = counts.reduce((a, b) => a + b, 0);
    if (!total) return { porcentajes: counts.map(() => 0), grupo: 0 };
    const enGrupo = new Set(grupo);
    const cGrupo = counts.filter((_, i) => enGrupo.has(i)).reduce((a, b) => a + b, 0);
    const [pGrupo, pResto] = roundLargestRemainder([cGrupo, total - cGrupo], decimales);
    const idxG = counts.map((_, i) => i).filter(i => enGrupo.has(i));
    const idxR = counts.map((_, i) => i).filter(i => !enGrupo.has(i));
    const out = counts.map(() => 0);
    const reparte = (idx, objetivo) => {
      const sub = idx.map(i => counts[i]);
      const r = roundLargestRemainder(sub, decimales, objetivo);
      idx.forEach((i, k) => { out[i] = r[k]; });
    };
    if (cGrupo) reparte(idxG, pGrupo);
    if (total - cGrupo) reparte(idxR, pResto);
    // Corrige ruido de coma flotante (p. ej. 33.300000000000004)
    const escala = Math.pow(10, decimales);
    return { porcentajes: out.map(v => Math.round(v * escala) / escala), grupo: pGrupo };
  }

  // Categorías residuales que van al final aunque tengan muchos casos.
  // Respuestas que no son una categoría de contenido: siempre al final, aunque tengan más menciones.
  const AL_FINAL = [
    'Respuesta general / no específica', 'No identifica fortalezas', 'No identifica mejoras (respuesta positiva)',
    'Otro', 'Otros', 'Otras carreras', 'Otras relaciones', 'Otros sectores', 'No recuerda', 'No especifica', 'Sin dato'
  ];

  // ------------------------------------------------------------------
  // Distribuciones
  // ------------------------------------------------------------------
  /**
   * Distribución de una respuesta única.
   * @param registros  lista de registros
   * @param getter     función registro -> valor (o null si no respondió)
   * @param orden      orden de categorías (las no listadas se agregan al final, de mayor a menor)
   * @param opciones   { incluirVacias: true, excluir: [valores que no entran a la base] }
   */
  function distribucion(registros, getter, orden = [], opciones = {}) {
    const { incluirVacias = true, excluir = [], decimales = 1, alFinal = AL_FINAL } = opciones;
    const conteo = new Map();
    let sinRespuesta = 0;
    let excluidos = 0;
    registros.forEach(r => {
      const v = getter(r);
      if (v === null || v === undefined || v === '') { sinRespuesta++; return; }
      if (excluir.includes(v)) { excluidos++; return; }
      conteo.set(v, (conteo.get(v) || 0) + 1);
    });
    const extras = [...conteo.keys()].filter(k => !orden.includes(k))
      .sort((a, b) => (alFinal.includes(a) - alFinal.includes(b)) || (conteo.get(b) - conteo.get(a)) || String(a).localeCompare(String(b)));
    let etiquetas = [...orden.filter(o => !excluir.includes(o)), ...extras];
    if (!incluirVacias) etiquetas = etiquetas.filter(e => conteo.get(e));
    const conteos = etiquetas.map(e => conteo.get(e) || 0);
    const total = conteos.reduce((a, b) => a + b, 0);
    return {
      etiquetas,
      conteos,
      porcentajes: roundLargestRemainder(conteos, decimales),
      total,
      sinRespuesta,
      excluidos
    };
  }

  /**
   * Distribución de una pregunta de respuesta múltiple (cada registro aporta una lista).
   * Devuelve % sobre menciones (suma 100) y % sobre personas (cada uno ≤ 100, no suman 100).
   */
  function distribucionMultiple(registros, getterLista, orden = [], opciones = {}) {
    const { incluirVacias = false, ordenarPorConteo = true, decimales = 1, alFinal = AL_FINAL } = opciones;
    const conteo = new Map();
    let personas = 0;
    registros.forEach(r => {
      const lista = getterLista(r) || [];
      if (lista.length) personas++;
      lista.forEach(v => conteo.set(v, (conteo.get(v) || 0) + 1));
    });
    let etiquetas = [...new Set([...orden, ...conteo.keys()])];
    if (!incluirVacias) etiquetas = etiquetas.filter(e => conteo.get(e));
    if (ordenarPorConteo) {
      etiquetas.sort((a, b) => (alFinal.includes(a) - alFinal.includes(b)) || ((conteo.get(b) || 0) - (conteo.get(a) || 0)) || (orden.indexOf(a) - orden.indexOf(b)) || String(a).localeCompare(String(b)));
    }
    const conteos = etiquetas.map(e => conteo.get(e) || 0);
    const menciones = conteos.reduce((a, b) => a + b, 0);
    const escala = Math.pow(10, decimales);
    return {
      etiquetas,
      conteos,
      menciones,
      personas,
      promedioPorPersona: personas ? menciones / personas : 0,
      pctMenciones: roundLargestRemainder(conteos, decimales),
      pctPersonas: conteos.map(c => personas ? Math.round((c / personas) * 100 * escala) / escala : 0)
    };
  }

  /** Tabla de "cuántas opciones marcó cada persona" (1, 2, 3...). */
  function distribucionCantidad(registros, getterLista) {
    const m = new Map();
    registros.forEach(r => {
      const k = (getterLista(r) || []).length;
      m.set(k, (m.get(k) || 0) + 1);
    });
    return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([cantidad, personas]) => ({ cantidad, personas, menciones: cantidad * personas }));
  }

  /**
   * Matriz de competencias (P6): por cada competencia, la distribución en la escala y el Top-2.
   * Los porcentajes de cada fila suman 100 y top2 = suma de sus segmentos.
   */
  function matrizCompetencias(registros, competencias, escala, positivos, decimales = 1) {
    const idxPos = positivos.map(p => escala.indexOf(p));
    return competencias.map(comp => {
      const conteos = escala.map(() => 0);
      let sinRespuesta = 0;
      const otros = {};
      registros.forEach(r => {
        const v = r.competencias ? r.competencias[comp] : null;
        if (!v) { sinRespuesta++; return; }
        const i = escala.indexOf(v);
        if (i < 0) { otros[v] = (otros[v] || 0) + 1; return; }
        conteos[i]++;
      });
      const total = conteos.reduce((a, b) => a + b, 0);
      const { porcentajes, grupo } = roundHierarchical(conteos, idxPos, decimales);
      const top2n = idxPos.reduce((a, i) => a + conteos[i], 0);
      return { competencia: comp, conteos, porcentajes, total, top2: grupo, top2n, sinRespuesta, otros };
    });
  }

  /** Top-2 (o cualquier grupo) de una distribución ya calculada. */
  function topBox(dist, positivos, decimales = 1) {
    const idx = positivos.map(p => dist.etiquetas.indexOf(p)).filter(i => i >= 0);
    const n = idx.reduce((a, i) => a + dist.conteos[i], 0);
    const { porcentajes, grupo } = roundHierarchical(dist.conteos, idx, decimales);
    return { n, total: dist.total, pct: grupo, porcentajesSegmentos: porcentajes };
  }


  // ------------------------------------------------------------------
  // Indicadores adicionales: promedios, cruces y series de tiempo
  // ------------------------------------------------------------------
  /**
   * Puntaje promedio en una escala ordinal (1 = primera opción … k = última). Los valores que no
   * están en la escala (o están en `excluir`) no cuentan. Devuelve { media, n } con media redondeada.
   */
  function promedioEscala(valores, escala, opciones = {}) {
    const { excluir = [], decimales = 2 } = opciones;
    const validas = escala.filter(e => !excluir.includes(e));
    let suma = 0;
    let n = 0;
    valores.forEach(v => {
      const i = validas.indexOf(v);
      if (i < 0) return;
      suma += i + 1;
      n++;
    });
    if (!n) return { media: null, n: 0, max: validas.length };
    const escalaRed = Math.pow(10, decimales);
    return { media: Math.round((suma / n) * escalaRed + 1e-9) / escalaRed, n, max: validas.length };
  }

  /**
   * Tabla cruzada para barras apiladas al 100%: una fila por grupo (getFila) y una columna por
   * opción de la escala (getCol). Cada fila suma exactamente 100 (mayor residuo).
   * Devuelve [{ etiqueta, conteos[], porcentajes[], total }] (filas vacías omitidas).
   */
  function cruce(registros, getFila, ordenFilas, getCol, escala, opciones = {}) {
    const { decimales = 1, incluirOtrasFilas = true, grupo = null } = opciones;
    // `grupo`: opciones de la escala que forman el indicador de la fila (p. ej. Satisfecho + Muy
    // satisfecho). Se redondean primero como grupo, así la barra muestra el mismo % que las tablas.
    const idxGrupo = grupo ? grupo.map(g => escala.indexOf(g)).filter(i => i >= 0) : null;
    const mapa = new Map();
    registros.forEach(r => {
      const filas = [].concat(getFila(r)).filter(v => v !== null && v !== undefined && v !== '');
      const col = escala.indexOf(getCol(r));
      if (col < 0) return;
      filas.forEach(f => {
        if (!mapa.has(f)) mapa.set(f, escala.map(() => 0));
        mapa.get(f)[col]++;
      });
    });
    const extras = incluirOtrasFilas
      ? [...mapa.keys()].filter(k => !ordenFilas.includes(k))
        .sort((a, b) => suma(mapa.get(b)) - suma(mapa.get(a)) || String(a).localeCompare(String(b)))
      : [];
    return [...ordenFilas, ...extras]
      .filter(f => mapa.has(f) && suma(mapa.get(f)) > 0)
      .map(f => {
        const conteos = mapa.get(f);
        const porcentajes = idxGrupo && idxGrupo.length
          ? roundHierarchical(conteos, idxGrupo, decimales).porcentajes
          : roundLargestRemainder(conteos, decimales);
        return { etiqueta: f, conteos, porcentajes, total: suma(conteos) };
      });
  }
  const suma = (a) => a.reduce((x, y) => x + y, 0);

  /**
   * Lunes (AAAA-MM-DD) de la semana de una fecha. La "Marca temporal" ya viene en hora de Lima y
   * la librería de Excel la convierte usando la hora local del equipo, así que se leen los
   * componentes locales (año, mes, día) sin convertir zonas horarias.
   */
  function lunesDeSemana(fecha) {
    if (!(fecha instanceof Date) || isNaN(fecha)) return null;
    const dia = (fecha.getDay() + 6) % 7; // 0 = lunes
    const lunes = new Date(Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() - dia));
    return lunes.toISOString().slice(0, 10);
  }

  /** Respuestas por semana: { etiquetas (lunes AAAA-MM-DD), conteos, porcentajes, total, sinFecha }. */
  function respuestasPorSemana(registros) {
    const m = new Map();
    let sinFecha = 0;
    registros.forEach(r => {
      const k = lunesDeSemana(r.fecha);
      if (!k) { sinFecha++; return; }
      m.set(k, (m.get(k) || 0) + 1);
    });
    // Todas las semanas entre la primera y la última, también las que no tuvieron respuestas,
    // para que el eje de tiempo sea continuo.
    const claves = [...m.keys()].sort();
    const etiquetas = [];
    if (claves.length) {
      const [a1, m1, d1] = claves[0].split('-').map(Number);
      const fin = claves[claves.length - 1];
      for (let d = new Date(a1, m1 - 1, d1); ; d.setDate(d.getDate() + 7)) {
        const k = lunesDeSemana(d);
        etiquetas.push(k);
        if (k >= fin || etiquetas.length > 520) break;
      }
    }
    const conteos = etiquetas.map(k => m.get(k) || 0);
    return { etiquetas, conteos, porcentajes: roundLargestRemainder(conteos), total: suma(conteos), sinFecha };
  }

  // ------------------------------------------------------------------
  // Filtros por carrera / facultad (base de menciones)
  // ------------------------------------------------------------------
  /** Empleadores que mencionaron al menos una de las carreras dadas. */
  function filtrarPorCarreras(registros, carreras) {
    const set = new Set(carreras);
    return registros.filter(r => (r.carreras || []).some(c => set.has(c)));
  }

  // ------------------------------------------------------------------
  // Ficha técnica
  // ------------------------------------------------------------------
  /** Margen de error para proporción (p=q=0.5), con corrección por población finita. */
  function margenError(n, N, z = 1.96, p = 0.5) {
    if (!n) return null;
    const base = z * Math.sqrt((p * (1 - p)) / n);
    if (!N || N <= n) return N && N <= n ? 0 : base * 100;
    return base * Math.sqrt((N - n) / (N - 1)) * 100;
  }

  /** Formato de la ficha técnica: coma decimal y espacio de miles (95,5% · 1 079). */
  function fmtNum(v, decimales = 0) {
    if (v === null || v === undefined || Number.isNaN(Number(v))) return '—';
    const [ent, dec] = Math.abs(Number(v)).toFixed(decimales).split('.');
    const miles = ent.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
    return (Number(v) < 0 ? '-' : '') + miles + (dec ? ',' + dec : '');
  }
  function fmtPct(v, decimales = 1) {
    if (v === null || v === undefined || Number.isNaN(Number(v))) return '—';
    return fmtNum(v, decimales) + '%';
  }

  /** Mínimo de menciones para mostrar resultados de una carrera sin aviso de "referencial". */
  const N_MINIMO_REFERENCIAL = 10;

  const Calc = {
    pct, roundLargestRemainder, roundHierarchical,
    distribucion, distribucionMultiple, distribucionCantidad, matrizCompetencias, topBox,
    promedioEscala, cruce, lunesDeSemana, respuestasPorSemana,
    filtrarPorCarreras, margenError, AL_FINAL, fmtPct, fmtNum, N_MINIMO_REFERENCIAL
  };

  root.Calc = Calc;
  if (typeof module !== 'undefined' && module.exports) module.exports = Calc;
})(typeof window !== 'undefined' ? window : globalThis);
