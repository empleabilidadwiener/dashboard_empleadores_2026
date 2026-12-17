// js/pages/_comun.js — Piezas de HTML compartidas por las páginas (mismo estilo "exec-*" de la
// dashboard de egresados) y los indicadores que se repiten en resumen y carreras.

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const fmtPct = (v, d = 1) => window.Calc.fmtPct(v, d);
export const fmtNum = (v, d = 0) => window.Calc.fmtNum(v, d);

export function encabezado(titulo, subtitulo) {
  return `
    <div class="exec-top-bar">
      <span class="exec-institution">Universidad Norbert Wiener</span>
      <span class="exec-date">Encuesta a Empleadores &nbsp;&nbsp;·&nbsp;&nbsp; Edición 2026</span>
    </div>
    <h1 class="exec-header-title">${titulo}</h1>
    <div class="exec-header-subtitle">${subtitulo}</div>`;
}

export function kpi(titulo, valor, desc, tinte = 'kpi-tint-white') {
  return `
    <div class="exec-kpi-box ${tinte}">
      <div class="exec-kpi-title">${titulo}</div>
      <div class="exec-kpi-number">${valor}</div>
      <div class="exec-kpi-desc">${desc}</div>
    </div>`;
}

/** Panel con canvas. alto en px. */
export function panelGrafico(id, titulo, descripcion = '', alto = 240, extra = '') {
  return `
    <div class="exec-panel">
      <div class="exec-panel-title">${titulo}</div>
      ${descripcion ? `<p class="exec-section-desc" style="margin:-8px 0 12px 0;">${descripcion}</p>` : ''}
      <div class="exec-chart-canvas-wrap" style="height:${alto}px;"><canvas id="${id}" role="img" aria-label="${esc(titulo)}"></canvas></div>
      ${extra}
    </div>`;
}

export function panelDona(id, titulo, descripcion = '') {
  return `
    <div class="exec-panel">
      <div class="exec-panel-title">${titulo}</div>
      ${descripcion ? `<p class="exec-section-desc" style="margin:-8px 0 12px 0;">${descripcion}</p>` : ''}
      <div class="emp-donut-row">
        <div class="emp-donut-canvas"><canvas id="${id}" role="img" aria-label="${esc(titulo)}"></canvas></div>
        <div class="emp-donut-legend" id="${id}-leyenda"></div>
      </div>
    </div>`;
}

export function panelHtml(titulo, html, descripcion = '') {
  return `
    <div class="exec-panel">
      <div class="exec-panel-title">${titulo}</div>
      ${descripcion ? `<p class="exec-section-desc" style="margin:-8px 0 12px 0;">${descripcion}</p>` : ''}
      ${html}
    </div>`;
}

/** Tabla simple. columnas: [{titulo, alinear}], filas: arrays de celdas (HTML ya escapado). */
export function tabla(columnas, filas, pie = null) {
  const pista = columnas.length >= 5
    ? '<p class="emp-table-hint">Desliza la tabla horizontalmente para ver todas las columnas →</p>'
    : '';
  return `
    ${pista}<div class="table-container emp-table-wrap">
      <table class="data-table emp-table">
        <thead><tr>${columnas.map(c => `<th style="text-align:${c.alinear || 'left'}">${c.titulo}</th>`).join('')}</tr></thead>
        <tbody>${filas.map(f => `<tr>${f.map((v, i) => `<td style="text-align:${columnas[i].alinear || 'left'}">${v}</td>`).join('')}</tr>`).join('')}</tbody>
        ${pie ? `<tfoot><tr>${pie.map((v, i) => `<td style="text-align:${columnas[i].alinear || 'left'}">${v}</td>`).join('')}</tr></tfoot>` : ''}
      </table>
    </div>`;
}

/** Tabla de una distribución: Categoría | n | %. */
export function tablaDistribucion(dist, etiquetaCategoria = 'Respuesta') {
  return tabla(
    [{ titulo: etiquetaCategoria }, { titulo: 'N.°', alinear: 'right' }, { titulo: '%', alinear: 'right' }],
    dist.etiquetas.map((e, i) => [esc(e), fmtNum(dist.conteos[i]), fmtPct(dist.porcentajes[i])]),
    ['<strong>Total</strong>', `<strong>${fmtNum(dist.total)}</strong>`, `<strong>${fmtPct(dist.porcentajes.reduce((a, b) => a + b, 0))}</strong>`]
  );
}

export function nota(texto, tipo = 'info') {
  const icono = tipo === 'aviso' ? 'fa-exclamation-triangle' : 'fa-info-circle';
  return `<div class="emp-nota emp-nota-${tipo}"><i class="fas ${icono}"></i><span>${texto}</span></div>`;
}

export function seccion(titulo, descripcion = '') {
  return `<div class="emp-seccion"><h2>${titulo}</h2>${descripcion ? `<p>${descripcion}</p>` : ''}</div>`;
}

/** Etiquetas cortas para ejes (las opciones de la encuesta son largas). */
export const CORTO = {
  'No cumple las expectativas': 'No cumple',
  'Cumple parcialmente las expectativas': 'Cumple parcialmente',
  'Cumple las expectativas': 'Cumple',
  'Supera las expectativas': 'Supera',
  'Sí, me gustaría recibir información y conocer las alternativas de apoyo.': 'Sí, le gustaría recibir información',
  'Ya mantengo contacto con un representante de la Universidad.': 'Ya mantiene contacto con la Universidad',
  'No, por el momento.': 'No, por el momento',
  'No he realizado ninguna gestión': 'No ha realizado gestiones',
  'Practicante Pre Profesional /Internista': 'Practicante preprofesional / internista',
  'Practicas Profesional': 'Prácticas profesionales',
  'Tecnología Médica en Laboratorio Clínico y Anatomía Patológica': 'T. M. Laboratorio Clínico y Anatomía Patológica',
  'Tecnología Médica en Terapia Física y Rehabilitación': 'T. M. Terapia Física y Rehabilitación'
};
export const corto = (e) => CORTO[e] || e;
export const conEtiquetasCortas = (dist) => ({ ...dist, etiquetas: dist.etiquetas.map(corto) });
export const invertirEscala = (dist) => ({
  ...dist,
  etiquetas: [...dist.etiquetas].reverse(),
  conteos: [...dist.conteos].reverse(),
  porcentajes: [...dist.porcentajes].reverse()
});

/**
 * Indicadores principales de un grupo de registros (toda la base o una carrera).
 * Todos se calculan con Calc para que KPI, gráficos y tablas usen el mismo número.
 */
export function indicadores(registros) {
  const { Calc, DataLoader: DL } = window;
  const E = DL.ESCALAS;
  const satisfaccion = Calc.distribucion(registros, r => r.satisfaccion, E.satisfaccion);
  const comparacion = Calc.distribucion(registros, r => r.comparacion, E.comparacion);
  const recontratacion = Calc.distribucion(registros, r => r.recontratacion, E.recontratacion);
  const facilidadTodos = Calc.distribucion(registros, r => r.facilidad, E.facilidad);
  const facilidad = Calc.distribucion(registros, r => r.facilidad, E.facilidad, { excluir: [DL.FACILIDAD_SIN_GESTION] });
  const competencias = Calc.matrizCompetencias(registros, DL.competencias, E.competencia, DL.POSITIVOS.competencia);
  const compTop2N = competencias.reduce((a, c) => a + c.top2n, 0);
  const compTotal = competencias.reduce((a, c) => a + c.total, 0);
  // El gráfico usa los mismos segmentos que el KPI: así "Satisfecho + Muy satisfecho" en las
  // barras da exactamente el % del KPI (sin esto, 76,9 + 19,2 = 96,1 frente a 96,2).
  const conKpi = (dist, grupo) => {
    const kpi = Calc.topBox(dist, grupo);
    dist.porcentajes = kpi.porcentajesSegmentos;
    return kpi;
  };
  const satisfaccionTop2 = conKpi(satisfaccion, DL.POSITIVOS.satisfaccion);
  const comparacionTop2 = conKpi(comparacion, DL.POSITIVOS.comparacion);
  const recontratacionSi = conKpi(recontratacion, ['Sí']);
  const facilidadTop2 = conKpi(facilidad, DL.POSITIVOS.facilidad);
  return {
    n: registros.length,
    satisfaccion,
    satisfaccionTop2,
    comparacion,
    comparacionTop2,
    recontratacion,
    recontratacionSi,
    facilidadTodos,
    facilidad,
    facilidadTop2,
    competencias,
    // Valoración positiva global de competencias: todas las calificaciones Bueno/Excelente
    // sobre el total de calificaciones emitidas (12 competencias × empleadores).
    competenciasGlobal: { n: compTop2N, total: compTotal, pct: Calc.roundLargestRemainder([compTop2N, compTotal - compTop2N])[0] }
  };
}

export function textoOtrasCarreras(registros) {
  const conteos = new Map();
  registros.flatMap(r => r.otrasCarrerasTexto || []).forEach(c => conteos.set(c, (conteos.get(c) || 0) + 1));
  if (!conteos.size) return '';
  const lista = [...conteos.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([nombre, n]) => (n > 1 ? `${nombre} (${fmtNum(n)})` : nombre));
  return nota(`<strong>* Otras carreras:</strong> ${esc(lista.join(', '))}.`);
}

/** Tabla "Competencia | Bueno + Excelente" ordenada de mayor a menor, como en la referencia. */
export function tablaTop2Competencias(competencias) {
  const filas = [...competencias].sort((a, b) => b.top2 - a.top2 || a.competencia.localeCompare(b.competencia));
  return tabla(
    [{ titulo: 'Competencia' }, { titulo: 'Bueno + Excelente', alinear: 'right' }, { titulo: 'N.°', alinear: 'right' }],
    filas.map(c => [esc(c.competencia), `<strong>${fmtPct(c.top2)}</strong>`, `${fmtNum(c.top2n)} de ${fmtNum(c.total)}`])
  );
}

/** Filas para Graficos.apiladas100 a partir de la matriz de competencias, ordenadas por Top-2. */
export function filasCompetencias(competencias) {
  return [...competencias]
    .sort((a, b) => b.top2 - a.top2 || a.competencia.localeCompare(b.competencia))
    .map(c => ({ etiqueta: c.competencia, porcentajes: c.porcentajes, conteos: c.conteos, total: c.total, top2: c.top2 }));
}

/** Puntaje promedio (1 a 5) de todas las calificaciones de competencias de un grupo. */
export function promedioCompetencias(registros) {
  const { Calc, DataLoader: DL } = window;
  const valores = registros.flatMap(r => DL.competencias.map(c => r.competencias[c]));
  return Calc.promedioEscala(valores, DL.ESCALAS.competencia);
}

/** Puntaje promedio de la satisfacción general (1 a 5). */
export function promedioSatisfaccion(registros) {
  const { Calc, DataLoader: DL } = window;
  return Calc.promedioEscala(registros.map(r => r.satisfaccion), DL.ESCALAS.satisfaccion);
}

export const fmtPromedio = (p) => (p && p.media !== null ? `${fmtNum(p.media, 2)}` : '—');

/** Color de fondo de una celda de mapa de calor (0–100%): de blanco a turquesa Wiener. */
export function colorCalor(pct, min = 50, max = 100) {
  const t = Math.max(0, Math.min(1, (pct - min) / (max - min)));
  const mezcla = (a, b) => Math.round(a + (b - a) * t);
  // #ffffff → #07C8CC
  return `rgb(${mezcla(255, 7)}, ${mezcla(255, 200)}, ${mezcla(255, 204)})`;
}

/** Diferencia en puntos porcentuales con signo (p. ej. "+3,2" o "−1,5"). */
export function fmtDiferencia(d) {
  if (d === null || d === undefined || Number.isNaN(d)) return '—';
  const r = Math.round(d * 10) / 10;
  if (r === 0) return '0,0';
  return (r > 0 ? '+' : '−') + fmtNum(Math.abs(r), 1);
}
