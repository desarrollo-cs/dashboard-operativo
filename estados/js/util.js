/* util.js — utilidades de texto, tiempo y formato. */
(function (root) {
  'use strict';
  var CQ = root.CQ = root.CQ || {};

  function clean(v) { return v == null ? '' : String(v).replace(/\s+/g, ' ').trim(); }
  function norm(v) {
    return clean(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }
  function pad(n) { return String(n).padStart(2, '0'); }

  /* Segundos -> HH:MM:SS (las horas pueden superar 24). */
  function hms(sec) {
    if (sec == null || !isFinite(sec)) return '—';
    var neg = sec < 0; sec = Math.round(Math.abs(sec));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return (neg ? '-' : '') + pad(h) + ':' + pad(m) + ':' + pad(s);
  }
  /* Etiqueta corta para ejes. */
  function hmShort(sec) {
    sec = Math.round(sec || 0);
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    return h + ':' + pad(m);
  }
  function dmy(iso) { if (!iso) return '—'; var p = iso.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function dm(iso) { var p = iso.split('-'); return p[2] + '/' + p[1]; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function int(n) { return (n || 0).toLocaleString('es-CR'); }
  function pct(a, b) { return b ? (100 * a / b).toFixed(1).replace('.', ',') + ' %' : '—'; }
  function sortStr(a, b) { return a.localeCompare(b, 'es', { sensitivity: 'base' }); }
  /* Valor más frecuente de un objeto {valor: conteo}. */
  function mostFrequent(counts) {
    var best = null, n = -1;
    Object.keys(counts).forEach(function (k) { if (counts[k] > n) { n = counts[k]; best = k; } });
    return best;
  }

  CQ.util = { clean: clean, norm: norm, hms: hms, hmShort: hmShort, dmy: dmy, dm: dm,
              esc: esc, int: int, pct: pct, sortStr: sortStr, mostFrequent: mostFrequent };
})(typeof window !== 'undefined' ? window : globalThis);
