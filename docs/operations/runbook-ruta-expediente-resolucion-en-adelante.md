# Runbook: ruta del expediente y hitos del debido proceso

> Actualizado: 2026-12-17

## Objetivo

Mantener una ruta paso a paso con hitos verificables, sin estados transitorios
repetidos, resguardando el documento de respaldo de cada actuación y sin romper
la compatibilidad con expedientes versiones 1 y 2.

## Modelo operativo vigente

La ruta visible se calcula en `investigationChecklist.ts` y `data.ts`. Los IDs
históricos o legales que no son actuaciones operativas se conservan en base de
datos para no romper la reconciliación ni el alta atómica de incidentes.

| Fase          | Hitos visibles                                                                                                                                                                                                                                                                                                          | Fuera de la ruta operativa                                                                                                            |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Recepción     | 3: Recepción de Denuncia; Revisión Inicial de Antecedentes; Notificación de Inicio de Indagación                                                                                                                                                                                                                        | —                                                                                                                                     |
| Investigación | v1: 3 (`Entrevista Disciplinaria Realizada` = `chk_res_4`; `Recopilación de Evidencias` = `chk_inv_2`; `Informe de Cierre de Indagación Emitido` = `chk_res_2`). v2: 4 (agrega `Envío a correo de Informe de Cierre de Indagación` = `chk_inv_9`). Con mediación activa se muestra el subflujo alternativo y su salida. | `chk_inv_1`; reforzados v2 `chk_inv_7`, `chk_inv_8`. La mediación no suma al total obligatorio ni bloquea la investigación ordinaria. |
| Resolución    | 2: `Informe Concluyente Emitido` (`chk_res_6`); `Envío a correo de Informe Concluyente` (`chk_res_5`).                                                                                                                                                                                                                  | `chk_res_1`, `chk_res_3` y reforzados v2 `chk_res_7..9`: históricos/ocultos, no bloquean notificación ni cierre.                      |
| Apelación     | 3: `Apelación Recepcionada o Plazo Vencido` (`chk_imp_2`); `Apelación Resuelta` (`chk_imp_4`); `Envío de Resolución Ejecutoriada` (`chk_imp_5`). Con plazo vencido (`chk_imp_6`) se completan `chk_imp_2` y `chk_imp_4` derivados y solo queda pendiente el envío.                                                      | `chk_imp_1`, `chk_imp_3`, `chk_imp_6` (registro de plazo vencido) y `chk_imp_7`.                                                      |
| Seguimiento   | 2: `Medida o Ingreso a PIP` (`chk_seg_1`); `Seguimiento Finalizado y Cierre` (hito combinado `chk_seg_3` + `chk_seg_4`).                                                                                                                                                                                                | `chk_seg_2` (estado en curso).                                                                                                        |
| Legal         | 0 visibles.                                                                                                                                                                                                                                                                                                             | `chk_legal_1..6`: obligatorios para el contrato RPC de alta atómica, invisibles y excluidos de progreso/pendientes.                   |

Además, `chk_seg_5` (Enviar comunicación de cierre al apoderado denunciante) se
muestra como banner independiente en la vista de ruta: no suma al contador de
Seguimiento, pero es requisito para `canSendClosureCommunication` y
`canCloseCase`. Su registro exige responsable y respaldo. Se conserva en
`getBaseChecklist(2)` para la UI/reconciliación, pero se excluye de
`p_initial_checklist` para no romper la cardinalidad de 38 IDs de la RPC.

### Progreso y avance automático

- `getPhaseProgress` usa exactamente los mismos hitos aplicables que la ruta
  visible; el índice de fase y la barra de progreso no pueden divergir.
- Totales de progreso: v1 = Recepción 3 + Investigación 3 + Resolución 2 +
  Apelación 3 + Seguimiento 2 = 13; v2 = 3 + 4 + 2 + 3 + 2 = 14 (pendientes si
  todo está sin completar).
- `getPendingProceduralMilestones` cuenta solo hitos de las fases activas
  (excluye históricos ocultos y `chk_legal_*`). Es la métrica usada por
  Reportes para el pendiente del debido proceso.
- `chk_imp_6` completado mantiene visibles los 3 hitos de Apelación, con
  `chk_imp_2` y `chk_imp_4` derivados como completados (pendiente solo
  `chk_imp_5`).
- El avance de fase automático usa el mismo cálculo que la ruta. El paso a
  Apelación al registrar `chk_res_6` solo ocurre si el estado persistido está en
  fase Resolución y la transición es legal. Si el estado está atrasado, el hito
  se registra y se avisa con un toast para regularizar las fases previas; el
  plazo de apelación es de 48 horas.

### Respaldo documental

- Registrar o rectificar un hito exige adjuntar un archivo o pegar texto
  (se guarda como `evidencia-pegada.txt`). Sin respaldo, el hook devuelve error
  y no agrega entrada a la bitácora.
- Una rectificación puede conservar el `documentoUrl` ya existente del hito.
- Las observaciones son opcionales y no reemplazan el respaldo.
- El botón "Registrar plazo vencido..." crea una entrada manual con título
  exacto `Plazo Vencido sin Reconsideración o Apelación`; la reconciliación la
  mapea a `chk_imp_6`, sincroniza `chk_imp_4` (apelación resuelta) y deja
  habilitado el envío de la resolución ejecutoriada.

### Reconciliación y etiquetas

- `reconcileChecklistFromBitacora` aplica el label, la descripción y la fuente
  normativa canónicos del código, conservando los datos persistidos del hito.
- Los labels históricos siguen reconciliando mediante alias: `En Plazo de
Apelación → Derecho a Apelación Informado`, `En Proceso de Indagación → Inicio
de Indagación`, `Recopilación de Evidencias en Curso → Recopilación de
Evidencias`, `Informe Cierre de Indagación Emitido → Informe de Cierre de
Indagación Emitido`, `Resolución Notificada → Informe Concluyente Emitido`,
  `Informe Concluyente en Elaboración → Envío a correo de Informe Concluyente`,
  `Cierre Formal de la Indagación → Envío a correo de Informe de Cierre de
Indagación`, `Apelación Recepcionada → Apelación Recepcionada o Plazo
Vencido`, `Resolución Ejecutoriada → Envío de Resolución Ejecutoriada`,
  `Seguimiento Finalizado → Seguimiento Finalizado y Cierre`, y los colectivos
  `Seguimiento realizado` / `Medida en Ejecución` / `Medida o Plan de
Acompañamiento Iniciado` → `Medida o Ingreso a PIP`, `Causa Cerrada →
Cierre`.
- Un cierre registrado (`chk_seg_4`) sincroniza `chk_seg_3`; un plazo vencido
  registrado (`chk_imp_6`) sincroniza `chk_imp_4`.
- Se reconocen prefijos `Registro de Hito:`, `Rectificación de Hito:`,
  `Invalidador Hito:` y el sufijo ` emitida`.

## Compatibilidad y rollback

- No eliminar `chk_legal_1..6` del checklist base sin migrar la RPC
  `create_incidente_with_causas`, que valida la cardinalidad exacta
  (`chk_rec_3`, `chk_inv_9`, `chk_res_9`, `chk_imp_7`, `chk_seg_4`,
  `chk_legal_6`; total 38 IDs). `p_initial_checklist` envía exactamente esos 38
  IDs y excluye `chk_seg_5`.
- Los IDs absorbidos no se borran de `checklist_items` ni de
  `bitacora_entries`; seguirán reconciliando expedientes históricos.
- Rollback de la capa de aplicación: revertir los cambios de
  `investigationChecklist.ts`, `data.ts`, `checklistReconciliation.ts`,
  `proceduralTransitions.ts` y `useChecklistRegistration.ts`; no requiere
  cambios de esquema.

## Validación

- Investigación: 3 hitos aplicables en v1 y 4 en v2 sin mediación; la mediación
  no altera el total obligatorio.
- Resolución: 2 hitos en v1 y v2.
- Apelación: 3 hitos con recurso o con plazo vencido (`chk_imp_2` y `chk_imp_4`
  derivados completados; pendiente solo `chk_imp_5`).
- Seguimiento: 2 hitos (`chk_seg_3` + `chk_seg_4` combinados); `chk_seg_5` es
  banner/apartado.
- `chk_legal_1..6` no suman al pendiente operativo.
- La entrada manual de plazo vencido completa `chk_imp_6` y sincroniza
  `chk_imp_4`.
- Registrar el hito combinado `chk_seg_3`/`chk_seg_4` sincroniza ambos IDs.
- Sin archivo ni texto pegado, el registro falla con mensaje y no actualiza la
  causa; una rectificación con documento existente se permite sin re-subir.
- Ejecutar `npm run typecheck`, `npm run lint:code`, `npm run format:check`,
  `npm run test`, `npm run build` y `npm run check:bundle`.

## Complemento: actuación, resultado y respaldo — 2027-01-01

- El historial unificado permite agregar una actuación separada del checklist,
  con tipo, fecha, responsable, participantes, resultado, observaciones y un
  archivo opcional indexado en `expediente_documents`. El actor autenticado se
  conserva en `recorded_by`; el nombre/cargo de responsable es información
  declarada al registrar y no sustituye esa auditoría técnica.
- La ausencia de archivo no impide registrar una actuación real. El historial
  la identifica como **sin respaldo adjunto**. No debe confundirse un registro
  textual con un documento adjunto ni la falta de adjunto con prueba de que la
  actuación no ocurrió.
- Los resultados distinguen, entre otros, citación sin comparecencia, descargos
  escritos, hecho no acreditado, plazo vencido sin recurso y recurso presentado
  y resuelto. Registrar vencimiento no crea una solicitud ni una resolución de
  recurso.
- La evaluación de medidas de resguardo se registra como actuación separada.
  La actividad de recopilar evidencias no deriva ni completa esa evaluación.
  Si se evaluó y no se adoptó una medida, el formulario pide dejar justificación
  en observaciones.
- La revisión automática de cierre muestra antecedentes documentados,
  pendientes, sin respaldo y que requieren revisión. No es dictamen jurídico ni
  prueba por sí sola que una garantía se haya cumplido.
- Las actuaciones nuevas se guardan en las tablas de expediente con RLS por
  tenant y sin permiso de borrado para eventos. Los antecedentes históricos no
  reciben eventos sintéticos ni respaldos inventados; permanecen visibles según
  sus fuentes originales, aunque estén incompletos.
- La columna `fecha_limite_apelacion` y el cálculo de 48 horas son lógica
  preexistente del producto. No se extienden aquí a otros procedimientos ni se
  declaran plazo general legal. Aplicabilidad, dies a quo y cómputo requieren
  contraste jurídico oficial por procedimiento, incluidas las reglas de Aula
  Segura cuando proceda.
