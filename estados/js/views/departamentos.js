/* views/departamentos.js — Página 2: comparación entre departamentos. */
(function (root) {
  'use strict';
  var CQ = root.CQ, U = CQ.util, UI = CQ.ui, C = CQ.charts, TB = CQ.tables, T = CQ.config.thresholdSeconds;

  function render(el, M, R) {
    var ui = CQ.state.ui;
    var keys = R.deptKeys.filter(function (k) { return R.depts[k].agents > 0 || CQ.state.filters.dept === 'all'; });
    var rows = keys.map(function (k) { return R.depts[k]; });
    var tot = { key: 'Consolidado', agents: R.totals.agents, agentDays: R.totals.agentDays, ocio: R.totals.ocio, brk: R.totals.brk, other: R.totals.other };

    var evalO = function (d) { return d.ocioOkDays + d.ocioExcDays; }, evalB = function (d) { return d.brkOkDays + d.brkExcDays; };
    var sumK = function (k) { return rows.reduce(function (s, d) { return s + d[k]; }, 0); };
    var cols = [
      { label: 'Departamento', value: function (d) { return d.key; }, foot: '<strong>Consolidado</strong>' },
      { label: 'Asesores', cls: 'num', value: function (d) { return U.int(d.agents); }, foot: U.int(tot.agents) },
      { label: 'Asesor-días', cls: 'num', value: function (d) { return U.int(d.agentDays); }, foot: U.int(tot.agentDays) },
      { label: 'Ocio total', cls: 'num', value: function (d) { return U.hms(d.ocio); }, foot: U.hms(tot.ocio) },
      { label: 'Ocio prom. diario', cls: 'num', value: function (d) { return U.hms(d.ocioAvg); },
        foot: U.hms(sumK('ocioSumValid') / (sumK('ocioOkDays') + sumK('ocioExcDays') || NaN)) },
      { label: 'Breaks total', cls: 'num', value: function (d) { return U.hms(d.brk); }, foot: U.hms(tot.brk) },
      { label: 'Breaks prom. diario', cls: 'num', value: function (d) { return U.hms(d.brkAvg); },
        foot: U.hms(sumK('brkSumValid') / (sumK('brkOkDays') + sumK('brkExcDays') || NaN)) },
      { label: 'Demás estados', cls: 'num', value: function (d) { return U.hms(d.other); }, foot: U.hms(tot.other) },
      { label: 'Días OK ocio', cls: 'num', value: function (d) { return U.pct(d.ocioOkDays, evalO(d)); },
        foot: U.pct(sumK('ocioOkDays'), sumK('ocioOkDays') + sumK('ocioExcDays')) },
      { label: 'Días OK breaks', cls: 'num', value: function (d) { return U.pct(d.brkOkDays, evalB(d)); },
        foot: U.pct(sumK('brkOkDays'), sumK('brkOkDays') + sumK('brkExcDays')) },
      { label: 'Días con discrepancia', cls: 'num', title: 'Días donde ocio o breaks no se pudo evaluar por tiempos distintos entre campañas',
        value: function (d) { return U.int(Math.max(d.ocioIncDays, d.brkIncDays)); }, foot: '' }
    ];

    var h = UI.block('Comparativo por departamento', TB.build(cols, rows, { foot: true }),
      'Cada asesor suma solo en su departamento asignado. La fila consolidada coincide con la suma de los departamentos.');
    h = '<div class="stack">' + h + '</div>';
    if (!R.totals.agents) { el.innerHTML = h; return; }

    h += '<div class="stack">' + UI.panel('Distribución de tiempos por estado', 'c-dstates', { wide: true, height: 70 + keys.length * 46,
           controls: UI.seg('seg-dmode', [['abs', 'Horas'], ['pct', 'Porcentaje']], ui.deptMode) }) + '</div><div class="grid two">' +
         UI.panel('Cumplimiento de umbrales por departamento', 'c-dcomp', { sub: 'Asesores por categoría', height: 300 }) +
         UI.panel('Evolución diaria', 'c-ddaily', { sub: 'Promedio por asesor-día', height: 300,
           controls: UI.seg('seg-dmetric', [['ocio', 'Ocio'], ['brk', 'Breaks']], ui.deptMetric) }) +
         '</div>';
    el.innerHTML = h;

    /* Estados apilados */
    var states = M.states.map(function (s) { return s.key; }).filter(function (k) { return R.stateTotals[k] > 0; });
    var pct = ui.deptMode === 'pct';
    C.render('c-dstates', {
      type: 'bar',
      data: { labels: keys, datasets: states.map(function (s) {
        return { label: M.stateName[s], backgroundColor: C.stateColor(M, s),
                 data: keys.map(function (k) { var d = R.depts[k], v = d.byState[s] || 0; return pct ? (d.total ? 100 * v / d.total : 0) : v; }) };
      }) },
      options: { indexAxis: 'y', plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: function (c) {
                   return c.dataset.label + ': ' + (pct ? c.parsed.x.toFixed(1) + ' %' : U.hms(c.parsed.x)); } } } },
                 scales: { x: pct ? { stacked: true, max: 100, ticks: { callback: function (v) { return v + ' %'; } } } : C.timeAxis({ stacked: true }),
                           y: { stacked: true, grid: { display: false } } } }
    });

    /* Cumplimiento */
    var cats = ['ambos', 'ocio', 'brk', 'ambosExc', 'sinEval'];
    C.render('c-dcomp', {
      type: 'bar',
      data: { labels: keys, datasets: cats.map(function (c) {
        return { label: CQ.calc.categoryLabels[c], backgroundColor: CQ.calc.categoryColors[c], data: keys.map(function (k) { return R.depts[k].categories[c]; }) };
      }).filter(function (ds) { return ds.data.some(function (v) { return v > 0; }); }) },
      options: { plugins: { legend: { position: 'bottom' } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } } } }
    });

    /* Evolución diaria */
    var metric = ui.deptMetric, sk = metric + 'Sum', nk = metric + 'N';
    C.render('c-ddaily', {
      type: 'line',
      data: { labels: R.dates.map(U.dm), datasets: keys.filter(function (k) { return R.depts[k].agents > 0; }).map(function (k) {
        var d = R.depts[k], color = CQ.config.deptByKey[k].color;
        return { label: k, borderColor: color, backgroundColor: color, tension: 0, pointRadius: 3, spanGaps: true,
                 data: R.dates.map(function (f) { var x = d.daily[f]; return x && x[nk] ? x[sk] / x[nk] : null; }) };
      }) },
      options: { plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: C.timeTooltip } },
                 cqThreshold: { value: T, axis: 'y', label: 'Límite 00:10:00' } },
                 scales: { y: C.timeAxis({ suggestedMax: T * 1.2 }), x: { grid: { display: false } } } }
    });

    UI.bindSeg('seg-dmode', function (v) { ui.deptMode = v; CQ.app.renderPage(); });
    UI.bindSeg('seg-dmetric', function (v) { ui.deptMetric = v; CQ.app.renderPage(); });
  }

  CQ.views.departamentos = { render: render };
})(typeof window !== 'undefined' ? window : globalThis);
