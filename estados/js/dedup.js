/* dedup.js — consolidación por Asesor + Fecha + Estado.
   - Un único valor de tiempo en el grupo -> se cuenta una sola vez.
   - Valores distintos -> discrepancia: se excluye y se reporta. */
(function (root) {
  'use strict';
  var CQ = root.CQ = root.CQ || {};

  function consolidate(records) {
    var groups = new Map();
    records.forEach(function (r) {
      var k = r.agentKey + '\u0001' + r.fecha + '\u0001' + r.stateKey;
      var g = groups.get(k);
      if (!g) { g = { agentKey: r.agentKey, fecha: r.fecha, stateKey: r.stateKey, rows: [] }; groups.set(k, g); }
      g.rows.push(r);
    });

    var facts = [], discrepancies = [];
    var st = { groups: groups.size, multiRowGroups: 0, redundantRows: 0, sameCampaignDuplicates: 0,
               discrepantGroups: 0, discrepantRows: 0, consolidatedRows: 0 };

    groups.forEach(function (g) {
      var seen = new Set();
      g.rows.forEach(function (r) {
        var sig = r.campaignKey + '|' + r.seconds;
        if (seen.has(sig)) st.sameCampaignDuplicates++;
        seen.add(sig);
      });
      if (g.rows.length > 1) st.multiRowGroups++;
      var values = new Map();
      g.rows.forEach(function (r) {
        var v = values.get(r.seconds);
        if (!v) { v = { seconds: r.seconds, campaigns: [], rows: [] }; values.set(r.seconds, v); }
        if (v.campaigns.indexOf(r.campaign) < 0) v.campaigns.push(r.campaign);
        v.rows.push(r.row);
      });
      var campaigns = Array.from(new Set(g.rows.map(function (r) { return r.campaign; })));
      if (values.size === 1) {
        facts.push({ agentKey: g.agentKey, fecha: g.fecha, stateKey: g.stateKey,
                     seconds: g.rows[0].seconds, nRows: g.rows.length, campaigns: campaigns });
        st.consolidatedRows++;
        st.redundantRows += g.rows.length - 1;
      } else {
        var vals = Array.from(values.values()).sort(function (a, b) { return a.seconds - b.seconds; });
        discrepancies.push({ agentKey: g.agentKey, fecha: g.fecha, stateKey: g.stateKey,
                             values: vals, campaigns: campaigns, nRows: g.rows.length,
                             min: vals[0].seconds, max: vals[vals.length - 1].seconds });
        st.discrepantGroups++;
        st.discrepantRows += g.rows.length;
      }
    });
    return { facts: facts, discrepancies: discrepancies, stats: st };
  }

  CQ.dedup = { consolidate: consolidate };
})(typeof window !== 'undefined' ? window : globalThis);
