// js/pages/ficha-tecnica.js — Ficha técnica. Todo lo que se puede calcular desde la base se calcula;
// el universo y las fechas de cada canal vienen de js/ficha.js.
import { encabezado, kpi, panelHtml, panelGrafico, panelDona, tabla, esc, fmtPct, fmtNum, nota, seccion } from './_comun.js';
import { FICHA } from '../ficha.js';

export function loadFichaTecnicaPage(container, registros) {
  const { Calc, DataLoader: DL, Graficos: G } = window;
  const n = registros.length;
  const tasa = Calc.pct(n, FICHA.universo);
  const margen = Calc.margenError(n, FICHA.universo);
  const canal = Calc.distribucion(registros, r => r.canal, DL.ESCALAS.canal);
  const nivel = Calc.distribucion(registros, r => r.nivel, DL.ESCALAS.nivel);
  const semanas = Calc.respuestasPorSemana(registros);
  const fechas = registros.map(r => r.fecha).filter(f => f instanceof Date && !isNaN(f));
  const fMin = fechas.length ? new Date(Math.min(...fechas)) : null;
  const fMax = fechas.length ? new Date(Math.max(...fechas)) : null;
  const fmtFecha = (d) => d ? d.toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Lima' }) : '—';

  // Menciones de carrera (P2)
  const ordenCarreras = [...DL.CARRERAS.map(c => c.nombre), DL.OTRAS_CARRERAS, DL.NO_RECUERDA];
  const carreras = Calc.distribucionMultiple(registros, r => r.carreras, ordenCarreras, { incluirVacias: true });
  const cantidad = Calc.distribucionCantidad(registros, r => r.carreras);

  // Preguntas de respuesta múltiple
  const multiples = [
    { p: 'P2', texto: 'Carreras de los estudiantes o egresados', d: carreras },
    { p: 'P3', texto: 'Cargos que ocuparon', d: Calc.distribucionMultiple(registros, r => r.cargos) },
    { p: 'P9', texto: 'Fortalezas (categorías)', d: Calc.distribucionMultiple(registros, r => r.fortalezas) },
    { p: 'P10', texto: 'Oportunidades de mejora (categorías)', d: Calc.distribucionMultiple(registros, r => r.mejoras) },
    { p: 'P12.1', texto: 'Motivos de dificultad al interactuar', d: Calc.distribucionMultiple(registros, r => r.dificultades) }
  ];

  const filasCarreras = carreras.etiquetas.map((e, i) => {
    const fac = DL.getFacultadForCarrera(e) || '—';
    const otras = e === DL.OTRAS_CARRERAS
      ? ` <span class="emp-muted">(${esc([...new Set(registros.flatMap(r => r.otrasCarrerasTexto))].join(', '))})</span>` : '';
    return [esc(e) + otras, esc(fac), fmtNum(carreras.conteos[i]), fmtPct(carreras.pctMenciones[i]), fmtPct(carreras.pctPersonas[i])];
  });

  container.innerHTML = `
    <div class="resumen-ejecutivo-wrapper">
      ${encabezado('Ficha técnica', 'Encuesta a Empleadores 2026 &nbsp;|&nbsp; ' + FICHA.periodo)}

      <div class="exec-kpis-container">
        ${kpi('Universo', fmtNum(FICHA.universo), FICHA.universoDescripcion)}
        ${kpi('Encuestas válidas', fmtNum(n), 'Empleadores que completaron la encuesta', 'kpi-tint-wiener')}
        ${kpi('Tasa de respuesta', fmtPct(tasa), `${fmtNum(n)} de ${fmtNum(FICHA.universo)} empleadores`, 'kpi-tint-wiener')}
        ${kpi('Margen de error', '±' + fmtNum(margen, 1) + '%', `Nivel de confianza ${FICHA.nivelConfianza}%, p = q = 0,5, con corrección por población finita (referencial)`)}
        ${kpi('Carreras por empleador', fmtNum(carreras.promedioPorPersona, 2), `${fmtNum(carreras.menciones)} menciones de carrera en ${fmtNum(carreras.personas)} empleadores`)}
        ${kpi('Periodo de campo', FICHA.periodo, `Respuestas registradas del ${fmtFecha(fMin)} al ${fmtFecha(fMax)}`)}
      </div>

      <div class="exec-charts-middle">
        ${panelHtml('Canales de aplicación', tabla(
          [{ titulo: 'Canal' }, { titulo: 'Fechas' }, { titulo: 'Encuestas', alinear: 'right' }, { titulo: '%', alinear: 'right' }],
          canal.etiquetas.map((c, i) => {
            const def = FICHA.canales.find(x => x.canal === c);
            return [esc(def ? def.nombre : c), esc(def ? def.fechas : '—'), fmtNum(canal.conteos[i]), fmtPct(canal.porcentajes[i])];
          }),
          ['<strong>Total</strong>', '', `<strong>${fmtNum(canal.total)}</strong>`, `<strong>${fmtPct(100)}</strong>`]
        ))}
        ${panelHtml('Indicadores evaluados', `<ul class="emp-lista">${FICHA.indicadores.map(i => `<li>${esc(i)}</li>`).join('')}</ul>
          ${nota(`Cálculo del margen de error: ${fmtNum(1.96, 2)} × √(0,25 / ${n}) × √((${fmtNum(FICHA.universo)} − ${n}) / (${fmtNum(FICHA.universo)} − 1)) = ±${fmtNum(margen, 2)}%. Es referencial porque la muestra no es probabilística.`)}`)}
      </div>

      <div class="exec-charts-bottom exec-charts-bottom-2col">
        ${panelDona('ft-canal', 'Encuestas por canal de aplicación', `Base: ${fmtNum(canal.total)} encuestas`)}
        ${panelGrafico('ft-semanas', 'Encuestas recibidas por semana', `Según la marca temporal de cada respuesta · ${fmtNum(semanas.total)} encuestas${semanas.sinFecha ? ` (${fmtNum(semanas.sinFecha)} sin fecha)` : ''}`, 240)}
      </div>

      <div class="exec-charts-bottom exec-charts-bottom-2col">
        ${panelHtml('Nivel académico evaluado (P1)', tabla(
          [{ titulo: 'Con quiénes trabajó' }, { titulo: 'Empleadores', alinear: 'right' }, { titulo: '%', alinear: 'right' }],
          nivel.etiquetas.map((e, i) => [esc(e), fmtNum(nivel.conteos[i]), fmtPct(nivel.porcentajes[i])]),
          ['<strong>Total</strong>', `<strong>${fmtNum(nivel.total)}</strong>`, `<strong>${fmtPct(100)}</strong>`]
        ))}
        ${panelHtml('Número de carreras mencionadas por empleador', tabla(
          [{ titulo: 'Carreras mencionadas' }, { titulo: 'Empleadores', alinear: 'right' }, { titulo: 'Menciones', alinear: 'right' }],
          cantidad.map(c => [`${c.cantidad} carrera${c.cantidad === 1 ? '' : 's'}`, fmtNum(c.personas), fmtNum(c.menciones)]),
          ['<strong>Total</strong>', `<strong>${fmtNum(cantidad.reduce((a, c) => a + c.personas, 0))}</strong>`, `<strong>${fmtNum(cantidad.reduce((a, c) => a + c.menciones, 0))}</strong>`]
        ))}
      </div>

      ${seccion('Menciones por carrera (P2)', 'Un empleador puede haber trabajado con estudiantes o egresados de varias carreras. "% menciones" se calcula sobre el total de menciones (suma 100%). "% empleadores" se calcula sobre los empleadores encuestados (no suma 100%).')}
      <div class="exec-panel" style="margin-bottom:22px;">
        ${tabla(
          [{ titulo: 'Carrera' }, { titulo: 'Facultad' }, { titulo: 'Menciones', alinear: 'right' }, { titulo: '% menciones', alinear: 'right' }, { titulo: '% empleadores', alinear: 'right' }],
          filasCarreras,
          ['<strong>Total</strong>', '', `<strong>${fmtNum(carreras.menciones)}</strong>`, `<strong>${fmtPct(carreras.pctMenciones.reduce((a, b) => a + b, 0))}</strong>`, '']
        )}
      </div>

      ${seccion('Preguntas de respuesta múltiple', 'En estas preguntas un empleador puede aportar más de una respuesta, por eso las menciones superan al número de personas que respondió.')}
      <div class="exec-panel" style="margin-bottom:22px;">
        ${tabla(
          [{ titulo: 'Pregunta' }, { titulo: 'Tema' }, { titulo: 'Personas que respondieron', alinear: 'right' }, { titulo: 'Menciones', alinear: 'right' }, { titulo: 'Promedio por persona', alinear: 'right' }],
          multiples.map(m => [m.p, esc(m.texto), fmtNum(m.d.personas), fmtNum(m.d.menciones), fmtNum(m.d.promedioPorPersona, 2)])
        )}
      </div>
      ${nota('Para proteger los datos personales, la base publicada en esta dashboard no incluye el nombre ni el teléfono de los informantes.')}
    </div>`;

  const nombreCanal = (c) => (FICHA.canales.find(x => x.canal === c) || {}).nombre || c;
  G.dona('ft-canal', { ...canal, etiquetas: canal.etiquetas.map(nombreCanal) }, { idLeyenda: 'ft-canal-leyenda', etiquetaBase: 'encuestas' });
  const fmtSemana = (iso) => {
    const [a, m, d] = iso.split('-').map(Number);
    return 'Sem. ' + new Date(Date.UTC(a, m - 1, d)).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  };
  G.barras('ft-semanas', { ...semanas, etiquetas: semanas.etiquetas.map(fmtSemana) }, { etiquetaBase: 'encuestas', color: G.COLORES.navy, ocultarCeros: true });
}
