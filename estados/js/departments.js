/* departments.js — asignación única de cada asesor a un departamento.
   Se calcula UNA vez sobre todo el archivo, antes de cualquier filtro,
   para que la asignación sea estable. */
(function (root) {
  'use strict';
  var CQ = root.CQ = root.CQ || {};
  var U = CQ.util;

  function assign(records, catalog) {
    var agents = new Map(), unmapped = new Map();
    records.forEach(function (r) {
      var a = agents.get(r.agentKey);
      if (!a) {
        a = { key: r.agentKey, names: {}, campaigns: new Map(), depts: new Set(), rows: 0 };
        agents.set(r.agentKey, a);
      }
      a.rows++;
      a.names[r.agent] = (a.names[r.agent] || 0) + 1;
      var dept = catalog.map.get(r.campaignKey) || null;
      var c = a.campaigns.get(r.campaignKey);
      if (!c) { c = { campaign: r.campaign, dept: dept, rows: 0, dates: new Set() }; a.campaigns.set(r.campaignKey, c); }
      c.rows++; c.dates.add(r.fecha);
      if (dept) a.depts.add(dept);
      else {
        var u = unmapped.get(r.campaignKey) || { campaign: r.campaign, rows: 0, agents: new Set() };
        u.rows++; u.agents.add(r.agentKey); unmapped.set(r.campaignKey, u);
      }
    });
    agents.forEach(function (a) {
      a.name = U.mostFrequent(a.names);
      a.nameVariants = Object.keys(a.names);
      var best = null;
      a.depts.forEach(function (d) {
        if (!best || CQ.config.deptByKey[d].priority < CQ.config.deptByKey[best].priority) best = d;
      });
      a.dept = best || CQ.config.unassigned.key;
      a.deptList = Array.from(a.depts).sort(function (x, y) {
        return CQ.config.deptByKey[x].priority - CQ.config.deptByKey[y].priority;
      });
    });
    return { agents: agents, unmappedCampaigns: unmapped };
  }

  CQ.departments = { assign: assign };
})(typeof window !== 'undefined' ? window : globalThis);
