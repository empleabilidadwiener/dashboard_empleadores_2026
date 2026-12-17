// js/pages/cualitativo.js — Fortalezas, oportunidades de mejora y motivos de dificultad, con las
// respuestas textuales de cada categoría (sin nombre de empresa ni del informante).
import { encabezado, panelGrafico, panelHtml, seccion, nota, tabla, esc, fmtNum } from './_comun.js';
import { multipleSobrePersonas } from './resultados-generales.js';

function tablaTextos(registros, campoTxt, campoCat) {
  const filas = registros.filter(r => r[campoTxt]);
  return `<p class="exec-section-desc" style="margin:-4px 0 10px 0;">${fmtNum(filas.length)} respuestas</p>` +
    tabla(
      [{ titulo: 'Respuesta del empleador' }, { titulo: 'Categorías' }, { titulo: 'Sector' }],
      filas.map(r => [esc(r[campoTxt]), esc(r[campoCat].join(' · ')), esc(r.sector)])
    );
}

export function loadCualitativoPage(container, registros) {
  const { Calc, DataLoader: DL, Graficos: G } = window;
  const fortalezas = Calc.distribucionMultiple(registros, r => r.fortalezas);
  const mejoras = Calc.distribucionMultiple(registros, r => r.mejoras);

  // Contraste con la hoja "Categorías" de la base (si existe): mismos totales por categoría.
  const hoja = DL.categoriasHoja;
  const difiere = [];
  if (hoja) {
    [['fortalezas', fortalezas], ['mejoras', mejoras]].forEach(([k, d]) => {
      (hoja[k]?.items || []).forEach(it => {
        const i = d.etiquetas.indexOf(it.categoria);
        const calc = i >= 0 ? d.conteos[i] : 0;
        if (calc !== it.menciones) difiere.push(`${it.categoria}: hoja ${it.menciones}, base ${calc}`);
      });
      if (hoja[k]?.total != null && hoja[k].total !== d.menciones) difiere.push(`Total ${k}: hoja ${hoja[k].total}, base ${d.menciones}`);
    });
  }

  container.innerHTML = `
    <div class="resumen-ejecutivo-wrapper">
      ${encabezado('Fortalezas y oportunidades de mejora', 'Respuestas abiertas (P9 y P10) agrupadas en categorías')}
      <div class="exec-charts-bottom exec-charts-bottom-2col">
        ${panelGrafico('cu-fortalezas', 'P9. Fortalezas', `${fmtNum(fortalezas.personas)} empleadores · ${fmtNum(fortalezas.menciones)} menciones · % sobre empleadores`, Math.max(200, fortalezas.etiquetas.length * 32 + 30))}
        ${panelGrafico('cu-mejoras', 'P10. Oportunidades de mejora', `${fmtNum(mejoras.personas)} empleadores · ${fmtNum(mejoras.menciones)} menciones · % sobre empleadores`, Math.max(200, mejoras.etiquetas.length * 32 + 30))}
      </div>
      ${hoja ? (difiere.length
        ? nota('Las categorías calculadas desde la base no coinciden con la hoja "Categorías": ' + esc(difiere.join('; ')), 'aviso')
        : nota('Los conteos por categoría coinciden con la hoja "Categorías" de la base.')) : ''}

      ${seccion('Respuestas textuales', 'Respuestas abiertas registradas en P9 (Fortalezas) y P10 (Oportunidades de mejora).')}
      <div style="display:flex;flex-direction:column;gap:18px;margin-bottom:22px;">
        ${panelHtml('P9. Fortalezas', tablaTextos(registros, 'fortalezaTexto', 'fortalezas'))}
        ${panelHtml('P10. Oportunidades de mejora', tablaTextos(registros, 'mejoraTexto', 'mejoras'))}
      </div>
    </div>`;

  G.barras('cu-fortalezas', multipleSobrePersonas(fortalezas), { horizontal: true });
  G.barras('cu-mejoras', multipleSobrePersonas(mejoras), { horizontal: true, color: G.COLORES.navy });
}
