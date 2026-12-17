// tests/validacion.test.mjs — Validación de cálculos, gráficos y KPI de la dashboard.
// Ejecutar: node --test tests/
//
// Tres niveles de control:
//  1. La base cargada reproduce las cifras publicadas en la ficha técnica.
//  2. Las funciones de cálculo cumplen sus invariantes (sumas de 100%, top-2 coherente, etc.).
//  3. Cada página se ejecuta con la base real y TODOS sus gráficos y tablas son coherentes:
//     sin NaN, cada distribución suma 100%, los conteos suman la base y cada canvas existe.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { crearEntorno, cargarBase } from './_entorno.mjs';

const require = createRequire(import.meta.url);

const entorno = crearEntorno();
const DL = cargarBase();
const Calc = globalThis.Calc;
const { FICHA, PUBLICADO } = await import('../js/ficha.js');
const R = DL.registros;

const contar = (f) => {
  const m = {};
  R.forEach(r => [].concat(f(r)).filter(v => v !== null && v !== undefined && v !== '').forEach(v => { m[v] = (m[v] || 0) + 1; }));
  return m;
};
const suma = (a) => a.reduce((x, y) => x + y, 0);
const casi = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;

// ---------------------------------------------------------------------------
// 1. La base reproduce la ficha técnica
// ---------------------------------------------------------------------------
test('la base no trae columnas personales (nombre ni teléfono)', () => {
  const XLSX = globalThis.XLSX;
  const fs = require('node:fs');
  const wb = XLSX.read(fs.readFileSync(new URL('../data/base_empleadores.xlsx', import.meta.url)), { type: 'buffer' });
  wb.SheetNames.forEach(h => {
    const enc = (XLSX.utils.sheet_to_json(wb.Sheets[h], { header: 1 })[0] || []).map(String);
    assert.ok(!enc.some(x => /nombre y apellido|tel[eé]fono/i.test(x)), `La hoja ${h} tiene una columna personal`);
  });
});

test('encuestas válidas, tasa de respuesta y margen de error = ficha', () => {
  assert.equal(R.length, PUBLICADO.encuestasValidas);
  assert.equal(Math.round(Calc.pct(R.length, FICHA.universo) * 10) / 10, PUBLICADO.tasaRespuesta);
  assert.equal(Math.round(Calc.margenError(R.length, FICHA.universo) * 10) / 10, PUBLICADO.margenError);
  assert.equal(DL.avisos.length, 0, 'La carga no debe dejar avisos de calidad: ' + DL.avisos.join(' | '));
});

test('canales de aplicación = ficha', () => {
  assert.deepEqual(contar(r => r.canal), PUBLICADO.canales);
});

test('menciones por carrera = ficha (incluye Otras, No recuerda y Obstetricia con 0)', () => {
  const m = contar(r => r.carreras);
  for (const [carrera, n] of Object.entries(PUBLICADO.menciones)) {
    assert.equal(m[carrera] || 0, n, carrera);
  }
  assert.equal(suma(Object.values(m)), PUBLICADO.totalMencionesCarrera);
  const d = Calc.distribucionMultiple(R, r => r.carreras);
  assert.equal(Math.round(d.promedioPorPersona * 100) / 100, PUBLICADO.promedioCarreras);
});

test('número de carreras por empleador = ficha', () => {
  const c = Calc.distribucionCantidad(R, r => r.carreras);
  const obtenido = Object.fromEntries(c.map(x => [x.cantidad, x.personas]));
  assert.deepEqual(obtenido, PUBLICADO.carrerasPorEmpleador);
});

test('preguntas de respuesta múltiple = ficha', () => {
  const tot = (f) => Calc.distribucionMultiple(R, f).menciones;
  assert.equal(tot(r => r.carreras), PUBLICADO.multiples.P2);
  assert.equal(tot(r => r.cargos), PUBLICADO.multiples.P3);
  assert.equal(tot(r => r.fortalezas), PUBLICADO.multiples.P9);
  assert.equal(tot(r => r.mejoras), PUBLICADO.multiples.P10);
  assert.equal(tot(r => r.dificultades), PUBLICADO.multiples['P12.1']);
  assert.equal(Calc.distribucionMultiple(R, r => r.dificultades).personas, PUBLICADO.personasP12_1);
});

test('categorías de fortalezas y mejoras = hoja "Categorías" de la base', () => {
  const hoja = DL.categoriasHoja;
  assert.ok(hoja, 'Debe existir la hoja Categorías');
  for (const [k, campo] of [['fortalezas', 'fortalezas'], ['mejoras', 'mejoras'], ['dificultad', 'dificultades']]) {
    const m = contar(r => r[campo]);
    hoja[k].items.forEach(it => assert.equal(m[it.categoria] || 0, it.menciones, `${k}: ${it.categoria}`));
    assert.equal(suma(Object.values(m)), hoja[k].total, `total ${k}`);
  }
});

// Conteos verificados aparte en la base original (ver tools/verificar_datos.py)
test('distribuciones de respuesta única = conteos de la base original', () => {
  assert.deepEqual(contar(r => r.nivel), { 'Estudiantes': 64, 'Egresados': 63, 'Estudiantes y egresados': 29 });
  assert.deepEqual(contar(r => r.satisfaccion), { 'Satisfecho': 117, 'Muy satisfecho': 32, 'Insatisfecho': 5, 'Muy insatisfecho': 1, 'Ni satisfecho ni insatisfecho': 1 });
  assert.deepEqual(contar(r => r.comparacion), { 'Cumple las expectativas': 109, 'Cumple parcialmente las expectativas': 28, 'Supera las expectativas': 17, 'No cumple las expectativas': 2 });
  assert.deepEqual(contar(r => r.recontratacion), { 'Sí': 151, 'No': 3, 'Tal vez': 2 });
  assert.deepEqual(contar(r => r.facilidad), { 'Fácil': 89, 'No he realizado ninguna gestión': 21, 'Ni fácil ni difícil': 21, 'Muy fácil': 13, 'Difícil': 9, 'Muy difícil': 3 });
  assert.equal(contar(r => r.contacto)['Sí, me gustaría recibir información y conocer las alternativas de apoyo.'], 113);
  assert.equal(suma(Object.values(contar(r => r.sector))), 156);
  assert.equal(contar(r => r.sector)['Salud'], 77);
});

test('cada empleador calificó las 12 competencias con un valor de la escala', () => {
  assert.equal(DL.competencias.length, 12);
  R.forEach(r => DL.competencias.forEach(c => assert.ok(DL.ESCALAS.competencia.includes(r.competencias[c]), `${r.nro} ${c}`)));
});

test('P12.1 solo la tienen quienes marcaron Difícil o Muy difícil', () => {
  R.forEach(r => {
    const dificil = ['Difícil', 'Muy difícil'].includes(r.facilidad);
    assert.equal(r.dificultades.length > 0, dificil, `fila ${r.nro}`);
  });
});

// ---------------------------------------------------------------------------
// 2. Invariantes de las funciones de cálculo
// ---------------------------------------------------------------------------
function aleatorio(seed) { let s = seed; return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; }

test('redondeo por mayor residuo: siempre suma exactamente 100 y se aleja < 1 décima', () => {
  const rnd = aleatorio(7);
  for (let k = 0; k < 2000; k++) {
    const len = 1 + Math.floor(rnd() * 8);
    const c = Array.from({ length: len }, () => Math.floor(rnd() * 60));
    if (!suma(c)) continue;
    const p = Calc.roundLargestRemainder(c);
    assert.ok(casi(Math.round(suma(p) * 10), 1000), `${c} -> ${p}`);
    p.forEach((v, i) => assert.ok(Math.abs(v - (c[i] / suma(c)) * 100) < 0.1 + 1e-9, `${c} -> ${p}`));
    c.forEach((v, i) => { if (v === 0) assert.equal(p[i], 0); });
  }
});

test('redondeo: el mismo conteo da el mismo porcentaje (los empates no se parten)', () => {
  // Caso real que antes mostraba 0,7% y 0,6% para 1 caso cada uno (Muy insatisfecho y Neutral)
  const sat = Calc.distribucion(R, r => r.satisfaccion, DL.ESCALAS.satisfaccion);
  assert.deepEqual(sat.conteos, [1, 5, 1, 117, 32]);
  assert.deepEqual(sat.porcentajes, [0.6, 3.2, 0.6, 75, 20.6]);
  const rel = Calc.distribucion(R, r => r.relacion, []);
  const unicas = [sat, rel, Calc.distribucion(R, r => r.tiempo, DL.ESCALAS.tiempo), Calc.distribucion(R, r => r.sector, []),
    Calc.distribucion(R, r => r.contacto, DL.ESCALAS.contacto), Calc.distribucion(R, r => r.facilidad, DL.ESCALAS.facilidad),
    Calc.distribucion(R, r => r.comparacion, DL.ESCALAS.comparacion), Calc.distribucion(R, r => r.nivel, DL.ESCALAS.nivel)];
  unicas.forEach(d => d.conteos.forEach((ci, i) => d.conteos.forEach((cj, j) => {
    if (ci === cj) assert.equal(d.porcentajes[i], d.porcentajes[j], `${d.etiquetas[i]} / ${d.etiquetas[j]}`);
  })));
  // Al azar: si un empate se rompe es porque no había otra forma de sumar 100
  const rnd = aleatorio(23);
  for (let k = 0; k < 3000; k++) {
    const c = Array.from({ length: 2 + Math.floor(rnd() * 7) }, () => Math.floor(rnd() * 12));
    if (!suma(c)) continue;
    const p = Calc.roundLargestRemainder(c);
    assert.ok(casi(Math.round(suma(p) * 10), 1000), `${c} -> ${p}`);
    p.forEach((v, i) => assert.ok(Math.abs(v - (c[i] / suma(c)) * 100) < 0.1 + 1e-9, `${c} -> ${p}`));
    const unidades = 1000 - suma(c.map(x => Math.floor((x / suma(c)) * 1000 + 1e-9)));
    const tamGrupos = [...new Set(c.filter(x => (x / suma(c)) * 1000 % 1 > 1e-9))].map(x => c.filter(y => y === x).length);
    // ¿Existe un subconjunto de grupos completos que reparta exactamente las unidades?
    const posible = new Set([0]);
    tamGrupos.forEach(t => [...posible].forEach(v => posible.add(v + t)));
    if (posible.has(unidades)) {
      c.forEach((ci, i) => c.forEach((cj, j) => { if (ci === cj) assert.equal(p[i], p[j], `${c} -> ${p}`); }));
    }
  }
});

test('P5: el gráfico agrupado y la tabla de detalle muestran el mismo % para cada relación', async () => {
  const { graficos } = await renderizar('../js/pages/resultados-generales.js', 'loadResultadosGeneralesPage');
  const g = graficos.find(x => x.id === 'rg-relacion').config.data;
  const base = Calc.distribucion(R, r => r.relacion, []);
  let otros = 0;
  base.etiquetas.forEach((e, i) => {
    const k = g.labels.indexOf(e);
    if (k >= 0) assert.equal(g.datasets[0].data[k], base.porcentajes[i], e);
    else otros += base.porcentajes[i];
  });
  const iOtros = g.labels.indexOf('Otros');
  if (iOtros >= 0) assert.ok(casi(g.datasets[0].data[iOtros], Math.round(otros * 10) / 10, 1e-9));
  assert.ok(casi(Math.round(suma(g.datasets[0].data) * 10), 1000));
});

test('cruces: el % de "Sí" por facultad en el gráfico es el mismo de la tabla comparativa', async () => {
  const { graficos } = await renderizar('../js/pages/comparativos.js', 'loadComparativosPage');
  const g = graficos.find(x => x.id === 'cmp-rec-facultad').config.data;
  const si = g.datasets.find(d => d.label === 'Sí');
  assert.ok(si, 'serie Sí');
  let revisadas = 0;
  DL.FACULTADES.forEach(fac => {
    const k = g.labels.findIndex(l => String(l).startsWith(fac));
    if (k < 0) return;
    const sub = R.filter(r => r.carreras.some(c => DL.getFacultadForCarrera(c) === fac));
    const dist = Calc.distribucion(sub, r => r.recontratacion, DL.ESCALAS.recontratacion);
    assert.equal(si.data[k], Calc.topBox(dist, ['Sí']).pct, fac);
    revisadas++;
  });
  assert.equal(revisadas, DL.FACULTADES.length);
});

test('gráficos: ninguna etiqueta de categoría se salta y el eje de % termina en una marca', async () => {
  for (const [modulo, fn] of [['../js/pages/resumen.js', 'loadResumenPage'], ['../js/pages/resultados-generales.js', 'loadResultadosGeneralesPage'],
    ['../js/pages/cualitativo.js', 'loadCualitativoPage'], ['../js/pages/comparativos.js', 'loadComparativosPage'], ['../js/pages/ficha-tecnica.js', 'loadFichaTecnicaPage']]) {
    const { graficos } = await renderizar(modulo, fn);
    graficos.filter(x => x.config.type === 'bar').forEach(({ id, config }) => {
      const horiz = config.options.indexAxis === 'y';
      const cat = config.options.scales[horiz ? 'y' : 'x'];
      const val = config.options.scales[horiz ? 'x' : 'y'];
      assert.equal(cat.ticks.autoSkip, false, `${id}: autoSkip`);
      if (val && val.max !== undefined && val.ticks && val.ticks.stepSize) {
        assert.equal(val.max % val.ticks.stepSize, 0, `${id}: tope ${val.max} no es múltiplo de ${val.ticks.stepSize}`);
      }
    });
  }
});

test('redondeo jerárquico: top-2 = suma de sus segmentos y la fila suma 100', () => {
  const rnd = aleatorio(11);
  for (let k = 0; k < 2000; k++) {
    const c = Array.from({ length: 5 }, () => Math.floor(rnd() * 40));
    if (!suma(c)) continue;
    const { porcentajes, grupo } = Calc.roundHierarchical(c, [3, 4]);
    assert.ok(casi(Math.round(suma(porcentajes) * 10), 1000));
    assert.ok(casi(Math.round((porcentajes[3] + porcentajes[4]) * 10), Math.round(grupo * 10)));
    assert.ok(Math.abs(grupo - ((c[3] + c[4]) / suma(c)) * 100) < 0.1 + 1e-9);
  }
});

test('margen de error: fórmula con corrección por población finita', () => {
  const esperado = 1.96 * Math.sqrt(0.25 / 156) * Math.sqrt((1079 - 156) / (1079 - 1)) * 100;
  assert.ok(casi(Calc.margenError(156, 1079), esperado));
  assert.equal(Calc.margenError(0, 1079), null);
});

test('formato: coma decimal y espacio de miles', () => {
  assert.equal(Calc.fmtPct(95.5), '95,5%');
  assert.equal(Calc.fmtNum(1079), '1 079');
  assert.equal(Calc.fmtPct(null), '—');
});

test('la base vacía no rompe los cálculos', () => {
  const d = Calc.distribucion([], r => r.x, ['a', 'b']);
  assert.deepEqual(d.porcentajes, [0, 0]);
  assert.equal(d.total, 0);
  const m = Calc.matrizCompetencias([], ['X'], DL.ESCALAS.competencia, DL.POSITIVOS.competencia);
  assert.equal(m[0].top2, 0);
});

// ---------------------------------------------------------------------------
// KPI principales: valor esperado calculado a mano desde los conteos
// ---------------------------------------------------------------------------
test('KPI del resumen = cálculo manual', async () => {
  const { indicadores } = await import('../js/pages/_comun.js');
  const ind = indicadores(R);
  assert.equal(ind.satisfaccionTop2.n, 149);
  assert.equal(ind.satisfaccionTop2.pct, 95.5);          // 149/156 = 95,51%
  assert.equal(ind.comparacionTop2.n, 126);
  assert.equal(ind.comparacionTop2.pct, 80.8);           // 126/156 = 80,77%
  assert.equal(ind.recontratacionSi.n, 151);
  assert.equal(ind.recontratacionSi.pct, 96.8);          // 151/156 = 96,79%
  assert.equal(ind.facilidad.total, 135);                // 156 − 21 sin gestiones
  assert.equal(ind.facilidadTop2.n, 102);
  assert.equal(ind.facilidadTop2.pct, 75.6);             // 102/135 = 75,56%
  const top2Manual = suma(DL.competencias.map(c => R.filter(r => ['Bueno', 'Excelente'].includes(r.competencias[c])).length));
  assert.equal(ind.competenciasGlobal.n, top2Manual);
  assert.equal(ind.competenciasGlobal.total, 156 * 12);
  ind.competencias.forEach(c => {
    const manual = R.filter(r => ['Bueno', 'Excelente'].includes(r.competencias[c.competencia])).length;
    assert.equal(c.top2n, manual, c.competencia);
    assert.ok(Math.abs(c.top2 - (manual / 156) * 100) < 0.05 + 1e-9, c.competencia);
  });
});

// ---------------------------------------------------------------------------
// 3. Páginas: todos los gráficos y tablas coherentes
// ---------------------------------------------------------------------------
function revisarGraficos(graficos, contexto) {
  assert.ok(graficos.length > 0, `${contexto}: no se creó ningún gráfico`);
  graficos.forEach(({ id, config }) => {
    const ds = config.data.datasets;
    const etiquetas = config.data.labels;
    ds.forEach(d => {
      assert.equal(d.data.length, etiquetas.length, `${contexto}/${id}: datos y etiquetas de distinto largo`);
      d.data.forEach(v => {
        assert.ok(typeof v === 'number' && Number.isFinite(v), `${contexto}/${id}: valor no numérico ${v}`);
        assert.ok(v >= 0 && v <= 100, `${contexto}/${id}: % fuera de rango ${v}`);
      });
    });
    const apilado = config.options?.scales?.x?.stacked || config.options?.scales?.y?.stacked;
    if (apilado) {
      etiquetas.forEach((e, i) => {
        const s = suma(ds.map(d => d.data[i]));
        assert.ok(casi(Math.round(s * 10), 1000), `${contexto}/${id}: la fila "${e}" suma ${s}`);
      });
    }
    if (config.type === 'doughnut') {
      assert.ok(casi(Math.round(suma(ds[0].data) * 10), 1000), `${contexto}/${id}: la dona suma ${suma(ds[0].data)}`);
    }
  });
}

function revisarHtml(html, graficos, contexto) {
  assert.ok(!/NaN|undefined|Infinity|\[object Object\]/.test(html), `${contexto}: el HTML contiene NaN/undefined`);
  graficos.forEach(({ id }) => assert.ok(html.includes(`id="${id}"`), `${contexto}: falta el canvas ${id}`));
  // Totales de tablas: toda fila "Total" con % debe decir 100,0%
  const totales = [...html.matchAll(/<strong>Total<\/strong>.*?<\/tr>/gs)].map(m => m[0]);
  totales.forEach(t => {
    const pcts = [...t.matchAll(/<strong>([\d,]+)%<\/strong>/g)].map(m => m[1]);
    pcts.forEach(p => assert.equal(p, '100,0', `${contexto}: una tabla suma ${p}%`));
  });
}

async function renderizar(modulo, fn, ...args) {
  entorno.graficos.length = 0;
  const cont = document.getElementById('page-content');
  const mod = await import(modulo);
  mod[fn](cont, R, ...args);
  return { html: cont.innerHTML, graficos: [...entorno.graficos] };
}

for (const [nombre, modulo, fn] of [
  ['Resumen', '../js/pages/resumen.js', 'loadResumenPage'],
  ['Ficha técnica', '../js/pages/ficha-tecnica.js', 'loadFichaTecnicaPage'],
  ['Resultados generales', '../js/pages/resultados-generales.js', 'loadResultadosGeneralesPage'],
  ['Fortalezas y mejoras', '../js/pages/cualitativo.js', 'loadCualitativoPage'],
  ['Comparativos y cruces', '../js/pages/comparativos.js', 'loadComparativosPage']
]) {
  test(`página ${nombre}: gráficos y tablas coherentes`, async () => {
    const { html, graficos } = await renderizar(modulo, fn);
    revisarGraficos(graficos, nombre);
    revisarHtml(html, graficos, nombre);
  });
}

test('ficha técnica muestra las cifras publicadas', async () => {
  const { html } = await renderizar('../js/pages/ficha-tecnica.js', 'loadFichaTecnicaPage');
  ['14,5%', '±7,3%', '1 079', '>195<', '>189<', '>242<', '>194<', '1,25'].forEach(t => assert.ok(html.includes(t), `Falta ${t}`));
});

test('cualitativo: muestra las respuestas textuales de fortalezas y mejoras sin filtros', async () => {
  const { html } = await renderizar('../js/pages/cualitativo.js', 'loadCualitativoPage');
  assert.ok(!html.includes('emp-filtros'), 'No debe mostrar filtros');
  const nFort = R.filter(r => r.fortalezaTexto).length;
  const nMej = R.filter(r => r.mejoraTexto).length;
  assert.ok(html.includes(`>${nFort} respuestas<`), 'Conteo de respuestas de fortalezas');
  assert.ok(html.includes(`>${nMej} respuestas<`), 'Conteo de respuestas de mejoras');
});

test('cada carrera mencionada y cada facultad generan su página con la base correcta', async () => {
  const { loadCarreraPage } = await import('../js/pages/carrera.js');
  const cont = document.getElementById('page-content');
  const mencionadas = DL.CARRERAS.map(c => c.nombre).filter(c => PUBLICADO.menciones[c] > 0);
  assert.equal(mencionadas.length, 16, '16 carreras con menciones (Obstetricia tiene 0)');
  for (const c of mencionadas) {
    entorno.graficos.length = 0;
    loadCarreraPage(cont, R, { tipo: 'carrera', nombre: c });
    const html = cont.innerHTML;
    assert.ok(html.includes(`*${Calc.fmtNum(PUBLICADO.menciones[c])} menciones de empleadores`), `${c}: n de menciones`);
    revisarGraficos(entorno.graficos, c);
    revisarHtml(html, entorno.graficos, c);
    // La satisfacción de la carrera se recalcula a mano
    const sub = R.filter(r => r.carreras.includes(c));
    const top2 = sub.filter(r => ['Satisfecho', 'Muy satisfecho'].includes(r.satisfaccion)).length;
    const graf = entorno.graficos.find(g => g.id === 'car-satisfaccion').config.data;
    const iS = graf.labels.indexOf('Satisfecho');
    const iM = graf.labels.indexOf('Muy satisfecho');
    assert.ok(Math.abs(graf.datasets[0].data[iS] + graf.datasets[0].data[iM] - (top2 / sub.length) * 100) <= 0.1 + 1e-9, `${c}: satisfacción`);
    if (sub.length < Calc.N_MINIMO_REFERENCIAL) assert.ok(html.includes('referenciales'), `${c}: aviso de n pequeño`);
  }
  for (const f of DL.FACULTADES) {
    entorno.graficos.length = 0;
    loadCarreraPage(cont, R, { tipo: 'facultad', nombre: f });
    const esperado = R.filter(r => r.carreras.some(c => DL.getFacultadForCarrera(c) === f)).length;
    assert.ok(cont.innerHTML.includes(`*${Calc.fmtNum(esperado)} menciones de empleadores`), `${f}: n`);
    revisarGraficos(entorno.graficos, f);
    revisarHtml(cont.innerHTML, entorno.graficos, f);
  }
  // Carrera sin menciones: página vacía sin errores
  loadCarreraPage(cont, R, { tipo: 'carrera', nombre: 'Obstetricia' });
  assert.ok(cont.innerHTML.includes('Sin menciones'));
});

// ---------------------------------------------------------------------------
// 4. Indicadores y cruces nuevos: valor esperado calculado a mano
// ---------------------------------------------------------------------------
const POS = { 'Muy bajo': 1, 'Bajo': 2, 'Aceptable': 3, 'Bueno': 4, 'Excelente': 5 };
const POS_SAT = { 'Muy insatisfecho': 1, 'Insatisfecho': 2, 'Ni satisfecho ni insatisfecho': 3, 'Satisfecho': 4, 'Muy satisfecho': 5 };
const promedioManual = (valores, posiciones) => {
  const v = valores.map(x => posiciones[x]).filter(x => x !== undefined);
  return { media: Math.round((suma(v) / v.length) * 100) / 100, n: v.length };
};

test('puntajes promedio (satisfacción y competencias) = cálculo manual', async () => {
  const { promedioSatisfaccion, promedioCompetencias } = await import('../js/pages/_comun.js');
  const sat = promedioManual(R.map(r => r.satisfaccion), POS_SAT);
  assert.deepEqual({ media: promedioSatisfaccion(R).media, n: promedioSatisfaccion(R).n }, sat);
  // 1·1 + 2·5 + 3·1 + 4·117 + 5·32 = 642 → 642/156 = 4,115…
  assert.equal(sat.media, 4.12);
  const comp = promedioManual(R.flatMap(r => DL.competencias.map(c => r.competencias[c])), POS);
  assert.deepEqual({ media: promedioCompetencias(R).media, n: promedioCompetencias(R).n }, comp);
  assert.equal(comp.n, 156 * 12);
  assert.equal(Calc.promedioEscala([], DL.ESCALAS.competencia).media, null);
  assert.equal(Calc.promedioEscala(['Fácil', 'No he realizado ninguna gestión'], DL.ESCALAS.facilidad, { excluir: [DL.FACILIDAD_SIN_GESTION] }).n, 1);
});

test('cruces: cada celda = conteo manual y cada fila suma 100%', () => {
  const E = DL.ESCALAS;
  const casos = [
    [r => r.nivel, E.nivel, r => r.satisfaccion, E.satisfaccion, 'nivel', 'satisfaccion'],
    [r => r.tiempo, E.tiempo, r => r.satisfaccion, E.satisfaccion, 'tiempo', 'satisfaccion'],
    [r => r.sector, [], r => r.satisfaccion, E.satisfaccion, 'sector', 'satisfaccion'],
    [r => r.satisfaccion, E.satisfaccion, r => r.recontratacion, E.recontratacion, 'satisfaccion', 'recontratacion'],
    [r => r.nivel, E.nivel, r => r.recontratacion, E.recontratacion, 'nivel', 'recontratacion'],
    [r => r.relacion, [], r => r.satisfaccion, E.satisfaccion, 'relacion', 'satisfaccion'],
    [r => r.facilidad, E.facilidad, r => r.contacto, E.contacto, 'facilidad', 'contacto']
  ];
  for (const [gf, of, gc, esc, campoF, campoC] of casos) {
    const filas = Calc.cruce(R, gf, of, gc, esc);
    assert.equal(suma(filas.map(f => f.total)), R.filter(r => esc.includes(r[campoC])).length, `${campoF}×${campoC}: total`);
    filas.forEach(f => {
      f.conteos.forEach((c, i) => assert.equal(c, R.filter(r => r[campoF] === f.etiqueta && r[campoC] === esc[i]).length, `${campoF}=${f.etiqueta}, ${esc[i]}`));
      assert.ok(casi(Math.round(suma(f.porcentajes) * 10), 1000), `${campoF}=${f.etiqueta}: suma ${suma(f.porcentajes)}`);
    });
  }
  // Recontratación por facultad: un empleador cuenta en cada facultad que mencionó
  const porFac = Calc.cruce(R, r => [...new Set(r.carreras.map(c => DL.getFacultadForCarrera(c)).filter(Boolean))], DL.FACULTADES, r => r.recontratacion, E.recontratacion, { incluirOtrasFilas: false });
  porFac.forEach(f => {
    const sub = R.filter(r => r.carreras.some(c => DL.getFacultadForCarrera(c) === f.etiqueta));
    assert.equal(f.total, sub.length, f.etiqueta);
    assert.equal(f.conteos[0], sub.filter(r => r.recontratacion === 'Sí').length, f.etiqueta);
  });
});

test('respuestas por semana: suman la base y cuadran con las fechas de la encuesta', () => {
  const s = Calc.respuestasPorSemana(R);
  assert.equal(s.sinFecha, 0);
  assert.equal(s.total, R.length);
  // Eje de tiempo continuo: todas las semanas entre la primera y la última, con 0 si no hubo respuestas
  assert.deepEqual(Object.fromEntries(s.etiquetas.map((e, i) => [e, s.conteos[i]]).filter(([, n]) => n > 0)),
    { '2026-09-28': 5, '2026-10-05': 1, '2026-11-23': 60, '2026-11-30': 89, '2026-12-07': 1 });
  assert.equal(s.etiquetas[0], '2026-09-28');
  assert.equal(s.etiquetas[s.etiquetas.length - 1], '2026-12-07');
  s.etiquetas.slice(1).forEach((e, i) => {
    const dias = (new Date(e + 'T12:00') - new Date(s.etiquetas[i] + 'T12:00')) / 864e5;
    assert.equal(Math.round(dias), 7, `semana ${e} sigue a ${s.etiquetas[i]}`);
  });
  assert.equal(Calc.lunesDeSemana(new Date(2026, 10, 29, 23, 30)), '2026-11-23'); // domingo → lunes anterior
  assert.equal(Calc.lunesDeSemana(new Date(2026, 10, 30, 0, 5)), '2026-11-30');
});

test('comparativos: tabla, gráfico por facultad y mapa de calor = indicadores de cada grupo', async () => {
  const { indicadores } = await import('../js/pages/_comun.js');
  const { html, graficos } = await renderizar('../js/pages/comparativos.js', 'loadComparativosPage');
  const fac = graficos.find(g => g.id === 'cmp-facultades').config.data;
  DL.FACULTADES.forEach((f, i) => {
    const sub = R.filter(r => r.carreras.some(c => DL.getFacultadForCarrera(c) === f));
    const ind = indicadores(sub);
    assert.equal(fac.labels[i], `${f} (n=${sub.length})`);
    assert.equal(fac.datasets[0].data[i], ind.satisfaccionTop2.pct, `${f}: satisfechos`);
    assert.equal(fac.datasets[1].data[i], ind.comparacionTop2.pct, `${f}: cumple o supera`);
    assert.equal(fac.datasets[2].data[i], ind.recontratacionSi.pct, `${f}: volvería a contratar`);
    assert.equal(fac.datasets[3].data[i], ind.competenciasGlobal.pct, `${f}: competencias`);
    // Mapa de calor: cada competencia de la facultad con su n de Bueno o Excelente
    DL.competencias.forEach(c => {
      const n = sub.filter(r => ['Bueno', 'Excelente'].includes(r.competencias[c])).length;
      assert.ok(html.includes(`title="${Calc.fmtNum(n)} de ${Calc.fmtNum(sub.length)}">${Calc.fmtPct(Calc.pct(n, sub.length))}<`), `${f} / ${c}`);
    });
  });
  // Cada carrera mencionada aparece UNA vez en la tabla comparativa, con su nombre y su número
  // de empleadores. Una facultad de una sola carrera con el mismo nombre no repite la fila.
  const { corto, esc } = await import('../js/pages/_comun.js');
  DL.CARRERAS.filter(c => PUBLICADO.menciones[c.nombre] > 0).forEach(c => {
    const unica = DL.getFacultadForCarrera(c.nombre) === c.nombre && DL.carrerasDeFacultad(c.nombre).length === 1;
    const nombre = esc(unica ? c.nombre : corto(c.nombre));
    const celda = unica ? `<strong>${nombre}</strong>` : `<span class="emp-sangria">${nombre}</span>`;
    const n = PUBLICADO.menciones[c.nombre];
    const re = new RegExp(`${celda.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?: <span[^>]*>\\*</span>)?</td>\\s*<td[^>]*>(?:<strong>)?${n}<`, 'g');
    assert.equal((html.match(re) || []).length, 1, `${c.nombre} en la tabla`);
  });
  assert.ok(html.includes('>Empleadores</th>') && !html.includes('>Menciones</th>'), 'La columna cuenta empleadores');
  // "Aceptable o menos" = 100 − Bueno/Excelente, con su conteo
  const bajas = graficos.find(g => g.id === 'cmp-bajas').config.data;
  bajas.labels.forEach((c, i) => {
    const n = R.filter(r => !['Bueno', 'Excelente'].includes(r.competencias[c])).length;
    assert.ok(Math.abs(bajas.datasets[0].data[i] - (n / R.length) * 100) <= 0.1 + 1e-9, c);
  });
  assert.ok(html.includes('4,12 <small>de 5</small>'), 'KPI de satisfacción promedio');
});

test('página por carrera: cargos, tiempo e interacción con la Universidad = conteo manual', async () => {
  const { loadCarreraPage } = await import('../js/pages/carrera.js');
  const cont = document.getElementById('page-content');
  for (const c of ['Enfermería', 'Contabilidad y Auditoría']) {
    entorno.graficos.length = 0;
    loadCarreraPage(cont, R, { tipo: 'carrera', nombre: c });
    const sub = R.filter(r => r.carreras.includes(c));
    const tiempo = entorno.graficos.find(g => g.id === 'car-tiempo').config.data;
    tiempo.labels.forEach((t, i) => {
      const n = sub.filter(r => r.tiempo === t).length;
      assert.ok(Math.abs(tiempo.datasets[0].data[i] - (n / sub.length) * 100) <= 0.1 + 1e-9, `${c}: ${t}`);
    });
    // Cargos (respuesta múltiple): % sobre quienes respondieron la P3; las etiquetas van acortadas
    const cargos = entorno.graficos.find(g => g.id === 'car-cargos').config.data;
    const orden = Calc.distribucionMultiple(sub, r => r.cargos, [...DL.CARGOS, DL.CARGO_OTRO, DL.NO_RECUERDA], { ordenarPorConteo: false }).etiquetas;
    const personas = sub.filter(r => r.cargos.length).length;
    assert.equal(cargos.labels.length, orden.length, `${c}: número de cargos`);
    orden.forEach((t, i) => {
      const n = sub.filter(r => r.cargos.includes(t)).length;
      assert.ok(Math.abs(cargos.datasets[0].data[i] - (n / personas) * 100) <= 0.1 + 1e-9, `${c}: cargo ${t}`);
    });
    assert.ok(entorno.graficos.some(g => g.id === 'car-facilidad') && entorno.graficos.some(g => g.id === 'car-contacto'), `${c}: P12 y P13`);
  }
});

test('orden de las variables: escalas, rangos y categorías sin contenido al final', async () => {
  // Rangos de tiempo de menor a mayor; "Más de 1 año" (respuesta que se cruza con otros rangos) al final
  assert.deepEqual(DL.ESCALAS.tiempo, ['Menos de 6 meses', 'De 6 meses a 1 año', 'De 1 a 2 años', 'De 3 a 5 años', 'Más de 5 años', 'Más de 1 año']);
  const { graficos } = await renderizar('../js/pages/resultados-generales.js', 'loadResultadosGeneralesPage');
  const etiquetas = (id) => graficos.find(g => g.id === id).config.data.labels;
  // Cargos de practicante a gerente, con "Otro" y "No recuerda" al final
  const cargos = etiquetas('rg-cargos');
  assert.equal(cargos.length, DL.CARGOS.length + 2);
  assert.ok(/practicante/i.test(cargos[0]), 'el primer cargo es el de practicante');
  assert.ok(/gerente/i.test(cargos[cargos.length - 3]), 'el último cargo real es gerente');
  assert.deepEqual(cargos.slice(-2), ['Otro', 'No recuerda']);
  // Escalas ordinales en su orden natural
  assert.deepEqual(etiquetas('rg-satisfaccion'), DL.ESCALAS.satisfaccion);
  assert.deepEqual(etiquetas('rg-tiempo'), DL.ESCALAS.tiempo);
  // Fortalezas y mejoras: las respuestas sin contenido concreto van al final
  const sinContenido = ['Respuesta general / no específica', 'No identifica fortalezas', 'No identifica mejoras (respuesta positiva)'];
  for (const id of ['rg-fortalezas', 'rg-mejoras']) {
    const l = etiquetas(id);
    const primera = l.findIndex(e => sinContenido.includes(e));
    assert.ok(primera > 0, `${id}: tiene respuestas sin contenido`);
    assert.ok(l.slice(primera).every(e => sinContenido.includes(e)), `${id}: ${l.slice(primera).join(' | ')}`);
  }
});

test('cruces: ningún grupo con menos de 5 casos y cada barra suma 100%', async () => {
  const { graficos, html } = await renderizar('../js/pages/comparativos.js', 'loadComparativosPage');
  for (const id of ['cmp-sat-tiempo', 'cmp-sat-sector', 'cmp-sat-relacion', 'cmp-rec-sat', 'cmp-contacto-facilidad']) {
    const d = graficos.find(g => g.id === id).config.data;
    d.labels.forEach((l, i) => {
      const n = Number(/\(n=(\d+)\)$/.exec(l)[1]);
      assert.ok(n >= 5, `${id}: ${l}`);
      const total = d.datasets.reduce((a, ds) => a + ds.data[i], 0);
      assert.ok(Math.abs(total - 100) < 0.05 + 1e-9, `${id}: ${l} suma ${total}`);
    });
  }
  const sector = graficos.find(g => g.id === 'cmp-sat-sector').config.data.labels;
  assert.ok(sector[sector.length - 1].startsWith('Otros sectores'));
  assert.equal(sector.reduce((a, l) => a + Number(/\(n=(\d+)\)$/.exec(l)[1]), 0), R.filter(r => r.satisfaccion).length);
  // Filas en el orden de la escala: de lo más bajo a lo más alto
  assert.deepEqual(graficos.find(g => g.id === 'cmp-rec-sat').config.data.labels.map(l => l.replace(/ \(n=\d+\)$/, '')),
    ['Insatisfecho, muy insatisfecho o neutral', 'Satisfecho', 'Muy satisfecho']);
  assert.deepEqual(graficos.find(g => g.id === 'cmp-contacto-facilidad').config.data.labels.map(l => l.replace(/ \(n=\d+\)$/, '')),
    ['Difícil o muy difícil', 'Ni fácil ni difícil', 'Fácil', 'Muy fácil', 'No ha realizado gestiones']);
  // "Más de 1 año" (n=1) queda fuera del cruce y se explica en el subtítulo
  assert.ok(html.includes('No se muestra &quot;Más de 1 año&quot; (n=1)') || html.includes('No se muestra "Más de 1 año" (n=1)'));
  // El mapa de calor tiene leyenda
  assert.ok(html.includes('emp-calor-leyenda'));
});

// ---------------------------------------------------------------------------
// 5. Pestañas por carrera en el menú y páginas estáticas por carrera y facultad (enlaces.html)
// ---------------------------------------------------------------------------
test('carreras y facultades: pestañas Por Carrera en el menú y cada una con su página en enlaces.html', async () => {
  const fs = require('node:fs');
  const leer = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf-8');
  const { rutasPorCarrera } = await import('../js/rutas.js');
  const { MARCA } = await import('../tools/generar_paginas_carrera.mjs');
  const rutas = rutasPorCarrera(DL);
  const index = leer('index.html');
  const app = leer('js/app.js');
  assert.ok(index.includes('id="nav-carreras"'), 'El menú debe tener el contenedor de las pestañas por carrera');
  assert.ok(app.includes('nav-section">Por Carrera'), 'El menú debe mostrar la sección Por Carrera');
  assert.ok(app.includes('nav-item-carrera') && app.includes('nav-badge'), 'Cada carrera debe ser una pestaña con sus menciones');
  assert.ok(app.includes('this.renderNavCarreras()'), 'El router debe dibujar las pestañas al cargar la base');
  assert.ok(!/href="[^"]*enlaces\.html/.test(index), 'index.html no enlaza a enlaces.html');
  assert.equal(rutas.filter(r => r.tipo === 'carrera').length, 16);
  assert.deepEqual(rutas.filter(r => r.tipo === 'facultad').map(r => r.nombre), ['Ciencias de la Salud', 'Negocios', 'Ingeniería', 'Derecho y Ciencia Política']);
  const enlaces = leer('enlaces.html');
  const listados = [...enlaces.matchAll(/href="((?:carrera|facultad)\/[^"]+)\/"/g)].map(m => m[1]);
  assert.deepEqual(listados, rutas.map(r => r.ruta), 'enlaces.html lista todas las vistas, en orden');
  for (const r of rutas) {
    const pagina = leer(`${r.ruta}/index.html`);
    assert.ok(pagina.includes(MARCA) && pagina.includes('<base href="../../">'), r.ruta);
    assert.ok(pagina.includes(`window.VISTA_FIJA = ${JSON.stringify(r.ruta)};`), `${r.ruta}: vista fija`);
    // La página generada es index.html + 3 líneas: si index cambia, hay que regenerar
    const sinGenerado = pagina.replace(`\n  ${MARCA}\n  <base href="../../">`, '')
      .replace(/<title>.*? · /, '<title>').replace(/\s*<script>window\.VISTA_FIJA = [^<]*<\/script>/, '');
    assert.equal(sinGenerado, index, `${r.ruta} desactualizada: ejecuta node tools/generar_paginas_carrera.mjs`);
    assert.ok(enlaces.includes(`(${r.n} ${r.n === 1 ? 'empleador' : 'empleadores'})`), `${r.ruta}: n en enlaces`);
  }
  assert.ok(leer('js/app.js').includes('window.VISTA_FIJA'), 'El router atiende la vista fija');
});

test('KPI y gráfico de barras: la suma de los segmentos positivos es el % del KPI (general, carreras y facultades)', async () => {
  const { indicadores } = await import('../js/pages/_comun.js');
  const grupos = [['General', R],
    ...DL.FACULTADES.map(f => [f, R.filter(r => r.carreras.some(c => DL.getFacultadForCarrera(c) === f))]),
    ...[...new Set(R.flatMap(r => r.carreras))].map(c => [c, R.filter(r => r.carreras.includes(c))])];
  let revisados = 0;
  for (const [nombre, sub] of grupos) {
    if (!sub.length) continue;
    const ind = indicadores(sub);
    for (const [dist, kpi, pos] of [[ind.satisfaccion, ind.satisfaccionTop2, DL.POSITIVOS.satisfaccion],
      [ind.comparacion, ind.comparacionTop2, DL.POSITIVOS.comparacion], [ind.recontratacion, ind.recontratacionSi, ['Sí']]]) {
      const barras = dist.etiquetas.reduce((a, e, i) => a + (pos.includes(e) ? dist.porcentajes[i] : 0), 0);
      assert.ok(casi(barras, kpi.pct, 1e-6), `${nombre}: barras ${barras} vs KPI ${kpi.pct}`);
      assert.ok(casi(suma(dist.porcentajes), 100, 1e-6), `${nombre}: suma ${suma(dist.porcentajes)}`);
    }
    revisados++;
  }
  assert.ok(revisados >= 20, `solo ${revisados} grupos`);
});
