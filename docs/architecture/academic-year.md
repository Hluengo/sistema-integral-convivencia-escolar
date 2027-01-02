# Modelo temporal y selector de periodo académico

## Estado verificado

La versión inspeccionada no tiene una entidad de periodo académico por
establecimiento ni una relación estudiante–curso versionada por periodo.

- `students` almacena un `course_id` vigente; no incluye `school_year`,
  historial de cambios ni fechas de vigencia.
- `courses` almacena nombre, nivel y orden, pero no año lectivo.
- `inspectorate_records` tiene `date_time`, por lo que sus anotaciones sí se
  pueden agrupar por un periodo derivado de la fecha.
- `cartas_disciplinarias` conserva `emission_date`, `school_year`, curso y
  nombre del estudiante como datos/snapshot del documento.
- `causas` conserva fecha de apertura, curso y nombre como atributos de la
  causa. No existe una asignación escolar histórica separada.
- La configuración institucional no define fechas de inicio y término del año
  lectivo ni años disponibles.

Por lo tanto, “año de anotaciones/documentos” es consultable; “matrícula,
curso o nómina histórica” no está respaldado por el esquema actual.

## Convenciones temporales existentes

Hay dos contratos distintos en el código y no deben confundirse:

1. `get_annual_annotation_trend(p_year)` consulta anotaciones desde el 1 de
   marzo de `p_year` hasta antes del 1 de enero de `p_year + 1`. El nombre y
   comentario de la RPC describen un ciclo marzo–diciembre.
2. Varios RPC de indicadores y resúmenes calculan `EXTRACT(YEAR ...)` para el
   año calendario actual en `America/Santiago`. No reciben un periodo del
   cliente y, por ello, no pueden mostrar un año anterior a demanda.

La lista de Anotaciones usa `get_student_annotation_summary` (y existe una
variante paginada). Esas RPC filtran las anotaciones del año calendario actual,
pero unen los resultados con la nómina y el curso vigentes. No son una
fotografía histórica de estudiantes por curso. La selección futura debe
resolver explícitamente la diferencia entre ciclo lectivo marzo–diciembre y
año calendario antes de unificar esas RPC.

## Integridad y seguridad

- Toda consulta de periodo debe continuar limitada al tenant autorizado. Las
  funciones existentes resuelven `current_tenant_id()` en la base de datos o
  aplican RLS; un parámetro de año nunca reemplaza ese control.
- La selección es de lectura y no debe reescribir fechas, cartas, expedientes,
  evidencias ni plazos legales.
- El curso actual no se debe presentar como el curso histórico del estudiante.
- Los expedientes mantienen su continuidad por identidad y actuaciones; no se
  deben ocultar o reasignar al cambiar el periodo de indicadores.
- La ausencia de registros de un periodo significa “sin datos consultables”,
  no que el estudiante no haya pertenecido al establecimiento.

## Selector y RPC por año

Antes de extenderlo a un módulo, el módulo debe declarar qué fecha define su
pertenencia temporal (fecha de anotación, emisión o apertura) y qué datos son
actuales versus snapshots. El año seleccionado debe entrar en la clave de
React Query y llegar hasta el filtro SQL/RPC o el rango de fechas de la
consulta. Evitar descargar todos los registros y filtrar en cliente cuando ya
existe una RPC agregada.

El selector global vive en el encabezado autenticado y mantiene el valor por
tenant durante la sesión. El valor predeterminado usa marzo–diciembre en
`America/Santiago`; el año entra en las claves de React Query y se consume en
Dashboard, Anotaciones e Informes. Los expedientes operativos, plazos y
continuidad de causas siguen siendo actuales y no cambian al seleccionar otro
año.

La migración aditiva
`20270101150000_add_academic_year_scoped_read_rpcs.sql` agrega variantes
tenant-scoped para resumen de estudiantes, resumen paginado, etapas,
rankings de estudiantes/docentes y ranking de cartas por curso. Las variantes
anteriores quedan intactas para no cambiar consumidores existentes. Las nuevas
funciones validan el año, usan intervalos semiabiertos marzo–enero con zona
Chile y restringen `EXECUTE` a `authenticated` y `service_role`; `anon` y
`public` no tienen ejecución.

La migración se validó en la copia local aislada
`runbook_audit_20261022_v3` y no se aplicó a una base remota. El frontend que la
usa requiere que la migración se aplique en el entorno de destino antes de
desplegar ese frontend. Las etiquetas y vistas deben seguir
indicando que curso y nómina son los actuales. El análisis IA incluido en el
resumen también es el último snapshot disponible, no un análisis versionado
por año.

## Fuentes inspeccionadas

- `supabase/migrations/00000_remote_schema_baseline.sql`
- `supabase/migrations/20260806120000_add_annual_annotation_trend_rpc.sql`
- `supabase/migrations/20260815025824_paginate_student_annotation_summary.sql`
- `supabase/migrations/20261023151204_include_apoderado_in_annotation_summary.sql`
- `supabase/migrations/20260801100000_add_institutional_configuration.sql`
- `src/shared/lib/dateUtils.ts`
- `src/features/dashboard/dashboardTrends.ts`
- `src/shared/api/services/annotations.service.ts`
- `src/shared/api/services/causas.service.ts`
