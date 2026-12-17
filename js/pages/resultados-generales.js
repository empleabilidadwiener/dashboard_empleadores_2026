// js/pages/resultados-generales.js — Resultados de todas las preguntas (P1 a P13) con la base completa.
import {
  encabezado, panelGrafico, panelDona, panelHtml, tabla, tablaDistribucion, tablaTop2Competencias, filasCompetencias,
  indicadores, conEtiquetasCortas, corto, seccion, nota, esc, fmtPct, fmtNum, textoOtrasCarreras
} from './_comun.js';

/** Agrupa categorías con menos de `minimo` casos en "Otros" (solo para presentar). */
export function agruparMenores(dist, minimo, nombre = 'Otros') {
  const { Calc } = window;
  const mantener = [];
  const agrupadas = [];
  dist.etiquetas.forEach((e, i) => (dist.conteos[i] < minimo ? agrupadas : mantener).push(i));
  if (agrupadas.length < 2) return { dist, agrupadas: [] };
  const etiquetas = [...mantener.map(i => dist.etiquetas[i]), nombre];
  const conteos = [...mantener.map(i => dist.conteos[i]), agrupadas.reduce((a, i) => a + dist.conteos[i], 0)];
  // Los % salen del detalle ya redondeado ("Otros" = suma de sus filas), así el gráfico y la
  // tabla de detalle muestran el mismo número para cada categoría y todo sigue sumando 100.
  const porcentajes = [...mantener.map(i => dist.porcentajes[i]), Math.round(agrupadas.reduce((a, i) => a + dist.porcentajes[i], 0) * 10) / 10];
  return {
    dist: { etiquetas, conteos, porcentajes, total: dist.total },
    agrupadas: agrupadas.map(i => `${dist.etiquetas[i]} (${dist.conteos[i]})`)
  };
}

/** Distribución múltiple → objeto apto para Graficos.barras con % sobre personas. */
export const multipleSobrePersonas = (m) => ({ etiquetas: m.etiquetas, porcentajes: m.pctPersonas, conteos: m.conteos, total: m.personas });

export function loadResultadosGeneralesPage(container, registros) {
  const { Calc, DataLoader: DL, Graficos: G } = window;
  const E = DL.ESCALAS;
  const n = registros.length;
  const ind = indicadores(registros);

  const sector = Calc.distribucion(registros, r => r.sector, []);
  const nivel = Calc.distribucion(registros, r => r.nivel, E.nivel);
  const carreras = Calc.distribucionMultiple(registros, r => r.carreras, DL.CARRERAS.map(c => c.nombre));
  // Cargos en orden jerárquico (de practicante a gerente), con Otro y No recuerda al final
  const cargos = Calc.distribucionMultiple(registros, r => r.cargos, [...DL.CARGOS, DL.CARGO_OTRO, DL.NO_RECUERDA], { ordenarPorConteo: false });
  // Todos los rangos de la escala (con 0 si nadie lo marcó); "Más de 1 año" solo si aparece en la base
  const tiempo = Calc.distribucion(registros, r => r.tiempo, E.tiempo.filter(t => t !== 'Más de 1 año'));
  const relacionBase = Calc.distribucion(registros, r => r.relacion, []);
  const relacion = agruparMenores(relacionBase, 3);
  const fortalezas = Calc.distribucionMultiple(registros, r => r.fortalezas);
  const mejoras = Calc.distribucionMultiple(registros, r => r.mejoras);
  const dificultades = Calc.distribucionMultiple(registros, r => r.dificultades);
  const contacto = Calc.distribucion(registros, r => r.contacto, E.contacto);
  const motivosNo = registros.filter(r => r.motivoNo && r.recontratacion !== 'Sí');
  const cargosOtro = [...new Set(registros.map(r => r.cargoOtroTexto).filter(Boolean))];

  const alto = (k) => Math.max(160, k * 32 + 30);

  container.innerHTML = `
    <div class="resumen-ejecutivo-wrapper">
      ${encabezado('Resultados generales', `Todas las preguntas de la encuesta &nbsp;|&nbsp; Base: ${fmtNum(n)} empleadores`)}

      ${seccion('1. Perfil del empleador y de los practicantes evaluados')}
      <div class="exec-charts-bottom exec-charts-bottom-2col">
        ${panelGrafico('rg-sector', 'Sector económico de la empresa', `Base: ${fmtNum(sector.total)} empleadores`, alto(sector.etiquetas.length))}
        ${panelDona('rg-nivel', 'P1. Nivel académico de los practicantes o profesionales Wiener con los que trabajó', `Base: ${fmtNum(nivel.total)} empleadores`)}
      </div>
      <div class="exec-panel" style="margin-bottom:18px;">
        <div class="exec-panel-title">P2. Carreras de los estudiantes o egresados con los que trabajó</div>
        <p class="exec-section-desc" style="margin:-8px 0 12px 0;">Respuesta múltiple. % sobre ${fmtNum(carreras.personas)} empleadores (no suma 100%). ${fmtNum(carreras.menciones)} menciones en total; el detalle por menciones está en la Ficha técnica.</p>
        <div class="exec-chart-canvas-wrap" style="height:${alto(carreras.etiquetas.length)}px;"><canvas id="rg-carreras"></canvas></div>
        ${textoOtrasCarreras(registros)}
      </div>
      <div class="exec-charts-bottom exec-charts-bottom-2col">
        ${panelGrafico('rg-cargos', 'P3. Cargos que ocuparon', `De practicante a gerente. Respuesta múltiple: % sobre ${fmtNum(cargos.personas)} empleadores (no suma 100%) · ${fmtNum(cargos.menciones)} menciones`, alto(cargos.etiquetas.length),
          cargosOtro.length ? nota(`"Otro" incluye respuestas como: ${esc(cargosOtro.slice(0, 12).join(', '))}${cargosOtro.length > 12 ? '…' : ''}.`) : '')}
        ${panelGrafico('rg-tiempo', 'P4. Tiempo que trabajaron en la empresa', `Base: ${fmtNum(tiempo.total)} empleadores`, alto(tiempo.etiquetas.length),
          tiempo.etiquetas.includes('Más de 1 año') ? nota('"Más de 1 año" no es una opción del cuestionario (se cruza con otras opciones); se muestra tal como está en la base.', 'aviso') : '')}
      </div>
      <div class="exec-charts-bottom exec-charts-bottom-2col">
        ${panelGrafico('rg-relacion', 'P5. Relación del informante con el practicante o profesional', `Base: ${fmtNum(relacion.dist.total)} empleadores`, alto(relacion.dist.etiquetas.length),
          relacion.agrupadas.length ? nota(`"Otros" agrupa respuestas con menos de 3 casos: ${esc(relacion.agrupadas.join(', '))}.`) : '')}
        ${panelHtml('Detalle de la relación con el informante', tablaDistribucion(relacionBase, 'Relación'))}
      </div>

      ${seccion('2. Desempeño: competencias (P6)', 'Calificación de cada competencia en una escala de Muy bajo a Excelente. Cada barra suma 100%.')}
      <div class="exec-charts-middle">
        ${panelGrafico('rg-competencias', 'Calificación por competencia', `Base: ${fmtNum(n)} empleadores por competencia. Ordenadas por "Bueno + Excelente".`, 520)}
        ${panelHtml('Competencias: Bueno + Excelente', tablaTop2Competencias(ind.competencias))}
      </div>

      ${seccion('3. Satisfacción y comparación')}
      <div class="exec-charts-bottom exec-charts-bottom-2col">
        ${panelGrafico('rg-satisfaccion', 'P7. Satisfacción general con el desempeño', `Base: ${fmtNum(ind.satisfaccion.total)} · Satisfecho + Muy satisfecho: ${fmtPct(ind.satisfaccionTop2.pct)}`, 240)}
        ${panelGrafico('rg-comparacion', 'P8. Desempeño frente a otros practicantes o profesionales', `Base: ${fmtNum(ind.comparacion.total)} · Cumple + Supera: ${fmtPct(ind.comparacionTop2.pct)}`, 240)}
      </div>

      ${seccion('4. Fortalezas y oportunidades de mejora (P9 y P10)', 'Respuestas abiertas agrupadas en categorías; cada empleador puede tener hasta 2 categorías. % sobre las personas que respondieron.')}
      <div class="exec-charts-bottom exec-charts-bottom-2col">
        ${panelGrafico('rg-fortalezas', 'P9. Principales fortalezas', `${fmtNum(fortalezas.personas)} empleadores · ${fmtNum(fortalezas.menciones)} menciones`, alto(fortalezas.etiquetas.length))}
        ${panelGrafico('rg-mejoras', 'P10. Oportunidades de mejora', `${fmtNum(mejoras.personas)} empleadores · ${fmtNum(mejoras.menciones)} menciones`, alto(mejoras.etiquetas.length))}
      </div>

      ${seccion('5. Recontratación (P11)')}
      <div class="exec-charts-bottom exec-charts-bottom-2col">
        ${panelGrafico('rg-recontratacion', 'P11. ¿Volvería a contratar talento Wiener?', `Base: ${fmtNum(ind.recontratacion.total)} empleadores`, 220)}
        ${panelHtml('P11.1. ¿Por qué no volvería a contratar?', motivosNo.length
          ? tabla([{ titulo: 'Respuesta P11' }, { titulo: 'Motivo indicado' }], motivosNo.map(r => [esc(r.recontratacion), esc(r.motivoNo)]))
          : '<p class="exec-section-desc">Ningún empleador indicó motivos.</p>',
          `${fmtNum(motivosNo.length)} empleadores explicaron su respuesta (texto tal como se registró).`)}
      </div>

      ${seccion('6. Interacción con la Universidad (P12 y P13)')}
      <div class="exec-charts-bottom exec-charts-bottom-2col">
        ${panelGrafico('rg-facilidad', 'P12. Facilidad para interactuar con la Universidad', `Base: ${fmtNum(ind.facilidadTodos.total)} empleadores. Entre los ${fmtNum(ind.facilidad.total)} que realizaron alguna gestión, ${fmtPct(ind.facilidadTop2.pct)} lo encontró fácil o muy fácil.`, 260)}
        ${panelGrafico('rg-dificultades', 'P12.1. Motivos de la dificultad', `Respuesta múltiple de quienes marcaron Difícil o Muy difícil: ${fmtNum(dificultades.personas)} empleadores · ${fmtNum(dificultades.menciones)} menciones. % sobre personas.`, alto(dificultades.etiquetas.length))}
      </div>
      <div class="exec-charts-bottom exec-charts-bottom-2col">
        ${panelGrafico('rg-contacto', 'P13. ¿Le gustaría mantener contacto con la Universidad?', `Base: ${fmtNum(contacto.total)} empleadores`, alto(contacto.etiquetas.length))}
        ${panelHtml('Tabla P13', tablaDistribucion(conEtiquetasCortas(contacto)))}
      </div>
      ${nota('Pasa el cursor sobre cualquier barra para ver cuántos empleadores representa. En las preguntas de respuesta múltiple los porcentajes se calculan sobre las personas que respondieron, por eso no suman 100%.')}
    </div>`;

  const H = { horizontal: true };
  G.barras('rg-sector', sector, H);
  G.dona('rg-nivel', nivel, { idLeyenda: 'rg-nivel-leyenda' });
  G.barras('rg-carreras', multipleSobrePersonas({ ...carreras, etiquetas: carreras.etiquetas.map(corto) }), H);
  G.barras('rg-cargos', multipleSobrePersonas({ ...cargos, etiquetas: cargos.etiquetas.map(corto) }), H);
  G.barras('rg-tiempo', tiempo, H);
  G.barras('rg-relacion', relacion.dist, H);
  G.apiladas100('rg-competencias', filasCompetencias(ind.competencias), E.competencia, {
    etiquetaBase: 'menciones',
    bloqueDerecha: { titulo: ['Bueno +', 'Excelente'], subtitulo: '(Total positivos)' }
  });
  G.barras('rg-satisfaccion', ind.satisfaccion, { colores: G.PALETA_ESCALA_5 });
  G.barras('rg-comparacion', conEtiquetasCortas(ind.comparacion), { colores: G.PALETA_ESCALA_4 });
  G.barras('rg-fortalezas', multipleSobrePersonas(fortalezas), H);
  G.barras('rg-mejoras', multipleSobrePersonas(mejoras), { ...H, color: G.COLORES.navy });
  G.barras('rg-recontratacion', ind.recontratacion, { colores: [G.COLORES.turquesa, G.COLORES.gris, G.COLORES.rojo], maxEje: 100 });
  G.barras('rg-facilidad', conEtiquetasCortas(ind.facilidadTodos), { colores: ['#e76f51', '#f4a261', '#D1D5DB', '#07C8CC', '#0a1b44', '#94a3b8'] });
  G.barras('rg-dificultades', multipleSobrePersonas(dificultades), { ...H, color: G.COLORES.dorado, maxEje: 100 });
  G.barras('rg-contacto', conEtiquetasCortas(contacto), H);
}
