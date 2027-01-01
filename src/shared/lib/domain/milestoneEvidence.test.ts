/** @license SPDX-License-Identifier: Apache-2.0 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ChecklistItem } from "../types";
import { getMilestoneEvidencePresentation } from "./milestoneEvidence";

const item = (overrides: Partial<ChecklistItem> = {}): ChecklistItem => ({
  id: "chk_inv_1",
  label: "Entrevista",
  descripcion: "",
  completado: false,
  requeridoPor: "Reglamento Interno",
  ...overrides,
});

describe("getMilestoneEvidencePresentation", () => {
  it("distingue pendiente, respaldo y registro sin respaldo", () => {
    assert.equal(
      getMilestoneEvidencePresentation(item(), { proceduralModelVersion: 2 })
        .status,
      "pendiente",
    );
    assert.equal(
      getMilestoneEvidencePresentation(
        item({ completado: true, documentoNombre: "acta.pdf" }),
        { proceduralModelVersion: 2 },
      ).status,
      "registrada_con_respaldo",
    );
    assert.equal(
      getMilestoneEvidencePresentation(item({ completado: true }), {
        proceduralModelVersion: 2,
      }).status,
      "registrada_sin_respaldo",
    );
  });

  it("marca no aplicable solo con fundamento y preserva revisión histórica", () => {
    assert.equal(
      getMilestoneEvidencePresentation(
        item({ aplicabilidad: "no_aplica", fundamentoNoAplica: "No procede." }),
        { proceduralModelVersion: 1 },
      ).status,
      "no_aplica",
    );
    assert.equal(
      getMilestoneEvidencePresentation(item({ aplicabilidad: "no_aplica" }), {
        proceduralModelVersion: 1,
      }).status,
      "requiere_revision",
    );
    const historical = getMilestoneEvidencePresentation(item(), {
      proceduralModelVersion: 1,
    });
    assert.equal(historical.status, "requiere_revision");
    assert.match(historical.label, /requiere revisión/);
  });

  it("usa el aviso de soporte alternativo solo en registro histórico sin adjunto", () => {
    const result = getMilestoneEvidencePresentation(
      item({ completado: true }),
      { proceduralModelVersion: 1 },
    );
    assert.match(result.detail ?? "", /podría encontrarse en otro soporte/);
    assert.equal(
      getMilestoneEvidencePresentation(item({ completado: true }), {
        proceduralModelVersion: 2,
      }).detail,
      undefined,
    );
  });
});
