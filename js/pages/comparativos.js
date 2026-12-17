// js/pages/comparativos.js — Indicadores adicionales y cruces entre preguntas:
// puntajes promedio, comparativo por facultad y carrera, mapa de calor de competencias y
// relaciones entre preguntas (nivel académico, tiempo, sector, satisfacción, recontratación, P12–P13).
//
// Todo sale de Calc (mismos redondeos que el resto de la dashboard): cada fila de un cruce suma 100%.
import {
  encabezado, kpi, panelGrafico, panelHtml, tabla, indicadores, seccion, nota, esc, fmtPct, fmtNum,
  corto, promedioCompetencias, promedioSatisfaccion, fmtPromedio, colorCalor
} from './_comun.js';

/** Grupos de comparación: cada facultad y, debajo, sus carreras con menciones. */
export function gruposComparativos(registros) {
  const { Calc, DataLoader: DL } = window;
  const grupos = [];
  DL.FACULTADES.forEach(fac => {
    const carrerasFac = DL.carrerasDeFacultad(fac);
    const subFac = Calc.filtrarPorCarreras(registros, carrerasFac);
    if (!subFac.length) return;
    grupos.push({ tipo: 'facultad', nombre: fac, registros: subFac });
    // Una facultad con una sola carrera del mismo nombre (Derecho y Ciencia Política) no repite la fila
    if (carrerasFac.length === 1 && carrerasFac[0] === fac) return;
    carrerasFac
      .map(c => ({ c, sub: Calc.filtrarPorCarreras(registros, [c]) }))
      .filter(x => x.sub.length > 0)
      .sort((a, b) => b.sub.length - a.sub.length || a.c.localeCompare(b.c))
      .forEach(({ c, sub }) => grupos.push({ tipo: 'carrera', nombre: c, facultad: fac, registros: sub }));
  });
  return grupos;
}

const totalFila = (filas, etiqueta) => (filas.find(f => f.etiqueta === etiqueta) || { total: 0 }).total;

/** Filas de un cruce con el tamaño de cada grupo en la etiqueta. */
const conN = (filas, etiqueta = (e) => e) => filas.map(f => ({ ...f, etiqueta: `${etiqueta(f.etiqueta)} (n=${f.total})` }));

export function loadComparativosPage(container, registros) {
  const { Calc, DataLoader: DL, Graficos: G } = window;
  const E = DL.ESCALAS;
  const n = registros.length;
  const ind = indicadores(registros);

  // --- KPI adicionales -------------------------------------------------------------------
  const satProm = promedioSatisfaccion(registros);
  const compProm = promedioCompetencias(registros);
  const ordenComp = [...ind.competencias].sort((a, b) => b.top2 - a.top2 || a.competencia.localeCompare(b.competencia));
  const mejor = ordenComp[0];
  const menor = ordenComp[ordenComp.length - 1];
  const contacto = Calc.distribucion(registros, r => r.contacto, E.contacto);
  const quiereContacto = Calc.topBox(contacto, [E.contacto[0]]);
  const yaContacto = Calc.topBox(contacto, [E.contacto[1]]);
  const sinGestion = Calc.topBox(ind.facilidadTodos, [DL.FACILIDAD_SIN_GESTION]);

  // --- Comparativo por facultad y carrera ------------------------------------------------
  const grupos = gruposComparativos(registros).map(g => {
    const i = indicadores(g.registros);
    return { ...g, n: g.registros.length, ind: i, compProm: promedioCompetencias(g.registros), satProm: promedioSatisfaccion(g.registros) };
  });
  const facultades = grupos.filter(g => g.tipo === 'facultad');

  // --- Mapa de calor: competencias × facultad -------------------------------------------
  const columnasCalor = [{ nombre: 'General', ind }, ...facultades.map(f => ({ nombre: f.nombre, ind: f.ind, n: f.n }))];
  const top2De = (i, comp) => i.competencias.find(c => c.competencia === comp);
  // La escala de color va del menor al mayor valor del cuadro (redondeados a la decena),
  // para usar todo el rango y no dejar celdas en blanco.
  const valoresCalor = ordenComp.flatMap(c => columnasCalor.map(col => top2De(col.ind, c.competencia).top2));
  const calorMin = Math.floor(Math.min(...valoresCalor) / 10) * 10;
  const calorMax = Math.max(calorMin + 10, Math.ceil(Math.max(...valoresCalor) / 10) * 10);
  const leyendaCalor = `<div class="emp-calor-leyenda"><span>${calorMin}%</span><span class="emp-calor-barra" style="background:linear-gradient(90deg, ${colorCalor(calorMin, calorMin, calorMax)}, ${colorCalor(calorMax, calorMin, calorMax)})"></span><span>${calorMax}%</span></div>`;
  const filasCalor = ordenComp.map(c => [
    esc(c.competencia),
    ...columnasCalor.map(col => {
      const v = top2De(col.ind, c.competencia);
      return `<span class="emp-calor" style="background:${colorCalor(v.top2, calorMin, calorMax)}" title="${fmtNum(v.top2n)} de ${fmtNum(v.total)}">${fmtPct(v.top2)}</span>`;
    })
  ]);

  // --- Competencias: puntaje y calificaciones Aceptable o menores ------------------------
  const detalleComp = ordenComp.map(c => {
    const prom = Calc.promedioEscala(registros.map(r => r.competencias[c.competencia]), E.competencia);
    const bajasN = c.total - c.top2n;
    return { ...c, prom, bajasN, bajas: Math.round((100 - c.top2) * 10) / 10 };
  });
  const porBajas = [...detalleComp].sort((a, b) => b.bajas - a.bajas || a.competencia.localeCompare(b.competencia));

  // --- Cruces -----------------------------------------------------------------------------
  const satPorNivel = Calc.cruce(registros, r => r.nivel, E.nivel, r => r.satisfaccion, E.satisfaccion, { grupo: DL.POSITIVOS.satisfaccion });
  const compPorNivel = Calc.cruce(registros, r => r.nivel, E.nivel, r => r.comparacion, E.comparacion, { grupo: DL.POSITIVOS.comparacion });
  // Grupos con menos de 5 empleadores: se juntan (o se dejan fuera si no se pueden juntar)
  // para que un solo caso no aparezca como 100%
  const MIN_GRUPO = 5;
  const satPorTiempoTodos = Calc.cruce(registros, r => r.tiempo, E.tiempo, r => r.satisfaccion, E.satisfaccion, { grupo: DL.POSITIVOS.satisfaccion });
  // "Más de 1 año" se cruza con los rangos 1-2, 3-5 y más de 5 años, así que no se puede juntar con ninguno
  const satPorTiempo = satPorTiempoTodos.filter(f => f.total >= MIN_GRUPO);
  const tiempoFuera = satPorTiempoTodos.filter(f => f.total < MIN_GRUPO);
  const conteoSector = Calc.distribucion(registros, r => r.sector, []);
  const sectoresPrincipales = conteoSector.etiquetas.filter((e, i) => conteoSector.conteos[i] >= MIN_GRUPO && e !== 'Otro' && e !== 'Sin dato');
  const sectoresAgrupados = conteoSector.etiquetas.filter(e => !sectoresPrincipales.includes(e));
  const grupoSector = (r) => (sectoresPrincipales.includes(r.sector) ? r.sector : 'Otros sectores');
  const satPorSector = Calc.cruce(registros, grupoSector, [...sectoresPrincipales, 'Otros sectores'], r => r.satisfaccion, E.satisfaccion, { grupo: DL.POSITIVOS.satisfaccion });
  // P5: relaciones con 5 casos o más por separado; el resto en "Otras relaciones"
  const conteoRelacion = Calc.distribucion(registros, r => r.relacion, []);
  const relacionesPrincipales = conteoRelacion.etiquetas.filter((e, i) => conteoRelacion.conteos[i] >= MIN_GRUPO && e !== 'Sin dato');
  const grupoRelacion = (r) => (relacionesPrincipales.includes(r.relacion) ? r.relacion : 'Otras relaciones');
  const satPorRelacion = Calc.cruce(registros, grupoRelacion, [...relacionesPrincipales, 'Otras relaciones'], r => r.satisfaccion, E.satisfaccion, { grupo: DL.POSITIVOS.satisfaccion });
  const recPorNivel = Calc.cruce(registros, r => r.nivel, E.nivel, r => r.recontratacion, E.recontratacion, { grupo: ['Sí'] });
  // Filas en el mismo orden que las escalas del resto de la dashboard (de negativo a positivo);
  // los niveles con menos de 5 empleadores se juntan con el vecino del mismo lado de la escala.
  const SAT_BAJA = 'Insatisfecho, muy insatisfecho o neutral';
  const grupoSat = (r) => (['Muy insatisfecho', 'Insatisfecho', 'Ni satisfecho ni insatisfecho'].includes(r.satisfaccion) ? SAT_BAJA : r.satisfaccion);
  const recPorSat = Calc.cruce(registros, grupoSat, [SAT_BAJA, 'Satisfecho', 'Muy satisfecho'], r => r.recontratacion, E.recontratacion, { incluirOtrasFilas: false, grupo: ['Sí'] });
  const FAC_BAJA = 'Difícil o muy difícil';
  const grupoFacilidad = (r) => (['Muy difícil', 'Difícil'].includes(r.facilidad) ? FAC_BAJA : r.facilidad);
  const ordenFacilidad = [FAC_BAJA, 'Ni fácil ni difícil', 'Fácil', 'Muy fácil', DL.FACILIDAD_SIN_GESTION];
  const contactoPorFacilidad = Calc.cruce(registros, grupoFacilidad, ordenFacilidad, r => r.contacto, E.contacto, { incluirOtrasFilas: false });
  const recPorFacultad = Calc.cruce(
    registros,
    r => [...new Set(r.carreras.map(c => DL.getFacultadForCarrera(c)).filter(Boolean))],
    DL.FACULTADES, r => r.recontratacion, E.recontratacion, { incluirOtrasFilas: false, grupo: ['Sí'] }
  );

  const alto = (k) => Math.max(170, k * 34 + 70);
  const facultadesHorizontal = window.innerWidth < 700;
  const ref = (g) => (g.n < Calc.N_MINIMO_REFERENCIAL ? ' <span class="emp-muted" title="Menos de 10 empleadores: resultado referencial">*</span>' : '');

  container.innerHTML = `
    <div class="resumen-ejecutivo-wrapper">
      ${encabezado('Comparativos y cruces', `Indicadores adicionales y relación entre preguntas &nbsp;|&nbsp; Base: ${fmtNum(n)} empleadores`)}

      <div class="exec-kpis-container">
        ${kpi('Satisfacción promedio', `${fmtPromedio(satProm)} <small>de 5</small>`, `Promedio de la P7 en escala de 1 (Muy insatisfecho) a 5 (Muy satisfecho) · ${fmtNum(satProm.n)} empleadores`, 'kpi-tint-wiener')}
        ${kpi('Puntaje de competencias', `${fmtPromedio(compProm)} <small>de 5</small>`, `Promedio de las ${fmtNum(compProm.n)} calificaciones de la P6, de 1 (Muy bajo) a 5 (Excelente)`, 'kpi-tint-wiener')}
        ${kpi('Competencia mejor valorada', fmtPct(mejor.top2), `${esc(mejor.competencia)}: ${fmtNum(mejor.top2n)} de ${fmtNum(mejor.total)} la calificaron Bueno o Excelente`, 'kpi-tint-green')}
        ${kpi('Competencia con más por mejorar', fmtPct(menor.top2), `${esc(menor.competencia)}: la de menor porcentaje de Bueno o Excelente (${fmtNum(menor.top2n)} de ${fmtNum(menor.total)})`)}
        ${kpi('Quieren recibir información', fmtPct(quiereContacto.pct), `${fmtNum(quiereContacto.n)} de ${fmtNum(quiereContacto.total)} quieren que la Universidad los contacte; ${fmtPct(yaContacto.pct)} ya mantiene contacto`)}
        ${kpi('Sin gestiones con la Universidad', fmtPct(sinGestion.pct), `${fmtNum(sinGestion.n)} de ${fmtNum(sinGestion.total)} no ha realizado ninguna gestión con la Universidad (P12)`)}
      </div>

      ${seccion('1. Comparativo por facultad y carrera', 'Base: empleadores que mencionaron la carrera o alguna carrera de la facultad. Un empleador que mencionó varias carreras cuenta en cada una.')}
      <div class="exec-panel" style="margin-bottom:18px;">
        <div class="exec-panel-title">Indicadores principales por facultad</div>
        <div class="exec-chart-canvas-wrap" style="height:${facultadesHorizontal ? 380 : 300}px;"><canvas id="cmp-facultades" role="img" aria-label="Indicadores principales por facultad"></canvas></div>
      </div>
      <div class="exec-panel" style="margin-bottom:18px;">
        <div class="exec-panel-title">Tabla comparativa</div>
        <p class="exec-section-desc" style="margin:-8px 0 12px 0;">% de empleadores en cada indicador. Puntaje: promedio de 1 a 5. * Menos de ${Calc.N_MINIMO_REFERENCIAL} empleadores: resultado referencial.</p>
        ${tabla(
          [{ titulo: 'Facultad / carrera' }, { titulo: 'Empleadores', alinear: 'right' }, { titulo: 'Satisfechos', alinear: 'right' }, { titulo: 'Cumple o supera', alinear: 'right' }, { titulo: 'Volvería a contratar', alinear: 'right' }, { titulo: 'Competencias Bueno + Excelente', alinear: 'right' }, { titulo: 'Puntaje de competencias', alinear: 'right' }],
          [
            [`<strong>Total general</strong>`, `<strong>${fmtNum(n)}</strong>`, `<strong>${fmtPct(ind.satisfaccionTop2.pct)}</strong>`, `<strong>${fmtPct(ind.comparacionTop2.pct)}</strong>`, `<strong>${fmtPct(ind.recontratacionSi.pct)}</strong>`, `<strong>${fmtPct(ind.competenciasGlobal.pct)}</strong>`, `<strong>${fmtPromedio(compProm)}</strong>`],
            ...grupos.map(g => {
              const nombre = g.tipo === 'facultad' ? `<strong>${esc(g.nombre)}</strong>` : `<span class="emp-sangria">${esc(corto(g.nombre))}</span>`;
              const v = (x) => (g.tipo === 'facultad' ? `<strong>${x}</strong>` : x);
              return [nombre + ref(g), v(fmtNum(g.n)), v(fmtPct(g.ind.satisfaccionTop2.pct)), v(fmtPct(g.ind.comparacionTop2.pct)), v(fmtPct(g.ind.recontratacionSi.pct)), v(fmtPct(g.ind.competenciasGlobal.pct)), v(fmtPromedio(g.compProm))];
            })
          ]
        )}
      </div>
      <div class="exec-charts-bottom exec-charts-bottom-2col">
        ${panelGrafico('cmp-rec-facultad', '¿Volvería a contratar? por facultad', 'Cada barra suma 100%', alto(recPorFacultad.length))}
        ${panelHtml('Competencias por facultad (Bueno + Excelente)', tabla(
          [{ titulo: 'Competencia' }, ...columnasCalor.map(c => ({ titulo: c.nombre === 'General' ? 'General' : esc(c.nombre), alinear: 'center' }))],
          filasCalor
        ) + leyendaCalor, 'Más intenso = mayor porcentaje de Bueno o Excelente. Pasa el cursor sobre una celda para ver el número de empleadores.')}
      </div>

      ${seccion('2. Detalle de las competencias (P6)', 'Puntaje promedio de 1 (Muy bajo) a 5 (Excelente) y porcentaje de calificaciones Aceptable o menores, que señala dónde hay más espacio para mejorar.')}
      <div class="exec-charts-middle">
        ${panelGrafico('cmp-bajas', 'Competencias con más calificaciones "Aceptable" o menores', `% de ${fmtNum(n)} empleadores que calificó la competencia como Muy bajo, Bajo o Aceptable`, 460)}
        ${panelHtml('Puntaje por competencia', tabla(
          [{ titulo: 'Competencia' }, { titulo: 'Puntaje', alinear: 'right' }, { titulo: 'Bueno + Excelente', alinear: 'right' }, { titulo: 'Aceptable o menos', alinear: 'right' }],
          porBajas.map(c => [esc(c.competencia), `<strong>${fmtPromedio(c.prom)}</strong>`, fmtPct(c.top2), fmtPct(c.bajas)])
        ))}
      </div>

      ${seccion('3. Satisfacción y desempeño según el perfil', 'Cada barra suma 100%. Entre paréntesis, el número de empleadores del grupo; los grupos pequeños son referenciales.')}
      <div class="exec-charts-bottom exec-charts-bottom-2col">
        ${panelGrafico('cmp-sat-nivel', 'P7. Satisfacción según el nivel académico evaluado (P1)', '', alto(satPorNivel.length))}
        ${panelGrafico('cmp-comp-nivel', 'P8. Comparación con otros profesionales según el nivel académico (P1)', '', alto(compPorNivel.length))}
      </div>
      <div class="exec-charts-bottom exec-charts-bottom-2col">
        ${panelGrafico('cmp-sat-tiempo', 'P7. Satisfacción según el tiempo que trabajaron en la empresa (P4)', tiempoFuera.length ? `No se muestra ${tiempoFuera.map(f => `"${esc(f.etiqueta)}" (n=${fmtNum(f.total)})`).join(', ')} por tener menos de ${MIN_GRUPO} casos` : '', alto(satPorTiempo.length))}
        ${panelGrafico('cmp-sat-sector', 'P7. Satisfacción según el sector de la empresa', sectoresAgrupados.length ? `"Otros sectores" junta ${esc(sectoresAgrupados.join(', '))}` : '', alto(satPorSector.length))}
      </div>
      <div class="exec-charts-bottom exec-charts-bottom-2col">
        ${panelGrafico('cmp-sat-relacion', 'P7. Satisfacción según la relación del informante con el evaluado (P5)', `"Otras relaciones" junta las que tienen menos de ${MIN_GRUPO} casos`, alto(satPorRelacion.length))}
        ${panelGrafico('cmp-rec-nivel', 'P11. ¿Volvería a contratar? según el nivel académico (P1)', '', alto(recPorNivel.length))}
      </div>

      ${seccion('4. Recontratación e interacción con la Universidad')}
      <div class="exec-charts-bottom exec-charts-bottom-2col">
        ${panelGrafico('cmp-rec-sat', 'P11. ¿Volvería a contratar? según la satisfacción (P7)', `Los tres niveles más bajos de satisfacción van juntos: suman ${fmtNum(totalFila(recPorSat, SAT_BAJA))} empleadores`, alto(recPorSat.length))}
        ${panelGrafico('cmp-contacto-facilidad', 'P13. Interés en el contacto según la facilidad de interacción (P12)', `"Difícil" y "Muy difícil" van juntos: suman ${fmtNum(totalFila(contactoPorFacilidad, FAC_BAJA))} empleadores`, alto(contactoPorFacilidad.length))}
      </div>
      ${nota('Los cruces muestran cómo se reparten las respuestas en cada grupo; no prueban causa y efecto. Con grupos de menos de 10 empleadores, una sola respuesta mueve el resultado más de 10 puntos.')}
    </div>`;

  G.barrasAgrupadas('cmp-facultades', facultades.map(f => `${f.nombre} (n=${f.n})`), [
    { nombre: 'Satisfechos', porcentajes: facultades.map(f => f.ind.satisfaccionTop2.pct), conteos: facultades.map(f => f.ind.satisfaccionTop2.n), totales: facultades.map(f => f.ind.satisfaccionTop2.total) },
    { nombre: 'Cumple o supera', porcentajes: facultades.map(f => f.ind.comparacionTop2.pct), conteos: facultades.map(f => f.ind.comparacionTop2.n), totales: facultades.map(f => f.ind.comparacionTop2.total) },
    { nombre: 'Volvería a contratar', porcentajes: facultades.map(f => f.ind.recontratacionSi.pct), conteos: facultades.map(f => f.ind.recontratacionSi.n), totales: facultades.map(f => f.ind.recontratacionSi.total) },
    { nombre: 'Competencias Bueno + Excelente', porcentajes: facultades.map(f => f.ind.competenciasGlobal.pct), conteos: facultades.map(f => f.ind.competenciasGlobal.n), totales: facultades.map(f => f.ind.competenciasGlobal.total) }
  ], { etiquetaBase: 'respuestas', horizontal: facultadesHorizontal });

  const colRec = [G.COLORES.turquesa, G.COLORES.gris, G.COLORES.rojo];
  G.apiladas100('cmp-rec-facultad', conN(recPorFacultad), E.recontratacion, { paleta: colRec });
  G.barras('cmp-bajas', {
    etiquetas: porBajas.map(c => c.competencia),
    porcentajes: porBajas.map(c => c.bajas),
    conteos: porBajas.map(c => c.bajasN),
    total: n
  }, { horizontal: true, color: G.COLORES.rojoSuave });
  G.apiladas100('cmp-sat-nivel', conN(satPorNivel), E.satisfaccion);
  G.apiladas100('cmp-comp-nivel', conN(compPorNivel), E.comparacion.map(corto));
  G.apiladas100('cmp-sat-tiempo', conN(satPorTiempo), E.satisfaccion);
  G.apiladas100('cmp-sat-sector', conN(satPorSector), E.satisfaccion);
  G.apiladas100('cmp-sat-relacion', conN(satPorRelacion), E.satisfaccion);
  G.apiladas100('cmp-rec-nivel', conN(recPorNivel), E.recontratacion, { paleta: colRec });
  G.apiladas100('cmp-rec-sat', conN(recPorSat), E.recontratacion, { paleta: colRec });
  G.apiladas100('cmp-contacto-facilidad', conN(contactoPorFacilidad, corto), E.contacto.map(corto), { paleta: [G.COLORES.turquesa, G.COLORES.navy, G.COLORES.gris, G.COLORES.grisOscuro] });
}
