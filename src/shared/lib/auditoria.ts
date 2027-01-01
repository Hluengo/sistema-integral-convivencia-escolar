/** @license SPDX-License-Identifier: Apache-2.0 */

import type { Causa, EstadoCausa, ExpedienteEvent } from "./types";
import type {
  HechoRow,
  HechoEvidenciaRow,
} from "../api/services/hechos.service";
import {
  canCloseCase,
  canCloseInvestigation,
  canNotifyDecision,
  type ProceduralContext,
} from "./domain/proceduralTransitions";
import { auditChecklistEvidence } from "./actuacionEvidence";

export type GarantiaEstado =
  | "documentada"
  | "pendiente"
  | "registrada_sin_respaldo"
  | "requiere_revision"
  | "no_aplica"
  | "bloqueante";

export interface GarantiaCheck {
  id: string;
  label: string;
  estado: GarantiaEstado;
  detalle: string;
  bloqueante: boolean;
}

export interface AuditoriaResult {
  checks: GarantiaCheck[];
  documentadas: number;
  total: number;
  bloqueantes: number;
  puedeCerrar: boolean;
  advertencias: string[];
}

function hasChecklist(
  causa: Causa,
  idPrefix: string,
  completado = true,
): boolean {
  return causa.checklistDebidoProceso.some(
    (c) => c.id.startsWith(idPrefix) && (completado ? c.completado : true),
  );
}

function hasChecklistEvidence(causa: Causa, idPrefix: string): boolean {
  return causa.checklistDebidoProceso.some(
    (item) =>
      item.id.startsWith(idPrefix) &&
      item.completado &&
      Boolean(item.documentoUrl || item.documentoNombre || item.observaciones),
  );
}

function hasBitacoraTipo(causa: Causa, tipo: string): boolean {
  return causa.bitacora.some((b) => b.tipo === (tipo as never));
}

function hasDescargos(causa: Causa): boolean {
  return causa.bitacora.some((b) => /descargo/i.test(b.titulo + b.descripcion));
}

function hasEntrevista(causa: Causa): boolean {
  return (
    hasBitacoraTipo(causa, "Entrevista") ||
    causa.bitacora.some((entry) => /entrevista/i.test(entry.titulo))
  );
}

export function auditarExpediente(
  causa: Causa,
  hechos: HechoRow[],
  vinculos: HechoEvidenciaRow[],
  persisted: Pick<ProceduralContext, "reconsideraciones" | "seguimientos"> & {
    actuaciones?: ExpedienteEvent[];
  } = {},
): AuditoriaResult {
  const checks: GarantiaCheck[] = [];
  const proceduralContext: ProceduralContext = {
    hechos,
    vinculos,
    ...persisted,
  };
  const investigationTransition = canCloseInvestigation(
    causa,
    proceduralContext,
  );
  const decisionTransition = canNotifyDecision(causa);
  const closureTransition = canCloseCase(causa, proceduralContext);

  // 1. Comunicación de hechos: hecho registrado o recepción formal de denuncia.
  const recepcionDenuncia = hasChecklist(causa, "chk_rec_1");
  const c1 = recepcionDenuncia;
  const c1HasEvidence = hasChecklistEvidence(causa, "chk_rec_1");
  checks.push({
    id: "comunicacion",
    label: "Comunicación de hechos",
    estado: c1
      ? c1HasEvidence
        ? "documentada"
        : "registrada_sin_respaldo"
      : "bloqueante",
    detalle: c1
      ? c1HasEvidence
        ? "Recepción de denuncia registrada con respaldo disponible"
        : "Hito de recepción marcado; no se encontró respaldo"
      : "Sin hechos ni recepción de denuncia",
    bloqueante: !c1,
  });

  // 2. Notificación a apoderado
  const c2 = hasBitacoraTipo(causa, "Notificación");
  checks.push({
    id: "notificacion_apoderado",
    label: "Notificación a apoderado",
    estado: c2 ? "documentada" : "pendiente",
    detalle: c2
      ? "Notificación registrada en bitácora; revisar su constancia"
      : "No se identifica constancia de notificación; el correo de contacto no acredita un envío",
    bloqueante: false,
  });

  // 3. Derecho a ser oído: entrevista o descargos del estudiante/apoderado
  // (Ley 21.809: ser oídos, presentar descargos y pedir reconsideración).
  const conEntrevista = hasEntrevista(causa);
  const conDescargos = hasDescargos(causa);
  const c3 = conEntrevista || conDescargos;
  checks.push({
    id: "ser_oido",
    label: "Derecho a ser oído",
    estado: c3 ? "documentada" : "pendiente",
    detalle: c3
      ? conEntrevista && conDescargos
        ? "Entrevista y descargos registrados"
        : conEntrevista
          ? "Entrevista registrada"
          : "Descargos registrados"
      : "Sin entrevista ni descargos",
    bloqueante: false,
  });

  // 4. Descargos recibidos — bitácora Otro con descargo o evidencia
  const c4 = conDescargos;
  checks.push({
    id: "descargos",
    label: "Descargos recibidos",
    estado: c4 ? "documentada" : "pendiente",
    detalle: c4 ? "Descargos en bitácora" : "Sin descargos registrados",
    bloqueante: false,
  });

  // 5. Evidencias incorporadas
  const evidenciasCount =
    vinculos.length || causa.bitacora.filter((b) => b.documentoAdjunto).length;
  const c5 = evidenciasCount > 0;
  const evidenciaSinRespaldo = auditChecklistEvidence({
    completed: hasChecklist(causa, "chk_inv_2"),
    hasAttachment: evidenciasCount > 0,
    hasTextRecord: causa.bitacora.some((entry) => entry.tipo === "Evidencia"),
  });
  checks.push({
    id: "evidencias",
    label: "Evidencias incorporadas",
    estado: c5
      ? "documentada"
      : evidenciaSinRespaldo.state === "registrada_sin_respaldo"
        ? "registrada_sin_respaldo"
        : "pendiente",
    detalle: c5
      ? `${evidenciasCount} evidencia(s) registradas; su pertinencia requiere revisión`
      : evidenciaSinRespaldo.state === "registrada_sin_respaldo"
        ? "Hito marcado, pero no se encontró respaldo adjunto ni registro de evidencia"
        : "Sin evidencia identificada; revisar según el procedimiento aplicable",
    bloqueante: !c5 && hechos.some((h) => h.estado === "acreditado"),
  });

  const resguardoRegistrado =
    (causa.medidasProteccionVictima?.length ?? 0) > 0 ||
    (causa.medidasProteccionDenunciado?.length ?? 0) > 0 ||
    persisted.actuaciones?.some(
      (event) => event.event_type === "resguardo" && event.status === "vigente",
    ) ||
    causa.bitacora.some((entry) => /resguardo|protección/i.test(entry.titulo));
  checks.push({
    id: "resguardo",
    label: "Evaluación de medidas de resguardo",
    estado: resguardoRegistrado ? "requiere_revision" : "pendiente",
    detalle: resguardoRegistrado
      ? "Hay antecedentes de resguardo; revisar decisión, oportunidad y respaldo"
      : "No se identifica evaluación independiente; revisar si corresponde al caso",
    bloqueante: false,
  });

  // 6. Análisis de hechos acreditados
  const acreditados = hechos.filter((h) => h.estado === "acreditado");
  const c6 = acreditados.length > 0;
  // Hechos investigados y no acreditados no se convierten en una infracción.
  const estadoAcreditadoPendiente =
    hechos.length > 0 && acreditados.length === 0;
  checks.push({
    id: "analisis_hechos",
    label: "Análisis de hechos acreditados",
    estado: estadoAcreditadoPendiente
      ? "requiere_revision"
      : c6
        ? "requiere_revision"
        : "no_aplica",
    detalle:
      acreditados.length > 0
        ? `${acreditados.length} acreditado(s)`
        : "Sin hechos acreditados",
    bloqueante: estadoAcreditadoPendiente,
  });

  // 7. Aplicación del RICE
  const conRice = acreditados.filter((h) => Boolean(h.rice_articulo));
  const c7ok =
    acreditados.length === 0 ? true : conRice.length === acreditados.length;
  checks.push({
    id: "rice",
    label: "Aplicación del RICE",
    estado:
      acreditados.length === 0
        ? "no_aplica"
        : c7ok
          ? "requiere_revision"
          : "bloqueante",
    detalle: c7ok
      ? "RICE en todos los acreditados"
      : `${acreditados.length - conRice.length} sin artículo RICE`,
    bloqueante: !c7ok,
  });

  // 8. Proporcionalidad
  const conProporcionalidad = acreditados.filter(
    (h) => (h.agravantes?.length ?? 0) > 0 || (h.atenuantes?.length ?? 0) > 0,
  );
  const c8ok =
    acreditados.length === 0
      ? true
      : conProporcionalidad.length === acreditados.length;
  checks.push({
    id: "proporcionalidad",
    label: "Proporcionalidad",
    estado:
      acreditados.length === 0
        ? "no_aplica"
        : c8ok
          ? "requiere_revision"
          : "pendiente",
    detalle: c8ok
      ? "Agravantes/atenuantes registrados"
      : "Falta análisis de proporcionalidad",
    bloqueante: false,
  });

  // 9. Decisión fundada por hecho — medida + fundamento en acreditados
  const acreditadosConParticipacion = acreditados.filter(
    (h) => h.participacion_acreditada,
  );
  const conDecision = acreditados.filter(
    (h) =>
      h.participacion_acreditada &&
      Boolean(h.medida_seleccionada?.trim()) &&
      Boolean(h.decision_fundada.trim()),
  );
  const conDecisionOk =
    acreditadosConParticipacion.length === 0
      ? true
      : conDecision.length === acreditadosConParticipacion.length;
  checks.push({
    id: "decision_fundada",
    label: "Decisión fundada por hecho",
    estado:
      acreditadosConParticipacion.length === 0
        ? "no_aplica"
        : conDecisionOk
          ? "requiere_revision"
          : "pendiente",
    detalle: conDecisionOk
      ? "Medida y fundamento registrados"
      : "Falta medida o fundamento en hechos con participación",
    bloqueante: false,
  });

  // 10. Resolución fundada — checklist Resolución completado
  const c9 =
    hasChecklistEvidence(causa, "chk_res_") ||
    causa.estadoActual === ("Resolución Ejecutoriada" as EstadoCausa);
  // más preciso: al menos un chk_res completado
  checks.push({
    id: "resolucion",
    label: "Resolución fundada",
    estado: c9
      ? "requiere_revision"
      : hasChecklist(causa, "chk_res_")
        ? "registrada_sin_respaldo"
        : "pendiente",
    detalle: c9
      ? "Resolución y antecedente registrados; revisar motivación y contenido"
      : hasChecklist(causa, "chk_res_")
        ? "Hito de resolución marcado, pero no se encontró respaldo"
        : "Sin resolución registrada",
    bloqueante: false,
  });

  // 11. Notificación de decisión
  const c10 = hasBitacoraTipo(causa, "Resolución");
  checks.push({
    id: "notificacion_decision",
    label: "Notificación de decisión",
    estado: c10 ? "documentada" : "pendiente",
    detalle: c10 ? "Notificada" : "Pendiente",
    bloqueante: false,
  });

  // 12. Reconsideración/apelación
  const enApelacion = [
    "En Plazo de Apelación",
    "Apelación Recepcionada",
    "Apelación en Revisión por Rectoría",
    "Apelación Resuelta",
  ].includes(causa.estadoActual as string);
  const plazoVencido =
    hasChecklistEvidence(causa, "chk_imp_6") ||
    persisted.actuaciones?.some(
      (event) =>
        event.event_type === "reconsideracion" &&
        event.status === "vigente" &&
        event.metadata.result === "plazo_vencido_sin_recurso",
    );
  const recursoResuelto = (persisted.reconsideraciones ?? []).some(
    (record) =>
      (record.estado === "acogida" || record.estado === "rechazada") &&
      Boolean(record.resueltaAt && record.resolucion.trim()),
  );
  const recursoPresentado = (persisted.reconsideraciones ?? []).some(
    (record) => record.estado !== "vencida",
  );
  const c11 = !enApelacion || plazoVencido || recursoResuelto;
  checks.push({
    id: "apelacion",
    label: "Reconsideración/apelación",
    estado: enApelacion
      ? c11
        ? "requiere_revision"
        : "pendiente"
      : "no_aplica",
    detalle: enApelacion
      ? plazoVencido
        ? "Plazo vencido sin presentación de recurso (no equivale a recurso resuelto)"
        : recursoResuelto
          ? "Recurso presentado y con resolución registrada"
          : recursoPresentado
            ? "Recurso presentado; resolución pendiente o estado por revisar"
            : "Sin registro"
      : "No aplica",
    bloqueante: false,
  });

  const transitionBlockers = Array.from(
    new Set([
      ...investigationTransition.blockers,
      ...decisionTransition.blockers,
      ...closureTransition.blockers,
    ]),
  );
  checks.push({
    id: "ruta_procedimental",
    label: "Ruta procedimental",
    estado:
      transitionBlockers.length === 0 ? "requiere_revision" : "bloqueante",
    detalle:
      transitionBlockers.length === 0
        ? "Transiciones internas habilitadas; esto no es una conclusión jurídica"
        : transitionBlockers.join(" "),
    bloqueante: transitionBlockers.length > 0,
  });

  const documentadas = checks.filter((c) => c.estado === "documentada").length;
  const bloqueantes = checks.filter((c) => c.bloqueante).length;
  const puedeCerrar = bloqueantes === 0;

  const advertencias: string[] = [];
  if (bloqueantes > 0)
    advertencias.push(
      "Hay requisitos internos pendientes o bloqueantes; se requiere revisión profesional.",
    );
  const sinEvidencia = checks.find(
    (c) => c.id === "evidencias" && c.bloqueante,
  );
  if (sinEvidencia)
    advertencias.push("Existen hechos acreditados sin evidencia vinculada.");
  const sinRice = checks.find((c) => c.id === "rice" && c.bloqueante);
  if (sinRice) advertencias.push("Falta artículo RICE en hechos acreditados.");
  const sinAnalisis = checks.find(
    (c) => c.id === "analisis_hechos" && c.bloqueante,
  );
  if (sinAnalisis)
    advertencias.push("Hechos aún sin calificar — acreditar o descartar.");

  return {
    checks,
    documentadas,
    total: checks.length,
    bloqueantes,
    puedeCerrar,
    advertencias,
  };
}
