/* navigation.js — pestañas. Todas comparten filtros y datos procesados. */
(function (root) {
  'use strict';
  var CQ = root.CQ = root.CQ || {};

  function bind() {
    document.querySelectorAll('.tab').forEach(function (btn) {
      btn.addEventListener('click', function () { go(btn.dataset.page); });
    });
  }
  function go(page) {
    CQ.state.page = page;
    document.querySelectorAll('.tab').forEach(function (b) {
      var on = b.dataset.page === page;
      b.classList.toggle('active', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.querySelectorAll('.page').forEach(function (p) { p.hidden = p.id !== 'page-' + page; });
    CQ.app.renderPage();
  }
  CQ.navigation = { bind: bind, go: go };
})(typeof window !== 'undefined' ? window : globalThis);
