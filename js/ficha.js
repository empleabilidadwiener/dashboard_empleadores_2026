// js/ficha.js — Datos de la ficha técnica que NO están en la base (universo, fechas de cada canal).
// Fuente: "Ficha técnica" adjunta al correo de Angie Torres (14 dic 2026).
// Lo que sí se puede calcular desde la base (n, menciones, %), se calcula; las cifras publicadas
// en la ficha se guardan aparte en PUBLICADO solo para comprobar que la dashboard coincide.

export const FICHA = {
  universo: 1079,
  universoDescripcion: 'Empleadores registrados en el periodo 2025 – 2026',
  periodo: 'Octubre – diciembre 2026',
  nivelConfianza: 95,
  canales: [
    { canal: 'BPO', nombre: 'Llamadas telefónicas (BPO)', fechas: '26 nov – 4 dic 2026' },
    { canal: 'Redes Sociales', nombre: 'Redes sociales', fechas: '3 – 10 dic 2026' },
    { canal: 'Web', nombre: 'Web (Café con talento)', fechas: '1 – 5 oct 2026' }
  ],
  indicadores: ['Características de la empresa', 'Desempeño (competencias)', 'Satisfacción general y comparación', 'Fortalezas', 'Oportunidades de mejora', 'Recontratación', 'Facilidad de interacción con la Universidad']
};

// Cifras tal como aparecen en la ficha técnica (para la verificación automática en tests/).
export const PUBLICADO = {
  encuestasValidas: 156,
  tasaRespuesta: 14.5,
  margenError: 7.3,
  canales: { BPO: 138, 'Redes Sociales': 12, Web: 6 },
  carrerasPorEmpleador: { 1: 128, 2: 20, 3: 6, 4: 1, 5: 1 },
  totalMencionesCarrera: 195,
  promedioCarreras: 1.25,
  multiples: { P2: 195, P3: 189, P9: 242, P10: 194, 'P12.1': 18 },
  personasP12_1: 12,
  menciones: {
    'Farmacia y Bioquímica': 45,
    'Enfermería': 26,
    'Administración y Dirección de Empresas': 17,
    'Administración y Marketing': 16,
    'Administración y Negocios Internacionales': 15,
    'Contabilidad y Auditoría': 10,
    'Ingeniería de Sistemas e Informática': 10,
    'Tecnología Médica en Laboratorio Clínico y Anatomía Patológica': 9,
    'Psicología': 8,
    'Tecnología Médica en Terapia Física y Rehabilitación': 8,
    'Ingeniería Industrial y de Gestión Empresarial': 6,
    'Odontología': 6,
    'Medicina Humana': 5,
    'Administración en Turismo y Hotelería': 4,
    'Derecho y Ciencia Política': 4,
    'Nutrición y Dietética': 3,
    'Otras carreras': 3,
    'No recuerda': 0,
    'Obstetricia': 0
  }
};
