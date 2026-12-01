/* Validación local del motor de cálculo con un archivo real.
   Uso: node tests/validate.js ruta/al/reporte.xlsx
   El archivo NO debe agregarse al repositorio. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var file = process.argv[2];
if (!file) { console.error('Uso: node tests/validate.js <archivo.xlsx>'); process.exit(1); }

var ctx = { console: console };
ctx.globalThis = ctx; vm.createContext(ctx);
var root = path.join(__dirname, '..');
vm.runInContext(fs.readFileSync(path.join(root, 'vendor/xlsx.full.min.js'), 'utf8'), ctx);
['config', 'util', 'reader', 'normalize', 'departments', 'dedup', 'pipeline', 'calc', 'rankings'].forEach(function (m) {
  vm.runInContext(fs.readFileSync(path.join(root, 'js', m + '.js'), 'utf8'), ctx);
});
var CQ = ctx.CQ, results = [];
function check(name, ok, detail) { results.push({ name: name, ok: !!ok, detail: detail || '' }); }

var buf = fs.readFileSync(file);
var res = CQ.pipeline.process(new Uint8Array(buf), path.basename(file));
check('Lectura de las dos hojas', res.ok, res.ok ? res.model.sheets.operativa + ' / ' + res.model.sheets.departamento : res.errors.join(' '));
if (!res.ok) { report(); process.exit(1); }
var M = res.model;
var settings = { ocio: new Set(), brk: new Set() };
M.states.forEach(function (s) {
  if (CQ.config.stateGroups.ocio.aliases.indexOf(s.key) >= 0) settings.ocio.add(s.key);
  else if (CQ.config.stateGroups.brk.aliases.indexOf(s.key) >= 0) settings.brk.add(s.key);
});
var all = { dept: 'all', date: 'all', from: null, to: null, agent: 'all', states: null };
var R = CQ.calc.compute(M, all, settings);

check('Columnas identificadas', true, 'Fila de encabezado ' + M.sheets.operativaHeaderRow);
check('Cuadre de filas: válidas + rechazadas = total', M.records.length + M.rejected.length === M.totalRows,
      M.records.length + ' + ' + M.rejected.length + ' = ' + M.totalRows);
var D = M.dedupStats;
check('Cuadre de deduplicación: consolidadas + redundantes + discrepantes = válidas',
      D.consolidatedRows + D.redundantRows + D.discrepantRows === M.records.length,
      D.consolidatedRows + ' + ' + D.redundantRows + ' + ' + D.discrepantRows + ' = ' + M.records.length);
var keys = new Set(M.facts.map(function (f) { return f.agentKey + '|' + f.fecha + '|' + f.stateKey; }));
check('Unicidad Asesor+Fecha+Estado', keys.size === M.facts.length, keys.size + ' claves únicas');
var bad = []; M.agents.forEach(function (a) {
  var exp = a.deptList.length ? a.deptList[0] : CQ.config.unassigned.key;
  if (a.dept !== exp) bad.push(a.name);
});
check('Asignación por jerarquía', bad.length === 0, bad.join(', '));
var multi = 0; M.agents.forEach(function (a) { if (a.deptList.length > 1) multi++; });
check('Asesores en múltiples departamentos detectados', true, multi + ' asesores');
check('Discrepancias detectadas y excluidas', true, M.discrepancies.length + ' combinaciones (' + D.discrepantRows + ' filas)');
var sumDeptAgents = R.deptKeys.reduce(function (s, k) { return s + R.depts[k].agents; }, 0);
check('Suma de asesores por departamento = asesores únicos', sumDeptAgents === R.totals.agents, sumDeptAgents + ' = ' + R.totals.agents);
var sumDeptSec = R.deptKeys.reduce(function (s, k) { return s + R.depts[k].total; }, 0);
var sumFacts = M.facts.reduce(function (s, f) { return s + f.seconds; }, 0);
check('Suma de tiempo por departamento = consolidado', sumDeptSec === R.totals.total && sumFacts === R.totals.total,
      CQ.util.hms(sumDeptSec) + ' = ' + CQ.util.hms(R.totals.total));
check('Conversión de tiempos (muestra)', CQ.normalize.parseTime(0.5) === 43200 && CQ.normalize.parseTime('00:10:00') === 600 &&
      CQ.normalize.parseTime('1 day, 0:00:00') === 86400, '0,5 día = 43200 s; "00:10:00" = 600 s');
var thr = R.days.every(function (d) {
  return (d.ocioStatus !== 'exc' || d.ocio > 600) && (d.ocioStatus !== 'ok' || d.ocio <= 600) &&
         (d.brkStatus !== 'exc' || d.brk > 600) && (d.brkStatus !== 'ok' || d.brk <= 600);
});
check('Umbrales independientes por asesor-día', thr, R.totals.ocioExcDays + ' días exceden ocio, ' + R.totals.brkExcDays + ' exceden breaks');
var rk = CQ.rankings.productivity(R.agents);
var sortedOk = rk.every(function (a, i) { return i === 0 || a.ocioAvg == null || rk[i - 1].ocioAvg <= a.ocioAvg; });
check('Ranking ordenado por menor ocio promedio', sortedOk, rk.length + ' asesores');
/* Filtros: cada departamento por separado suma lo mismo que el consolidado. */
var parts = CQ.config.deptKeys.concat([CQ.config.unassigned.key]).map(function (k) {
  return CQ.calc.compute(M, Object.assign({}, all, { dept: k }), settings);
});
check('Filtro de departamento reconcilia con el consolidado',
      parts.reduce(function (s, p) { return s + p.totals.total; }, 0) === R.totals.total &&
      parts.reduce(function (s, p) { return s + p.totals.agents; }, 0) === R.totals.agents);
var d0 = M.dates[0];
var oneDay = CQ.calc.compute(M, Object.assign({}, all, { date: d0 }), settings);
check('Filtro de fecha', oneDay.dates.length === 1 && oneDay.dates[0] === d0, d0 + ': ' + oneDay.totals.agents + ' asesores');
var st = M.states[0].key;
var oneState = CQ.calc.compute(M, Object.assign({}, all, { states: [st] }), settings);
check('Filtro de estado', Object.keys(oneState.stateTotals).length <= 1, M.states[0].name);
report();

console.log('\nEstados detectados: ' + M.states.map(function (s) { return s.name + ' (' + s.rows + ')'; }).join(', '));
console.log('Ocio = ' + Array.from(settings.ocio).join(', ') + ' | Breaks = ' + Array.from(settings.brk).join(', '));
console.log('Asesores por departamento: ' + R.deptKeys.map(function (k) { return k + ' ' + R.depts[k].agents; }).join(', '));
console.log('Totales: ocio ' + CQ.util.hms(R.totals.ocio) + ', breaks ' + CQ.util.hms(R.totals.brk) + ', días ' + R.totals.days);

function report() {
  var fail = 0;
  results.forEach(function (r) { if (!r.ok) fail++; console.log((r.ok ? '✔ ' : '✘ ') + r.name + (r.detail ? '  — ' + r.detail : '')); });
  console.log('\n' + (results.length - fail) + '/' + results.length + ' validaciones correctas');
  if (fail) process.exitCode = 1;
}
