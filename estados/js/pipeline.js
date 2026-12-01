/* pipeline.js — orquesta lectura -> normalización -> asignación -> deduplicación. */
(function (root) {
  'use strict';
  var CQ = root.CQ = root.CQ || {};
  var U = CQ.util;

  function process(arrayBuffer, fileName) {
    var wb = CQ.reader.readWorkbook(arrayBuffer);
    if (wb.errors.length) return { ok: false, errors: wb.errors, sheetNames: wb.sheetNames };

    var norm = CQ.normalize.normalizeRecords(wb.operativa);
    var catalog = CQ.normalize.normalizeCatalog(wb.departamento);
    if (!norm.records.length) return { ok: false, errors: ['La hoja "' + wb.operativa.name + '" no contiene registros válidos.'] };
    if (!catalog.map.size) return { ok: false, errors: ['La hoja "' + wb.departamento.name + '" no contiene campañas con un departamento reconocido (Cobro, Ventas, SAC o Admin).'] };

    var asg = CQ.departments.assign(norm.records, catalog);
    var cons = CQ.dedup.consolidate(norm.records);

    /* Catálogo de estados: nombre original más frecuente y variaciones. */
    var states = new Map();
    norm.records.forEach(function (r) {
      var s = states.get(r.stateKey);
      if (!s) { s = { key: r.stateKey, names: {}, rows: 0 }; states.set(r.stateKey, s); }
      s.rows++; s.names[r.estado] = (s.names[r.estado] || 0) + 1;
    });
    var stateList = Array.from(states.values()).map(function (s) {
      return { key: s.key, name: U.mostFrequent(s.names), variants: Object.keys(s.names), rows: s.rows };
    }).sort(function (a, b) { return b.rows - a.rows; });
    var stateName = {}; stateList.forEach(function (s) { stateName[s.key] = s.name; });

    var dates = Array.from(new Set(norm.records.map(function (r) { return r.fecha; }))).sort();
    var atypical = norm.records.filter(function (r) { return r.seconds >= CQ.config.atypicalSeconds; });

    var usedCampaigns = new Set(norm.records.map(function (r) { return r.campaignKey; }));
    var catalogUnused = catalog.entries.filter(function (e) { return e.campaignKey && !usedCampaigns.has(e.campaignKey); });

    return {
      ok: true,
      model: {
        fileName: fileName, loadedAt: new Date(),
        sheets: { operativa: wb.operativa.name, departamento: wb.departamento.name, all: wb.sheetNames,
                  operativaHeaderRow: wb.operativa.header.rowIndex + 1, departamentoHeaderRow: wb.departamento.header.rowIndex + 1 },
        totalRows: norm.records.length + norm.rejected.length,
        records: norm.records, rejected: norm.rejected, emptyRows: norm.emptyRows,
        catalog: catalog, catalogUnused: catalogUnused,
        agents: asg.agents, unmappedCampaigns: asg.unmappedCampaigns,
        states: stateList, stateName: stateName,
        dates: dates, atypical: atypical,
        facts: cons.facts, discrepancies: cons.discrepancies, dedupStats: cons.stats
      }
    };
  }

  CQ.pipeline = { process: process };
})(typeof window !== 'undefined' ? window : globalThis);
