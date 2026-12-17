// js/pages/carrera.js — Resultados por carrera y por facultad (modelo de la lámina de referencia:
// satisfacción, competencias, recontratación y tabla Bueno + Excelente).
//
// Base: empleadores que mencionaron la carrera (o alguna carrera de la facultad). Un empleador que
// mencionó varias carreras aporta su respuesta a cada una, porque la encuesta no pide calificar
// cada carrera por separado.
import {
  encabezado, kpi, panelGrafico, panelDona, panelHtml, filasCompetencias,
  indicadores, conEtiquetasCortas, seccion, nota, esc, fmtPct, fmtNum, corto,
  promedioCompetencias, fmtPromedio, fmtDiferencia, tabla
} from './_comun.js';
import { multipleSobrePersonas } from './resultados-generales.js';

export function loadCarreraPage(container, todos, { tipo, nombre }) {
  const { Calc, DataLoader: DL, Graficos: G } = window;
  const E = DL.ESCALAS;
  const carreras = tipo === 'facultad' ? DL.carrerasDeFacultad(nombre) : [nombre];
  const registros = Calc.filtrarPorCarreras(todos, carreras);
  const n = registros.length;
  const facultad = tipo === 'facultad' ? nombre : DL.getFacultadForCarrera(nombre);

  if (n === 0) {
    container.innerHTML = `
      <div class="resumen-ejecutivo-wrapper">
        ${encabezado(esc(nombre), esc(facultad || ''))}
        <div class="empty-state"><i class="fas fa-inbox"></i><h3>Sin menciones</h3><p>Ningún empleador mencionó esta carrera en la encuesta.</p></div>
      </div>`;
    return;
  }

  const ind = indicadores(registros);
  const indGeneral = indicadores(todos);
  const compProm = promedioCompetencias(registros);
  const cargos = Calc.distribucionMultiple(registros, r => r.cargos, [...DL.CARGOS, DL.CARGO_OTRO, DL.NO_RECUERDA], { ordenarPorConteo: false });
  // Todos los rangos de la escala (con 0 si nadie lo marcó); "Más de 1 año" solo si aparece en la base
  const tiempo = Calc.distribucion(registros, r => r.tiempo, E.tiempo.filter(t => t !== 'Más de 1 año'));
  const contacto = Calc.distribucion(registros, r => r.contacto, E.contacto);
  const nivel = Calc.distribucion(registros, r => r.nivel, E.nivel, { incluirVacias: false });
  const sector = Calc.distribucion(registros, r => r.sector, []);
  const fortalezas = Calc.distribucionMultiple(registros, r => r.fortalezas);
  const mejoras = Calc.distribucionMultiple(registros, r => r.mejoras);
  const referencial = n < Calc.N_MINIMO_REFERENCIAL;
  const multi = registros.filter(r => r.carreras.some(c => !carreras.includes(c) && c !== DL.NO_RECUERDA)).length;

  const detalleFacultad = tipo === 'facultad'
    ? Calc.distribucionMultiple(registros, r => r.carreras.filter(c => carreras.includes(c)), carreras)
    : null;

  const top = (m, k = 5) => m.etiquetas.slice(0, k).map((e, i) => `<li><span>${esc(e)}</span><strong>${fmtPct(m.pctPersonas[i])}</strong> <small>(${fmtNum(m.conteos[i])})</small></li>`).join('');
  const titulo = tipo === 'facultad' ? `Facultad de ${esc(nombre)}` : esc(nombre);
  const subtitulo = tipo === 'facultad'
    ? `Resultados por programa académico &nbsp;|&nbsp; Empleadores que mencionaron al menos una carrera de la facultad`
    : `Resultados por programa académico &nbsp;|&nbsp; ${esc(facultad)}`;

  container.innerHTML = `
    <div class="resumen-ejecutivo-wrapper">
      ${encabezado(titulo, subtitulo)}
      ${referencial ? nota(`Esta carrera tiene solo ${fmtNum(n)} menciones de empleadores. Los porcentajes son referenciales: un solo empleador cambia el resultado en ${fmtNum(100 / n, 1)} puntos.`, 'aviso') : ''}

      <div class="exec-kpis-container">
        ${kpi('Menciones de empleadores', fmtNum(n), tipo === 'facultad' ? `Empleadores que trabajaron con alguna carrera de la facultad` : `Empleadores que trabajaron con estudiantes o egresados de la carrera`)}
        ${kpi('Satisfacción general', fmtPct(ind.satisfaccionTop2.pct), `${fmtNum(ind.satisfaccionTop2.n)} de ${fmtNum(ind.satisfaccionTop2.total)} satisfechos o muy satisfechos`, 'kpi-tint-wiener')}
        ${kpi('Cumple o supera expectativas', fmtPct(ind.comparacionTop2.pct), `${fmtNum(ind.comparacionTop2.n)} de ${fmtNum(ind.comparacionTop2.total)} empleadores`, 'kpi-tint-wiener')}
        ${kpi('Volvería a contratar', fmtPct(ind.recontratacionSi.pct), `${fmtNum(ind.recontratacionSi.n)} de ${fmtNum(ind.recontratacionSi.total)} respondió que sí`, 'kpi-tint-green')}
        ${kpi('Competencias bien valoradas', fmtPct(ind.competenciasGlobal.pct), `Calificaciones "Bueno" o "Excelente" en todas las competencias · puntaje promedio ${fmtPromedio(compProm)} de 5`, 'kpi-tint-wiener')}
        ${kpi('Facilidad de interacción', ind.facilidad.total ? fmtPct(ind.facilidadTop2.pct) : '—', ind.facilidad.total ? `${fmtNum(ind.facilidadTop2.n)} de ${fmtNum(ind.facilidad.total)} que hicieron gestiones` : 'Ningún empleador hizo gestiones')}
      </div>

      ${detalleFacultad ? `
      <div class="exec-panel" style="margin-bottom:18px;">
        <div class="exec-panel-title">Menciones por carrera de la facultad</div>
        <div class="exec-chart-canvas-wrap" style="height:${Math.max(140, detalleFacultad.etiquetas.length * 30 + 20)}px;"><canvas id="car-detalle"></canvas></div>
      </div>` : ''}

      <div class="exec-charts-middle">
        ${panelGrafico('car-satisfaccion', 'Nivel de satisfacción con el desempeño laboral', `Base: ${fmtNum(ind.satisfaccion.total)} menciones de empleadores`, 240)}
        ${panelGrafico('car-recontratacion', '¿Volvería a contratar talento Wiener?', `Base: ${fmtNum(ind.recontratacion.total)} menciones de empleadores`, 240)}
      </div>

      <div class="exec-charts-middle">
        ${panelGrafico('car-competencias', 'Satisfacción con competencias', 'Calificación de cada competencia; cada barra suma 100%', 550)}
        ${panelHtml('Competencia | Suma (Bueno + Excelente)', tablaCompetenciasVsGeneral(ind.competencias, indGeneral.competencias), 'La última columna compara con el total de la encuesta, en puntos porcentuales.')}
      </div>

      <div class="exec-charts-bottom">
        ${panelGrafico('car-comparacion', 'Desempeño frente a otros practicantes o profesionales', `Base: ${fmtNum(ind.comparacion.total)}`, 220)}
        ${panelDona('car-nivel', 'Nivel académico evaluado', `Base: ${fmtNum(nivel.total)}`)}
        ${panelGrafico('car-sector', 'Sector de la empresa', `Base: ${fmtNum(sector.total)}`, Math.max(160, sector.etiquetas.length * 26 + 20))}
      </div>

      <div class="exec-charts-bottom exec-charts-bottom-2col">
        ${panelGrafico('car-cargos', 'Cargos que ocuparon', `De practicante a gerente. Respuesta múltiple: % sobre ${fmtNum(cargos.personas)} menciones de empleadores (no suma 100%)`, Math.max(160, cargos.etiquetas.length * 28 + 30))}
        ${panelGrafico('car-tiempo', 'Tiempo que trabajaron en la empresa', `Base: ${fmtNum(tiempo.total)}`, Math.max(160, tiempo.etiquetas.length * 28 + 30),
          tiempo.etiquetas.includes('Más de 1 año') ? nota('"Más de 1 año" no es una opción del cuestionario (se cruza con otras opciones); se muestra tal como está en la base.', 'aviso') : '')}
      </div>

      <div class="exec-charts-bottom exec-charts-bottom-2col">
        ${panelGrafico('car-facilidad', 'Facilidad para interactuar con la Universidad', `Base: ${fmtNum(ind.facilidadTodos.total)}`, 240)}
        ${panelGrafico('car-contacto', '¿Le gustaría que la Universidad lo contacte?', `Base: ${fmtNum(contacto.total)}`, Math.max(160, contacto.etiquetas.length * 28 + 30))}
      </div>

      <div class="exec-charts-bottom exec-charts-bottom-2col">
        ${panelHtml('Principales fortalezas', fortalezas.personas ? `<ol class="emp-ranking">${top(fortalezas)}</ol>` : '<p class="exec-section-desc">Sin respuestas.</p>', `% sobre ${fmtNum(fortalezas.personas)} empleadores; hasta 2 categorías por empleador`)}
        ${panelHtml('Principales oportunidades de mejora', mejoras.personas ? `<ol class="emp-ranking">${top(mejoras)}</ol>` : '<p class="exec-section-desc">Sin respuestas.</p>', `% sobre ${fmtNum(mejoras.personas)} empleadores; hasta 2 categorías por empleador`)}
      </div>

      <p class="emp-pie">*${fmtNum(n)} menciones de empleadores.${multi ? ` ${fmtNum(multi)} ${tipo === 'facultad' ? 'de ellos también mencionaron carreras de otra facultad' : 'de ellos también mencionaron otra carrera'}, y su respuesta se cuenta en cada carrera que mencionaron.` : ''}</p>
    </div>`;

  if (detalleFacultad) G.barras('car-detalle', multipleSobrePersonas(detalleFacultad), { horizontal: true, maxEje: 100 });
  G.barras('car-satisfaccion', ind.satisfaccion, { colores: G.PALETA_ESCALA_5, maxEje: 100, etiquetaBase: 'menciones' });
  G.barras('car-recontratacion', ind.recontratacion, { colores: [G.COLORES.turquesa, G.COLORES.gris, G.COLORES.rojo], maxEje: 100, etiquetaBase: 'menciones' });
  G.apiladas100('car-competencias', filasCompetencias(ind.competencias), E.competencia, {
    etiquetaBase: 'menciones',
    bloqueDerecha: { titulo: ['Bueno +', 'Excelente'], subtitulo: '(Total positivos)' }
  });
  G.barras('car-comparacion', conEtiquetasCortas(ind.comparacion), { colores: G.PALETA_ESCALA_4, maxEje: 100, etiquetaBase: 'menciones' });
  G.dona('car-nivel', nivel, { idLeyenda: 'car-nivel-leyenda', etiquetaBase: 'menciones' });
  G.barras('car-sector', sector, { horizontal: true, maxEje: 100, etiquetaBase: 'menciones' });
  G.barras('car-cargos', multipleSobrePersonas({ ...cargos, etiquetas: cargos.etiquetas.map(corto) }), { horizontal: true, maxEje: 100, etiquetaBase: 'menciones' });
  G.barras('car-tiempo', tiempo, { horizontal: true, maxEje: 100, etiquetaBase: 'menciones' });
  G.barras('car-facilidad', conEtiquetasCortas(ind.facilidadTodos), { maxEje: 100, etiquetaBase: 'menciones', colores: ind.facilidadTodos.etiquetas.map(e => COLOR_FACILIDAD[e] || '#94a3b8') });
  G.barras('car-contacto', conEtiquetasCortas(contacto), { horizontal: true, maxEje: 100, etiquetaBase: 'menciones' });
}

const COLOR_FACILIDAD = {
  'Muy difícil': '#e76f51', 'Difícil': '#f4a261', 'Ni fácil ni difícil': '#D1D5DB',
  'Fácil': '#07C8CC', 'Muy fácil': '#0a1b44', 'No he realizado ninguna gestión': '#94a3b8'
};

/** Tabla Bueno + Excelente de la carrera, con la diferencia frente al total de la encuesta. */
function tablaCompetenciasVsGeneral(competencias, general) {
  const filas = [...competencias].sort((a, b) => b.top2 - a.top2 || a.competencia.localeCompare(b.competencia));
  return tabla(
    [{ titulo: 'Competencia' }, { titulo: 'Bueno + Excelente', alinear: 'right' }, { titulo: 'N.°', alinear: 'right' }, { titulo: 'vs. general', alinear: 'right' }],
    filas.map(c => {
      const g = general.find(x => x.competencia === c.competencia);
      const d = g ? c.top2 - g.top2 : null;
      const clase = d === null || Math.round(d * 10) === 0 ? '' : (d > 0 ? 'emp-sube' : 'emp-baja');
      return [esc(c.competencia), `<strong>${fmtPct(c.top2)}</strong>`, `${fmtNum(c.top2n)} de ${fmtNum(c.total)}`, `<span class="${clase}">${fmtDiferencia(d)}</span>`];
    })
  );
}
