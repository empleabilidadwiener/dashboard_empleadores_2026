// tests/_entorno.mjs — Entorno mínimo para ejecutar las páginas en Node sin navegador.
// Simula document/window, registra cada gráfico que se crea (Chart) y carga la base real.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

class ElementoFalso {
  constructor(id) { this.id = id; this._html = ''; this.value = ''; this.style = {}; this.listeners = {}; this.textContent = ''; }
  set innerHTML(v) { this._html = String(v); }
  get innerHTML() { return this._html; }
  addEventListener(ev, fn) { (this.listeners[ev] ||= []).push(fn); }
  dispatch(ev) { (this.listeners[ev] || []).forEach(fn => fn({ target: this })); }
  querySelectorAll() { return []; }
  closest() { return null; }
  get classList() { return { add() {}, remove() {}, toggle() {}, contains() { return false; } }; }
}

export function crearEntorno() {
  const elementos = new Map();
  const graficos = [];
  const document = {
    getElementById(id) {
      if (!elementos.has(id)) elementos.set(id, new ElementoFalso(id));
      return elementos.get(id);
    },
    querySelectorAll() { return []; },
    querySelector() { return null; },
    addEventListener() {},
    readyState: 'complete'
  };
  class ChartFalso {
    constructor(el, config) { this.el = el; this.config = config; graficos.push({ id: el.id, config }); }
    destroy() {}
    static getChart() { return null; }
    static register() {}
  }
  globalThis.window = globalThis;
  globalThis.document = document;
  globalThis.Chart = ChartFalso;
  globalThis.XLSX = require(path.join(RAIZ, 'js/vendor/xlsx.full.min.js'));
  globalThis.DataLoader = require(path.join(RAIZ, 'js/dataLoader.js'));
  globalThis.Calc = require(path.join(RAIZ, 'js/calculations.js'));
  require(path.join(RAIZ, 'js/graficos.js'));
  return { document, elementos, graficos };
}

export function cargarBase() {
  const DL = globalThis.DataLoader || require(path.join(RAIZ, 'js/dataLoader.js'));
  const XLSX = globalThis.XLSX || require(path.join(RAIZ, 'js/vendor/xlsx.full.min.js'));
  const wb = XLSX.read(fs.readFileSync(path.join(RAIZ, 'data/base_empleadores.xlsx')), { type: 'buffer', cellDates: true });
  return DL.loadFromWorkbook(XLSX, wb);
}
