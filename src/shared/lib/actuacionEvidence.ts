/** @license SPDX-License-Identifier: Apache-2.0 */

export type ActuacionResult =
  | "sin_comparecencia"
  | "descargos_escritos"
  | "plazo_vencido_sin_recurso"
  | "recurso_resuelto"
  | "hecho_no_acreditado"
  | "documento_no_corresponde"
  | "medida_adoptada"
  | "medida_no_adoptada";

export type ActuacionEventType =
  | "recepcion"
  | "resguardo"
  | "notificacion_inicio"
  | "citacion"
  | "entrevista_descargos"
  | "diligencia"
  | "evidencia"
  | "informe_investigacion"
  | "resolucion"
  | "comunicacion_decision"
  | "reconsideracion"
  | "seguimiento"
  | "cierre";

const RESULT_EVENT_TYPES: Record<ActuacionResult, readonly ActuacionEventType[]> =
  {
    sin_comparecencia: ["citacion"],
    descargos_escritos: ["recepcion", "entrevista_descargos", "diligencia"],
    plazo_vencido_sin_recurso: ["reconsideracion"],
    recurso_resuelto: ["reconsideracion"],
    hecho_no_acreditado: ["diligencia", "informe_investigacion"],
    documento_no_corresponde: ["evidencia", "diligencia"],
    medida_adoptada: ["resguardo"],
    medida_no_adoptada: ["resguardo"],
  };

/**
 * Valida únicamente resultados que afirman un desenlace específico.
 * `realizada` y los tipos genéricos conservan flexibilidad: la descripción
 * concreta de una actuación puede variar según el procedimiento.
 */
export function validateActuacionResult(
  eventType: ActuacionEventType,
  result: "realizada" | ActuacionResult,
): string | null {
  if (result === "realizada") return null;
  if (RESULT_EVENT_TYPES[result].includes(eventType)) return null;
  const resultLabels: Record<ActuacionResult, string> = {
    sin_comparecencia: "sin comparecencia",
    descargos_escritos: "descargos presentados por escrito",
    plazo_vencido_sin_recurso: "plazo vencido sin recurso",
    recurso_resuelto: "recurso presentado y resuelto",
    hecho_no_acreditado: "hecho no acreditado",
    documento_no_corresponde: "documento no correspondiente",
    medida_adoptada: "medida adoptada",
    medida_no_adoptada: "medida evaluada y no adoptada",
  };
  return `El resultado «${resultLabels[result]}» no corresponde a esta actuación. Selecciona un tipo compatible o cambia el resultado.`;
}

export interface ActuacionEvidenceInput {
  registered: boolean;
  hasAttachment: boolean;
  hasTextRecord: boolean;
  result?: ActuacionResult;
  historical?: boolean;
}

export type ActuacionEvidenceState =
  "pendiente" | "registrada_sin_respaldo" | "documentada";

export interface ActuacionEvidenceAssessment {
  state: ActuacionEvidenceState;
  resultLabel: string | null;
  historical: boolean;
}

export function auditChecklistEvidence(input: {
  completed: boolean;
  hasAttachment: boolean;
  hasTextRecord: boolean;
}): ActuacionEvidenceAssessment {
  return assessActuacionEvidence({
    registered: input.completed,
    hasAttachment: input.hasAttachment,
    hasTextRecord: input.hasTextRecord,
  });
}

const RESULT_LABELS: Record<ActuacionResult, string> = {
  sin_comparecencia: "Citación realizada; no hubo comparecencia",
  descargos_escritos: "Descargos presentados por escrito",
  plazo_vencido_sin_recurso: "Plazo vencido sin presentación de recurso",
  recurso_resuelto: "Recurso presentado y resuelto",
  hecho_no_acreditado: "Hecho no acreditado",
  documento_no_corresponde: "Documento revisado; no corresponde al caso",
  medida_adoptada: "Medida de resguardo adoptada",
  medida_no_adoptada: "Medida evaluada y no adoptada",
};

export function assessActuacionEvidence(
  input: ActuacionEvidenceInput,
): ActuacionEvidenceAssessment {
  const hasRecord = input.hasAttachment || input.hasTextRecord;
  return {
    state: !input.registered
      ? "pendiente"
      : hasRecord
        ? "documentada"
        : "registrada_sin_respaldo",
    resultLabel: input.result ? RESULT_LABELS[input.result] : null,
    historical: input.historical ?? false,
  };
}

export interface ResguardoEvidenceInput {
  evaluated: boolean;
  adopted: boolean;
  justification: string;
  hasAttachment: boolean;
}

export interface ResguardoEvidenceAssessment {
  state: "pendiente_revision" | "adoptada" | "evaluada_no_adoptada";
  adopted: boolean;
  requiresJustification: boolean;
}

export function assessResguardoEvidence(
  input: ResguardoEvidenceInput,
): ResguardoEvidenceAssessment {
  const hasJustification = input.justification.trim().length > 0;
  if (!input.evaluated || (!input.adopted && !hasJustification)) {
    return {
      state: "pendiente_revision",
      adopted: false,
      requiresJustification: input.evaluated && !input.adopted,
    };
  }
  return {
    state: input.adopted ? "adoptada" : "evaluada_no_adoptada",
    adopted: input.adopted,
    requiresJustification: false,
  };
}
