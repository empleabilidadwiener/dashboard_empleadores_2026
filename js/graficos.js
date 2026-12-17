// js/graficos.js — Constructores de gráficos con el estilo de la dashboard de egresados.
//
// Los gráficos NO calculan porcentajes: reciben los ya redondeados por js/calculations.js, de modo
// que lo que se ve en la etiqueta, en el tooltip y en las tablas es siempre el mismo número.

(function (root) {
  'use strict';

  const COLORES = {
    turquesa: '#07C8CC',
    navy: '#0a1b44',
    azul: '#368BA1',
    dorado: '#D99B00',
    gris: '#D1D5DB',
    grisOscuro: '#94a3b8',
    rojo: '#e76f51',
    rojoSuave: '#f4a261'
  };

  // Escalas de 5 puntos: negativo → positivo
  const PALETA_ESCALA_5 = ['#e76f51', '#f4a261', '#D1D5DB', '#07C8CC', '#0a1b44'];
  const PALETA_ESCALA_4 = ['#e76f51', '#f4a261', '#07C8CC', '#0a1b44'];
  const PALETA_CATEGORIAS = ['#07C8CC', '#0a1b44', '#368BA1', '#D99B00', '#94a3b8', '#7dd3fc', '#f4a261', '#64748b', '#a7f3d0', '#c4b5fd'];

  const fmt = (v) => (root.Calc ? root.Calc.fmtPct(v) : `${v}%`);
  const fmtN = (v) => (root.Calc ? root.Calc.fmtNum(v) : String(v));

  const charts = {};
  function destruir(id) {
    const el = document.getElementById(id);
    const prev = el && root.Chart ? root.Chart.getChart(el) : null;
    if (prev) prev.destroy();
    if (charts[id]) { try { charts[id].destroy(); } catch (e) { /* ya destruido */ } delete charts[id]; }
    return el;
  }
  function destruirTodos() { Object.keys(charts).forEach(destruir); }

  /** En móvil las etiquetas del eje Y pueden ocupar varias líneas: si no caben en la altura
   *  reservada, se aumenta la altura del gráfico para que ninguna fila se monte sobre otra. */
  function ajustarAltoHorizontal(chart, canvas) {
    if (!chart || !chart.options || !canvas || chart.options.indexAxis !== 'y') return;
    const ticks = chart.scales && chart.scales.y && chart.scales.y.ticks;
    if (!ticks || !ticks.length) return;
    const fs = (chart.scales.y.options.ticks.font && chart.scales.y.options.ticks.font.size) || 11;
    const lh = fs * 1.3;
    const maxLineas = ticks.reduce((m, t) => Math.max(m, Array.isArray(t.label) ? t.label.length : 1), 1);
    const filaActual = chart.chartArea.height / ticks.length;
    const filaMin = maxLineas * lh + 4;
    if (filaActual >= filaMin) return;
    const wrap = canvas.closest('.exec-chart-canvas-wrap') || canvas.parentElement;
    if (!wrap) return;
    const altoActual = wrap.getBoundingClientRect().height;
    wrap.style.height = `${Math.ceil(altoActual + (filaMin - filaActual) * ticks.length)}px`;
    if (typeof chart.stop === 'function') chart.stop();
    chart.resize();
  }

  const fuente = { family: "'Inter', sans-serif" };
  const ejeCategorias = (horizontal, { tamano = 11, color = '#475569' } = {}) => ({
    ticks: {
      font: { ...fuente, size: tamano, weight: '500' },
      color,
      // Todas las categorías llevan su nombre: Chart.js no debe saltarse etiquetas alternas
      autoSkip: false,
      callback: function (v) {
        const etiqueta = this.getLabelForValue(v);
        // En barras horizontales el eje de nombres puede ocupar como máximo ~la mitad del
        // gráfico; se parte en líneas según el ancho real para que ningún nombre quede cortado.
        const ancho = (this.chart && this.chart.width) || 400;
        const factor = tamano * 0.57;
        const max = horizontal ? Math.max(14, Math.min(46, Math.floor((ancho * 0.38) / factor))) : 18;
        if (typeof etiqueta !== 'string' || etiqueta.length <= max) return etiqueta;
        // Parte en líneas por palabras
        const palabras = etiqueta.split(' ');
        const lineas = [];
        let linea = '';
        palabras.forEach(p => {
          if ((linea + ' ' + p).trim().length > max) { if (linea) lineas.push(linea); linea = p; }
          else linea = (linea + ' ' + p).trim();
        });
        if (linea) lineas.push(linea);
        return lineas;
      }
    },
    grid: { display: false }
  });
  const ejePorcentaje = (max = 100) => ({
    min: 0, max,
    ticks: { stepSize: 20, callback: v => `${v}%`, font: { ...fuente, size: 10 }, color: '#64748b' },
    grid: { color: '#f1f5f9', drawBorder: false }
  });
  const ejeConteos = (max) => ({
    min: 0, max,
    ticks: { stepSize: 10, callback: v => fmtN(v), font: { ...fuente, size: 10 }, color: '#64748b' },
    grid: { color: '#f1f5f9', drawBorder: false }
  });

  /**
   * Barras simples (verticales u horizontales).
   * dist: { etiquetas, conteos, porcentajes, total }
   */
  function barras(id, dist, opciones = {}) {
    const el = destruir(id);
    if (!el || !root.Chart) return null;
    const {
      horizontal = false,
      color = COLORES.turquesa,
      colores = null,
      maxEje = null,
      etiquetaBase = 'empleadores',
      baseTooltip = null,
      ocultarCeros = false,
      usarConteos = false,
      formatoEtiqueta = null,
      tamanoEtiqueta = 11,
      tamanoEje = 11,
      colorEje = '#475569',
      paddingDerecha = 56
    } = opciones;
    const valores = usarConteos ? dist.conteos : dist.porcentajes;
    const maxVal = Math.max(0, ...valores);
    // Tope múltiplo de 20 para porcentajes, o múltiplo de 10 sobre el máximo cuando se grafican conteos
    const tope = maxEje || (usarConteos ? Math.max(10, Math.ceil((maxVal + 4) / 10) * 10) : Math.min(100, Math.ceil((maxVal + 12) / 20) * 20));
    const base = baseTooltip || dist.total;
    const fondo = colores || dist.etiquetas.map(() => color);
    charts[id] = new root.Chart(el, {
      type: 'bar',
      data: {
        labels: dist.etiquetas,
        datasets: [{
          data: valores,
          backgroundColor: fondo,
          borderRadius: 4,
          barPercentage: horizontal ? 0.76 : 0.62,
          maxBarThickness: 44, // pocas categorías: las barras no se vuelven bloques anchos
          categoryPercentage: 0.86
        }]
      },
      options: {
        indexAxis: horizontal ? 'y' : 'x',
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { top: horizontal ? 0 : 22, left: horizontal ? 12 : 0, right: horizontal ? paddingDerecha : 8 } },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (item) => ` ${fmt(dist.porcentajes[item.dataIndex])} (${fmtN(dist.conteos[item.dataIndex])} de ${fmtN(base)} ${etiquetaBase})`
            }
          },
          datalabels: {
            display: true,
            formatter: (v, ctx) => {
              if (ocultarCeros && !v) return null;
              if (formatoEtiqueta) return formatoEtiqueta(v, ctx.dataIndex, dist);
              return usarConteos ? fmtN(v) : fmt(v);
            },
            color: '#0a1b44',
            font: { ...fuente, size: tamanoEtiqueta, weight: '700' }
          }
        },
        scales: horizontal
          ? { x: { ...(usarConteos ? ejeConteos(tope) : ejePorcentaje(tope)), display: false }, y: ejeCategorias(true, { tamano: tamanoEje, color: colorEje }) }
          : { y: usarConteos ? ejeConteos(tope) : ejePorcentaje(tope), x: ejeCategorias(false, { tamano: tamanoEje, color: colorEje }) }
      }
    });
    ajustarAltoHorizontal(charts[id], el);
    return charts[id];
  }

  function rectanguloRedondeado(ctx, x, y, w, h, r) {
    const [tl, tr, br, bl] = Array.isArray(r) ? r : [r, r, r, r];
    ctx.beginPath();
    ctx.moveTo(x + tl, y);
    ctx.lineTo(x + w - tr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
    ctx.lineTo(x + w, y + h - br);
    ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
    ctx.lineTo(x + bl, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
    ctx.lineTo(x, y + tl);
    ctx.quadraticCurveTo(x, y, x + tl, y);
    ctx.closePath();
  }

  /**
   * Barras horizontales apiladas al 100% (una fila por ítem, un segmento por nivel de la escala).
   * filas: [{ etiqueta, porcentajes[], conteos[], total, top2? }]; niveles: nombres de la escala.
   */
  function apiladas100(id, filas, niveles, opciones = {}) {
    const el = destruir(id);
    if (!el || !root.Chart) return null;
    const { paleta = niveles.length === 4 ? PALETA_ESCALA_4 : PALETA_ESCALA_5, etiquetaBase = 'empleadores', bloqueDerecha = null } = opciones;
    const plugins = [];
    if (bloqueDerecha) {
      plugins.push({
        id: 'bloqueDerecha',
        afterDraw(chart) {
          const { ctx, chartArea } = chart;
          const meta = chart.getDatasetMeta(0);
          if (!chartArea || !meta || !meta.data || !meta.data.length) return;

          const compacto = chart.width < 460;
          const gap = compacto ? 8 : 14;
          const colW = compacto ? 84 : 112;
          const colX = chartArea.right + gap;
          const headerH = Math.max(38, chartArea.top - 6);
          const headerY = chartArea.top - headerH - 4;

          ctx.save();
          // Encabezado del bloque derecho
          ctx.fillStyle = COLORES.navy;
          rectanguloRedondeado(ctx, colX, headerY, colW, headerH, [8, 8, 3, 3]);
          ctx.fill();

          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const titulo = Array.isArray(bloqueDerecha.titulo) ? bloqueDerecha.titulo : [bloqueDerecha.titulo || 'Bueno + Excelente'];
          const subtitulo = bloqueDerecha.subtitulo || '';
          const totalLineas = titulo.length + (subtitulo ? 1 : 0);
          const paso = compacto ? 11 : 13;
          let yTxt = headerY + headerH / 2 - ((totalLineas - 1) * paso) / 2;

          ctx.fillStyle = '#ffffff';
          ctx.font = `700 ${compacto ? 10 : 11.5}px 'Inter', sans-serif`;
          titulo.forEach(linea => {
            ctx.fillText(linea, colX + colW / 2, yTxt);
            yTxt += paso;
          });
          if (subtitulo) {
            ctx.fillStyle = '#cbd5e1';
            ctx.font = `500 ${compacto ? 8.5 : 9.5}px 'Inter', sans-serif`;
            ctx.fillText(subtitulo, colX + colW / 2, yTxt);
          }

          // Celdas alineadas con cada barra
          filas.forEach((f, i) => {
            const bar = meta.data[i];
            if (!bar || f.top2 == null) return;
            const pillH = Math.max(20, (bar.height || 22) + 2);
            const pillY = bar.y - pillH / 2;
            ctx.fillStyle = '#dff3f4';
            rectanguloRedondeado(ctx, colX, pillY, colW, pillH, 6);
            ctx.fill();

            ctx.fillStyle = COLORES.navy;
            ctx.font = `700 ${compacto ? 11 : 12.5}px 'Inter', sans-serif`;
            ctx.fillText(fmt(f.top2), colX + colW / 2, bar.y);
          });
          ctx.restore();
        }
      });
    }

    charts[id] = new root.Chart(el, {
      type: 'bar',
      plugins,
      data: {
        labels: filas.map(f => f.etiqueta),
        datasets: niveles.map((nivel, j) => ({
          label: nivel,
          data: filas.map(f => f.porcentajes[j]),
          backgroundColor: paleta[j % paleta.length],
          // 2 px de separación blanca entre segmentos, en lugar de bordes
          borderColor: '#ffffff',
          borderWidth: { top: 0, bottom: 0, left: 0, right: 2 },
          borderSkipped: false,
          barPercentage: 0.74,
          categoryPercentage: 0.9,
          maxBarThickness: 40
        }))
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        layout: bloqueDerecha
          ? { padding: (ctx) => (ctx.chart.width < 460 ? { top: 50, left: 12, right: 94 } : { top: 54, left: 12, right: 128 }) }
          : { padding: { left: 12 } },
        plugins: {
          legend: { position: 'bottom', labels: { font: { ...fuente, size: 11 }, boxWidth: 12, color: '#334155' } },
          tooltip: {
            callbacks: {
              label: (item) => {
                const f = filas[item.dataIndex];
                return ` ${item.dataset.label}: ${fmt(item.raw)} (${fmtN(f.conteos[item.datasetIndex])} de ${fmtN(f.total)} ${etiquetaBase})`;
              }
            }
          },
          // Solo se rotula el segmento donde el número cabe; el resto queda en el tooltip y la tabla
          datalabels: { display: true, formatter: (v) => fmt(v), evitarFuera: Boolean(bloqueDerecha), font: { ...fuente, size: 10, weight: '700' } }
        },
        scales: {
          x: { stacked: true, min: 0, max: 100, ticks: { callback: v => `${v}%`, font: { ...fuente, size: 10 }, color: '#64748b' }, grid: { color: '#f1f5f9' } },
          y: { stacked: true, ...ejeCategorias(true) }
        }
      }
    });
    ajustarAltoHorizontal(charts[id], el);
    return charts[id];
  }


  /**
   * Barras agrupadas (varias series por categoría), para comparar indicadores entre grupos.
   * series: [{ nombre, porcentajes[], conteos[], totales[] }] alineadas con `etiquetas`.
   */
  function barrasAgrupadas(id, etiquetas, series, opciones = {}) {
    const el = destruir(id);
    if (!el || !root.Chart) return null;
    const { colores = PALETA_CATEGORIAS, horizontal = false, etiquetaBase = 'empleadores', maxEje = 100 } = opciones;
    charts[id] = new root.Chart(el, {
      type: 'bar',
      data: {
        labels: etiquetas,
        datasets: series.map((s, j) => ({
          label: s.nombre,
          data: s.porcentajes,
          backgroundColor: colores[j % colores.length],
          borderRadius: 3,
          barPercentage: 0.82,
          categoryPercentage: 0.78,
          maxBarThickness: 28
        }))
      },
      options: {
        indexAxis: horizontal ? 'y' : 'x',
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { top: horizontal ? 0 : 22, left: horizontal ? 12 : 0, right: horizontal ? 48 : 8 } },
        plugins: {
          legend: { position: 'bottom', labels: { font: { ...fuente, size: 11 }, boxWidth: 12, color: '#334155' } },
          tooltip: {
            callbacks: {
              label: (item) => {
                const s = series[item.datasetIndex];
                return ` ${s.nombre}: ${fmt(item.raw)} (${fmtN(s.conteos[item.dataIndex])} de ${fmtN(s.totales[item.dataIndex])} ${etiquetaBase})`;
              }
            }
          },
          datalabels: { display: true, formatter: (v) => fmt(v), color: '#0a1b44', font: { ...fuente, size: 9, weight: '700' }, anchor: 'end', align: horizontal ? 'right' : 'top' }
        },
        scales: horizontal
          ? { x: { ...ejePorcentaje(maxEje), display: false }, y: ejeCategorias(true) }
          : { y: ejePorcentaje(maxEje), x: ejeCategorias(false) }
      }
    });
    ajustarAltoHorizontal(charts[id], el);
    return charts[id];
  }

  /** Dona con leyenda HTML aparte (idLeyenda). */
  function dona(id, dist, opciones = {}) {
    const el = destruir(id);
    if (!el || !root.Chart) return null;
    const { colores = PALETA_CATEGORIAS, idLeyenda = null, etiquetaBase = 'empleadores' } = opciones;
    charts[id] = new root.Chart(el, {
      type: 'doughnut',
      data: { labels: dist.etiquetas, datasets: [{ data: dist.porcentajes, backgroundColor: dist.etiquetas.map((_, i) => colores[i % colores.length]), borderWidth: 2, borderColor: '#fff' }] },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '58%',
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: (item) => ` ${item.label}: ${fmt(item.raw)} (${fmtN(dist.conteos[item.dataIndex])} de ${fmtN(dist.total)} ${etiquetaBase})` } },
          datalabels: { display: true, formatter: (v) => fmt(v), font: { ...fuente, size: 11, weight: '700' } }
        }
      }
    });
    if (idLeyenda) {
      const leg = document.getElementById(idLeyenda);
      if (leg) {
        leg.innerHTML = dist.etiquetas.map((e, i) => `
          <div class="emp-legend-item">
            <span class="emp-legend-dot" style="background:${colores[i % colores.length]}"></span>
            <span class="emp-legend-label">${e}</span>
            <span class="emp-legend-value">${fmt(dist.porcentajes[i])} <small>(${fmtN(dist.conteos[i])})</small></span>
          </div>`).join('');
      }
    }
    return charts[id];
  }

  root.Graficos = { COLORES, PALETA_ESCALA_5, PALETA_ESCALA_4, PALETA_CATEGORIAS, barras, apiladas100, barrasAgrupadas, dona, destruirTodos };
})(typeof window !== 'undefined' ? window : globalThis);
