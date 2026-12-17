// js/dataLoader.js — Lee la base de la Encuesta a Empleadores 2026 y la convierte en registros
// normalizados (un registro por empleador encuestado).
//
// Las columnas se ubican por el TEXTO de su encabezado (no por posición), para que la carga no se
// rompa si el área agrega o reordena columnas. Si falta una columna obligatoria, la carga falla
// con un mensaje que dice cuál, en vez de dibujar gráficos con datos vacíos.
//
// Funciona en el navegador (window.DataLoader) y en Node (module.exports) para los tests.

(function (root) {
  'use strict';

  const clean = (v) => {
    if (v === null || v === undefined) return '';
    return String(v).replace(/_x000D_/g, '').replace(/\s+/g, ' ').trim();
  };
  const normHeader = (h) => clean(h).toLowerCase();

  // ------------------------------------------------------------------
  // Catálogos (orden oficial de cada escala / lista)
  // ------------------------------------------------------------------
  const CARRERAS = [
    { nombre: 'Enfermería', facultad: 'Ciencias de la Salud' },
    { nombre: 'Farmacia y Bioquímica', facultad: 'Ciencias de la Salud' },
    { nombre: 'Medicina Humana', facultad: 'Ciencias de la Salud' },
    { nombre: 'Nutrición y Dietética', facultad: 'Ciencias de la Salud' },
    { nombre: 'Obstetricia', facultad: 'Ciencias de la Salud' },
    { nombre: 'Odontología', facultad: 'Ciencias de la Salud' },
    { nombre: 'Psicología', facultad: 'Ciencias de la Salud' },
    { nombre: 'Tecnología Médica en Laboratorio Clínico y Anatomía Patológica', facultad: 'Ciencias de la Salud' },
    { nombre: 'Tecnología Médica en Terapia Física y Rehabilitación', facultad: 'Ciencias de la Salud' },
    { nombre: 'Administración en Turismo y Hotelería', facultad: 'Negocios' },
    { nombre: 'Administración y Dirección de Empresas', facultad: 'Negocios' },
    { nombre: 'Administración y Marketing', facultad: 'Negocios' },
    { nombre: 'Administración y Negocios Internacionales', facultad: 'Negocios' },
    { nombre: 'Contabilidad y Auditoría', facultad: 'Negocios' },
    { nombre: 'Ingeniería de Sistemas e Informática', facultad: 'Ingeniería' },
    { nombre: 'Ingeniería Industrial y de Gestión Empresarial', facultad: 'Ingeniería' },
    { nombre: 'Derecho y Ciencia Política', facultad: 'Derecho y Ciencia Política' }
  ];
  // Orden pedido por Angie para las pestañas por carrera.
  const FACULTADES = ['Ciencias de la Salud', 'Negocios', 'Ingeniería', 'Derecho y Ciencia Política'];
  const OTRAS_CARRERAS = 'Otras carreras';
  const NO_RECUERDA = 'No recuerda';

  const CARGOS = [
    'Practicante Pre Profesional /Internista', 'Practicas Profesional', 'Técnico', 'Asistente',
    'Analista', 'Coordinador', 'Especialista/Supervisor', 'Jefe', 'Gerente/Directivo'
  ];
  const CARGO_OTRO = 'Otro';

  const ESCALAS = {
    nivel: ['Estudiantes', 'Egresados', 'Estudiantes y egresados'],
    // De menor a mayor. "Más de 1 año" no es opción del cuestionario y se cruza con las demás: va al final.
    tiempo: ['Menos de 6 meses', 'De 6 meses a 1 año', 'De 1 a 2 años', 'De 3 a 5 años', 'Más de 5 años', 'Más de 1 año'],
    competencia: ['Muy bajo', 'Bajo', 'Aceptable', 'Bueno', 'Excelente'],
    satisfaccion: ['Muy insatisfecho', 'Insatisfecho', 'Ni satisfecho ni insatisfecho', 'Satisfecho', 'Muy satisfecho'],
    comparacion: ['No cumple las expectativas', 'Cumple parcialmente las expectativas', 'Cumple las expectativas', 'Supera las expectativas'],
    recontratacion: ['Sí', 'Tal vez', 'No'],
    facilidad: ['Muy difícil', 'Difícil', 'Ni fácil ni difícil', 'Fácil', 'Muy fácil', 'No he realizado ninguna gestión'],
    contacto: [
      'Sí, me gustaría recibir información y conocer las alternativas de apoyo.',
      'Ya mantengo contacto con un representante de la Universidad.',
      'No, por el momento.',
      'No especifica'
    ],
    canal: ['BPO', 'Redes Sociales', 'Web']
  };

  // Valores "positivos" de cada escala (Top-2 box), usados en KPI y tablas.
  const POSITIVOS = {
    competencia: ['Bueno', 'Excelente'],
    satisfaccion: ['Satisfecho', 'Muy satisfecho'],
    comparacion: ['Cumple las expectativas', 'Supera las expectativas'],
    facilidad: ['Fácil', 'Muy fácil']
  };
  const FACILIDAD_SIN_GESTION = 'No he realizado ninguna gestión';

  // ------------------------------------------------------------------
  // Ubicación de columnas por encabezado
  // ------------------------------------------------------------------
  const COLS = {
    nro: { test: h => h === 'nro', requerida: true },
    fecha: { test: h => h.startsWith('marca temporal') },
    empresa: { test: h => h.includes('nombre de la empresa') },
    sector: { test: h => h.includes('sector económico'), requerida: true },
    nivel: { test: h => h.startsWith('1.') && h.includes('nivel académico'), requerida: true },
    tiempo: { test: h => h.startsWith('4.') && h.includes('cuánto tiempo'), requerida: true },
    relacion: { test: h => h.startsWith('5.') && h.includes('relación laboral'), requerida: true },
    satisfaccion: { test: h => h.includes('7. satisfacción general'), requerida: true },
    comparacion: { test: h => h.startsWith('8.') && h.includes('en comparación'), requerida: true },
    fortalezaTexto: { test: h => h.startsWith('9.') && h.includes('fortalezas') },
    fortaleza1: { test: h => h === 'fortaleza_categoría 1', requerida: true },
    fortaleza2: { test: h => h === 'fortaleza_categoría 2', requerida: true },
    mejoraTexto: { test: h => h.startsWith('10.') && h.includes('oportunidades de mejora') },
    mejora1: { test: h => h === 'mejora_categoría 1', requerida: true },
    mejora2: { test: h => h === 'mejora_categoría 2', requerida: true },
    recontratacion: { test: h => h.startsWith('11.') && h.includes('volver a contratar'), requerida: true },
    motivoNo: { test: h => h.startsWith('11.1') },
    facilidad: { test: h => h.startsWith('12.') && h.includes('fácil o difícil'), requerida: true },
    dificultadCategoria: { test: h => h === '12.1_categoría', requerida: true },
    contacto: { test: h => h.startsWith('13.'), requerida: true },
    canal: { test: h => h.startsWith('canal de aplicación'), requerida: true },
    noRecuerdaCarrera: { test: h => h === 'opción_no recuerda', requerida: true },
    otraCarrera: { test: h => h.startsWith('carrera_otra'), requerida: true },
    noRecuerdaCargo: { test: h => h === 'opción_no recuerda (cargo)', requerida: true },
    otroCargo: { test: h => h.startsWith('cargo_otro'), requerida: true }
  };

  const stripAccents = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const keyOf = (s) => stripAccents(clean(s).toLowerCase()).replace(/[.\s]+$/g, '');

  function mapHeaders(headers) {
    const map = {};
    const faltan = [];
    const usados = new Set();
    for (const [campo, def] of Object.entries(COLS)) {
      const encontrados = headers.filter(h => def.test(normHeader(h)));
      if (encontrados.length > 1) throw new Error(`La columna para "${campo}" aparece ${encontrados.length} veces en la base.`);
      if (encontrados.length === 1) { map[campo] = encontrados[0]; usados.add(encontrados[0]); }
      else if (def.requerida) faltan.push(campo);
    }
    // Carreras (Carrera1_... a Carrera17_...) y cargos (Cargo1_... a Cargo9_...)
    map.carreras = {};
    for (const c of CARRERAS) {
      const h = headers.find(x => /^carrera\s*\d+_/i.test(clean(x)) && keyOf(clean(x).replace(/^carrera\s*\d+_/i, '')) === keyOf(c.nombre));
      if (!h) faltan.push(`Carrera: ${c.nombre}`); else map.carreras[c.nombre] = h;
    }
    map.cargos = {};
    for (const c of CARGOS) {
      const h = headers.find(x => /^cargo\d+_/i.test(clean(x)) && keyOf(clean(x).replace(/^cargo\d+_/i, '')) === keyOf(c));
      if (!h) faltan.push(`Cargo: ${c}`); else map.cargos[c] = h;
    }
    // Competencias (P6): una columna por competencia, nombre entre corchetes
    map.competencias = {};
    headers.forEach(h => {
      const t = clean(h);
      if (/^instrucci[oó]n:/i.test(t)) {
        const m = t.match(/\[([^\]]+)\]\s*$/);
        if (m) map.competencias[m[1].trim()] = h;
      }
    });
    if (Object.keys(map.competencias).length === 0) faltan.push('Competencias (P6)');
    if (faltan.length) throw new Error('Faltan columnas en la base: ' + faltan.join(', '));
    return map;
  }

  // ------------------------------------------------------------------
  // Normalización de valores
  // ------------------------------------------------------------------
  function matchScale(value, escala, campo, avisos, nro) {
    const v = clean(value);
    if (!v) { avisos.push(`Fila ${nro}: "${campo}" vacío.`); return null; }
    const k = keyOf(v);
    const sinNumero = keyOf(v.replace(/^\d+\s+/, ''));
    // 1) coincidencia exacta; 2) exacta sin el número inicial ("4 Fácil"). Nunca por prefijo:
    //    "Estudiantes y egresados" no debe contarse como "Estudiantes".
    const hit = escala.find(op => keyOf(op) === k) || escala.find(op => keyOf(op) === sinNumero);
    if (hit) return hit;
    // Valores de la P12 vienen con número delante ("4 Fácil") y la opción 6 es larga.
    if (campo === 'facilidad' && /^6\s/.test(v)) return FACILIDAD_SIN_GESTION;
    avisos.push(`Fila ${nro}: valor no reconocido en "${campo}": "${v}".`);
    return v; // se conserva para que se vea en los gráficos y no se pierda en silencio
  }

  function splitList(v) {
    return clean(v).split(/\s*,\s*/).map(s => s.trim()).filter(Boolean);
  }

  function parseRows(rows) {
    if (!Array.isArray(rows) || rows.length === 0) throw new Error('La base no tiene filas.');
    const headers = Object.keys(rows[0]);
    const map = mapHeaders(headers);
    const avisos = [];
    const competencias = Object.keys(map.competencias);

    const registros = rows
      .filter(r => clean(r[map.nro]) !== '')
      .map((r, i) => {
        const nro = clean(r[map.nro]) || String(i + 1);
        const carreras = [];
        CARRERAS.forEach(c => { if (clean(r[map.carreras[c.nombre]])) carreras.push(c.nombre); });
        const otras = clean(r[map.otraCarrera]);
        const otrasLista = otras ? splitList(otras) : [];
        otrasLista.forEach(() => carreras.push(OTRAS_CARRERAS));
        // Solo se considera "No recuerda" cuando el empleador no marcó ninguna carrera
        if (carreras.length === 0 && clean(r[map.noRecuerdaCarrera])) carreras.push(NO_RECUERDA);
        if (carreras.length === 0) avisos.push(`Fila ${nro}: no tiene ninguna carrera marcada.`);

        const cargos = [];
        CARGOS.forEach(c => { if (clean(r[map.cargos[c]])) cargos.push(c); });
        if (clean(r[map.otroCargo])) cargos.push(CARGO_OTRO);
        if (clean(r[map.noRecuerdaCargo])) cargos.push(NO_RECUERDA);
        if (cargos.length === 0) avisos.push(`Fila ${nro}: no tiene ningún cargo marcado.`);

        const comp = {};
        competencias.forEach(c => { comp[c] = matchScale(r[map.competencias[c]], ESCALAS.competencia, `Competencia ${c}`, avisos, nro); });

        const cats = (a, b) => [clean(r[a]), clean(r[b])].filter(Boolean);
        const dificultad = clean(r[map.dificultadCategoria]) ? splitList(r[map.dificultadCategoria]) : [];

        return {
          nro,
          fecha: r[map.fecha] ?? null,
          empresa: clean(r[map.empresa]),
          sector: clean(r[map.sector]) || 'Sin dato',
          nivel: matchScale(r[map.nivel], ESCALAS.nivel, 'nivel', avisos, nro),
          carreras,
          otrasCarrerasTexto: otrasLista,
          cargos,
          cargoOtroTexto: clean(r[map.otroCargo]),
          tiempo: matchScale(r[map.tiempo], ESCALAS.tiempo, 'tiempo', avisos, nro),
          relacion: clean(r[map.relacion]) || 'Sin dato',
          competencias: comp,
          satisfaccion: matchScale(r[map.satisfaccion], ESCALAS.satisfaccion, 'satisfaccion', avisos, nro),
          comparacion: matchScale(r[map.comparacion], ESCALAS.comparacion, 'comparacion', avisos, nro),
          fortalezaTexto: clean(r[map.fortalezaTexto]),
          fortalezas: cats(map.fortaleza1, map.fortaleza2),
          mejoraTexto: clean(r[map.mejoraTexto]),
          mejoras: cats(map.mejora1, map.mejora2),
          recontratacion: matchScale(r[map.recontratacion], ESCALAS.recontratacion, 'recontratacion', avisos, nro),
          motivoNo: clean(r[map.motivoNo]),
          facilidad: matchScale(r[map.facilidad], ESCALAS.facilidad, 'facilidad', avisos, nro),
          dificultades: dificultad,
          contacto: matchScale(r[map.contacto], ESCALAS.contacto, 'contacto', avisos, nro),
          canal: matchScale(r[map.canal], ESCALAS.canal, 'canal', avisos, nro)
        };
      });

    // Coherencia: la P12.1 solo la responden quienes calificaron Difícil o Muy difícil.
    registros.forEach(r => {
      const dificil = r.facilidad === 'Difícil' || r.facilidad === 'Muy difícil';
      if (r.dificultades.length && !dificil) avisos.push(`Fila ${r.nro}: tiene motivo de dificultad (P12.1) sin haber marcado Difícil/Muy difícil.`);
      if (!r.dificultades.length && dificil) avisos.push(`Fila ${r.nro}: marcó Difícil/Muy difícil pero no tiene motivo (P12.1).`);
    });

    return { registros, competencias, avisos };
  }

  function parseCategoriasSheet(aoa) {
    // Hoja "Categorías": tres bloques de (Categoría, Menciones) con un total al final.
    const bloques = { fortalezas: 0, mejoras: 3, dificultad: 6 };
    const out = {};
    for (const [k, col] of Object.entries(bloques)) {
      const items = [];
      let total = null;
      for (let i = 2; i < aoa.length; i++) {
        const cat = clean((aoa[i] || [])[col]);
        const val = (aoa[i] || [])[col + 1];
        if (!cat) continue;
        if (/^total menciones/i.test(cat)) { total = Number(val); continue; }
        if (/^personas que respondieron|^nota/i.test(cat)) continue;
        if (val === null || val === undefined || val === '') continue;
        items.push({ categoria: cat, menciones: Number(val) });
      }
      out[k] = { items, total };
    }
    return out;
  }

  const DataLoader = {
    CARRERAS, FACULTADES, OTRAS_CARRERAS, NO_RECUERDA, CARGOS, CARGO_OTRO, ESCALAS, POSITIVOS, FACILIDAD_SIN_GESTION,
    registros: [],
    competencias: [],
    avisos: [],
    categoriasHoja: null,
    isLoaded: false,

    parseRows,
    parseCategoriasSheet,

    loadFromWorkbook(XLSXlib, workbook) {
      const hoja = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSXlib.utils.sheet_to_json(hoja, { defval: null, raw: true });
      const res = parseRows(rows);
      this.registros = res.registros;
      this.competencias = res.competencias;
      this.avisos = res.avisos;
      const cat = workbook.SheetNames.find(n => /categor/i.test(n));
      this.categoriasHoja = cat ? parseCategoriasSheet(XLSXlib.utils.sheet_to_json(workbook.Sheets[cat], { header: 1, defval: null, raw: true })) : null;
      this.isLoaded = true;
      if (this.avisos.length && typeof console !== 'undefined') console.warn('[DataLoader] Avisos de calidad de datos:', this.avisos);
      return this;
    },

    async load(url) {
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`No se encontró ${url}`);
      const buf = await resp.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array', cellDates: true });
      return this.loadFromWorkbook(XLSX, wb);
    },

    getFacultadForCarrera(nombre) {
      const c = CARRERAS.find(x => x.nombre === nombre);
      return c ? c.facultad : null;
    },

    carrerasDeFacultad(facultad) {
      return CARRERAS.filter(c => c.facultad === facultad).map(c => c.nombre);
    },

    slug(texto) {
      return stripAccents(String(texto)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    }
  };

  root.DataLoader = DataLoader;
  if (typeof module !== 'undefined' && module.exports) module.exports = DataLoader;
})(typeof window !== 'undefined' ? window : globalThis);
