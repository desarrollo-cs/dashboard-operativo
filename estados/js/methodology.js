/* methodology.js — Página 5: metodología, mapeo de estados y control de calidad. */
(function (root) {
  'use strict';
  var CQ = root.CQ, U = CQ.util, UI = CQ.ui, TB = CQ.tables;
  var CFG = CQ.config;

  function checks(M, R) {
    var D = M.dedupStats, out = [];
    out.push(['Filas leídas = válidas + rechazadas', M.records.length + M.rejected.length === M.totalRows,
      U.int(M.records.length) + ' + ' + U.int(M.rejected.length) + ' = ' + U.int(M.totalRows)]);
    out.push(['Filas válidas = consolidadas + redundantes eliminadas + en discrepancia',
      D.consolidatedRows + D.redundantRows + D.discrepantRows === M.records.length,
      U.int(D.consolidatedRows) + ' + ' + U.int(D.redundantRows) + ' + ' + U.int(D.discrepantRows) + ' = ' + U.int(M.records.length)]);
    var keys = new Set(M.facts.map(function (f) { return f.agentKey + '|' + f.fecha + '|' + f.stateKey; }));
    out.push(['Un único valor por Asesor + Fecha + Estado', keys.size === M.facts.length, U.int(keys.size) + ' combinaciones únicas']);
    var bad = 0; M.agents.forEach(function (a) { var e = a.deptList[0] || CFG.unassigned.key; if (a.dept !== e) bad++; });
    out.push(['Cada asesor tiene un solo departamento según la jerarquía', bad === 0, U.int(M.agents.size) + ' asesores asignados']);
    var sa = R.deptKeys.reduce(function (s, k) { return s + R.depts[k].agents; }, 0);
    out.push(['Suma de asesores por departamento = asesores únicos (filtros actuales)', sa === R.totals.agents, U.int(sa) + ' = ' + U.int(R.totals.agents)]);
    var st = R.deptKeys.reduce(function (s, k) { return s + R.depts[k].total; }, 0);
    var sf = R.facts.reduce(function (s, f) { return s + f.seconds; }, 0);
    out.push(['Suma de tiempo por departamento = consolidado (filtros actuales)', st === R.totals.total && sf === st, U.hms(st) + ' = ' + U.hms(R.totals.total)]);
    return out;
  }

  function mappingEditor(M) {
    var s = CQ.state.settings;
    var rows = M.states.map(function (st) {
      var g = s.ocio.has(st.key) ? 'ocio' : s.brk.has(st.key) ? 'brk' : 'otro';
      var radio = function (v, l) { return '<label class="check inline"><input type="radio" name="map-' + U.esc(st.key) + '" value="' + v + '" data-state="' + U.esc(st.key) + '"' + (g === v ? ' checked' : '') + '> ' + l + '</label>'; };
      return '<tr><td>' + U.esc(st.name) + (st.variants.length > 1 ? ' <span class="muted">(variantes: ' + U.esc(st.variants.join(', ')) + ')</span>' : '') +
        '</td><td class="num">' + U.int(st.rows) + '</td><td>' + radio('ocio', 'Ocio') + radio('brk', 'Breaks') + radio('otro', 'Demás estados') + '</td></tr>';
    }).join('');
    return '<div class="table-wrap"><table class="data compact"><thead><tr><th>Estado en el archivo</th><th class="num">Filas</th><th>Clasificación</th></tr></thead><tbody>' +
      rows + '</tbody></table></div><div class="row-actions"><span class="muted">' + (s.custom ? 'Clasificación personalizada guardada en este navegador.' : 'Clasificación predeterminada por equivalencias.') +
      '</span><button type="button" class="btn-ghost" id="map-reset">Restablecer equivalencias</button></div>';
  }

  function qc(M, R) {
    var D = M.dedupStats, h = '';
    h += '<div class="cards">' +
      UI.card('Filas leídas', U.int(M.totalRows), 'Hoja ' + U.esc(M.sheets.operativa)) +
      UI.card('Filas rechazadas', U.int(M.rejected.length), 'Datos faltantes o inválidos', M.rejected.length ? 'warn' : null) +
      UI.card('Combinaciones consolidadas', U.int(D.consolidatedRows), 'Asesor + Fecha + Estado') +
      UI.card('Filas redundantes eliminadas', U.int(D.redundantRows), 'Mismo tiempo en varias campañas') +
      UI.card('Duplicados exactos', U.int(D.sameCampaignDuplicates), 'Misma campaña y mismo tiempo') +
      UI.card('Discrepancias', U.int(D.discrepantGroups), U.int(D.discrepantRows) + ' filas excluidas', D.discrepantGroups ? 'exc' : 'ok') +
      UI.card('Campañas sin departamento', U.int(M.unmappedCampaigns.size), 'No están en la hoja ' + U.esc(M.sheets.departamento), M.unmappedCampaigns.size ? 'warn' : null) +
      UI.card('Tiempos de 24 h o más', U.int(M.atypical.length), 'Se conservan y se reportan', M.atypical.length ? 'warn' : null) +
      '</div>';

    h += UI.block('Validaciones del archivo procesado', '<ul class="checks">' + checks(M, R).map(function (c) {
      return '<li class="' + (c[1] ? 'pass' : 'fail') + '"><span class="ck">' + (c[1] ? '✓' : '✗') + '</span><span>' + U.esc(c[0]) + '</span><span class="muted">' + U.esc(c[2]) + '</span></li>';
    }).join('') + '</ul>');

    h += UI.block('Clasificación de estados para ocio y breaks', mappingEditor(M),
      'Los nombres originales no se modifican. Un estado solo puede pertenecer a un concepto. El archivo no trae un estado llamado “Ocio”: por defecto se toma <em>Available</em> (disponible sin interacción) como ocio y <em>Break</em> como breaks.');

    h += UI.block('Discrepancias entre campañas', TB.build([
      { label: 'Asesor', value: function (d) { return M.agents.get(d.agentKey).name; } },
      { label: 'Departamento', value: function (d) { return M.agents.get(d.agentKey).dept; } },
      { label: 'Fecha', value: function (d) { return U.dmy(d.fecha); } },
      { label: 'Estado', value: function (d) { return M.stateName[d.stateKey]; } },
      { label: 'Tiempos encontrados y campañas', cls: 'wrap', html: function (d) { return TB.discrepancyValues(d, M); } },
      { label: 'Filas', cls: 'num', value: function (d) { return d.nRows; } },
      { label: 'Marca', html: function () { return TB.light('inc'); } }
    ], R.discrepancies.slice().sort(function (a, b) {
      return U.sortStr(M.agents.get(a.agentKey).name, M.agents.get(b.agentKey).name) || (a.fecha < b.fecha ? -1 : 1);
    }), { compact: true, empty: 'No hay discrepancias para los filtros seleccionados.' }),
      U.int(R.discrepancies.length) + ' de ' + U.int(M.discrepancies.length) + ' discrepancias dentro de los filtros actuales. No se elige ni se suma ningún valor: la combinación queda fuera del consolidado.');

    var multi = Array.from(M.agents.values()).filter(function (a) { return a.deptList.length > 1; })
      .sort(function (a, b) { return U.sortStr(a.name, b.name); });
    h += UI.block('Asesores presentes en varios departamentos', TB.build([
      { label: 'Asesor', value: function (a) { return a.name; } },
      { label: 'Departamentos donde aparece', value: function (a) { return a.deptList.join(', '); } },
      { label: 'Campañas', cls: 'num', value: function (a) { return a.campaigns.size; } },
      { label: 'Departamento asignado', html: function (a) { return '<strong>' + U.esc(a.dept) + '</strong>'; } }
    ], multi, { compact: true, empty: 'Ningún asesor aparece en más de un departamento.' }), U.int(multi.length) + ' asesores.');

    var issues = '';
    if (M.unmappedCampaigns.size) issues += '<h4>Campañas sin departamento en el catálogo</h4>' + TB.build([
      { label: 'Campaña', value: function (c) { return c.campaign; } },
      { label: 'Filas', cls: 'num', value: function (c) { return U.int(c.rows); } },
      { label: 'Asesores', cls: 'num', value: function (c) { return c.agents.size; } }
    ], Array.from(M.unmappedCampaigns.values()), { compact: true });
    if (M.catalog.conflicts.length) issues += '<h4>Campañas con dos departamentos en el catálogo</h4>' + TB.build([
      { label: 'Campaña', value: function (c) { return c.campaign; } },
      { label: 'Departamentos', value: function (c) { return c.departments.join(', '); } },
      { label: 'Aplicado (jerarquía)', value: function (c) { return c.applied; } }
    ], M.catalog.conflicts, { compact: true });
    if (M.catalog.unknown.length) issues += '<h4>Departamentos no reconocidos en el catálogo</h4>' + TB.build([
      { label: 'Fila', cls: 'num', value: function (c) { return c.row; } },
      { label: 'Campaña', value: function (c) { return c.campaign; } },
      { label: 'Departamento', value: function (c) { return c.deptRaw || '(vacío)'; } }
    ], M.catalog.unknown, { compact: true });
    if (M.atypical.length) issues += '<h4>Tiempos de 24 h o más</h4>' + TB.build([
      { label: 'Fila', cls: 'num', value: function (r) { return r.row; } },
      { label: 'Fecha', value: function (r) { return U.dmy(r.fecha); } },
      { label: 'Campaña', value: function (r) { return r.campaign; } },
      { label: 'Asesor', value: function (r) { return r.agent; } },
      { label: 'Estado', value: function (r) { return r.estado; } },
      { label: 'Tiempo', cls: 'num', value: function (r) { return U.hms(r.seconds); } }
    ], M.atypical, { compact: true, limit: 100 });
    var variants = M.states.filter(function (s) { return s.variants.length > 1; });
    if (variants.length) issues += '<h4>Variaciones de escritura de estados</h4>' + TB.build([
      { label: 'Estado', value: function (s) { return s.name; } },
      { label: 'Variantes encontradas', value: function (s) { return s.variants.join(' | '); } }
    ], variants, { compact: true });
    if (M.rejected.length) issues += '<h4>Filas rechazadas</h4>' + TB.build([
      { label: 'Fila', cls: 'num', value: function (r) { return r.row; } },
      { label: 'Motivo', value: function (r) { return r.reason; } }
    ], M.rejected, { compact: true, limit: 200 });
    if (M.catalogUnused.length) issues += '<p class="muted">' + U.int(M.catalogUnused.length) + ' campañas del catálogo no aparecen en los registros de este archivo.</p>';
    h += UI.block('Otras incidencias', issues || '<p class="empty-note">Sin incidencias adicionales.</p>');
    return h;
  }

  function docs(M) {
    var T = CFG.thresholdSeconds, op = CFG.sheets.operativa, dp = CFG.sheets.departamento;
    var s = CQ.state.settings, name = function (k) { return M ? M.stateName[k] : k; };
    var ocioNames = M && s.ocio.size ? Array.from(s.ocio).map(name).join(', ') : 'Available (por equivalencia)';
    var brkNames = M && s.brk.size ? Array.from(s.brk).map(name).join(', ') : 'Break (por equivalencia)';
    var sec = function (t, b) { return '<article class="doc"><h3>' + t + '</h3>' + b + '</article>'; };
    return '<div class="docs">' +
      sec('Estructura de las hojas de origen',
        '<p>Hoja operativa (se prefiere <em>' + op.preferredNames[0] + '</em>; si no existe, cualquier hoja con las columnas requeridas): ' +
        'Corte (fecha), Campaña, Agente, Estado y Tiempo. Hoja <em>Departamento</em>: Campaña y Departamento. ' +
        'Los encabezados se reconocen sin distinguir mayúsculas ni tildes, dentro de las primeras 15 filas.</p>' +
        (M ? '<p>Archivo actual: hoja operativa <strong>' + U.esc(M.sheets.operativa) + '</strong>, catálogo <strong>' + U.esc(M.sheets.departamento) + '</strong>.</p>' : '')) +
      sec('Relación campaña-departamento',
        '<p>Cada campaña de los registros se busca en el catálogo (comparación sin mayúsculas, tildes ni espacios extra). Departamentos reconocidos: ' +
        CFG.departments.map(function (d) { return d.key + ' (' + d.aliases.join(', ') + ')'; }).join('; ') +
        '. Una campaña ausente del catálogo queda “Sin clasificar” y se reporta.</p>') +
      sec('Jerarquía de asignación',
        '<table class="data compact mini"><thead><tr><th>Departamento</th><th class="num">Prioridad</th></tr></thead><tbody>' +
        CFG.departments.map(function (d) { return '<tr><td>' + d.key + '</td><td class="num">' + d.priority + '</td></tr>'; }).join('') +
        '</tbody></table><p>Se reúnen todos los departamentos de las campañas donde aparece el asesor y se asigna el de menor número. ' +
        'Si no tiene ninguna campaña clasificada, queda en “Sin clasificar”.</p>') +
      sec('Regla de asesor único',
        '<p>La asignación se calcula una sola vez con todo el archivo, antes de aplicar filtros. No cambia por fecha, estado ni campaña. ' +
        'Un asesor nunca suma en dos departamentos; la suma de los departamentos equivale al total de asesores únicos.</p>') +
      sec('Consolidación por asesor, fecha y estado',
        '<p>Se agrupan todas las filas con el mismo Agente + Corte + Estado. Si todas registran el mismo tiempo, ese tiempo se cuenta una vez. ' +
        'No se suma por campaña ni se multiplica por el número de campañas.</p>') +
      sec('Registros duplicados',
        '<p>Las filas con el mismo tiempo dentro del grupo (en la misma campaña o en campañas distintas) son redundantes: se conservan para trazabilidad y se cuentan una sola vez.</p>') +
      sec('Discrepancias entre campañas',
        '<p>Si un grupo tiene dos o más tiempos distintos, se marca como inconsistente, se excluye del consolidado y se lista con las campañas y tiempos encontrados. ' +
        'No se elige un valor ni se suman. En los semáforos, el día queda “Inconsistente” para el concepto afectado.</p>') +
      sec('Conversión de tiempos',
        '<p>Las celdas de tiempo de Excel son fracciones de día: segundos = redondeo(valor × 86 400). Textos aceptados: HH:MM:SS, HH:MM, “1 day, 0:00:00” y D.HH:MM:SS. ' +
        'Los resultados se muestran como HH:MM:SS; las horas pueden superar 24 en totales. Tiempos ≥ 24:00:00 se conservan y se reportan como atípicos.</p>') +
      sec('Fórmulas de agregación',
        '<p>Tiempo asesor-día por estado = valor consolidado del grupo. Ocio del día = suma de los estados clasificados como ocio (' + U.esc(ocioNames) + '). ' +
        'Breaks del día = suma de los estados de breaks (' + U.esc(brkNames) + '). Si el asesor no tiene el estado ese día, su tiempo es 00:00:00. ' +
        'Promedio diario = suma en días evaluables ÷ días evaluables. Totales de departamento = suma de los asesor-días de sus asesores asignados.</p>') +
      sec('Cálculo del ranking',
        '<p>Criterio principal: menor ocio promedio diario. Desempate: menor break promedio diario. Si ambos son iguales se conserva el empate (misma posición, marcada con “=”). ' +
        'No se usa la cantidad de campañas ni volumen de interacciones.</p>') +
      sec('Umbrales de ocio y breaks',
        '<p>Límite diario de ' + U.hms(T) + ' para cada concepto por separado. Igual o menor: aceptable. Mayor: excede. Ocio y breaks nunca se suman para evaluar.</p>' +
        '<p>Por asesor: cumple si ningún día evaluable supera el límite; excede si al menos un día lo supera.</p>') +
      sec('Semáforos',
        '<p>' + TB.light('ok', 'Verde') + ' hasta 00:10:00. ' + TB.light('exc', 'Rojo') + ' mayor a 00:10:00. ' +
        TB.light('inc', 'Inconsistente') + ' discrepancia entre campañas. ' + TB.light('na', 'No aplica') + ' el estado del concepto está excluido por el filtro de estado.</p>') +
      sec('Validaciones realizadas',
        '<p>Presencia de hojas y columnas, fechas y tiempos válidos, cuadre de filas, unicidad Asesor + Fecha + Estado, asignación según jerarquía, ' +
        'reconciliación de asesores y tiempos entre departamentos y consolidado, campañas sin clasificar, conflictos del catálogo, variantes de estados y tiempos atípicos. ' +
        'El archivo se procesa en el navegador y un archivo nuevo reemplaza por completo al anterior.</p>') +
      '</div>';
  }

  function render(el, M, R) {
    var h = '<div class="load-strip"><div><h2>Metodología y control de calidad</h2><p>' +
      (M ? 'Reporte cargado: <strong>' + U.esc(M.fileName) + '</strong>. Cargar otro archivo reemplaza los datos actuales.' :
           'Aún no hay un reporte cargado. Las reglas siguientes se aplicarán al archivo que cargue.') +
      '</p></div><button class="btn-primary" data-load>CARGAR REPORTE DE ESTADOS</button></div>';
    if (M) h += qc(M, R);
    h += '<h2 class="section-title">Reglas de cálculo</h2>' + docs(M);
    el.innerHTML = h;
    if (!M) return;
    el.querySelectorAll('input[type=radio][data-state]').forEach(function (r) {
      r.addEventListener('change', function () {
        var s = { ocio: new Set(CQ.state.settings.ocio), brk: new Set(CQ.state.settings.brk) };
        var k = r.dataset.state; s.ocio.delete(k); s.brk.delete(k);
        if (r.value === 'ocio') s.ocio.add(k); if (r.value === 'brk') s.brk.add(k);
        CQ.app.setMapping(s, false);
      });
    });
    var reset = el.querySelector('#map-reset');
    if (reset) reset.addEventListener('click', function () { CQ.app.setMapping(CQ.app.defaultMapping(M), true); });
  }

  CQ.views.metodologia = { render: render };
  CQ.methodology = { checks: checks };
})(typeof window !== 'undefined' ? window : globalThis);
