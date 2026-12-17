# Dashboard · Encuesta a Empleadores 2026

Dashboard de la encuesta a empleadores de la Universidad Norbert Wiener (octubre – diciembre 2026, 156 empleadores).
Usa el mismo diseño que la dashboard de egresados (`css/styles.css`, Chart.js, tarjetas `exec-*`).

## Páginas

| Página | Contenido |
| --- | --- |
| Resumen Ejecutivo | 6 KPI, satisfacción, comparación, competencias, recontratación, facultades, sector y menciones por carrera |
| Resultados Generales | Todas las preguntas, de P1 a P13 |
| Fortalezas y Mejoras | Categorías de P9 y P10 y las respuestas textuales (sin filtros) |
| Comparativos y Cruces | Puntajes promedio, comparativo por facultad y carrera, mapa de calor de competencias y cruces entre preguntas |
| Ficha Técnica | Universo, tasa de respuesta, margen de error, canales, respuestas por semana, menciones por carrera y preguntas múltiples |
| Por Carrera | Una pestaña en el menú por cada carrera mencionada, agrupadas por facultad en el orden Salud → Negocios → Ingeniería → Derecho, con su número de menciones |

## Páginas por carrera y facultad

La sección **Por Carrera** del menú lateral muestra una pestaña por cada carrera mencionada (las carreras sin menciones
no aparecen), agrupadas por facultad en el orden Salud → Negocios → Ingeniería → Derecho. Se generan desde la base al
cargar la dashboard y funcionan con rutas como `#carrera/<slug>`.

Además, `enlaces.html` lista las páginas estáticas `facultad/<slug>/` y `carrera/<slug>/` para enlazar directamente
cada vista. Cada una es una copia de `index.html` que fija su vista con `window.VISTA_FIJA`. Se generan con:

```bash
node tools/generar_paginas_carrera.mjs
```

Hay que volver a ejecutarlo si cambia `index.html` o si la base trae carreras nuevas (las pruebas avisan si quedaron desactualizadas).

## Ver la dashboard

> **GitHub Pages:** el archivo vacío `.nojekyll` en la raíz es obligatorio. Sin él, Jekyll descarta `js/pages/_comun.js` (empieza con guion bajo) y la dashboard carga vacía, sin KPI ni gráficos.

Necesita un servidor local (los navegadores no cargan módulos ni el Excel desde `file://`):

```bash
npm run serve        # o: python3 -m http.server 8080
```

y abrir `http://localhost:8080`.

## Datos

- `data/base_empleadores.xlsx`: base unificada y limpia **sin nombre ni teléfono** de los informantes.
- Para actualizarla desde una nueva versión de la base original:

```bash
node tools/anonimizar_base.js "ruta/a/Encuesta Empleadores Wiener 2026 - Base unificada - Limpia.xlsx"
```

- El universo (1 079) y las fechas de cada canal están en `js/ficha.js`, porque no vienen en la base.

## Reglas de cálculo

- Los porcentajes se redondean a un decimal y cada distribución suma exactamente 100% (método del mayor residuo). Dos respuestas con el mismo número de casos muestran siempre el mismo porcentaje, salvo que no haya forma de cuadrar el 100% sin separarlas.
- "Bueno + Excelente", "Satisfecho + Muy satisfecho" y "Cumple + Supera" se redondean como grupo y luego se reparten, así el valor de la tabla coincide con la suma de los segmentos del gráfico.
- Facilidad de interacción (P12): el % de "Fácil + Muy fácil" se calcula sobre quienes sí hicieron gestiones (se excluye "No he realizado ninguna gestión").
- Por carrera: la base son los empleadores que mencionaron la carrera. Quien mencionó varias carreras cuenta en cada una.
- Carreras con menos de 10 menciones muestran un aviso de resultados referenciales.
- Puntajes promedio: cada escala se lleva a 1–5 (P6: Muy bajo = 1 … Excelente = 5; P7: Muy insatisfecho = 1 … Muy satisfecho = 5).
- Cruces: cada fila suma 100% y lleva entre paréntesis su número de empleadores. Muestran cómo se reparten las respuestas, no causa y efecto.

## Orden y presentación

- Las escalas van en su orden natural, de lo más bajo a lo más alto (satisfacción, comparación, facilidad, competencias). Los rangos de tiempo van de menor a mayor y "Más de 1 año" (que se cruza con otros rangos) va al final. Los cargos van de practicante a gerente.
- Las categorías sin contenido concreto ("Otro", "No recuerda", "Respuesta general / no específica", "No identifica…") van siempre al final; el resto se ordena de mayor a menor.
- En los cruces, los grupos con menos de 5 empleadores se juntan ("Otros sectores", "Otras relaciones", "Insatisfecho, muy insatisfecho o neutral", "Difícil o muy difícil") o, si no se pueden juntar, se dejan fuera con una nota. Así un solo caso no aparece como 100%.
- La gráfica por semana muestra todas las semanas del periodo, también las que no tuvieron respuestas.
- Barras apiladas con separación blanca entre segmentos; el número solo se escribe donde cabe de verdad (medido en píxeles, con tamaño de letra reducido si hace falta) y el resto queda en el tooltip y la tabla. El mapa de calor tiene leyenda con su rango real.
- En competencias, las barras apiladas llevan a la derecha el bloque de total positivo ("Bueno + Excelente"); rankings y tablas muestran también el número de menciones, no solo el porcentaje.

## Validación

```bash
npm test             # 37 pruebas: cifras de la ficha, invariantes de redondeo, KPI, cruces, todas las páginas y enlaces.html
npm run verificar    # recalcula todo en Python, sin usar el código JS: carrera por carrera, puntajes, cruces y semanas
```
