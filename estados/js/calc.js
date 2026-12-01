/* calc.js — agregaciones sobre los hechos consolidados y filtrados.
   Unidad base: un hecho = Asesor + Fecha + Estado con un único tiempo. */
(function (root) {
  'use strict';
  var CQ = root.CQ = root.CQ || {};

  function dateRange(model, f) {
    if (f.date && f.date !== 'all') return [f.date, f.date];
    var from = f.from || model.dates[0], to = f.to || model.dates[model.dates.length - 1];
    return from <= to ? [from, to] : [to, from];
  }

  /* Predicado de alcance (departamento, fechas, asesor). El filtro de estado se
     aplica aparte porque define qué estados aportan tiempo. */
  function scopeFn(model, f) {
    var rng = dateRange(model, f);
    return function (agentKey, fecha) {
      if (fecha < rng[0] || fecha > rng[1]) return false;
      if (f.agent && f.agent !== 'all' && agentKey !== f.agent) return false;
      if (f.dept && f.dept !== 'all' && model.agents.get(agentKey).dept !== f.dept) return false;
      return true;
    };
  }

  function statusOf(active, inconsistent, value, T) {
    if (!active) return 'na';
    if (inconsistent) return 'inc';
    return value > T ? 'exc' : 'ok';
  }

  function compute(model, f, settings) {
    var T = CQ.config.thresholdSeconds;
    var inScope = scopeFn(model, f);
    var stateSel = f.states ? new Set(f.states) : null;
    var stateOk = function (k) { return !stateSel || stateSel.has(k); };
    var ocioSet = settings.ocio, brkSet = settings.brk;
    var ocioActive = Array.from(ocioSet).some(stateOk) && ocioSet.size > 0;
    var brkActive = Array.from(brkSet).some(stateOk) && brkSet.size > 0;

    var facts = model.facts.filter(function (x) { return inScope(x.agentKey, x.fecha) && stateOk(x.stateKey); });
    var discs = model.discrepancies.filter(function (x) { return inScope(x.agentKey, x.fecha) && stateOk(x.stateKey); });

    /* Asesor-día */
    var days = new Map();
    function day(agentKey, fecha) {
      var k = agentKey + '\u0001' + fecha, d = days.get(k);
      if (!d) {
        d = { agentKey: agentKey, fecha: fecha, dept: model.agents.get(agentKey).dept, byState: {}, incStates: {},
              ocio: 0, brk: 0, other: 0, total: 0, ocioInc: false, brkInc: false };
        days.set(k, d);
      }
      return d;
    }
    facts.forEach(function (x) {
      var d = day(x.agentKey, x.fecha);
      d.byState[x.stateKey] = x.seconds; d.total += x.seconds;
      if (ocioSet.has(x.stateKey)) d.ocio += x.seconds;
      else if (brkSet.has(x.stateKey)) d.brk += x.seconds;
      else d.other += x.seconds;
    });
    discs.forEach(function (x) {
      var d = day(x.agentKey, x.fecha);
      d.incStates[x.stateKey] = x;
      if (ocioSet.has(x.stateKey)) d.ocioInc = true;
      if (brkSet.has(x.stateKey)) d.brkInc = true;
    });
    var dayList = Array.from(days.values());
    dayList.forEach(function (d) {
      d.ocioStatus = statusOf(ocioActive, d.ocioInc, d.ocio, T);
      d.brkStatus = statusOf(brkActive, d.brkInc, d.brk, T);
    });

    /* Asesor */
    var agents = new Map();
    dayList.forEach(function (d) {
      var a = agents.get(d.agentKey);
      if (!a) {
        var info = model.agents.get(d.agentKey);
        a = { key: d.agentKey, name: info.name, dept: info.dept, days: 0, ocio: 0, brk: 0, other: 0, total: 0, byState: {},
              ocioValidDays: 0, brkValidDays: 0, ocioExcDays: 0, brkExcDays: 0, ocioIncDays: 0, brkIncDays: 0, incCells: 0 };
        agents.set(d.agentKey, a);
      }
      a.days++; a.ocio += d.ocio; a.brk += d.brk; a.other += d.other; a.total += d.total;
      Object.keys(d.byState).forEach(function (s) { a.byState[s] = (a.byState[s] || 0) + d.byState[s]; });
      a.incCells += Object.keys(d.incStates).length;
      if (d.ocioStatus === 'inc') a.ocioIncDays++; else if (d.ocioStatus !== 'na') a.ocioValidDays++;
      if (d.brkStatus === 'inc') a.brkIncDays++; else if (d.brkStatus !== 'na') a.brkValidDays++;
      if (d.ocioStatus === 'exc') a.ocioExcDays++;
      if (d.brkStatus === 'exc') a.brkExcDays++;
    });
    var agentList = Array.from(agents.values());
    /* Promedios sobre días evaluables: se excluyen los días en los que el
       concepto tiene una discrepancia entre campañas. */
    agentList.forEach(function (a) { a.ocioSumValid = 0; a.brkSumValid = 0; });
    dayList.forEach(function (d) {
      var a = agents.get(d.agentKey);
      if (d.ocioStatus === 'ok' || d.ocioStatus === 'exc') a.ocioSumValid += d.ocio;
      if (d.brkStatus === 'ok' || d.brkStatus === 'exc') a.brkSumValid += d.brk;
    });
    agentList.forEach(function (a) {
      a.ocioAvg = a.ocioValidDays ? a.ocioSumValid / a.ocioValidDays : null;
      a.brkAvg = a.brkValidDays ? a.brkSumValid / a.brkValidDays : null;
      a.otherAvg = a.days ? a.other / a.days : null;
      a.ocioStatus = !ocioActive ? 'na' : a.ocioExcDays > 0 ? 'exc' : a.ocioValidDays > 0 ? 'ok' : 'inc';
      a.brkStatus = !brkActive ? 'na' : a.brkExcDays > 0 ? 'exc' : a.brkValidDays > 0 ? 'ok' : 'inc';
      a.category = category(a.ocioStatus, a.brkStatus);
    });

    /* Totales por estado */
    var stateTotals = {};
    facts.forEach(function (x) { stateTotals[x.stateKey] = (stateTotals[x.stateKey] || 0) + x.seconds; });

    /* Departamentos */
    var deptKeys = CQ.config.deptKeys.slice();
    if (agentList.some(function (a) { return a.dept === CQ.config.unassigned.key; })) deptKeys.push(CQ.config.unassigned.key);
    var depts = {};
    deptKeys.forEach(function (k) {
      depts[k] = { key: k, agents: 0, agentDays: 0, ocio: 0, brk: 0, other: 0, total: 0, byState: {},
                   ocioOkDays: 0, ocioExcDays: 0, brkOkDays: 0, brkExcDays: 0, ocioIncDays: 0, brkIncDays: 0,
                   ocioSumValid: 0, brkSumValid: 0, categories: emptyCats(), daily: {} };
    });
    agentList.forEach(function (a) { var D = depts[a.dept]; D.agents++; D.categories[a.category]++; });
    dayList.forEach(function (d) {
      var D = depts[d.dept];
      D.agentDays++; D.ocio += d.ocio; D.brk += d.brk; D.other += d.other; D.total += d.total;
      Object.keys(d.byState).forEach(function (s) { D.byState[s] = (D.byState[s] || 0) + d.byState[s]; });
      if (d.ocioStatus === 'ok') D.ocioOkDays++; if (d.ocioStatus === 'exc') D.ocioExcDays++; if (d.ocioStatus === 'inc') D.ocioIncDays++;
      if (d.brkStatus === 'ok') D.brkOkDays++; if (d.brkStatus === 'exc') D.brkExcDays++; if (d.brkStatus === 'inc') D.brkIncDays++;
      if (d.ocioStatus === 'ok' || d.ocioStatus === 'exc') D.ocioSumValid += d.ocio;
      if (d.brkStatus === 'ok' || d.brkStatus === 'exc') D.brkSumValid += d.brk;
      var dl = D.daily[d.fecha] || (D.daily[d.fecha] = { ocioSum: 0, ocioN: 0, brkSum: 0, brkN: 0, agents: 0 });
      dl.agents++;
      if (d.ocioStatus === 'ok' || d.ocioStatus === 'exc') { dl.ocioSum += d.ocio; dl.ocioN++; }
      if (d.brkStatus === 'ok' || d.brkStatus === 'exc') { dl.brkSum += d.brk; dl.brkN++; }
    });
    deptKeys.forEach(function (k) {
      var D = depts[k];
      D.ocioAvg = (D.ocioOkDays + D.ocioExcDays) ? D.ocioSumValid / (D.ocioOkDays + D.ocioExcDays) : null;
      D.brkAvg = (D.brkOkDays + D.brkExcDays) ? D.brkSumValid / (D.brkOkDays + D.brkExcDays) : null;
    });

    var dates = Array.from(new Set(dayList.map(function (d) { return d.fecha; }))).sort();
    var totals = { agents: agentList.length, depts: deptKeys.filter(function (k) { return depts[k].agents > 0; }).length,
                   days: dates.length, agentDays: dayList.length,
                   ocio: sum(agentList, 'ocio'), brk: sum(agentList, 'brk'), other: sum(agentList, 'other'), total: sum(agentList, 'total'),
                   ocioOkAgents: count(agentList, 'ocioStatus', 'ok'), ocioExcAgents: count(agentList, 'ocioStatus', 'exc'),
                   brkOkAgents: count(agentList, 'brkStatus', 'ok'), brkExcAgents: count(agentList, 'brkStatus', 'exc'),
                   ocioExcDays: count(dayList, 'ocioStatus', 'exc'), brkExcDays: count(dayList, 'brkStatus', 'exc'),
                   discrepancies: discs.length };

    return { range: dateRange(model, f), facts: facts, discrepancies: discs, days: dayList, dayMap: days,
             agents: agentList, agentMap: agents, stateTotals: stateTotals, depts: depts, deptKeys: deptKeys,
             dates: dates, totals: totals, ocioActive: ocioActive, brkActive: brkActive, stateSel: stateSel };
  }

  function emptyCats() { return { ambos: 0, ocio: 0, brk: 0, ambosExc: 0, sinEval: 0 }; }
  function category(o, b) {
    if (o === 'exc' && b === 'exc') return 'ambosExc';
    if (o === 'exc') return 'ocio';
    if (b === 'exc') return 'brk';
    if (o === 'ok' && b === 'ok') return 'ambos';
    return 'sinEval';
  }
  function sum(arr, k) { return arr.reduce(function (s, x) { return s + x[k]; }, 0); }
  function count(arr, k, v) { return arr.filter(function (x) { return x[k] === v; }).length; }

  CQ.calc = { compute: compute, dateRange: dateRange, scopeFn: scopeFn,
              categoryLabels: { ambos: 'Cumple ambos umbrales', ocio: 'Excede solo ocio', brk: 'Excede solo breaks',
                                ambosExc: 'Excede ambos', sinEval: 'Sin evaluar' },
              categoryColors: { ambos: '#1E8E4E', ocio: '#E0792A', brk: '#E8B04A', ambosExc: '#C8342B', sinEval: '#B7C4D1' } };
})(typeof window !== 'undefined' ? window : globalThis);
