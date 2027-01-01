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
