/* tables.js — construcción de tablas HTML y semáforos. */
(function (root) {
  'use strict';
  var CQ = root.CQ = root.CQ || {};
  var U = CQ.util;

  var LIGHT = {
    ok:  { cls: 'sem-ok',  text: 'Cumple' },
    exc: { cls: 'sem-exc', text: 'Excede' },
    inc: { cls: 'sem-inc', text: 'Inconsistente' },
    na:  { cls: 'sem-na',  text: 'No aplica' }
  };

  function light(status, text, title) {
    var l = LIGHT[status] || LIGHT.na;
    return '<span class="sem ' + l.cls + '"' + (title ? ' title="' + U.esc(title) + '"' : '') + '>' + U.esc(text || l.text) + '</span>';
  }

  /* columns: [{label, cls, html(row) | value(row)}] */
  function build(columns, rows, opts) {
    opts = opts || {};
    if (!rows.length) return '<p class="empty-note">' + U.esc(opts.empty || 'Sin registros para los filtros seleccionados.') + '</p>';
    var h = '<div class="table-wrap"><table class="data' + (opts.compact ? ' compact' : '') + '"><thead><tr>';
    columns.forEach(function (c) { h += '<th class="' + (c.cls || '') + '"' + (c.title ? ' title="' + U.esc(c.title) + '"' : '') + '>' + U.esc(c.label) + '</th>'; });
    h += '</tr></thead><tbody>';
    var limit = opts.limit || rows.length;
    rows.slice(0, limit).forEach(function (r) {
      h += '<tr' + (opts.rowCls ? ' class="' + opts.rowCls(r) + '"' : '') + '>';
      columns.forEach(function (c) {
        var v = c.html ? c.html(r) : U.esc(c.value(r));
        h += '<td class="' + (c.cls || '') + '">' + v + '</td>';
      });
      h += '</tr>';
    });
    h += '</tbody>';
    if (opts.foot) {
      h += '<tfoot><tr>';
      columns.forEach(function (c) { h += '<td class="' + (c.cls || '') + '">' + (c.foot != null ? c.foot : '') + '</td>'; });
      h += '</tr></tfoot>';
    }
    h += '</table></div>';
    if (rows.length > limit) h += '<p class="table-note">Se muestran ' + U.int(limit) + ' de ' + U.int(rows.length) + ' filas.</p>';
    return h;
  }

  function discrepancyValues(d, model) {
    return d.values.map(function (v) {
      return '<span class="disc-val"><strong>' + U.hms(v.seconds) + '</strong> ' + U.esc(v.campaigns.join(', ')) + '</span>';
    }).join('');
  }

  CQ.tables = { build: build, light: light, discrepancyValues: discrepancyValues };
})(typeof window !== 'undefined' ? window : globalThis);
