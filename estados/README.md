# Dashboard de estados por agente — Coocique

Aplicación web para analizar el reporte diario de estados de agentes. Se publica en GitHub Pages, inicia vacía y se llena al cargar un Excel. El archivo se procesa **solo en el navegador**: no se sube a ningún servidor ni al repositorio.

## Uso diario

1. Abra el sitio publicado.
2. Pulse **CARGAR REPORTE DE ESTADOS** (o arrastre el archivo a la ventana) y seleccione el `.xlsx`.
3. Use los filtros globales (departamento, fecha, rango, asesor y estado). Todas las pestañas se actualizan con los mismos filtros.
4. Cargar un archivo nuevo reemplaza por completo los datos anteriores.

### Formato esperado del Excel

| Hoja | Columnas requeridas |
|---|---|
| Registros (se prefiere `SummaryAgentStateTimesByCampaig`, pero se acepta cualquier hoja con estas columnas) | `Corte`, `Campaña`, `Agente`, `Estado`, `Tiempo` |
| `Departamento` | `Campaña`, `Departamento` |

Los encabezados se reconocen sin distinguir mayúsculas ni tildes. Si falta una hoja o una columna, la aplicación indica exactamente cuál.

## Reglas de cálculo (resumen)

- **Asignación única**: cada asesor se asigna al departamento de mayor prioridad entre las campañas donde aparece: Cobro (1) > Ventas (2) > SAC (3) > Admin (4). Se calcula una vez con todo el archivo y no cambia con los filtros.
- **Consolidación**: la unidad es Asesor + Fecha + Estado. Si todas las filas del grupo tienen el mismo tiempo, se cuenta una sola vez.
- **Discrepancias**: si el grupo tiene tiempos distintos entre campañas, se marca como inconsistente, se excluye y se lista en *Metodología y calidad* con campañas y tiempos.
- **Tiempos**: se convierten a segundos (fracción de día de Excel × 86 400) y se muestran como `HH:MM:SS`.
- **Ocio y breaks**: el archivo no trae un estado llamado “Ocio”. Por defecto, *Available* = ocio y *Break* = breaks. La clasificación se puede cambiar en *Metodología y calidad* (se guarda en el navegador).
- **Umbral**: 00:10:00 diarios para cada concepto por separado. Hasta 00:10:00 verde; más, rojo. Ocio y breaks nunca se suman.
- **Ranking**: menor ocio promedio diario; desempate por menor break promedio diario; si persiste, se conserva el empate.

La pestaña *Metodología y calidad* documenta todas las reglas y muestra las validaciones del archivo cargado.

## Estructura

```
index.html
css/styles.css
js/
  config.js        Parámetros: hojas, columnas, jerarquía, umbral, equivalencias
  util.js          Texto, tiempo y formato
  reader.js        Lectura del Excel e identificación de hojas/columnas
  normalize.js     Fechas, tiempos, depuración de filas y catálogo
  departments.js   Asignación única por jerarquía
  dedup.js         Consolidación y detección de discrepancias
  pipeline.js      Orquestación del procesamiento
  calc.js          Agregaciones filtradas (asesor-día, asesor, departamento)
  rankings.js      Ranking de productividad y de cumplimiento
  charts.js        Envoltorio de Chart.js y línea de umbral
  tables.js        Tablas y semáforos
  filters.js       Filtros globales
  navigation.js    Pestañas
  methodology.js   Metodología y control de calidad
  views/           Dashboard, departamentos, ranking y detalle por asesor
  app.js           Arranque y carga de archivos
vendor/            SheetJS 0.18.5 y Chart.js 4.4.4 (locales, sin CDN)
tests/validate.js  Validación del motor con un archivo real (no versionado)
.github/workflows/deploy.yml
```

## Publicación en GitHub Pages

1. Cree un repositorio (privado o público) y suba el contenido de esta carpeta a la rama `main`. **No suba archivos Excel**: `.gitignore` los excluye y el workflow falla si detecta alguno.
2. En GitHub: *Settings → Pages → Build and deployment → Source: GitHub Actions*.
3. Cada `push` a `main` publica el sitio. También puede ejecutarlo manualmente en *Actions → Publicar en GitHub Pages → Run workflow*.
4. La URL aparece en el resumen del workflow (`https://<usuario>.github.io/<repositorio>/`).

```bash
git init
git add .
git commit -m "Dashboard de estados por agente"
git branch -M main
git remote add origin https://github.com/<usuario>/<repositorio>.git
git push -u origin main
```

> Nota: con GitHub Pages en un repositorio público, el código del sitio es público (no los datos, que nunca salen del navegador). Si su plan lo permite, puede restringir el acceso al sitio.

## Ejecutar localmente

Desde la carpeta del proyecto:

```bash
python3 -m http.server 8000
# abrir http://localhost:8000
```

También funciona abriendo `index.html` directamente, ya que no usa módulos ni dependencias externas (la tipografía de Google Fonts es opcional; sin conexión se usa la fuente del sistema).

## Validar el motor de cálculo

```bash
node tests/validate.js /ruta/local/Estados_Coocique.xlsx
```

Verifica lectura de hojas, cuadre de filas, unicidad Asesor + Fecha + Estado, jerarquía, reconciliación de departamentos con el consolidado, conversión de tiempos, umbrales independientes, ranking y filtros.

## Ajustes frecuentes

Todo está en `js/config.js`:

- `thresholdSeconds`: umbral diario (600 = 10 minutos).
- `departments`: nombres, prioridad, alias y colores.
- `stateGroups`: equivalencias de nombres de estado para ocio y breaks.
- `sheets`: nombres de hojas y alias de columnas.
