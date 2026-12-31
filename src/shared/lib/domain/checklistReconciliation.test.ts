/** @license SPDX-License-Identifier: Apache-2.0 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getPhaseProgress } from "../data";
import { EstadoCausa, type BitacoraEntry, type Causa } from "../types";
import { isMediationActive } from "./investigationChecklist";
import { reconcileChecklistFromBitacora } from "./checklistReconciliation";

const entry = (
  id: string,
  fecha: string,
  titulo: string,
  descripcion: string,
): BitacoraEntry => ({
  id,
  fecha,
  titulo,
  descripcion,
  tipo: "Notificación",
  participantes: ["Jimena Chavez"],
});

const causa = (
  checklistDebidoProceso: Causa["checklistDebidoProceso"],
  bitacora: BitacoraEntry[] = [],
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
  bitacora,
  checklistDebidoProceso,
  ...overrides,
});

describe("reconcileChecklistFromBitacora", () => {
  it("reconstruye hitos reforzados solo para expedientes versión 2", () => {
    const legacy = reconcileChecklistFromBitacora([], []);
    const current = reconcileChecklistFromBitacora([], [], 2);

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
      assert.equal(
        legacy.some((item) => item.id === id),
        false,
      );
      assert.equal(
        current.some((item) => item.id === id),
        true,
      );
    }
  });
  it("recupera hitos faltantes respetando la fecha chilena", () => {
    const result = reconcileChecklistFromBitacora(
      [],
      [
        entry(
          "b1",
          "2026-07-30T03:24:38.096Z",
          "Registro de Hito: Recepción de Denuncia",
          "Registro. Responsable: Jimena Chavez. Observaciones: Denuncia recibida.",
        ),
      ],
    );
    const item = result.find((candidate) => candidate.id === "chk_rec_1");

    assert.equal(item?.completado, true);
    assert.equal(item?.fechaCompletado, "2026-07-29");
    assert.equal(item?.registradoPor, "Jimena Chavez");
    assert.equal(item?.observaciones, "Denuncia recibida.");
  });

  it("aplica cronológicamente anulaciones y nuevos registros", () => {
    const result = reconcileChecklistFromBitacora(
      [],
      [
        entry(
          "b3",
          "2026-07-30T03:34:09.206Z",
          "Registro de Hito: Notificación de Inicio de Indagación",
          "Registro. Responsable: Jimena Chavez. Observaciones: Notificación corregida.",
        ),
        entry(
          "b2",
          "2026-07-30T03:33:45.711Z",
          "Invalidador Hito: Notificación de Inicio de Indagación",
          "Registro anulado.",
        ),
        entry(
          "b1",
          "2026-07-30T03:33:33.487Z",
          "Registro de Hito: Notificación de Inicio de Indagación",
          "Registro. Responsable: Jimena Chavez. Observaciones: Versión anterior.",
        ),
      ],
    );
    const item = result.find((candidate) => candidate.id === "chk_rec_3");

    assert.equal(item?.completado, true);
    assert.equal(item?.observaciones, "Notificación corregida.");
  });

  it("reconstruye una rectificación de hito después de recargar", () => {
    const result = reconcileChecklistFromBitacora(
      [],
      [
        entry(
          "b1",
          "2026-08-10T12:00:00.000Z",
          "Rectificación de Hito: Informe Concluyente Emitido",
          "Se rectificó el registro. Responsable: Jimena Chavez. Observaciones actualizadas: Resolución notificada correctamente.",
        ),
      ],
    );
    const item = result.find((candidate) => candidate.id === "chk_res_6");

    assert.equal(item?.completado, true);
    assert.equal(item?.registradoPor, "Jimena Chavez");
    assert.equal(item?.observaciones, "Resolución notificada correctamente.");
  });

  it("una rectificación corrige el texto sin mover la fecha del hito", () => {
    const result = reconcileChecklistFromBitacora(
      [],
      [
        entry(
          "b1",
          "2026-11-17T12:00:00.000Z",
          "Registro de Hito: Informe Concluyente Emitido",
          "Registro. Responsable: Héctor Luengo. Observaciones: Sin observaciones.",
        ),
        entry(
          "b2",
          "2026-11-19T12:00:00.000Z",
          "Rectificación de Hito: Informe Concluyente Emitido",
          "Se rectificó el registro del hito. Responsable: Héctor Luengo. Observaciones actualizadas: Se deja constancia del envío.",
        ),
      ],
    );
    const item = result.find((candidate) => candidate.id === "chk_res_6");

    assert.equal(item?.observaciones, "Se deja constancia del envío.");
    assert.equal(item?.fechaCompletado, "2026-11-17");
  });

  it("mantiene todos los hitos base aunque Supabase tenga solo una parte", () => {
    const result = reconcileChecklistFromBitacora(
      [
        {
          id: "chk_rec_1",
          label: "Recepción de Denuncia",
          descripcion: "Persistido",
          completado: true,
          requeridoPor: "Circular 482",
        },
      ],
      [],
    );

    assert.ok(result.length > 1);
    assert.equal(
      result.find((candidate) => candidate.id === "chk_rec_1")?.completado,
      true,
    );
    assert.ok(result.some((candidate) => candidate.id === "chk_rec_2"));
  });

  it("no convierte los hitos base de mediación en obligatorios para una causa sin mediación", () => {
    const result = reconcileChecklistFromBitacora(
      [],
      [
        entry(
          "b1",
          "2026-08-10T12:00:00.000Z",
          "Registro de Hito: En Proceso de Indagación",
          "Registro. Responsable: Jimena Chavez. Observaciones: Indagación iniciada.",
        ),
        entry(
          "b2",
          "2026-08-10T13:00:00.000Z",
          "Registro de Hito: Recopilación de Evidencias en Curso",
          "Registro. Responsable: Jimena Chavez. Observaciones: Evidencias recopiladas.",
        ),
      ],
    );
    const progress = getPhaseProgress(result, "Investigación");

    assert.ok(result.some((candidate) => candidate.id === "chk_inv_6"));
    assert.equal(progress.completed, 1);
    assert.equal(progress.total, 3);
    // Los alias legacy también completan los nuevos labels canónicos.
    assert.equal(
      result.find((candidate) => candidate.id === "chk_inv_1")?.label,
      "Inicio de Indagación",
    );
    assert.equal(
      result.find((candidate) => candidate.id === "chk_inv_2")?.label,
      "Recopilación de Evidencias",
    );
  });

  it("reconoce una causa legacy con registros históricos de mediación", () => {
    const mediationEntry: BitacoraEntry = {
      ...entry(
        "b-mediacion",
        "2026-08-10T14:00:00.000Z",
        "Acuerdos de mediación",
        "Se registra una sesión restaurativa con compromisos.",
      ),
      tipo: "Mediación",
    };
    const result = reconcileChecklistFromBitacora([], [mediationEntry]);
    const legacy = causa(result, [mediationEntry]);

    assert.equal(isMediationActive(legacy), true);
    assert.equal(getPhaseProgress(legacy, "Investigación").total, 3);
  });

  it("acredita chk_imp_6 con la entrada manual de plazo vencido", () => {
    const result = reconcileChecklistFromBitacora(
      [],
      [
        entry(
          "b-plazo",
          "2026-12-01T12:00:00.000Z",
          "Plazo Vencido sin Reconsideración o Apelación",
          "Se registra el vencimiento del plazo sin presentación de solicitud.",
        ),
      ],
      2,
    );
    const item = result.find((candidate) => candidate.id === "chk_imp_6");
    const appealResolved = result.find(
      (candidate) => candidate.id === "chk_imp_4",
    );

    assert.equal(item?.completado, true);
    assert.equal(item?.fechaCompletado, "2026-12-01");
    assert.equal(
      item?.observaciones,
      "Se registra el vencimiento del plazo sin presentación de solicitud.",
    );
    assert.equal(appealResolved?.completado, true);
    assert.equal(appealResolved?.fechaCompletado, "2026-12-01");
    assert.equal(getPhaseProgress(result, "Apelación").total, 3);
    assert.equal(getPhaseProgress(result, "Apelación").completed, 2);
  });

  it("completa el seguimiento del hermano con el hito colectivo compartido", () => {
    const result = reconcileChecklistFromBitacora(
      [],
      [
        {
          ...entry(
            "b-grupo",
            "2026-10-03T17:34:26.301Z",
            "Registro de Hito: Medida o Plan de Acompañamiento Iniciado",
            "Registro. Responsable: Javiera Klapp. Observaciones: En proceso de agenda.",
          ),
          compartidoGrupal: true,
          causaOrigenId: "DC-2026-019",
        },
      ],
    );
    const item = result.find((candidate) => candidate.id === "chk_seg_1");

    assert.equal(item?.completado, true);
    assert.equal(item?.fechaCompletado, "2026-10-03");
    assert.equal(getPhaseProgress(result, "Seguimiento").completed >= 1, true);
  });

  it("completa chk_rec_3 con la notificación emitida (DC-2026-040)", () => {
    const result = reconcileChecklistFromBitacora(
      [],
      [
        entry(
          "b-notif",
          "2026-10-01T10:56:05.758Z",
          "Notificación de Inicio de Indagación emitida",
          "Se emitió la Notificación de Inicio de Indagación (2026-10-01) para informar formalmente al estudiante.",
        ),
      ],
    );
    const item = result.find((candidate) => candidate.id === "chk_rec_3");

    assert.equal(item?.completado, true);
    assert.equal(item?.fechaCompletado, "2026-10-01");
  });

  it("completa el cierre con el hito colectivo de causa cerrada", () => {
    const result = reconcileChecklistFromBitacora(
      [],
      [
        entry(
          "b-cierre",
          "2026-10-03T04:09:26.301Z",
          "Registro de Hito: Causa Cerrada",
          "Registro. Responsable: Javiera Klapp. Observaciones: Cierre grupal.",
        ),
      ],
    );

    assert.equal(
      result.find((candidate) => candidate.id === "chk_seg_4")?.completado,
      true,
    );
    assert.equal(
      result.find((candidate) => candidate.id === "chk_seg_3")?.completado,
      true,
    );
    assert.equal(getPhaseProgress(result, "Seguimiento").completed, 1);
  });
});
