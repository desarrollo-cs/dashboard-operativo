/* views/asesor.js — Página 4: detalle por asesor. */
(function (root) {
  'use strict';
  var CQ = root.CQ, U = CQ.util, UI = CQ.ui, C = CQ.charts, TB = CQ.tables, T = CQ.config.thresholdSeconds;

  function render(el, M, R) {
    var key = CQ.state.filters.agent;
    if (key === 'all') { picker(el, M, R); return; }
    var info = M.agents.get(key), a = R.agentMap.get(key);
    var h = '<div class="agent-head"><div><h2>' + U.esc(info.name) + '</h2><p>Departamento asignado: <strong>' + U.esc(info.dept) + '</strong>' +
      (info.deptList.length > 1 ? ' (aparece en ' + info.deptList.join(', ') + ')' : '') + '</p></div>' +
      '<button type="button" class="btn-ghost" id="ag-clear">Ver todos los asesores</button></div>';
    if (!a) { el.innerHTML = h + UI.nodata('El asesor no tiene registros en el rango y estados seleccionados.'); bind(el); return; }

    h += '<div class="cards">' +
      UI.card('Días analizados', U.int(a.days)) +
      UI.card('Ocio prom. diario', U.hms(a.ocioAvg), 'Total ' + U.hms(a.ocio)) +
      UI.card('Breaks prom. diario', U.hms(a.brkAvg), 'Total ' + U.hms(a.brk)) +
      UI.card('Días que exceden ocio', R.ocioActive ? a.ocioExcDays + ' de ' + a.ocioValidDays : 'No aplica', null, a.ocioExcDays ? 'exc' : 'ok') +
      UI.card('Días que exceden breaks', R.brkActive ? a.brkExcDays + ' de ' + a.brkValidDays : 'No aplica', null, a.brkExcDays ? 'exc' : 'ok') +
      UI.card('Celdas inconsistentes', U.int(a.incCells), 'Excluidas del cálculo', a.incCells ? 'warn' : null) +
      '</div>';

    var days = R.days.filter(function (d) { return d.agentKey === key; }).sort(function (x, y) { return x.fecha < y.fecha ? -1 : 1; });
    h += '<div class="grid">' +
      UI.panel('Evolución de ocio y breaks', 'c-aline', { sub: 'Tiempo diario frente al límite', height: 300 }) +
      UI.panel('Tiempo diario por estado', 'c-astack', { sub: 'Valores consolidados', height: 300 }) + '</div>';

    var states = M.states.filter(function (s) {
      return (!R.stateSel || R.stateSel.has(s.key)) && days.some(function (d) { return d.byState[s.key] != null || d.incStates[s.key]; });
    });
    var cols = [{ label: 'Fecha', value: function (d) { return U.dmy(d.fecha); } }].concat(states.map(function (s) {
      return { label: s.name, cls: 'num', html: function (d) {
        if (d.incStates[s.key]) {
          var x = d.incStates[s.key];
          return '<span class="sem sem-inc" title="' + U.esc(x.values.map(function (v) { return U.hms(v.seconds) + ' (' + v.campaigns.join(', ') + ')'; }).join(' | ')) + '">Inconsistente</span>';
        }
        return d.byState[s.key] != null ? U.hms(d.byState[s.key]) : '<span class="muted">—</span>';
      } };
    })).concat([
      { label: 'Ocio', cls: 'num strong', value: function (d) { return U.hms(d.ocio); } },
      { label: 'Umbral ocio', html: function (d) { return TB.light(d.ocioStatus); } },
      { label: 'Breaks', cls: 'num strong', value: function (d) { return U.hms(d.brk); } },
      { label: 'Umbral breaks', html: function (d) { return TB.light(d.brkStatus); } },
      { label: 'Total', cls: 'num', value: function (d) { return U.hms(d.total); } }
    ]);
    h += UI.block('Tiempo diario por estado', TB.build(cols, days, { compact: true }),
      'Semáforo: verde hasta 00:10:00, rojo por encima. Ocio y breaks se evalúan por separado.');

    var camps = Array.from(info.campaigns.values()).sort(function (x, y) { return y.rows - x.rows; });
    h += UI.block('Campañas en los registros originales', TB.build([
      { label: 'Campaña', value: function (c) { return c.campaign; } },
      { label: 'Departamento de la campaña', value: function (c) { return c.dept || 'Sin clasificar'; } },
      { label: 'Filas', cls: 'num', value: function (c) { return U.int(c.rows); } },
      { label: 'Días con registros', cls: 'num', value: function (c) { return U.int(c.dates.size); } }
    ], camps, { compact: true }), 'Informativo, sobre todo el archivo. Los tiempos se cuentan una sola vez por fecha y estado, sin importar en cuántas campañas aparezca.');

    var disc = R.discrepancies.filter(function (d) { return d.agentKey === key; });
    if (disc.length) {
      h += UI.block('Discrepancias del asesor', TB.build([
        { label: 'Fecha', value: function (d) { return U.dmy(d.fecha); } },
        { label: 'Estado', value: function (d) { return M.stateName[d.stateKey]; } },
        { label: 'Tiempos encontrados y campañas', cls: 'wrap', html: function (d) { return TB.discrepancyValues(d, M); } }
      ], disc.sort(function (x, y) { return x.fecha < y.fecha ? -1 : 1; }), { compact: true }), 'Excluidas del consolidado.');
    }
    el.innerHTML = h;
    bind(el);

    var labels = days.map(function (d) { return U.dm(d.fecha); });
    C.render('c-aline', {
      type: 'line',
      data: { labels: labels, datasets: [
        { label: 'Ocio', borderColor: '#0B3A6E', backgroundColor: '#0B3A6E', tension: 0, data: days.map(function (d) { return d.ocioStatus === 'inc' || d.ocioStatus === 'na' ? null : d.ocio; }) },
        { label: 'Breaks', borderColor: '#4FB3E8', backgroundColor: '#4FB3E8', tension: 0, data: days.map(function (d) { return d.brkStatus === 'inc' || d.brkStatus === 'na' ? null : d.brk; }) }
      ] },
      options: { plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: C.timeTooltip } }, cqThreshold: { value: T, axis: 'y', label: 'Límite 00:10:00' } },
                 scales: { y: C.timeAxis({ suggestedMax: T * 1.2 }), x: { grid: { display: false } } } }
    });
    C.render('c-astack', {
      type: 'bar',
      data: { labels: labels, datasets: states.filter(function (s) { return days.some(function (d) { return d.byState[s.key]; }); }).map(function (s) {
        return { label: s.name, backgroundColor: C.stateColor(M, s.key), data: days.map(function (d) { return d.byState[s.key] || 0; }) };
      }) },
      options: { plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: C.timeTooltip } } },
                 scales: { x: { stacked: true, grid: { display: false } }, y: C.timeAxis({ stacked: true }) } }
    });
  }

  function picker(el, M, R) {
    var list = R.agents.slice().sort(function (a, b) { return U.sortStr(a.name, b.name); });
    var h = '<div class="agent-picker"><h2>Seleccione un asesor</h2><p>La selección se aplica al filtro global de asesor.</p>';
    if (!list.length) { el.innerHTML = h + '</div>' + UI.nodata(); return; }
    var byDept = {};
    list.forEach(function (a) { (byDept[a.dept] = byDept[a.dept] || []).push(a); });
    R.deptKeys.forEach(function (k) {
      if (!byDept[k]) return;
      h += '<div class="picker-group"><h4>' + U.esc(k) + ' <span class="muted">' + byDept[k].length + '</span></h4><div class="comp-names">' +
        byDept[k].map(function (a) { return '<button type="button" class="chip" data-agent="' + U.esc(a.key) + '">' + U.esc(a.name) + '</button>'; }).join('') + '</div></div>';
    });
    el.innerHTML = h + '</div>';
    el.querySelectorAll('[data-agent]').forEach(function (b) { b.addEventListener('click', function () { CQ.filters.setAgent(b.dataset.agent); }); });
  }

  function bind(el) {
    var b = el.querySelector('#ag-clear');
    if (b) b.addEventListener('click', function () { CQ.filters.setAgent('all'); });
  }

  CQ.views.asesor = { render: render };
})(typeof window !== 'undefined' ? window : globalThis);
