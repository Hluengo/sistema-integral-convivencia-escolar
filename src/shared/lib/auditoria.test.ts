/** @license SPDX-License-Identifier: Apache-2.0 */

import assert from "node:assert/strict";
import test from "node:test";
import { EstadoCausa, type Causa } from "./types";
import { auditarExpediente } from "./auditoria";

function causaConRecepcion(): Causa {
  return {
    id: "DC-2026-001",
    estudianteNombre: "Estudiante",
    estudianteCurso: "8° Básico A",
    nnaProtectedName: "E.",
    runEstudiante: "23.456.789-K",
    fechaApertura: "2026-09-17",
    estadoActual: EstadoCausa.DENUNCIA_RECEPCIONADA,
    tipoInfraccion: "Grave",
    responsable: "Inspectoría",
    comprometeAulaSegura: false,
    fechaUltimaActualizacion: "2026-09-17",
    observaciones: "",
    bitacora: [],
    checklistDebidoProceso: [
      {
        id: "chk_rec_1",
        label: "Recepción de Denuncia",
        descripcion: "",
        completado: true,
        requeridoPor: "Circular 482",
      },
    ],
  };
}

test("auditoría no trata un check sin respaldo como prueba de recepción", () => {
  const audit = auditarExpediente(causaConRecepcion(), [], []);
  const check = audit.checks.find((item) => item.id === "comunicacion");

  assert.equal(check?.estado, "registrada_sin_respaldo");
  assert.match(check?.detalle ?? "", /respaldo/i);
});

test("auditoría no considera un hito de entrevista suficiente para acreditar que fue realizada", () => {
  const causa = causaConRecepcion();
  causa.checklistDebidoProceso.push({
    id: "chk_res_4",
    label: "Entrevista Disciplinaria Realizada",
    descripcion: "",
    completado: true,
    requeridoPor: "Ambas",
  });

  const audit = auditarExpediente(causa, [], []);
  const check = audit.checks.find((item) => item.id === "ser_oido");

  assert.equal(check?.estado, "pendiente");
  assert.equal(check?.detalle, "Sin entrevista ni descargos");
});

test("auditoría reconoce descargos del estudiante como derecho a ser oído", () => {
  const causa = causaConRecepcion();
  causa.bitacora.push({
    id: "b_desc_1",
    fecha: "2026-09-18T10:00:00.000Z",
    tipo: "Otro",
    titulo: "Descargos del estudiante",
    descripcion: "El estudiante presenta sus descargos por escrito.",
    participantes: ["Estudiante"],
  });

  const audit = auditarExpediente(causa, [], []);
  const serOido = audit.checks.find((item) => item.id === "ser_oido");
  const descargos = audit.checks.find((item) => item.id === "descargos");

  assert.equal(serOido?.estado, "documentada");
  assert.equal(serOido?.detalle, "Descargos registrados");
  assert.equal(descargos?.estado, "documentada");
});

test("evidencias registradas no hacen aparecer como realizada una medida de resguardo", () => {
  const causa = causaConRecepcion();
  causa.bitacora.push({
    id: "evidence-1",
    fecha: "2026-09-18T10:00:00.000Z",
    tipo: "Evidencia",
    titulo: "Antecedente recibido",
    descripcion: "Se incorpora un documento.",
    participantes: ["Inspectoría"],
    documentoAdjunto: "DC-2026-001/documento.pdf",
  });

  const audit = auditarExpediente(causa, [], []);
  const evidence = audit.checks.find((item) => item.id === "evidencias");
  const resguardo = audit.checks.find((item) => item.id === "resguardo");

  assert.equal(evidence?.estado, "documentada");
  assert.equal(resguardo?.estado, "pendiente");
});

test("la actuación de resguardo se lee separada de la recopilación de evidencia", () => {
  const causa = causaConRecepcion();
  const audit = auditarExpediente(causa, [], [], {
    actuaciones: [
      {
        id: "resguardo-1",
        tenant_id: "tenant-1",
        causa_id: causa.id,
        incidente_id: null,
        occurred_at: "2026-09-18T10:00:00.000Z",
        recorded_at: "2026-09-18T10:01:00.000Z",
        recorded_by: "staff-1",
        event_type: "resguardo",
        title: "Evaluación de resguardo",
        description:
          "Medida evaluada y no adoptada; se registró justificación.",
        milestone_id: null,
        hecho_id: null,
        source_table: null,
        source_id: null,
        participants: ["Convivencia"],
        status: "vigente",
        previous_event_id: null,
        correction_reason: null,
        metadata: { result: "medida_no_adoptada" },
      },
    ],
  });
  const resguardo = audit.checks.find((item) => item.id === "resguardo");
  assert.equal(resguardo?.estado, "requiere_revision");
  assert.match(resguardo?.detalle ?? "", /antecedentes de resguardo/i);
});

test("plazo vencido sin recurso se distingue de un recurso presentado y resuelto", () => {
  const causa = causaConRecepcion();
  causa.estadoActual = "Apelación Resuelta" as Causa["estadoActual"];
  causa.checklistDebidoProceso.push({
    id: "chk_imp_6",
    label: "Plazo vencido",
    descripcion: "",
    completado: true,
    observaciones: "Se dejó constancia de vencimiento sin presentación.",
    requeridoPor: "Reglamento Interno",
  });

  const audit = auditarExpediente(causa, [], []);
  const appeal = audit.checks.find((item) => item.id === "apelacion");

  assert.equal(appeal?.estado, "requiere_revision");
  assert.match(appeal?.detalle ?? "", /sin presentación de recurso/i);
  assert.doesNotMatch(appeal?.detalle ?? "", /^Recurso presentado/);
});

test("un recurso con resolución registrada no se confunde con el vencimiento", () => {
  const causa = causaConRecepcion();
  causa.estadoActual = "Apelación Resuelta" as Causa["estadoActual"];
  const audit = auditarExpediente(causa, [], [], {
    reconsideraciones: [
      {
        id: "rec-1",
        tipo: "reconsideracion",
        estado: "rechazada",
        solicitadaAt: "2026-09-18T10:00:00.000Z",
        resueltaAt: "2026-09-19T10:00:00.000Z",
        solicitadaPor: "Apoderado",
        solicitud: "Solicita reconsiderar.",
        resolucion: "Se rechaza fundadamente.",
        documentoNombre: "resolucion-recurso.pdf",
      },
    ],
  });
  const appeal = audit.checks.find((item) => item.id === "apelacion");

  assert.equal(appeal?.estado, "requiere_revision");
  assert.match(appeal?.detalle ?? "", /recurso presentado y con resolución/i);
  assert.doesNotMatch(appeal?.detalle ?? "", /plazo vencido sin presentación/i);
});
