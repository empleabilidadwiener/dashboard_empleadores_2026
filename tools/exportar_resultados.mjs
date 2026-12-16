// tools/exportar_resultados.mjs — Exporta a JSON los indicadores que muestra la dashboard (general,
// por facultad y por carrera), para compararlos con el verificador independiente en Python.
// Uso: node tools/exportar_resultados.mjs > /tmp/resultados_js.json
import { crearEntorno, cargarBase } from '../tests/_entorno.mjs';

crearEntorno();
const DL = cargarBase();
const Calc = globalThis.Calc;
const { indicadores, promedioSatisfaccion, promedioCompetencias } = await import('../js/pages/_comun.js');

function resumen(registros) {
  const ind = indicadores(registros);
  return {
    n: registros.length,
    satisfaccion_top2: [ind.satisfaccionTop2.n, ind.satisfaccionTop2.total, ind.satisfaccionTop2.pct],
    comparacion_top2: [ind.comparacionTop2.n, ind.comparacionTop2.total, ind.comparacionTop2.pct],
    recontratacion_si: [ind.recontratacionSi.n, ind.recontratacionSi.total, ind.recontratacionSi.pct],
    facilidad_top2: [ind.facilidadTop2.n, ind.facilidadTop2.total, ind.facilidadTop2.pct],
    competencias_global: [ind.competenciasGlobal.n, ind.competenciasGlobal.total, ind.competenciasGlobal.pct],
    satisfaccion_promedio: [promedioSatisfaccion(registros).media, promedioSatisfaccion(registros).n],
    competencias_promedio: [promedioCompetencias(registros).media, promedioCompetencias(registros).n],
    competencias: Object.fromEntries(ind.competencias.map(c => [c.competencia, [c.top2n, c.total, c.top2]])),
    satisfaccion: Object.fromEntries(ind.satisfaccion.etiquetas.map((e, i) => [e, [ind.satisfaccion.conteos[i], ind.satisfaccion.porcentajes[i]]]))
  };
}

const salida = { general: resumen(DL.registros), carreras: {}, facultades: {} };
DL.CARRERAS.forEach(c => {
  const sub = Calc.filtrarPorCarreras(DL.registros, [c.nombre]);
  if (sub.length) salida.carreras[c.nombre] = resumen(sub);
});
DL.FACULTADES.forEach(f => {
  salida.facultades[f] = resumen(Calc.filtrarPorCarreras(DL.registros, DL.carrerasDeFacultad(f)));
});
// Cruces entre preguntas (página Comparativos y cruces): conteos por fila
const E = DL.ESCALAS;
const cruce = (gf, of, gc, esc) => Object.fromEntries(Calc.cruce(DL.registros, gf, of, gc, esc).map(f => [f.etiqueta, f.conteos]));
salida.cruces = {
  'nivel x satisfaccion': cruce(r => r.nivel, E.nivel, r => r.satisfaccion, E.satisfaccion),
  'nivel x comparacion': cruce(r => r.nivel, E.nivel, r => r.comparacion, E.comparacion),
  'nivel x recontratacion': cruce(r => r.nivel, E.nivel, r => r.recontratacion, E.recontratacion),
  'tiempo x satisfaccion': cruce(r => r.tiempo, E.tiempo, r => r.satisfaccion, E.satisfaccion),
  'sector x satisfaccion': cruce(r => r.sector, [], r => r.satisfaccion, E.satisfaccion),
  'relacion x satisfaccion': cruce(r => r.relacion, [], r => r.satisfaccion, E.satisfaccion),
  'satisfaccion x recontratacion': cruce(r => r.satisfaccion, E.satisfaccion, r => r.recontratacion, E.recontratacion),
  'facilidad x contacto': cruce(r => r.facilidad, E.facilidad, r => r.contacto, E.contacto)
};
salida.escalas = { satisfaccion: E.satisfaccion, comparacion: E.comparacion, recontratacion: E.recontratacion, contacto: E.contacto };
const semanas = Calc.respuestasPorSemana(DL.registros);
salida.semanas = Object.fromEntries(semanas.etiquetas.map((e, i) => [e, semanas.conteos[i]]));
process.stdout.write(JSON.stringify(salida, null, 2));
