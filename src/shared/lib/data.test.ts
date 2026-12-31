/** @license SPDX-License-Identifier: Apache-2.0 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getBaseChecklist,
  getPendingProceduralMilestones,
  getPhaseProgress,
} from "./data";
import { EstadoCausa, type Causa } from "./types";

const completedChecklist = (completedIds: string[]) =>
  getBaseChecklist().map((item) => ({
    ...item,
    completado: completedIds.includes(item.id),
    fechaCompletado: completedIds.includes(item.id) ? "2026-08-10" : undefined,
  }));

const causa = (
  completedIds: string[],
  overrides: Partial<Causa> = {},
): Causa => ({
  id: "DC-2026-014",
  estudianteNombre: "Nombre completo",
  estudianteCurso: "7° Básico A",
  nnaProtectedName: "N. C.",
  runEstudiante: "12.345.678-9",
  fechaApertura: "2026-07-01",
  estadoActual: EstadoCausa.EN_PROCESO_INDAGACION,
  tipoInfraccion: "Grave",
  responsable: "Responsable",
  comprometeAulaSegura: false,
  fechaUltimaActualizacion: "2026-07-01",
  observaciones: "Resumen",
  bitacora: [],
  checklistDebidoProceso: completedChecklist(completedIds),
  ...overrides,
});

describe("versiones del checklist procedimental", () => {
  it("mantiene los hitos históricos en v1 y agrega los reforzados en v2", () => {
    const legacyIds = new Set(getBaseChecklist().map((item) => item.id));
    const currentIds = new Set(getBaseChecklist(2).map((item) => item.id));

    for (const id of [
      "chk_inv_7",
      "chk_inv_8",
      "chk_inv_9",
      "chk_res_7",
      "chk_res_8",
      "chk_res_9",
      "chk_imp_6",
      "chk_imp_7",
    ]) {
      assert.equal(legacyIds.has(id), false);
      assert.equal(currentIds.has(id), true);
    }
  });

  it("conserva exactamente los 38 IDs del contrato atómico fuera de chk_seg_5", () => {
    const ids = getBaseChecklist(2)
      .map((item) => item.id)
      .filter((id) => id !== "chk_seg_5");
    const expectedIds = [
      ...Array.from({ length: 3 }, (_, index) => `chk_rec_${index + 1}`),
      ...Array.from({ length: 9 }, (_, index) => `chk_inv_${index + 1}`),
      ...Array.from({ length: 9 }, (_, index) => `chk_res_${index + 1}`),
      ...Array.from({ length: 7 }, (_, index) => `chk_imp_${index + 1}`),
      ...Array.from({ length: 4 }, (_, index) => `chk_seg_${index + 1}`),
      ...Array.from({ length: 6 }, (_, index) => `chk_legal_${index + 1}`),
    ];

    assert.equal(ids.length, 38);
    assert.equal(new Set(ids).size, 38);
    assert.deepEqual([...ids].sort(), [...expectedIds].sort());
    assert.equal(
      getBaseChecklist(2).some((item) => item.id === "chk_seg_5"),
      true,
    );
  });
});

describe("getPhaseProgress", () => {
  it("cuenta en Investigación los 3 hitos visibles v1 sin hitos ocultos ni mediación", () => {
    const progress = getPhaseProgress(
      causa(["chk_inv_1", "chk_res_4", "chk_inv_2"]),
      "Investigación",
    );

    assert.equal(progress.completed, 2);
    assert.equal(progress.total, 3);
  });

  it("cuenta en Investigación los 4 hitos visibles v2 (entrevista, evidencias, cierre y envío)", () => {
    const checklist = getBaseChecklist(2).map((item) => ({
      ...item,
      completado: ["chk_res_4", "chk_inv_2", "chk_inv_7", "chk_inv_8"].includes(
        item.id,
      ),
    }));
    const progress = getPhaseProgress(
      causa([], {
        proceduralModelVersion: 2,
        checklistDebidoProceso: checklist,
      }),
      "Investigación",
    );

    assert.equal(progress.completed, 2);
    assert.equal(progress.total, 4);
  });

  it("no suma la mediación alternativa cuando hay acuerdo", () => {
    const progress = getPhaseProgress(
      causa(["chk_res_4", "chk_inv_2", "chk_inv_3", "chk_inv_4", "chk_inv_5"]),
      "Investigación",
    );

    assert.equal(progress.completed, 2);
    assert.equal(progress.total, 3);
  });

  it("no suma la mediación alternativa cuando fracasa y retorna a investigación", () => {
    const progress = getPhaseProgress(
      causa(["chk_res_4", "chk_inv_2", "chk_inv_3", "chk_inv_4", "chk_inv_6"]),
      "Investigación",
    );

    assert.equal(progress.completed, 2);
    assert.equal(progress.total, 3);
  });

  it("cuenta solo informe concluyente emitido y su envío a correo en Resolución (v1)", () => {
    const progress = getPhaseProgress(
      causa(["chk_res_1", "chk_res_6"]),
      "Resolución",
    );

    assert.equal(progress.completed, 1);
    assert.equal(progress.total, 2);
  });

  it("mantiene 2 hitos visibles en Resolución v2", () => {
    const checklist = getBaseChecklist(2).map((item) => ({
      ...item,
      completado: ["chk_res_6", "chk_res_5"].includes(item.id),
    }));
    const progress = getPhaseProgress(
      causa([], {
        proceduralModelVersion: 2,
        checklistDebidoProceso: checklist,
      }),
      "Resolución",
    );

    assert.equal(progress.completed, 2);
    assert.equal(progress.total, 2);
  });

  it("cuenta 3 hitos visibles en Apelación con recepción, resolución y envío", () => {
    const checklist = getBaseChecklist(2).map((item) => ({
      ...item,
      completado: item.id === "chk_imp_2",
    }));
    const current = causa([], {
      proceduralModelVersion: 2,
      checklistDebidoProceso: checklist,
    });
    const progress = getPhaseProgress(current, "Apelación");

    assert.equal(progress.total, 3);
    assert.equal(progress.completed, 1);
  });

  it("cuenta 2 hitos visibles en Seguimiento con seguimiento finalizado y cierre juntos", () => {
    const checklist = causa([
      "chk_seg_1",
      "chk_seg_2",
      "chk_seg_3",
      "chk_seg_4",
      "chk_seg_5",
    ]);

    assert.equal(getPhaseProgress(checklist, "Apelación").total, 3);
    assert.equal(getPhaseProgress(checklist, "Seguimiento").total, 2);
  });

  it("cuenta plazo vencido como recepción y apelación resuelta, dejando pendiente el envío", () => {
    const checklist = getBaseChecklist(2).map((item) => ({
      ...item,
      completado: item.id === "chk_imp_6",
    }));
    const progress = getPhaseProgress(checklist, "Apelación");

    assert.equal(progress.total, 3);
    assert.equal(progress.completed, 2);
  });

  it("excluye los hitos legales de contrato del pendiente operativo", () => {
    const version1 = causa([], { checklistDebidoProceso: getBaseChecklist() });
    const version2 = causa([], {
      proceduralModelVersion: 2,
      checklistDebidoProceso: getBaseChecklist(2).map((item) =>
        item.id.startsWith("chk_legal_") ? { ...item, completado: true } : item,
      ),
    });

    // v1: Recepción 3 + Investigación 3 + Resolución 2 + Apelación 3 + Seguimiento 2
    assert.equal(getPendingProceduralMilestones(version1), 13);
    // v2: Recepción 3 + Investigación 4 + Resolución 2 + Apelación 3 + Seguimiento 2
    assert.equal(getPendingProceduralMilestones(version2), 14);
  });
});
