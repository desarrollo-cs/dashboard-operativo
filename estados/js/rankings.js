/* rankings.js — ranking de productividad por menor ocio promedio diario.
   Criterio 1: menor ocio promedio diario (días evaluables).
   Criterio 2 (desempate): menor break promedio diario.
   Si ambos coinciden, el empate se conserva (misma posición). */
(function (root) {
  'use strict';
  var CQ = root.CQ = root.CQ || {};

  function cmpNullLast(a, b) {
    if (a == null && b == null) return 0;
    if (a == null) return 1;
    if (b == null) return -1;
    return a - b;
  }

  function productivity(agentList) {
    var sorted = agentList.slice().sort(function (a, b) {
      return cmpNullLast(a.ocioAvg, b.ocioAvg) || cmpNullLast(a.brkAvg, b.brkAvg) || CQ.util.sortStr(a.name, b.name);
    });
    var pos = 0, prev = null;
    sorted.forEach(function (a, i) {
      var tie = prev && cmpNullLast(a.ocioAvg, prev.ocioAvg) === 0 && cmpNullLast(a.brkAvg, prev.brkAvg) === 0;
      if (!tie) pos = i + 1;
      a.rank = pos; a.tied = false;
      if (tie) { a.tied = true; prev.tied = true; }
      prev = a;
    });
    return sorted;
  }

  function compliance(agentList) {
    var groups = { ambos: [], ocio: [], brk: [], ambosExc: [], sinEval: [] };
    agentList.forEach(function (a) { groups[a.category].push(a); });
    Object.keys(groups).forEach(function (k) {
      groups[k].sort(function (a, b) { return CQ.util.sortStr(a.name, b.name); });
    });
    return groups;
  }

  CQ.rankings = { productivity: productivity, compliance: compliance };
})(typeof window !== 'undefined' ? window : globalThis);
