/** @license SPDX-License-Identifier: Apache-2.0 */

import type { Causa, ChecklistItem } from "../types";

export type MilestoneEvidenceStatus =
  | "pendiente"
  | "registrada_con_respaldo"
  | "registrada_sin_respaldo"
  | "no_aplica"
  | "requiere_revision";

export interface MilestoneEvidencePresentation {
  status: MilestoneEvidenceStatus;
  label: string;
  detail?: string;
}

export function getMilestoneEvidencePresentation(
  item: ChecklistItem,
  causa: Pick<Causa, "proceduralModelVersion">,
): MilestoneEvidencePresentation {
  if (item.aplicabilidad === "no_aplica") {
    return item.fundamentoNoAplica?.trim()
      ? {
          status: "no_aplica",
          label: "No aplicable",
          detail: item.fundamentoNoAplica,
        }
      : {
          status: "requiere_revision",
          label: "Requiere revisión",
          detail: "La no aplicabilidad no tiene fundamento registrado.",
        };
  }
  if (!item.completado) {
    return (causa.proceduralModelVersion ?? 1) === 1
      ? {
          status: "requiere_revision",
          label: "Antecedente histórico: requiere revisión",
          detail:
            "La falta de registro digital no permite concluir si la actuación ocurrió.",
        }
      : { status: "pendiente", label: "Pendiente" };
  }
  if (item.documentoNombre || item.documentoUrl) {
    return { status: "registrada_con_respaldo", label: "Registrada con respaldo" };
  }
  return {
    status: "registrada_sin_respaldo",
    label: "Registrada sin respaldo digital",
    detail:
      (causa.proceduralModelVersion ?? 1) === 1
        ? "La ausencia de un respaldo digital requiere revisión. El antecedente podría encontrarse en otro soporte"
        : undefined,
  };
}
