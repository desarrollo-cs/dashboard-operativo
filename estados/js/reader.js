/* reader.js — lectura del libro Excel e identificación de hojas y columnas. */
(function (root) {
  'use strict';
  var CQ = root.CQ = root.CQ || {};
  var U = CQ.util;

  function scoreHeader(aoa, fields) {
    var best = { rowIndex: -1, colMap: {}, found: 0 };
    var limit = Math.min(aoa.length, 15);
    for (var r = 0; r < limit; r++) {
      var row = aoa[r] || [], map = {}, found = 0;
      Object.keys(fields).forEach(function (k) {
        for (var c = 0; c < row.length; c++) {
          if (fields[k].indexOf(U.norm(row[c])) >= 0) { map[k] = c; found++; break; }
        }
      });
      if (found > best.found) best = { rowIndex: r, colMap: map, found: found };
    }
    best.complete = best.found === Object.keys(fields).length;
    best.missing = Object.keys(fields).filter(function (k) { return !(k in best.colMap); });
    return best;
  }

  function orderedNames(names, preferred) {
    var pref = preferred.map(U.norm);
    return names.slice().sort(function (a, b) {
      var pa = pref.indexOf(U.norm(a)) >= 0 ? 0 : 1, pb = pref.indexOf(U.norm(b)) >= 0 ? 0 : 1;
      return pa - pb;
    });
  }

  function locate(wb, spec, exclude) {
    var names = orderedNames(wb.SheetNames.filter(function (n) { return n !== exclude; }), spec.preferredNames);
    var diag = null;
    for (var i = 0; i < names.length; i++) {
      var aoa = root.XLSX.utils.sheet_to_json(wb.Sheets[names[i]], { header: 1, raw: true, defval: null, blankrows: false });
      var h = scoreHeader(aoa, spec.fields);
      if (h.complete) return { ok: true, name: names[i], aoa: aoa, header: h };
      if (!diag || h.found > diag.header.found) diag = { name: names[i], header: h };
    }
    return { ok: false, diag: diag };
  }

  function missingMsg(spec, res) {
    if (!res.diag || res.diag.header.found === 0) {
      return 'No se encontró la hoja de ' + spec.label.toLowerCase() + '. Se esperaba una hoja con las columnas: ' +
        Object.keys(spec.fields).map(function (k) { return spec.fieldLabels[k]; }).join(', ') + '.';
    }
    return 'La hoja "' + res.diag.name + '" no tiene las columnas: ' +
      res.diag.header.missing.map(function (k) { return spec.fieldLabels[k]; }).join(', ') + '.';
  }

  /* Devuelve { operativa, departamento, errors, sheetNames }. */
  function readWorkbook(arrayBuffer) {
    var wb = root.XLSX.read(arrayBuffer, { type: 'array', cellDates: false, cellNF: false, cellText: false });
    var cfg = CQ.config.sheets;
    var out = { sheetNames: wb.SheetNames.slice(), errors: [] };
    var op = locate(wb, cfg.operativa, null);
    if (!op.ok) out.errors.push(missingMsg(cfg.operativa, op));
    var dep = locate(wb, cfg.departamento, op.ok ? op.name : null);
    if (!dep.ok) out.errors.push(missingMsg(cfg.departamento, dep));
    out.operativa = op.ok ? op : null;
    out.departamento = dep.ok ? dep : null;
    return out;
  }

  CQ.reader = { readWorkbook: readWorkbook, scoreHeader: scoreHeader };
})(typeof window !== 'undefined' ? window : globalThis);
