/* charts.js — envoltorio de Chart.js: registro, estilos y línea de umbral. */
(function (root) {
  'use strict';
  var CQ = root.CQ = root.CQ || {};
  var U = CQ.util;
  var registry = {};

  var thresholdPlugin = {
    id: 'cqThreshold',
    afterDatasetsDraw: function (chart, args, opts) {
      if (!opts || opts.value == null) return;
      var axis = opts.axis || 'x', scale = chart.scales[axis], area = chart.chartArea, ctx = chart.ctx;
      if (!scale) return;
      var p = scale.getPixelForValue(opts.value);
      if (axis === 'x' && (p < area.left || p > area.right)) return;
      if (axis === 'y' && (p < area.top || p > area.bottom)) return;
      ctx.save();
      ctx.strokeStyle = '#C8342B'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
      ctx.beginPath();
      if (axis === 'x') { ctx.moveTo(p, area.top); ctx.lineTo(p, area.bottom); }
      else { ctx.moveTo(area.left, p); ctx.lineTo(area.right, p); }
      ctx.stroke();
      ctx.setLineDash([]); ctx.fillStyle = '#C8342B'; ctx.font = '600 11px ' + fontFamily();
      if (axis === 'x') { ctx.textAlign = 'left'; ctx.fillText(opts.label || '', p + 4, area.top + 11); }
      else { ctx.textAlign = 'right'; ctx.fillText(opts.label || '', area.right - 4, p - 5); }
      ctx.restore();
    }
  };

  function fontFamily() { return '"Public Sans", "Segoe UI", system-ui, sans-serif'; }

  function init() {
    if (!root.Chart) return;
    root.Chart.register(thresholdPlugin);
    root.Chart.defaults.font.family = fontFamily();
    root.Chart.defaults.font.size = 12;
    root.Chart.defaults.color = '#3A4756';
    root.Chart.defaults.borderColor = '#E3E8EF';
    root.Chart.defaults.plugins.legend.labels.boxWidth = 12;
    root.Chart.defaults.plugins.legend.labels.boxHeight = 12;
    root.Chart.defaults.maintainAspectRatio = false;
    root.Chart.defaults.animation.duration = 250;
  }

  function render(id, config) {
    destroy(id);
    var el = document.getElementById(id);
    if (!el) return null;
    registry[id] = new root.Chart(el.getContext('2d'), config);
    return registry[id];
  }
  function destroy(id) { if (registry[id]) { registry[id].destroy(); delete registry[id]; } }
  function destroyAll() { Object.keys(registry).forEach(destroy); }

  /* Ajusta la altura del contenedor de barras horizontales según el número de filas. */
  function fitHeight(id, rows, per, min) {
    var el = document.getElementById(id);
    if (el && el.parentElement) el.parentElement.style.height = Math.max(min || 240, rows * (per || 22) + 60) + 'px';
  }

  var timeTick = function (v) { return U.hmShort(v); };
  /* Escala de tiempo con pasos redondos (1 min, 5 min, … 100 h). */
  var STEPS = [60, 300, 600, 900, 1800, 3600, 7200, 10800, 18000, 36000, 72000, 180000, 360000, 720000, 1800000, 3600000];
  function timeAxis(extra) {
    return Object.assign({
      beginAtZero: true,
      ticks: { callback: timeTick },
      afterDataLimits: function (sc) {
        var max = Math.max(sc.max || 0, 1), step = STEPS[STEPS.length - 1];
        for (var i = 0; i < STEPS.length; i++) { if (max / STEPS[i] <= 7) { step = STEPS[i]; break; } }
        sc.options.ticks.stepSize = step;
      }
    }, extra || {});
  }
  var timeTooltip = function (ctx) {
    var v = ctx.parsed && (ctx.chart.options.indexAxis === 'y' ? ctx.parsed.x : ctx.parsed.y);
    return (ctx.dataset.label ? ctx.dataset.label + ': ' : '') + U.hms(v);
  };

  function stateColor(model, key) {
    var i = model.states.findIndex(function (s) { return s.key === key; });
    var p = CQ.config.statePalette;
    return p[(i < 0 ? 0 : i) % p.length];
  }

  CQ.charts = { timeAxis: timeAxis, init: init, render: render, destroy: destroy, destroyAll: destroyAll, fitHeight: fitHeight,
                timeTick: timeTick, timeTooltip: timeTooltip, stateColor: stateColor };
})(typeof window !== 'undefined' ? window : globalThis);
