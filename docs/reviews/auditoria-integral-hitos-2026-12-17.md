# Auditoría integral y mejora de hitos del debido proceso

> Fecha: 2026-12-17
> Alcance: revisión del repositorio, actualización de funcionalidades presentes
> sin commitear (Informe Integral, guarda de Apelación, flags de edición) y
> reestructuración de los hitos visibles del debido proceso.
> Sin commits, push ni escrituras remotas.

## 1. Estado verificado al inicio

- Rama `master`; último commit `0e633994`.
- Cambios preexistentes del usuario conservados: Informe Integral (DOCX con
  JSZip, HTML y PDF por impresión), guarda de avance a Apelación y preservación
  de flags en edición de causa.
- Suite base: 1048 tests en 220 suites, todos aprobados. Typecheck, lint,
  formato, build y presupuesto de bundle aprobados.

## 2. Hallazgos de hitos y correcciones aplicadas

| Hallazgo                                                                                                                                                                        | Corrección                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| La ruta visible no seguía la secuencia solicitada (Investigación, Resolución, Apelación, Seguimiento) y el progreso no coincidía con los hitos mostrados.                       | Se reestructuraron los hitos visibles sobre los 38 IDs existentes: Investigación v1 3 / v2 4, Resolución 2, Apelación 3 y Seguimiento 2 (cierre combinado). `getPhaseProgress` delega en los mismos aplicables que la ruta.                                                                     |
| Resolución ocultaba `chk_res_7..9` en v2 aunque `canNotifyDecision`/`canCloseCase` los exigían; tampoco se podían completar desde la UI.                                        | Resolución visible: `Informe Concluyente Emitido` (`chk_res_6`) y `Envío a correo de Informe Concluyente` (`chk_res_5`). Se quitaron los bloqueos sobre hitos ocultos; las transiciones ya no exigen `chk_res_7..9`, `chk_inv_8` ni `chk_imp_7`.                                                |
| Apelación con plazo vencido (`chk_imp_6`) no era coherente entre ruta, barra y reconciliación.                                                                                  | Se muestran siempre 3 hitos (`chk_imp_2`, `chk_imp_4`, `chk_imp_5`); el plazo vencido completa derivadamente `chk_imp_2` y `chk_imp_4` y la reconciliación sincroniza `chk_imp_6 → chk_imp_4`. La reconciliación reconoce el título exacto del botón y `useBitacoraLog` reconcilia al instante. |
| El hito de cierre de Seguimiento se mostraba separado de “Seguimiento Finalizado”.                                                                                              | `chk_seg_3` pasa a `Seguimiento Finalizado y Cierre` y se muestra como un solo ítem junto a `chk_seg_4`; registrar o invalidar cualquiera sincroniza ambos IDs (`SEGUIMIENTO_COMBINED_ITEM_IDS`).                                                                                               |
| La reconciliación permitía que labels persistidos antiguos pisaran los labels canónicos del código.                                                                             | Se conservan datos persistidos, pero label/descripción/fuente son canónicos; los nombres históricos siguen mapeando por alias en `LEGACY_LABEL_ALIASES`.                                                                                                                                        |
| Se podía registrar o rectificar un hito sin documento ni texto de respaldo; rectificar perdía el `documentoUrl`.                                                                | `useChecklistRegistration` exige archivo o texto pegado (`evidencia-pegada.txt`); una rectificación puede conservar el documento existente. La UI informa que el respaldo es obligatorio.                                                                                                       |
| `getBaseChecklist(2)` tiene 39 ítems por `chk_seg_5`, pero `create_incidente_with_causas` exige exactamente 38 IDs.                                                             | `incidentes.service.ts` filtra `chk_seg_5` de `p_initial_checklist`; prueba de regresión verifica los 38 IDs únicos del contrato (`chk_rec_3`, `chk_inv_9`, `chk_res_9`, `chk_imp_7`, `chk_seg_4`, `chk_legal_6`).                                                                              |
| `chk_legal_1..6` existían en base y en la RPC de alta atómica, pero no eran visibles y aun así inflaban el pendiente de Reportes.                                               | Se mantienen por compatibilidad, pero quedan excluidos de ruta, progreso y métricas. `ReportsCenter` usa `getPendingProceduralMilestones`.                                                                                                                                                      |
| `causaOperationalSummary` infería Resolución por actividad en `chk_res_2`, que ahora es hito de Investigación; `deadlineValidators` solo aceptaba la etiqueta antigua sin “de”. | La inferencia de Resolución usa `chk_res_6` con evidencia; el validador de cierre acepta `Informe (de) Cierre de Indagación Emitido` en bitácora.                                                                                                                                               |

## 3. Compatibilidad

- No se eliminaron IDs del checklist base ni se agregaron migraciones.
- `create_incidente_with_causas` sigue recibiendo la cardinalidad esperada
  (`chk_rec_3`, `chk_inv_9`, `chk_res_9`, `chk_imp_7`, `chk_seg_4`,
  `chk_legal_6`; 38 IDs únicos).
- Los expedientes v1 y v2 se resuelven por presencia de ítems en el checklist
  reconciliado; los labels históricos reconciliacian mediante aliases.
- `chk_legal_1..6` permanecen en `getBaseChecklist` por contrato RPC, pero fuera
  de ruta, progreso y métricas operativas.

## 4. Verificación final

Ver sección de resultados en la respuesta de cierre y en
`docs/operations/runbook-ruta-expediente-resolucion-en-adelante.md`.
Pendientes heredados no ejecutados en esta sesión: E2E completos y runbook de
auditoría 2026-10-22 (A01–A13), advisors de Supabase y `npm audit` (2
vulnerabilidades reportadas: `dompurify` y `semver`).
