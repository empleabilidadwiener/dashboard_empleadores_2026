// js/rutas.js — Vistas por facultad y carrera (el menú las usa para las pestañas Por Carrera).

/**
 * Lista de vistas en el orden pedido (Salud, Negocios, Ingeniería, Derecho):
 * cada facultad seguida de sus carreras mencionadas, de más a menos menciones.
 * La usan el router (menú Por Carrera) y tools/generar_paginas_carrera.mjs (enlaces.html).
 */
export function rutasPorCarrera(DL) {
  const rutas = [];
  DL.FACULTADES.forEach(fac => {
    const conteos = DL.carrerasDeFacultad(fac)
      .map(c => ({ c, n: DL.registros.filter(r => r.carreras.includes(c)).length }))
      .filter(x => x.n > 0)
      .sort((a, b) => b.n - a.n || a.c.localeCompare(b.c));
    if (!conteos.length) return;
    const deLaFacultad = DL.carrerasDeFacultad(fac);
    const nFac = DL.registros.filter(r => r.carreras.some(c => deLaFacultad.includes(c))).length;
    rutas.push({ tipo: 'facultad', nombre: fac, facultad: fac, n: nFac, ruta: 'facultad/' + DL.slug(fac) });
    conteos.forEach(({ c, n }) => rutas.push({ tipo: 'carrera', nombre: c, facultad: fac, n, ruta: 'carrera/' + DL.slug(c) }));
  });
  return rutas;
}
