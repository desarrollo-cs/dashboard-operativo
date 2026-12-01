/* normalize.js — conversión de fechas y tiempos, y depuración de filas. */
(function (root) {
  'use strict';
  var CQ = root.CQ = root.CQ || {};
  var U = CQ.util;

  function iso(y, m, d) {
    if (!(y > 1900 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
    var dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCMonth() !== m - 1) return null;
    return y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  }

  /* Fecha: número serial de Excel, objeto Date o texto (AAAA-MM-DD o DD/MM/AAAA). */
  function parseDate(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number' && isFinite(v)) {
      var p = root.XLSX.SSF.parse_date_code(Math.floor(v));
      return p ? iso(p.y, p.m, p.d) : null;
    }
    if (v instanceof Date && !isNaN(v)) return iso(v.getFullYear(), v.getMonth() + 1, v.getDate());
    var s = U.clean(v), m;
    if ((m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/))) return iso(+m[1], +m[2], +m[3]);
    if ((m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})/))) {
      var y = +m[3]; if (y < 100) y += 2000;
      return CQ.config.textDateOrder === 'MDY' ? iso(y, +m[1], +m[2]) : iso(y, +m[2], +m[1]);
    }
    return null;
  }

  /* Tiempo -> segundos enteros.
     - Número: fracción de día de Excel (1 = 24:00:00).
     - Texto: "HH:MM:SS", "HH:MM", "1 day, 0:00:00", "1.02:03:04". */
  function parseTime(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return isFinite(v) && v >= 0 ? Math.round(v * 86400) : null;
    if (v instanceof Date && !isNaN(v)) return v.getHours() * 3600 + v.getMinutes() * 60 + v.getSeconds();
    var s = U.clean(v).toLowerCase(), m;
    if ((m = s.match(/^(?:(\d+)\s*(?:days?|d[ií]as?|d)\s*,?\s*)?(\d+):([0-5]?\d)(?::([0-5]?\d))?$/))) {
      return (+(m[1] || 0)) * 86400 + (+m[2]) * 3600 + (+m[3]) * 60 + (+(m[4] || 0));
    }
    if ((m = s.match(/^(\d+)\.(\d{1,2}):([0-5]\d):([0-5]\d)$/))) {
      return (+m[1]) * 86400 + (+m[2]) * 3600 + (+m[3]) * 60 + (+m[4]);
    }
    if (/^\d+(\.\d+)?$/.test(s)) return Math.round(parseFloat(s) * 86400);
    return null;
  }

  /* Filas operativas -> registros normalizados con trazabilidad (fila de Excel). */
  function normalizeRecords(sheet) {
    var cm = sheet.header.colMap, start = sheet.header.rowIndex + 1;
    var records = [], rejected = [], emptyRows = 0;
    for (var i = start; i < sheet.aoa.length; i++) {
      var row = sheet.aoa[i] || [];
      var raw = { fecha: row[cm.fecha], campana: row[cm.campana], agente: row[cm.agente], estado: row[cm.estado], tiempo: row[cm.tiempo] };
      if (Object.keys(raw).every(function (k) { return raw[k] == null || U.clean(raw[k]) === ''; })) { emptyRows++; continue; }
      var excelRow = i + 1;
      var rec = {
        row: excelRow,
        fecha: parseDate(raw.fecha),
        campaign: U.clean(raw.campana), campaignKey: U.norm(raw.campana),
        agent: U.clean(raw.agente), agentKey: U.norm(raw.agente),
        estado: U.clean(raw.estado), stateKey: U.norm(raw.estado),
        seconds: parseTime(raw.tiempo)
      };
      var reasons = [];
      if (!rec.fecha) reasons.push('Fecha inválida');
      if (!rec.campaignKey) reasons.push('Campaña vacía');
      if (!rec.agentKey) reasons.push('Agente vacío');
      if (!rec.stateKey) reasons.push('Estado vacío');
      if (rec.seconds == null) reasons.push('Tiempo inválido');
      if (reasons.length) rejected.push({ row: excelRow, reason: reasons.join('; '), raw: raw });
      else records.push(rec);
    }
    return { records: records, rejected: rejected, emptyRows: emptyRows };
  }

  function canonicalDept(name) {
    var n = U.norm(name);
    var d = CQ.config.departments.find(function (x) { return x.aliases.indexOf(n) >= 0; });
    return d ? d.key : null;
  }

  /* Catálogo campaña -> departamento. Conflictos: misma campaña con dos
     departamentos; se resuelven con la misma jerarquía y se reportan. */
  function normalizeCatalog(sheet) {
    var cm = sheet.header.colMap, map = new Map(), entries = [], conflicts = [], unknown = [], duplicates = 0;
    for (var i = sheet.header.rowIndex + 1; i < sheet.aoa.length; i++) {
      var row = sheet.aoa[i] || [];
      var camp = U.clean(row[cm.campana]), depRaw = U.clean(row[cm.departamento]);
      if (!camp && !depRaw) continue;
      var key = U.norm(camp), dept = canonicalDept(depRaw);
      entries.push({ row: i + 1, campaign: camp, campaignKey: key, deptRaw: depRaw, dept: dept });
      if (!key) continue;
      if (!dept) { unknown.push({ row: i + 1, campaign: camp, deptRaw: depRaw }); continue; }
      if (map.has(key)) {
        var prev = map.get(key);
        if (prev === dept) { duplicates++; continue; }
        var win = CQ.config.deptByKey[dept].priority < CQ.config.deptByKey[prev].priority ? dept : prev;
        conflicts.push({ campaign: camp, departments: [prev, dept], applied: win });
        map.set(key, win);
      } else map.set(key, dept);
    }
    return { map: map, entries: entries, conflicts: conflicts, unknown: unknown, duplicates: duplicates };
  }

  CQ.normalize = { parseDate: parseDate, parseTime: parseTime, normalizeRecords: normalizeRecords,
                   normalizeCatalog: normalizeCatalog, canonicalDept: canonicalDept };
})(typeof window !== 'undefined' ? window : globalThis);
