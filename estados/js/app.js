/* app.js — arranque, carga de archivos y ciclo de render. */
(function (root) {
  'use strict';
  var CQ = root.CQ = root.CQ || {};
  var U = CQ.util;
  var $ = function (id) { return document.getElementById(id); };

  CQ.state = { model: null, result: null, filters: null, settings: { ocio: new Set(), brk: new Set() }, page: 'dashboard',
               ui: { deptMode: 'abs', deptMetric: 'ocio', showStates: false } };
  CQ.views = CQ.views || {};

  /* ---- Mapeo de estados (ocio / breaks) ---- */
  function defaultMapping(model) {
    var s = { ocio: new Set(), brk: new Set() };
    model.states.forEach(function (st) {
      if (CQ.config.stateGroups.ocio.aliases.indexOf(st.key) >= 0) s.ocio.add(st.key);
      else if (CQ.config.stateGroups.brk.aliases.indexOf(st.key) >= 0) s.brk.add(st.key);
    });
    return s;
  }
  function loadMapping(model) {
    var def = defaultMapping(model), present = new Set(model.states.map(function (s) { return s.key; }));
    try {
      var saved = JSON.parse(root.localStorage.getItem(CQ.config.storageKey) || 'null');
      if (saved && Array.isArray(saved.ocio) && Array.isArray(saved.brk)) {
        var o = saved.ocio.filter(function (k) { return present.has(k); });
        var b = saved.brk.filter(function (k) { return present.has(k) && o.indexOf(k) < 0; });
        if (o.length || b.length) return { ocio: new Set(o), brk: new Set(b), custom: true };
      }
    } catch (e) { /* almacenamiento no disponible */ }
    def.custom = false;
    return def;
  }
  function saveMapping(s, isDefault) {
    try {
      if (isDefault) root.localStorage.removeItem(CQ.config.storageKey);
      else root.localStorage.setItem(CQ.config.storageKey, JSON.stringify({ ocio: Array.from(s.ocio), brk: Array.from(s.brk) }));
    } catch (e) { /* sin persistencia */ }
  }
  function setMapping(s, isDefault) {
    s.custom = !isDefault;
    CQ.state.settings = s; saveMapping(s, isDefault); refresh();
  }

  /* ---- Carga ---- */
  function handleFile(file) {
    if (!file) return;
    hideError();
    if (!/\.xlsx$/i.test(file.name)) { showError(['El archivo debe tener formato .xlsx.']); return; }
    setLoading(true, 'Procesando ' + file.name + '…');
    var reader = new FileReader();
    reader.onload = function (e) {
      setTimeout(function () {
        var res;
        try { res = CQ.pipeline.process(new Uint8Array(e.target.result), file.name); }
        catch (err) { res = { ok: false, errors: ['No se pudo leer el archivo: ' + err.message] }; }
        setLoading(false);
        if (!res.ok) { showError(res.errors); return; }
        /* Un archivo nuevo reemplaza por completo al anterior. */
        CQ.charts.destroyAll();
        CQ.state.model = res.model;
        CQ.state.filters = CQ.filters.defaults();
        CQ.state.settings = loadMapping(res.model);
        document.body.classList.add('has-data');
        CQ.filters.populate(res.model);
        CQ.filters.setEnabled(true);
        CQ.filters.updateBadge();
        renderFileInfo(res.model);
        refresh();
      }, 30);
    };
    reader.onerror = function () { setLoading(false); showError(['No se pudo leer el archivo.']); };
    reader.readAsArrayBuffer(file);
  }

  function renderFileInfo(M) {
    $('file-info').innerHTML = '<strong>' + U.esc(M.fileName) + '</strong><span>' + U.int(M.totalRows) + ' filas</span><span>' +
      U.dmy(M.dates[0]) + ' a ' + U.dmy(M.dates[M.dates.length - 1]) + '</span><span>Cargado ' +
      M.loadedAt.toLocaleTimeString('es-CR', { hour: '2-digit', minute: '2-digit' }) + '</span>';
  }

  function refresh() {
    if (!CQ.state.model) { renderPage(); return; }
    CQ.state.result = CQ.calc.compute(CQ.state.model, CQ.state.filters, CQ.state.settings);
    $('scope-line').textContent = CQ.filters.describe(CQ.state.result);
    renderPage();
  }

  function renderPage() {
    var p = CQ.state.page, view = CQ.views[p];
    var el = $('page-' + p);
    if (!CQ.state.model && p !== 'metodologia') { CQ.charts.destroyAll(); el.innerHTML = emptyState(); bindLoadButtons(el); return; }
    CQ.charts.destroyAll();
    view.render(el, CQ.state.model, CQ.state.result);
    bindLoadButtons(el);
  }

  function emptyState() {
    return '<div class="empty-state"><h2>Cargue el reporte de estados para comenzar</h2>' +
      '<p>El archivo debe ser un Excel (.xlsx) con la hoja de estados por agente y la hoja <em>Departamento</em>. ' +
      'Se procesa en este navegador: no se envía a ningún servidor.</p>' +
      '<button class="btn-primary" data-load>CARGAR REPORTE DE ESTADOS</button></div>';
  }

  function bindLoadButtons(scope) {
    (scope || document).querySelectorAll('[data-load]').forEach(function (b) {
      if (b._bound) return; b._bound = true;
      b.addEventListener('click', function () { $('file-input').click(); });
    });
  }

  function showError(list) {
    $('error-banner').innerHTML = '<strong>No se pudo cargar el reporte.</strong><ul>' +
      list.map(function (e) { return '<li>' + U.esc(e) + '</li>'; }).join('') + '</ul>' +
      (CQ.state.model ? '<p>Se mantienen los datos del archivo anterior.</p>' : '');
    $('error-banner').hidden = false;
  }
  function hideError() { $('error-banner').hidden = true; }
  function setLoading(on, msg) { $('loading').hidden = !on; if (msg) $('loading-msg').textContent = msg; }

  function init() {
    CQ.charts.init();
    CQ.state.filters = CQ.filters.defaults();
    CQ.filters.bind();
    CQ.filters.setEnabled(false);
    CQ.navigation.bind();
    bindLoadButtons(document);
    $('file-input').addEventListener('change', function () { handleFile(this.files[0]); this.value = ''; });
    var drop = document.body;
    drop.addEventListener('dragover', function (e) { e.preventDefault(); document.body.classList.add('dragging'); });
    drop.addEventListener('dragleave', function (e) { if (e.target === document.body || !e.relatedTarget) document.body.classList.remove('dragging'); });
    drop.addEventListener('drop', function (e) { e.preventDefault(); document.body.classList.remove('dragging'); handleFile(e.dataTransfer.files[0]); });
    if (!root.XLSX || !root.Chart) showError(['No se cargaron las librerías locales (vendor/). Verifique que la carpeta vendor esté publicada.']);
    CQ.navigation.go('dashboard');
  }

  CQ.app = { refresh: refresh, renderPage: renderPage, setMapping: setMapping, defaultMapping: defaultMapping };
  document.addEventListener('DOMContentLoaded', init);
})(typeof window !== 'undefined' ? window : globalThis);
