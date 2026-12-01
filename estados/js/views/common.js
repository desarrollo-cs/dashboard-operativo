/* views/common.js — piezas de interfaz compartidas por las páginas. */
(function (root) {
  'use strict';
  var CQ = root.CQ = root.CQ || {};
  var U = CQ.util;
  CQ.views = CQ.views || {};
  CQ.ui = {
    card: function (label, value, sub, tone) {
      return '<div class="card' + (tone ? ' tone-' + tone : '') + '"><div class="card-label">' + U.esc(label) +
        '</div><div class="card-value">' + value + '</div>' + (sub ? '<div class="card-sub">' + sub + '</div>' : '') + '</div>';
    },
    panel: function (title, canvasId, o) {
      o = o || {};
      return '<section class="panel' + (o.wide ? ' wide' : '') + '"><header class="panel-head"><div><h3>' + U.esc(title) + '</h3>' +
        (o.sub ? '<p class="panel-sub">' + o.sub + '</p>' : '') + '</div>' + (o.controls || '') + '</header>' +
        '<div class="chart-box" style="height:' + (o.height || 300) + 'px"><canvas id="' + canvasId + '"></canvas></div></section>';
    },
    block: function (title, body, sub) {
      return '<section class="panel wide"><header class="panel-head"><div><h3>' + U.esc(title) + '</h3>' +
        (sub ? '<p class="panel-sub">' + sub + '</p>' : '') + '</div></header>' + body + '</section>';
    },
    nodata: function (msg) { return '<div class="empty-state small"><p>' + U.esc(msg || 'No hay registros para los filtros seleccionados.') + '</p></div>'; },
    seg: function (id, options, value) {
      return '<div class="seg" role="group" id="' + id + '">' + options.map(function (o) {
        return '<button type="button" data-v="' + o[0] + '" class="' + (o[0] === value ? 'on' : '') + '">' + U.esc(o[1]) + '</button>';
      }).join('') + '</div>';
    },
    bindSeg: function (id, fn) {
      var el = document.getElementById(id); if (!el) return;
      el.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) fn(b.dataset.v); });
    },
    statusText: function (a, kind) {
      var st = a[kind + 'Status'], exc = a[kind + 'ExcDays'], valid = a[kind + 'ValidDays'];
      if (st === 'na') return CQ.tables.light('na');
      if (st === 'inc') return CQ.tables.light('inc', 'Inconsistente');
      return CQ.tables.light(st, st === 'exc' ? 'Excede ' + exc + '/' + valid + ' d' : 'Cumple ' + valid + '/' + valid + ' d',
        exc + ' de ' + valid + ' días evaluables superan 00:10:00');
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
