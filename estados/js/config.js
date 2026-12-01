/* =========================================================================
 * config.js — Parámetros de lectura, normalización y cálculo.
 * Ningún dato operativo vive aquí: solo reglas.
 * ========================================================================= */
(function (root) {
  'use strict';
  var CQ = root.CQ = root.CQ || {};

  CQ.config = {
    version: '1.0.0',

    /* Hojas de origen. Los encabezados se comparan sin tildes, sin mayúsculas
       y sin espacios dobles. Se busca la fila de encabezados en las primeras
       15 filas de cada hoja. */
    sheets: {
      operativa: {
        label: 'Registros operativos',
        preferredNames: ['SummaryAgentStateTimesByCampaig', 'SummaryAgentStateTimesByCampaign'],
        fields: {
          fecha:   ['corte', 'fecha'],
          campana: ['campana', 'campaign'],
          agente:  ['agente', 'agent', 'asesor'],
          estado:  ['estado', 'state'],
          tiempo:  ['tiempo', 'time', 'duracion']
        },
        fieldLabels: { fecha: 'Corte', campana: 'Campaña', agente: 'Agente', estado: 'Estado', tiempo: 'Tiempo' }
      },
      departamento: {
        label: 'Catálogo campaña-departamento',
        preferredNames: ['Departamento', 'Departamentos'],
        fields: {
          campana:      ['campana', 'campaign'],
          departamento: ['departamento', 'department', 'depto']
        },
        fieldLabels: { campana: 'Campaña', departamento: 'Departamento' }
      }
    },

    /* Jerarquía de asignación: 1 = máxima prioridad. */
    departments: [
      { key: 'Cobro',  priority: 1, color: '#0B3A6E', aliases: ['cobro', 'cobros', 'cobranza'] },
      { key: 'Ventas', priority: 2, color: '#2C7BC4', aliases: ['ventas', 'venta'] },
      { key: 'SAC',    priority: 3, color: '#4FB3E8', aliases: ['sac', 'servicio al cliente'] },
      { key: 'Admin',  priority: 4, color: '#8C9BAB', aliases: ['admin', 'administrativo', 'administracion'] }
    ],
    unassigned: { key: 'Sin clasificar', priority: 99, color: '#C9D1DA' },

    /* Umbral diario, evaluado por separado para ocio y para breaks. */
    thresholdSeconds: 600,

    /* Equivalencias de estados. Se comparan contra el nombre normalizado del
       estado (sin tildes, minúsculas). Los nombres originales no se alteran.
       Pueden ajustarse desde la página de Metodología. */
    stateGroups: {
      ocio:  { label: 'Ocio',   aliases: ['available', 'disponible', 'ocio', 'idle'] },
      brk:   { label: 'Breaks', aliases: ['break', 'breaks', 'descanso', 'receso'] }
    },

    /* Tiempos iguales o mayores a 24 h se reportan como atípicos (no se excluyen). */
    atypicalSeconds: 86400,

    /* Interpretación de fechas en texto (las fechas reales de Excel no la necesitan). */
    textDateOrder: 'DMY',

    storageKey: 'cq-estados-mapeo-v1',

    statePalette: ['#0B3A6E', '#4FB3E8', '#2C7BC4', '#9BD3F0', '#5A6B7D', '#1B9AAA',
                   '#C2A878', '#7A5C99', '#A7B4C2', '#76C7B7', '#264E70', '#D9C7A3',
                   '#3F7F9F', '#B5A1CC']
  };

  CQ.config.deptKeys = CQ.config.departments.map(function (d) { return d.key; });
  CQ.config.deptByKey = {};
  CQ.config.departments.concat([CQ.config.unassigned]).forEach(function (d) { CQ.config.deptByKey[d.key] = d; });
})(typeof window !== 'undefined' ? window : globalThis);
