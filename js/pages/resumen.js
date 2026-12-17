// js/pages/resumen.js — Resumen ejecutivo de la Encuesta a Empleadores 2026.
import { encabezado, kpi, panelGrafico, panelDona, panelHtml, tablaTop2Competencias, filasCompetencias, indicadores, conEtiquetasCortas, invertirEscala, fmtPct, fmtNum, nota, promedioCompetencias, fmtPromedio, textoOtrasCarreras } from './_comun.js';
import { FICHA } from '../ficha.js';

export function loadResumenPage(container, registros) {
  const { Calc, DataLoader: DL, Graficos: G } = window;
  const ind = indicadores(registros);
  const n = registros.length;
  const tasa = Calc.pct(n, FICHA.universo);
  const margen = Calc.margenError(n, FICHA.universo);

  const carreras = Calc.distribucionMultiple(registros, r => r.carreras, DL.CARRERAS.map(c => c.nombre));
  const facultades = Calc.distribucionMultiple(
    registros,
    r => [...new Set(r.carreras.map(c => DL.getFacultadForCarrera(c)).filter(Boolean))],
    DL.FACULTADES,
    { ordenarPorConteo: false }
  );

  container.innerHTML = `
    <div class="resumen-ejecutivo-wrapper">
      ${encabezado('Encuesta a Empleadores 2026', 'Percepción de los empleadores sobre el desempeño de estudiantes y egresados Wiener &nbsp;|&nbsp; Octubre – diciembre 2026')}

      <div class="exec-kpis-container">
        ${kpi('Empleadores encuestados', fmtNum(n), `${fmtPct(tasa)} de un universo de ${fmtNum(FICHA.universo)} empleadores · margen ±${fmtNum(margen, 1)}%`)}
        ${kpi('Satisfacción general', fmtPct(ind.satisfaccionTop2.pct), `${fmtNum(ind.satisfaccionTop2.n)} de ${fmtNum(ind.satisfaccionTop2.total)} están satisfechos o muy satisfechos con el desempeño`, 'kpi-tint-wiener')}
        ${kpi('Cumple o supera expectativas', fmtPct(ind.comparacionTop2.pct), `${fmtNum(ind.comparacionTop2.n)} de ${fmtNum(ind.comparacionTop2.total)} frente a otros practicantes o profesionales`, 'kpi-tint-wiener')}
        ${kpi('Volvería a contratar', fmtPct(ind.recontratacionSi.pct), `${fmtNum(ind.recontratacionSi.n)} de ${fmtNum(ind.recontratacionSi.total)} respondió que sí volvería a contratar talento Wiener`, 'kpi-tint-green')}
        ${kpi('Competencias bien valoradas', fmtPct(ind.competenciasGlobal.pct), `Calificaciones "Bueno" o "Excelente" en las ${DL.competencias.length} competencias evaluadas · puntaje promedio ${fmtPromedio(promedioCompetencias(registros))} de 5`, 'kpi-tint-wiener')}
        ${kpi('Facilidad de interacción', fmtPct(ind.facilidadTop2.pct), `${fmtNum(ind.facilidadTop2.n)} de ${fmtNum(ind.facilidadTop2.total)} empleadores que hicieron gestiones lo calificó fácil o muy fácil`)}
      </div>

      <div class="exec-charts-middle">
        ${panelGrafico('res-satisfaccion', 'Nivel de satisfacción con el desempeño laboral', `Base: ${fmtNum(ind.satisfaccion.total)} empleadores`, 240)}
        ${panelDona('res-comparacion', 'Desempeño frente a otros practicantes o profesionales', `Base: ${fmtNum(ind.comparacion.total)} empleadores`)}
      </div>

      <div class="exec-charts-middle">
        ${panelGrafico('res-competencias', 'Competencias valoradas como "Bueno" o "Excelente"', 'Porcentaje de empleadores que calificó cada competencia como Bueno o Excelente', 380)}
        ${panelHtml('Ranking de competencias', tablaTop2Competencias(ind.competencias))}
      </div>

      <div class="exec-charts-bottom">
        ${panelGrafico('res-recontratacion', '¿Volvería a contratar talento Wiener?', `Base: ${fmtNum(ind.recontratacion.total)} empleadores`, 200)}
        ${panelGrafico('res-facultad', 'Empleadores por facultad mencionada', `% sobre ${fmtNum(facultades.personas)} empleadores; un empleador puede mencionar más de una facultad`, 220)}
        ${panelGrafico('res-sector', 'Sector económico de la empresa', `Base: ${fmtNum(n)} empleadores`, 200)}
      </div>

      <div class="exec-panel" style="margin-bottom:22px;">
        <div class="exec-panel-title">Menciones por carrera</div>
        <p class="exec-section-desc" style="margin:-8px 0 12px 0;">Carreras de los estudiantes o egresados con los que trabajó cada empleador. ${fmtNum(carreras.menciones)} menciones de ${fmtNum(carreras.personas)} empleadores (promedio ${fmtNum(carreras.promedioPorPersona, 2)} por empleador). Se muestra el número de menciones y su % sobre el total.</p>
        <div class="exec-chart-canvas-wrap" style="height:${Math.max(340, carreras.etiquetas.length * 36 + 32)}px;"><canvas id="res-carreras"></canvas></div>
        ${textoOtrasCarreras(registros)}
      </div>
      ${nota('Los porcentajes se redondean a un decimal y cada distribución suma exactamente 100%. Pasa el cursor sobre un gráfico para ver el número de empleadores detrás de cada porcentaje.')}
    </div>`;

  G.barras('res-satisfaccion', ind.satisfaccion, { colores: G.PALETA_ESCALA_5 });
  G.dona('res-comparacion', invertirEscala(conEtiquetasCortas(ind.comparacion)), { colores: [...G.PALETA_ESCALA_4].reverse(), idLeyenda: 'res-comparacion-leyenda' });
  const top2 = [...ind.competencias].sort((a, b) => b.top2 - a.top2 || a.competencia.localeCompare(b.competencia));
  G.barras('res-competencias', {
    etiquetas: top2.map(c => c.competencia),
    porcentajes: top2.map(c => c.top2),
    conteos: top2.map(c => c.top2n),
    total: n
  }, { horizontal: true, maxEje: 100 });
  G.barras('res-recontratacion', ind.recontratacion, { colores: [G.COLORES.turquesa, G.COLORES.gris, G.COLORES.rojo], maxEje: 100 });
  G.barras('res-facultad', { etiquetas: facultades.etiquetas, porcentajes: facultades.pctPersonas, conteos: facultades.conteos, total: facultades.personas }, { horizontal: true, maxEje: 100 });
  const sector = Calc.distribucion(registros, r => r.sector, [], {});
  G.barras('res-sector', sector, { horizontal: true });
  G.barras('res-carreras', {
    etiquetas: carreras.etiquetas.map(e => e.replace('Tecnología Médica en', 'T. M.')),
    porcentajes: carreras.pctMenciones,
    conteos: carreras.conteos,
    total: carreras.menciones
  }, {
    horizontal: true,
    etiquetaBase: 'menciones',
    usarConteos: true,
    formatoEtiqueta: (_, i, d) => `${fmtNum(d.conteos[i])} (${fmtPct(d.porcentajes[i])})`,
    tamanoEtiqueta: 12.5,
    tamanoEje: 12.5,
    colorEje: '#1e293b',
    paddingDerecha: 108
  });
}
