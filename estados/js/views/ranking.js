/* views/ranking.js — Página 3: ranking de productividad y de cumplimiento. */
(function (root) {
  'use strict';
  var CQ = root.CQ, U = CQ.util, UI = CQ.ui, C = CQ.charts, TB = CQ.tables;

  function render(el, M, R) {
    var ui = CQ.state.ui;
    if (!R.totals.agents) { el.innerHTML = UI.nodata(); return; }
    var ranked = CQ.rankings.productivity(R.agents);
    var groups = CQ.rankings.compliance(R.agents);

    var h = '<p class="method-line">Orden: menor ocio promedio diario primero. Desempate: menor break promedio diario. ' +
      'Si ambos coinciden, el empate se conserva con la misma posición (=). Los promedios usan solo días evaluables.</p>';

    h += '<div class="comp-groups">' + ['ambos', 'ocio', 'brk', 'ambosExc'].concat(groups.sinEval.length ? ['sinEval'] : []).map(function (k) {
      return '<div class="comp-group" style="--c:' + CQ.calc.categoryColors[k] + '"><div class="comp-head"><span>' + CQ.calc.categoryLabels[k] +
        '</span><strong>' + groups[k].length + '</strong></div><div class="comp-names">' +
        (groups[k].length ? groups[k].map(function (a) { return '<button type="button" class="chip" data-agent="' + U.esc(a.key) + '">' + U.esc(a.name) + '</button>'; }).join('') : '<span class="muted">Ninguno</span>') +
        '</div></div>';
    }).join('') + '</div>';

    h += '<div class="grid">' + UI.panel('Días que exceden el límite por asesor', 'c-rdays', { wide: true, height: 300,
          sub: 'Ocio y breaks se evalúan por separado en cada asesor-día' }) + '</div>';

    var stateCols = ui.showStates ? M.states.filter(function (s) { return R.stateTotals[s.key] > 0; }).map(function (s) {
      return { label: s.name, cls: 'num', value: function (a) { return a.byState[s.key] ? U.hms(a.byState[s.key]) : '—'; } };
    }) : [];
    var cols = [
      { label: 'Pos.', cls: 'num', html: function (a) { return (a.tied ? '=' : '') + a.rank; } },
      { label: 'Asesor', html: function (a) { return '<button type="button" class="link" data-agent="' + U.esc(a.key) + '">' + U.esc(a.name) + '</button>'; } },
      { label: 'Departamento', value: function (a) { return a.dept; } },
      { label: 'Ocio prom. diario', cls: 'num strong', value: function (a) { return U.hms(a.ocioAvg); } },
      { label: 'Ocio total', cls: 'num', value: function (a) { return U.hms(a.ocio); } },
      { label: 'Breaks prom. diario', cls: 'num', value: function (a) { return U.hms(a.brkAvg); } },
      { label: 'Breaks total', cls: 'num', value: function (a) { return U.hms(a.brk); } },
      { label: 'Demás estados', cls: 'num', value: function (a) { return U.hms(a.other); } }
    ].concat(stateCols).concat([
      { label: 'Días', cls: 'num', value: function (a) { return a.days; } },
      { label: 'Umbral ocio', html: function (a) { return UI.statusText(a, 'ocio'); } },
      { label: 'Umbral breaks', html: function (a) { return UI.statusText(a, 'brk'); } }
    ]);
    h += UI.block('Ranking de productividad', '<label class="check inline"><input type="checkbox" id="rk-states"' + (ui.showStates ? ' checked' : '') +
      '> Mostrar tiempo por estado</label>' + TB.build(cols, ranked, { compact: true }),
      'Basado en tiempos por estado; no mide volumen de llamadas ni interacciones.');
    el.innerHTML = h;

    C.fitHeight('c-rdays', ranked.length, 20);
    C.render('c-rdays', {
      type: 'bar',
      data: { labels: ranked.map(function (a) { return a.name; }), datasets: [
        { label: 'Días con ocio > 00:10:00', backgroundColor: '#C8342B', data: ranked.map(function (a) { return a.ocioExcDays; }) },
        { label: 'Días con breaks > 00:10:00', backgroundColor: '#4FB3E8', data: ranked.map(function (a) { return a.brkExcDays; }) }
      ] },
      options: { indexAxis: 'y', plugins: { legend: { position: 'top', align: 'end' } },
                 scales: { x: { beginAtZero: true, ticks: { precision: 0 }, title: { display: true, text: 'Días' } },
                           y: { grid: { display: false }, ticks: { autoSkip: false, font: { size: 11 } } } } }
    });

    document.getElementById('rk-states').addEventListener('change', function () { ui.showStates = this.checked; CQ.app.renderPage(); });
    el.querySelectorAll('[data-agent]').forEach(function (b) {
      b.addEventListener('click', function () { CQ.filters.setAgent(b.dataset.agent); CQ.navigation.go('asesor'); });
    });
  }

  CQ.views.ranking = { render: render };
})(typeof window !== 'undefined' ? window : globalThis);
