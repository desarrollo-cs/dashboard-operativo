/* filters.js — filtros globales compartidos por todas las secciones. */
(function (root) {
  'use strict';
  var CQ = root.CQ = root.CQ || {};
  var U = CQ.util;
  var $ = function (id) { return document.getElementById(id); };

  function defaults() { return { dept: 'all', date: 'all', from: null, to: null, agent: 'all', states: null }; }

  function setEnabled(on) {
    document.querySelectorAll('#filters select, #filters input, #filters button').forEach(function (el) { el.disabled = !on; });
    $('f-states').classList.toggle('disabled', !on);
  }

  function populate(model) {
    var f = CQ.state.filters;
    var depts = CQ.config.deptKeys.slice();
    var hasUn = false; model.agents.forEach(function (a) { if (a.dept === CQ.config.unassigned.key) hasUn = true; });
    if (hasUn) depts.push(CQ.config.unassigned.key);
    $('f-dept').innerHTML = '<option value="all">Todos los departamentos</option>' +
      depts.map(function (d) { return '<option value="' + U.esc(d) + '">' + U.esc(d) + '</option>'; }).join('');
    $('f-dept').value = f.dept;

    $('f-date').innerHTML = '<option value="all">Todas las fechas</option>' +
      model.dates.map(function (d) { return '<option value="' + d + '">' + U.dmy(d) + '</option>'; }).join('');
    $('f-date').value = f.date;
    ['f-from', 'f-to'].forEach(function (id) { $(id).min = model.dates[0]; $(id).max = model.dates[model.dates.length - 1]; });
    $('f-from').value = f.from || model.dates[0];
    $('f-to').value = f.to || model.dates[model.dates.length - 1];

    populateAgents(model);

    $('f-states-list').innerHTML = model.states.map(function (s) {
      return '<label class="check"><input type="checkbox" value="' + U.esc(s.key) + '" checked> ' + U.esc(s.name) + '</label>';
    }).join('');
    syncStatesSummary(model);
  }

  function populateAgents(model) {
    var f = CQ.state.filters;
    var list = Array.from(model.agents.values())
      .filter(function (a) { return f.dept === 'all' || a.dept === f.dept; })
      .sort(function (a, b) { return U.sortStr(a.name, b.name); });
    if (f.agent !== 'all' && !list.some(function (a) { return a.key === f.agent; })) f.agent = 'all';
    $('f-agent').innerHTML = '<option value="all">Todos los asesores</option>' +
      list.map(function (a) { return '<option value="' + U.esc(a.key) + '">' + U.esc(a.name) + '</option>'; }).join('');
    $('f-agent').value = f.agent;
  }

  function syncStatesSummary(model) {
    var boxes = Array.from(document.querySelectorAll('#f-states-list input'));
    var sel = boxes.filter(function (b) { return b.checked; }).length;
    $('f-states-label').textContent = sel === boxes.length ? 'Todos los estados' : sel === 0 ? 'Ningún estado' : sel + ' de ' + boxes.length + ' estados';
  }

  function readStates() {
    var boxes = Array.from(document.querySelectorAll('#f-states-list input'));
    var sel = boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.value; });
    return sel.length === boxes.length ? null : sel;
  }

  function bind() {
    var changed = function () { CQ.app.refresh(); updateBadge(); };
    $('f-dept').addEventListener('change', function () {
      CQ.state.filters.dept = this.value; populateAgents(CQ.state.model); changed();
    });
    $('f-date').addEventListener('change', function () {
      var f = CQ.state.filters, M = CQ.state.model;
      f.date = this.value;
      if (f.date === 'all') { f.from = null; f.to = null; $('f-from').value = M.dates[0]; $('f-to').value = M.dates[M.dates.length - 1]; }
      else { f.from = f.date; f.to = f.date; $('f-from').value = f.date; $('f-to').value = f.date; }
      changed();
    });
    ['f-from', 'f-to'].forEach(function (id) {
      $(id).addEventListener('change', function () {
        var f = CQ.state.filters;
        f.from = $('f-from').value || null; f.to = $('f-to').value || null;
        f.date = (f.from && f.from === f.to && CQ.state.model.dates.indexOf(f.from) >= 0) ? f.from : 'all';
        $('f-date').value = f.date;
        changed();
      });
    });
    $('f-agent').addEventListener('change', function () { CQ.state.filters.agent = this.value; changed(); });
    $('f-states-list').addEventListener('change', function () {
      CQ.state.filters.states = readStates(); syncStatesSummary(CQ.state.model); changed();
    });
    $('f-states-all').addEventListener('click', function () { toggleAll(true); });
    $('f-states-none').addEventListener('click', function () { toggleAll(false); });
    $('f-reset').addEventListener('click', function () { reset(); });
    document.addEventListener('click', function (e) {
      var d = $('f-states'); if (d.open && !d.contains(e.target)) d.open = false;
    });
    function toggleAll(v) {
      document.querySelectorAll('#f-states-list input').forEach(function (b) { b.checked = v; });
      CQ.state.filters.states = readStates(); syncStatesSummary(CQ.state.model); changed();
    }
  }

  function reset() {
    CQ.state.filters = defaults();
    if (CQ.state.model) { populate(CQ.state.model); CQ.app.refresh(); }
    updateBadge();
  }

  function setAgent(key) {
    var f = CQ.state.filters;
    f.agent = key;
    if (key !== 'all') {
      var a = CQ.state.model.agents.get(key);
      if (f.dept !== 'all' && a.dept !== f.dept) { f.dept = 'all'; $('f-dept').value = 'all'; }
    }
    populateAgents(CQ.state.model);
    CQ.app.refresh(); updateBadge();
  }

  function activeCount() {
    var f = CQ.state.filters, n = 0;
    if (f.dept !== 'all') n++; if (f.date !== 'all' || f.from || f.to) n++; if (f.agent !== 'all') n++; if (f.states) n++;
    return n;
  }
  function updateBadge() {
    var n = activeCount();
    $('f-badge').textContent = n ? n + (n === 1 ? ' filtro activo' : ' filtros activos') : 'Sin filtros';
    $('f-badge').classList.toggle('on', n > 0);
  }

  function describe(result) {
    var f = CQ.state.filters, M = CQ.state.model, parts = [];
    parts.push(f.dept === 'all' ? 'Todos los departamentos' : f.dept);
    parts.push(result.range[0] === result.range[1] ? U.dmy(result.range[0]) : U.dmy(result.range[0]) + ' a ' + U.dmy(result.range[1]));
    if (f.agent !== 'all') parts.push('Asesor: ' + M.agents.get(f.agent).name);
    if (f.states) parts.push(f.states.length + ' de ' + M.states.length + ' estados');
    return parts.join(' | ');
  }

  CQ.filters = { defaults: defaults, populate: populate, bind: bind, reset: reset, setEnabled: setEnabled,
                 setAgent: setAgent, describe: describe, updateBadge: updateBadge };
})(typeof window !== 'undefined' ? window : globalThis);
