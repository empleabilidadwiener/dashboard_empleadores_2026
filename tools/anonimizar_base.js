#!/usr/bin/env node
// Genera data/base_empleadores.xlsx a partir de la base que entrega el área, quitando los datos
// personales de quien respondió (nombre y teléfono). Ningún gráfico los usa, y así no quedan
// guardados en el repositorio.
//
// Uso: node tools/anonimizar_base.js "ruta/a/Encuesta Empleadores Wiener 2026 - Base unificada - Limpia.xlsx"

const fs = require('fs');
const path = require('path');
const XLSX = require(path.join(__dirname, '..', 'js/vendor/xlsx.full.min.js'));

const origen = process.argv[2];
if (!origen) { console.error('Indica la ruta de la base original.'); process.exit(1); }

const PERSONALES = [/nombre y apellido/i, /tel[eé]fono/i];

const libro = XLSX.read(fs.readFileSync(origen), { type: 'buffer', cellDates: true });
const salida = XLSX.utils.book_new();

for (const nombreHoja of libro.SheetNames) {
  const hoja = libro.Sheets[nombreHoja];
  const filas = XLSX.utils.sheet_to_json(hoja, { header: 1, raw: true, defval: null });
  let limpias = filas;
  if (nombreHoja === libro.SheetNames[0]) {
    const encabezado = filas[0] || [];
    const quitar = new Set(encabezado
      .map((h, i) => (PERSONALES.some(rx => rx.test(String(h || ''))) ? i : -1))
      .filter(i => i >= 0));
    if (quitar.size !== 2) {
      console.error(`Se esperaban 2 columnas personales (nombre y teléfono) y se encontraron ${quitar.size}.`);
      process.exit(1);
    }
    limpias = filas.map(f => f.filter((_, i) => !quitar.has(i)));
    console.log(`Hoja "${nombreHoja}": ${filas.length - 1} respuestas, columnas quitadas: ${[...quitar].map(i => encabezado[i]).join(' | ')}`);
  }
  XLSX.utils.book_append_sheet(salida, XLSX.utils.aoa_to_sheet(limpias, { cellDates: true }), nombreHoja);
}

const destino = path.join(__dirname, '..', 'data', 'base_empleadores.xlsx');
fs.writeFileSync(destino, XLSX.write(salida, { type: 'buffer', bookType: 'xlsx', compression: true }));
console.log('Escrito:', path.relative(process.cwd(), destino));
