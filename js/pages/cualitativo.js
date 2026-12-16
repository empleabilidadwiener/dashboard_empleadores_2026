// js/pages/cualitativo.js — Fortalezas, oportunidades de mejora y motivos de dificultad, con las
// respuestas textuales de cada categoría (sin nombre de empresa ni del informante).
import { encabezado, panelGrafico, seccion, nota, tabla, esc, fmtPct, fmtNum } from './_comun.js';
import { multipleSobrePersonas } from './resultados-generales.js';

let estado = { pregunta: 'fortalezas', categoria: 'Todas', carrera: 'Todas' };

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

  const carrerasMencionadas = DL.CARRERAS.map(c => c.nombre).filter(c => registros.some(r => r.carreras.includes(c)));

  container.innerHTML = `
    <div class="resumen-ejecutivo-wrapper">
      ${encabezado('Fortalezas y oportunidades de mejora', 'Respuestas abiertas (P9 y P10) agrupadas en categorías')}
      <div class="exec-charts-bottom exec-charts-bottom-2col">
        ${panelGrafico('cu-fortalezas', 'P9. Fortalezas', `${fmtNum(fortalezas.personas)} empleadores · ${fmtNum(fortalezas.menciones)} menciones · % sobre empleadores`, Math.max(200, fortalezas.etiquetas.length * 26 + 30))}
        ${panelGrafico('cu-mejoras', 'P10. Oportunidades de mejora', `${fmtNum(mejoras.personas)} empleadores · ${fmtNum(mejoras.menciones)} menciones · % sobre empleadores`, Math.max(200, mejoras.etiquetas.length * 26 + 30))}
      </div>
      ${hoja ? (difiere.length
        ? nota('Las categorías calculadas desde la base no coinciden con la hoja "Categorías": ' + esc(difiere.join('; ')), 'aviso')
        : nota('Los conteos por categoría coinciden con la hoja "Categorías" de la base.')) : ''}

      ${seccion('Respuestas textuales', 'Filtra por pregunta, categoría o carrera para leer lo que dijeron los empleadores.')}
      <div class="exec-panel" style="margin-bottom:22px;">
        <div class="emp-filtros">
          <label>Pregunta
            <select id="cu-pregunta">
              <option value="fortalezas">P9. Fortalezas</option>
              <option value="mejoras">P10. Oportunidades de mejora</option>
            </select>
          </label>
          <label>Categoría <select id="cu-categoria"></select></label>
          <label>Carrera
            <select id="cu-carrera">
              <option value="Todas">Todas</option>
              ${carrerasMencionadas.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}
            </select>
          </label>
        </div>
        <div id="cu-textos"></div>
      </div>
    </div>`;

  G.barras('cu-fortalezas', multipleSobrePersonas(fortalezas), { horizontal: true });
  G.barras('cu-mejoras', multipleSobrePersonas(mejoras), { horizontal: true, color: G.COLORES.navy });

  const selP = document.getElementById('cu-pregunta');
  const selC = document.getElementById('cu-categoria');
  const selK = document.getElementById('cu-carrera');
  selP.value = estado.pregunta;
  selK.value = estado.carrera;

  const llenarCategorias = () => {
    const d = estado.pregunta === 'fortalezas' ? fortalezas : mejoras;
    selC.innerHTML = `<option value="Todas">Todas</option>` + d.etiquetas.map(e => `<option value="${esc(e)}">${esc(e)}</option>`).join('');
    if (!d.etiquetas.includes(estado.categoria)) estado.categoria = 'Todas';
    selC.value = estado.categoria;
  };
  const pintar = () => {
    const campoCat = estado.pregunta === 'fortalezas' ? 'fortalezas' : 'mejoras';
    const campoTxt = estado.pregunta === 'fortalezas' ? 'fortalezaTexto' : 'mejoraTexto';
    const filas = registros
      .filter(r => r[campoTxt])
      .filter(r => estado.categoria === 'Todas' || r[campoCat].includes(estado.categoria))
      .filter(r => estado.carrera === 'Todas' || r.carreras.includes(estado.carrera));
    document.getElementById('cu-textos').innerHTML =
      `<p class="exec-section-desc" style="margin-bottom:10px;">${fmtNum(filas.length)} respuestas</p>` +
      tabla([{ titulo: 'Respuesta del empleador' }, { titulo: 'Categorías' }, { titulo: 'Sector' }],
        filas.map(r => [esc(r[campoTxt]), esc(r[campoCat].join(' · ')), esc(r.sector)]));
  };
  selP.addEventListener('change', () => { estado.pregunta = selP.value; llenarCategorias(); pintar(); });
  selC.addEventListener('change', () => { estado.categoria = selC.value; pintar(); });
  selK.addEventListener('change', () => { estado.carrera = selK.value; pintar(); });
  llenarCategorias();
  pintar();
}
