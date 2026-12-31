/** @license SPDX-License-Identifier: Apache-2.0 */

import {
  EstadoCausa,
  type BitacoraEntry,
  type Causa,
  type ChecklistItem,
  type FaseProcedimental,
} from "../types";

export const INVESTIGATION_BASE_ITEM_IDS = ["chk_res_4", "chk_inv_2"] as const;
export const MEDIATION_FLOW_ITEM_IDS = ["chk_inv_3", "chk_inv_4"] as const;
export const MEDIATION_OUTCOME_ITEM_IDS = ["chk_inv_5", "chk_inv_6"] as const;
export const INVESTIGATION_REINFORCED_ITEM_IDS = [
  "chk_inv_1",
  "chk_inv_7",
  "chk_inv_8",
] as const;
export const INVESTIGATION_INTERVIEW_ITEM_IDS = ["chk_res_4"] as const;
export const INVESTIGATION_CLOSURE_FLOW_ITEM_IDS = [
  "chk_res_2",
  "chk_inv_9",
] as const;
/**
 * Hitos obligatorios del flujo ordinario de Investigación (sin mediación):
 * entrevista realizada, recopilación de evidencias, informe de cierre de
 * indagación emitido y su envío por correo. Los reforzados v2 ocultos no se
 * muestran; `chk_inv_9` solo existe en versión 2 y se omite en expedientes
 * históricos al no estar persistido.
 */
export const INVESTIGATION_MANDATORY_ITEM_IDS = [
  "chk_res_4",
  "chk_inv_2",
  "chk_res_2",
  "chk_inv_9",
] as const;
export const INVESTIGATION_ITEM_IDS = [
  ...INVESTIGATION_MANDATORY_ITEM_IDS,
  ...INVESTIGATION_REINFORCED_ITEM_IDS,
  ...MEDIATION_FLOW_ITEM_IDS,
  ...MEDIATION_OUTCOME_ITEM_IDS,
] as const;

export const SEGUIMIENTO_COMBINED_ITEM_IDS = [
  "chk_seg_3",
  "chk_seg_4",
] as const;
export const DEADLINE_EXPIRY_ITEM_LABEL =
  "Plazo Vencido sin Reconsideración o Apelación";

export const PHASE_PREFIXES: Readonly<Record<FaseProcedimental, string>> = {
  Recepción: "chk_rec",
  Investigación: "chk_inv",
  Resolución: "chk_res",
  Apelación: "chk_imp",
  Seguimiento: "chk_seg",
};

/**
 * Hitos operativos visibles en la ruta. Los IDs omitidos se conservan para
 * reconstruir expedientes históricos y para el contrato atómico de alta, pero
 * no se muestran ni suman al avance:
 * - Investigación: 4 hitos en v2 (entrevista, evidencias, informe de cierre y
 *   envío a correo) y los 3 primeros en v1. Mediación es un subflujo alterno.
 * - Resolución: informe concluyente emitido y su envío a correo.
 * - Apelación: recepción o plazo vencido, apelación resuelta y envío de
 *   resolución ejecutoriada. El plazo vencido registra además la resolución
 *   implícita y habilita el envío.
 * - Seguimiento: medida o ingreso a PIP, y seguimiento finalizado y cierre
 *   como un solo hito operativo (chk_seg_3 + chk_seg_4).
 */
export const ACTIVE_PHASE_ITEM_IDS: Readonly<
  Record<FaseProcedimental, readonly string[]>
> = {
  Recepción: ["chk_rec_1", "chk_rec_2", "chk_rec_3"],
  Investigación: INVESTIGATION_MANDATORY_ITEM_IDS,
  Resolución: ["chk_res_6", "chk_res_5"],
  Apelación: ["chk_imp_2", "chk_imp_4", "chk_imp_5"],
  Seguimiento: ["chk_seg_1", "chk_seg_3"],
};

type InvestigationItemId = (typeof INVESTIGATION_ITEM_IDS)[number];
type MediationOutcome = "agreement" | "failed" | null;

interface CausaChecklistContext {
  estadoActual?: EstadoCausa;
  bitacora?: BitacoraEntry[];
  checklistDebidoProceso: ChecklistItem[];
}

export interface ChecklistProgress {
  total: number;
  completed: number;
}

export interface InvestigationChecklistModel {
  mediationActive: boolean;
  mediationOutcome: MediationOutcome;
  baseItems: ChecklistItem[];
  mediationFlowItems: ChecklistItem[];
  agreementItem: ChecklistItem | null;
  failedItem: ChecklistItem | null;
  applicableItems: ChecklistItem[];
  progress: ChecklistProgress;
  nextItem: ChecklistItem | null;
}

const MEDIATION_STATES = new Set<EstadoCausa>([
  EstadoCausa.DERIVADO_A_MEDIACION,
  EstadoCausa.MEDIACION_EN_DESARROLLO,
  EstadoCausa.MEDIACION_CERRADA_ACUERDO,
  EstadoCausa.MEDIACION_FRACASADA_RETORNO,
]);

const MEDIATION_TEXT_PATTERN = /mediaci[oó]n/i;

function isInvestigationItemId(id: string): id is InvestigationItemId {
  return (INVESTIGATION_ITEM_IDS as readonly string[]).includes(id);
}

function itemHasPersistentEvidence(item: ChecklistItem): boolean {
  return Boolean(
    item.completado ||
    item.fechaCompletado ||
    item.registradoPor ||
    item.observaciones ||
    item.documentoNombre ||
    item.documentoUrl,
  );
}

function entryHasMediationEvidence(entry: BitacoraEntry): boolean {
  return (
    entry.tipo === "Mediación" ||
    MEDIATION_TEXT_PATTERN.test(entry.titulo) ||
    MEDIATION_TEXT_PATTERN.test(entry.descripcion) ||
    Boolean(
      entry.documentoAdjunto &&
      MEDIATION_TEXT_PATTERN.test(entry.documentoAdjunto),
    )
  );
}

function itemById(
  checklist: ChecklistItem[],
  id: string,
): ChecklistItem | null {
  return checklist.find((item) => item.id === id) ?? null;
}

function completedItemIds(checklist: ChecklistItem[]): Set<string> {
  return new Set(
    checklist.filter((item) => item.completado).map((item) => item.id),
  );
}

function filterChecklistByIds(
  checklist: ChecklistItem[],
  ids: readonly string[],
): ChecklistItem[] {
  const allowedIds = new Set(ids);
  return checklist.filter((item) => allowedIds.has(item.id));
}

function orderedItemsByIds(
  byId: Map<string, ChecklistItem>,
  ids: readonly string[],
): ChecklistItem[] {
  return ids
    .map((id) => byId.get(id))
    .filter((item): item is ChecklistItem => Boolean(item));
}

export function isMediationState(
  estadoActual: EstadoCausa | undefined,
): boolean {
  return estadoActual ? MEDIATION_STATES.has(estadoActual) : false;
}

export function isMediationActive(causa: CausaChecklistContext): boolean {
  if (isMediationState(causa.estadoActual)) return true;

  if (
    causa.checklistDebidoProceso.some(
      (item) =>
        isInvestigationItemId(item.id) &&
        (MEDIATION_FLOW_ITEM_IDS as readonly string[])
          .concat(MEDIATION_OUTCOME_ITEM_IDS)
          .includes(item.id) &&
        itemHasPersistentEvidence(item),
    )
  ) {
    return true;
  }

  return causa.bitacora?.some(entryHasMediationEvidence) ?? false;
}

export function getMediationOutcome(
  checklist: ChecklistItem[],
): MediationOutcome {
  const completedIds = completedItemIds(checklist);
  if (completedIds.has("chk_inv_5")) return "agreement";
  if (completedIds.has("chk_inv_6")) return "failed";
  return null;
}

export function getApplicableInvestigationItemIds(
  causa: CausaChecklistContext,
): string[] {
  if (!isMediationActive(causa)) {
    return [...INVESTIGATION_MANDATORY_ITEM_IDS];
  }

  const outcome = getMediationOutcome(causa.checklistDebidoProceso);
  const ids = [...INVESTIGATION_MANDATORY_ITEM_IDS, ...MEDIATION_FLOW_ITEM_IDS];

  if (outcome === "agreement") return [...ids, "chk_inv_5"];
  if (outcome === "failed") return [...ids, "chk_inv_6"];
  return [...ids, ...MEDIATION_OUTCOME_ITEM_IDS];
}

export function getInvestigationChecklistProgress(
  causa: CausaChecklistContext,
): ChecklistProgress {
  const checklist = causa.checklistDebidoProceso;
  const byId = new Map(checklist.map((item) => [item.id, item]));
  const mandatoryIds = INVESTIGATION_MANDATORY_ITEM_IDS.filter((id) =>
    byId.has(id),
  );
  const completed = mandatoryIds.reduce(
    (count, id) => count + (byId.get(id)?.completado ? 1 : 0),
    0,
  );
  // Mediación es un subflujo alternativo: puede registrarse, pero no bloquea
  // el avance ni aumenta el total de hitos obligatorios de Investigación.
  return { total: mandatoryIds.length, completed };
}

export function getInvestigationChecklistModel(
  causa: Causa,
): InvestigationChecklistModel {
  const checklist = causa.checklistDebidoProceso;
  const mediationActive = isMediationActive(causa);
  const mediationOutcome = getMediationOutcome(checklist);
  const applicableItems = getApplicableInvestigationItems(causa);
  const progress = getInvestigationChecklistProgress(causa);

  return {
    mediationActive,
    mediationOutcome,
    baseItems: filterChecklistByIds(
      checklist,
      INVESTIGATION_MANDATORY_ITEM_IDS,
    ),
    mediationFlowItems: filterChecklistByIds(
      checklist,
      MEDIATION_FLOW_ITEM_IDS,
    ),
    agreementItem: itemById(checklist, "chk_inv_5"),
    failedItem: itemById(checklist, "chk_inv_6"),
    applicableItems,
    progress,
    nextItem: getNextInvestigationChecklistItem(causa),
  };
}

export function getNextInvestigationChecklistItem(
  causa: CausaChecklistContext,
): ChecklistItem | null {
  return (
    getApplicableInvestigationItems(causa).find((item) => !item.completado) ??
    null
  );
}

function getAppealApplicableItems(
  byId: Map<string, ChecklistItem>,
): ChecklistItem[] {
  const items = orderedItemsByIds(byId, ACTIVE_PHASE_ITEM_IDS.Apelación);
  const deadlineExpired = byId.get("chk_imp_6");
  if (!deadlineExpired?.completado) return items;

  // Sin recurso: el plazo vencido acredita la recepción/vencimiento y la
  // apelación queda resuelta por ministerio de la ley, habilitando el envío
  // de la resolución ejecutoriada.
  return items.map((item) => {
    if (item.id !== "chk_imp_2" && item.id !== "chk_imp_4") return item;
    if (item.completado) return item;
    return {
      ...item,
      completado: true,
      fechaCompletado: item.fechaCompletado ?? deadlineExpired.fechaCompletado,
      registradoPor: item.registradoPor ?? deadlineExpired.registradoPor,
      observaciones: item.observaciones ?? deadlineExpired.observaciones,
      documentoNombre: item.documentoNombre ?? deadlineExpired.documentoNombre,
      documentoUrl: item.documentoUrl ?? deadlineExpired.documentoUrl,
    };
  });
}

function getSeguimientoApplicableItems(
  byId: Map<string, ChecklistItem>,
): ChecklistItem[] {
  const first = orderedItemsByIds(byId, ["chk_seg_1"]);
  const finalItem = byId.get("chk_seg_3");
  if (!finalItem) return first;
  const closureItem = byId.get("chk_seg_4");
  const bothCompleted = Boolean(
    finalItem.completado && closureItem?.completado,
  );
  const combined = bothCompleted
    ? {
        ...finalItem,
        completado: true,
        fechaCompletado:
          finalItem.fechaCompletado ?? closureItem?.fechaCompletado,
        registradoPor: finalItem.registradoPor ?? closureItem?.registradoPor,
        observaciones: finalItem.observaciones ?? closureItem?.observaciones,
        documentoNombre:
          finalItem.documentoNombre ?? closureItem?.documentoNombre,
        documentoUrl: finalItem.documentoUrl ?? closureItem?.documentoUrl,
      }
    : { ...finalItem, completado: false };
  return [...first, combined];
}

export function getApplicableChecklistItems(
  causa: CausaChecklistContext,
  phase: FaseProcedimental,
): ChecklistItem[] {
  if (phase === "Investigación") {
    return getApplicableInvestigationItems(causa);
  }

  const byId = new Map(
    causa.checklistDebidoProceso.map((item) => [item.id, item]),
  );
  if (phase === "Apelación") {
    return getAppealApplicableItems(byId);
  }
  if (phase === "Seguimiento") {
    return getSeguimientoApplicableItems(byId);
  }
  return orderedItemsByIds(byId, ACTIVE_PHASE_ITEM_IDS[phase]);
}

export function getApplicableInvestigationItems(
  causa: CausaChecklistContext,
): ChecklistItem[] {
  const itemsById = new Map(
    causa.checklistDebidoProceso.map((item) => [item.id, item]),
  );
  return getApplicableInvestigationItemIds(causa)
    .map((id) => itemsById.get(id))
    .filter((item): item is ChecklistItem => Boolean(item));
}

/**
 * Derecho a apelar informado: explícito (chk_imp_1 completado) o implícito
 * al notificar la resolución (chk_res_6 completado), regla derivada sin
 * escritura en base.
 */
