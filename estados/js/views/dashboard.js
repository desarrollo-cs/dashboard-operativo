/* views/dashboard.js — Página 1: visión consolidada. */
(function (root) {
  'use strict';
  var CQ = root.CQ, U = CQ.util, UI = CQ.ui, C = CQ.charts, T = CQ.config.thresholdSeconds;

  function render(el, M, R) {
    var t = R.totals;
    var naO = !R.ocioActive, naB = !R.brkActive;
    var h = '<div class="cards">' +
      UI.card('Asesores únicos', U.int(t.agents), U.int(t.agentDays) + ' asesor-días') +
      UI.card('Departamentos', U.int(t.depts), 'con asesores asignados') +
      UI.card('Días analizados', U.int(t.days), U.dmy(R.range[0]) + ' a ' + U.dmy(R.range[1])) +
      UI.card('Tiempo total de ocio', naO ? 'No aplica' : U.hms(t.ocio), naO ? 'Estado de ocio excluido por filtro' : 'Suma de asesor-días') +
      UI.card('Tiempo total de breaks', naB ? 'No aplica' : U.hms(t.brk), naB ? 'Estado de break excluido por filtro' : 'Suma de asesor-días') +
      UI.card('Cumplen umbral de ocio', naO ? '—' : U.int(t.ocioOkAgents), 'Ningún día sobre 00:10:00', 'ok') +
      UI.card('Exceden umbral de ocio', naO ? '—' : U.int(t.ocioExcAgents), U.int(t.ocioExcDays) + ' asesor-días en rojo', 'exc') +
      UI.card('Exceden umbral de breaks', naB ? '—' : U.int(t.brkExcAgents), U.int(t.brkExcDays) + ' asesor-días en rojo', 'exc') +
      '</div>';
    if (t.discrepancies) {
      h += '<p class="notice">' + U.int(t.discrepancies) + ' combinaciones asesor-fecha-estado tienen tiempos distintos entre campañas y se excluyeron de los cálculos. ' +
        'Detalle en <a href="#" data-goto="metodologia">Metodología y calidad</a>.</p>';
    }
    if (!t.agents) { el.innerHTML = h + UI.nodata(); bindGoto(el); return; }

    var withOcio = R.agents.filter(function (a) { return a.ocioAvg != null; }).sort(function (a, b) { return b.ocioAvg - a.ocioAvg; });
    var withBrk = R.agents.filter(function (a) { return a.brkAvg != null; }).sort(function (a, b) { return b.brkAvg - a.brkAvg; });

    h += '<div class="grid">' +
      UI.panel('Distribución del tiempo por estado', 'c-states', { sub: 'Tiempo consolidado sin duplicaciones', height: 320 }) +
      UI.panel('Cumplimiento de umbrales', 'c-comp', { sub: 'Asesores según sus días evaluables', height: 320 }) +
      UI.panel('Asesores por departamento', 'c-depts', { sub: 'Asignación única por jerarquía', height: 320 }) +
      '</div><div class="grid two">' +
      UI.panel('Ocio promedio diario por asesor', 'c-ocio', { sub: 'Rojo: promedio mayor a 00:10:00', height: 300 }) +
      UI.panel('Breaks promedio diario por asesor', 'c-brk', { sub: 'Rojo: promedio mayor a 00:10:00', height: 300 }) +
      '</div>';
    el.innerHTML = h;
    bindGoto(el);

    /* Estados */
    var st = Object.keys(R.stateTotals).sort(function (a, b) { return R.stateTotals[b] - R.stateTotals[a]; });
    C.render('c-states', {
      type: 'bar',
      data: { labels: st.map(function (k) { return M.stateName[k]; }),
              datasets: [{ data: st.map(function (k) { return R.stateTotals[k]; }), backgroundColor: st.map(function (k) { return C.stateColor(M, k); }) }] },
      options: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { label: C.timeTooltip } } },
                 scales: { x: C.timeAxis({ title: { display: true, text: 'Horas (h:mm)' } }), y: { grid: { display: false } } } }
    });

    /* Cumplimiento */
    var cats = ['ambos', 'ocio', 'brk', 'ambosExc', 'sinEval'];
    var cnt = {}; cats.forEach(function (c) { cnt[c] = 0; }); R.agents.forEach(function (a) { cnt[a.category]++; });
    var used = cats.filter(function (c) { return cnt[c] > 0; });
    C.render('c-comp', {
      type: 'doughnut',
      data: { labels: used.map(function (c) { return CQ.calc.categoryLabels[c]; }),
              datasets: [{ data: used.map(function (c) { return cnt[c]; }), backgroundColor: used.map(function (c) { return CQ.calc.categoryColors[c]; }), borderWidth: 2, borderColor: '#fff' }] },
      options: { cutout: '58%', plugins: { legend: { position: 'bottom' } } }
    });

    /* Departamentos */
    C.render('c-depts', {
      type: 'bar',
      data: { labels: R.deptKeys, datasets: [{ data: R.deptKeys.map(function (k) { return R.depts[k].agents; }),
              backgroundColor: R.deptKeys.map(function (k) { return CQ.config.deptByKey[k].color; }) }] },
      options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } }, x: { grid: { display: false } } } }
    });

    agentBars('c-ocio', withOcio, 'ocioAvg', 'Ocio promedio');
    agentBars('c-brk', withBrk, 'brkAvg', 'Break promedio');
  }

  function agentBars(id, list, key, label) {
    if (!list.length) { document.getElementById(id).parentElement.outerHTML = UI.nodata('Concepto sin datos evaluables.'); return; }
    C.fitHeight(id, list.length, 20);
    C.render(id, {
      type: 'bar',
      data: { labels: list.map(function (a) { return a.name; }),
              datasets: [{ label: label, data: list.map(function (a) { return a[key]; }),
                           backgroundColor: list.map(function (a) { return a[key] > T ? '#C8342B' : '#1E8E4E'; }) }] },
      options: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { label: C.timeTooltip } },
                 cqThreshold: { value: T, axis: 'x', label: 'Límite 00:10:00' } },
                 scales: { x: C.timeAxis({ suggestedMax: T * 1.2, title: { display: true, text: 'h:mm' } }), y: { grid: { display: false }, ticks: { autoSkip: false, font: { size: 11 } } } } }
    });
  }

  function bindGoto(el) {
    el.querySelectorAll('[data-goto]').forEach(function (a) {
      a.addEventListener('click', function (e) { e.preventDefault(); CQ.navigation.go(a.dataset.goto); });
    });
  }

  CQ.views.dashboard = { render: render, agentBars: agentBars, bindGoto: bindGoto };
})(typeof window !== 'undefined' ? window : globalThis);
