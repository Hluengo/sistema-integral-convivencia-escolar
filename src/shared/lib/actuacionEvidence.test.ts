/** @license SPDX-License-Identifier: Apache-2.0 */

import assert from "node:assert/strict";
import test from "node:test";
import {
  assessActuacionEvidence,
  assessResguardoEvidence,
  validateActuacionResult,
  type ActuacionEvidenceInput,
} from "./actuacionEvidence";

const baseActuacion: ActuacionEvidenceInput = {
  registered: true,
  hasAttachment: false,
  hasTextRecord: true,
};

test("evidence collection does not imply a protective measure was evaluated", () => {
  const evidence = assessActuacionEvidence(baseActuacion);
  const resguardo = assessResguardoEvidence({
    evaluated: false,
    adopted: false,
    justification: "",
    hasAttachment: false,
  });

  assert.equal(evidence.state, "documentada");
  assert.equal(resguardo.state, "pendiente_revision");
});

test("an actual action without an attachment is reported as unbacked, not complete", () => {
  assert.equal(
    assessActuacionEvidence({
      registered: true,
      hasAttachment: false,
      hasTextRecord: false,
    }).state,
    "registrada_sin_respaldo",
  );
});

test("non-appearance can be documented as the outcome of a performed citation", () => {
  const assessment = assessActuacionEvidence({
    ...baseActuacion,
    result: "sin_comparecencia",
  });

  assert.equal(assessment.state, "documentada");
  assert.equal(
    assessment.resultLabel,
    "Citación realizada; no hubo comparecencia",
  );
});

test("written submissions remain a distinct, documentable outcome", () => {
  const assessment = assessActuacionEvidence({
    ...baseActuacion,
    result: "descargos_escritos",
  });

  assert.equal(assessment.resultLabel, "Descargos presentados por escrito");
});

test("expired no-appeal deadline is not represented as an appeal resolved", () => {
  const assessment = assessActuacionEvidence({
    ...baseActuacion,
    result: "plazo_vencido_sin_recurso",
  });

  assert.equal(
    assessment.resultLabel,
    "Plazo vencido sin presentación de recurso",
  );
  assert.notEqual(assessment.resultLabel, "Recurso resuelto");
});

test("an unsubstantiated fact stays distinct from an uninvestigated fact", () => {
  const assessment = assessActuacionEvidence({
    ...baseActuacion,
    result: "hecho_no_acreditado",
  });

  assert.equal(assessment.resultLabel, "Hecho no acreditado");
});

test("a measure evaluated and not adopted needs a reason and does not count as adopted", () => {
  const assessment = assessResguardoEvidence({
    evaluated: true,
    adopted: false,
    justification: "No se identificó riesgo actual; revisión en 24 horas.",
    hasAttachment: true,
  });

  assert.equal(assessment.state, "evaluada_no_adoptada");
  assert.equal(assessment.adopted, false);
});

test("historical entries without attachment are not upgraded to documented", () => {
  assert.equal(
    assessActuacionEvidence({
      registered: true,
      hasAttachment: false,
      hasTextRecord: false,
      historical: true,
    }).state,
    "registrada_sin_respaldo",
  );
});

test("a check mark without a record is not proof of a procedural guarantee", async () => {
  const { auditChecklistEvidence } = await import("./actuacionEvidence");
  assert.equal(
    auditChecklistEvidence({
      completed: true,
      hasAttachment: false,
      hasTextRecord: false,
    }).state,
    "registrada_sin_respaldo",
  );
});

test("validates result and event combinations while retaining generic outcomes", () => {
  assert.equal(validateActuacionResult("citacion", "sin_comparecencia"), null);
  assert.equal(
    validateActuacionResult("entrevista_descargos", "descargos_escritos"),
    null,
  );
  assert.equal(
    validateActuacionResult("reconsideracion", "recurso_resuelto"),
    null,
  );
  assert.equal(validateActuacionResult("resguardo", "medida_adoptada"), null);
  assert.equal(validateActuacionResult("diligencia", "hecho_no_acreditado"), null);
  assert.equal(validateActuacionResult("evidencia", "realizada"), null);
  assert.match(
    validateActuacionResult("recepcion", "sin_comparecencia") ?? "",
    /no corresponde a esta actuación/,
  );
  assert.match(
    validateActuacionResult("resolucion", "recurso_resuelto") ?? "",
    /no corresponde a esta actuación/,
  );
});
