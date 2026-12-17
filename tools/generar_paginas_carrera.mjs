#!/usr/bin/env node
// tools/generar_paginas_carrera.mjs — Genera las páginas estáticas por facultad y por carrera
// (facultad/<slug>/index.html y carrera/<slug>/index.html) y el índice enlaces.html,
// con el mismo esquema que tools/generar_paginas_filtro.js de la dashboard de egresados.
//
// Uso, desde la carpeta de la dashboard:   node tools/generar_paginas_carrera.mjs
// Volver a ejecutarlo si cambia index.html o la base trae carreras nuevas.
// Solo escribe las carpetas generadas y enlaces.html; borra únicamente lo que generó antes.
import fs from 'node:fs';
import path from 'node:path';
import { crearEntorno, cargarBase, RAIZ } from '../tests/_entorno.mjs';

export const MARCA = '<!-- Generado por tools/generar_paginas_carrera.mjs: no editar a mano -->';
const ruta = relativa => path.join(RAIZ, relativa);

const escapar = texto => String(texto)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function construirPagina(plantilla, nombre, vista) {
  const pagina = plantilla
    .replace(/<meta charset="UTF-8">/i, m => `${m}\n  ${MARCA}\n  <base href="../../">`)
    .replace(/<title>(.*?)<\/title>/, (_, titulo) => `<title>${escapar(nombre)} · ${titulo}</title>`)
    .replace(/(\s*)<script type="module" src="js\/app\.js/, (m, sangria) =>
      `${sangria}<script>window.VISTA_FIJA = ${JSON.stringify(vista).replace(/</g, '\\u003c')};</script>${m}`);
  for (const requerido of ['<base href', 'window.VISTA_FIJA', MARCA]) {
    if (!pagina.includes(requerido)) throw new Error(`index.html no tiene la estructura esperada (${requerido})`);
  }
  return pagina;
}

function limpiar(carpeta) {
  if (!fs.existsSync(ruta(carpeta))) return;
  for (const nombre of fs.readdirSync(ruta(carpeta))) {
    const indice = ruta(`${carpeta}/${nombre}/index.html`);
    if (fs.existsSync(indice) && fs.readFileSync(indice, 'utf-8').includes(MARCA)) {
      fs.rmSync(indice);
      if (!fs.readdirSync(path.dirname(indice)).length) fs.rmdirSync(path.dirname(indice));
    }
  }
  if (!fs.readdirSync(ruta(carpeta)).length) fs.rmdirSync(ruta(carpeta));
}

export async function generar() {
  crearEntorno();
  const DL = cargarBase();
  const { rutasPorCarrera } = await import('../js/rutas.js');
  const rutas = rutasPorCarrera(DL);
  const plantilla = fs.readFileSync(ruta('index.html'), 'utf-8');
  const titulo = (plantilla.match(/<title>(.*?)<\/title>/) || [])[1] || 'Dashboard';

  ['facultad', 'carrera'].forEach(limpiar);
  rutas.forEach(r => {
    fs.mkdirSync(ruta(r.ruta), { recursive: true });
    fs.writeFileSync(ruta(`${r.ruta}/index.html`), construirPagina(plantilla, r.nombre, r.ruta));
  });

  const enlace = r => `<a href="${r.ruta}/">${escapar(r.nombre)}</a> <span class="n">(${r.n} ${r.n === 1 ? 'empleador' : 'empleadores'})</span>`;
  const secciones = rutas.filter(r => r.tipo === 'facultad').map(f =>
    `<h2>${enlace(f)}</h2>\n<ul>\n` +
    rutas.filter(r => r.tipo === 'carrera' && r.facultad === f.nombre).map(c => `  <li>${enlace(c)}</li>`).join('\n') +
    '\n</ul>');

  fs.writeFileSync(ruta('enlaces.html'), `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  ${MARCA}
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <link rel="icon" type="image/svg+xml" href="favicon.svg">
  <title>Enlaces · ${titulo}</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 680px; margin: 32px auto; padding: 0 16px; line-height: 1.7; color: #0a1b44; }
    h1 { font-size: 22px; } h2 { font-size: 17px; margin: 24px 0 4px; }
    a { color: #0a1b44; } .n { color: #64748b; font-size: 0.9em; }
  </style>
</head>
<body>
<h1>${titulo}: enlaces por facultad y carrera</h1>
<p><a href="./">Dashboard completa (sin filtro)</a></p>
${secciones.join('\n')}
<p class="n">La base de cada página son los empleadores que mencionaron la carrera (o alguna carrera de la facultad). Las carreras sin menciones no tienen página.</p>
</body>
</html>
`);
  return rutas;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const rutas = await generar();
  const nFac = rutas.filter(r => r.tipo === 'facultad').length;
  console.log(`${rutas.length} páginas generadas (${nFac} en facultad/, ${rutas.length - nFac} en carrera/) + enlaces.html`);
}
