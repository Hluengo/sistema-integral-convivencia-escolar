/** @license SPDX-License-Identifier: Apache-2.0 */

import { useMemo } from "react";
import { type Causa, EstadoCausa } from "@/shared/lib/types";
import { getFaseForEstado } from "@/shared/lib/data";
import {
  verificarPlazoInvestigacion,
  verificarPlazoInformeConcluyente,
  verificarPlazoSuspension,
  verificarPlazoNotificacionSuperintendencia,
  getMaxPlazoInvestigacionDias,
  MAX_PLAZO_INVESTIGACION_DIAS,
  MAX_PLAZO_SUSPENSION_DIAS,
  MAX_PLAZO_NOTIFICACION_SUPERINTENDENCIA_DIAS,
} from "@/shared/lib/legalCompliance";

/**
 * Lógica pura de detección de brechas de debido proceso (ley y reglamento aplicables).
 * Separada del hook para poder testearla sin infraestructura de rendering.
 */
function legalAlert(message: string): string {
  return `ALERTA LEGAL: ${message.replace(/^ALERTA:\s*/i, "")}`;
}

export function computeBreaches(causa: Causa, today?: string): string[] {
  const result: string[] = [];
  const hasAcompanamiento = causa.checklistDebidoProceso.find(
    (c) => c.id === "chk_seg_1",
  )?.completado;

  const casePhase = getFaseForEstado(causa.estadoActual);
  const isInInvestigacionOrBeyond =
    casePhase === "Investigación" ||
    casePhase === "Resolución" ||
    casePhase === "Apelación" ||
    casePhase === "Seguimiento";

  if (
    (causa.tipoInfraccion === "Grave" ||
      causa.tipoInfraccion === "Muy Grave" ||
      causa.tipoInfraccion === "Gravísima") &&
    isInInvestigacionOrBeyond
  ) {
    result.push(
      `Revisión de resguardo: Verifique y registre la evaluación de medidas de protección y sus respaldos para el expediente clasificado como falta ${causa.tipoInfraccion}. La recopilación de evidencias no acredita por sí sola una medida de resguardo.`,
    );
  }

  if (
    (causa.tipoInfraccion === "Muy Grave" ||
      causa.tipoInfraccion === "Gravísima") &&
    !hasAcompanamiento &&
    causa.estadoActual === EstadoCausa.PROCESO_SEGUIMIENTO
  ) {
    result.push(
      "Alerta Socioemocional: En estado de Seguimiento para faltas de alta complejidad, se requiere establecer el 'Plan de Acompañamiento' (chk_seg_1) y compromisos formatorios.",
    );
  }

  if (
    causa.comprometeAulaSegura &&
    causa.estadoActual === EstadoCausa.MEDIACION_EN_DESARROLLO
  ) {
    result.push(
      "Revisión procedimental: Verifique la procedencia de la mediación y las medidas de protección según los hechos, la normativa y el Reglamento Interno aplicables.",
    );
  }

  const plazoInvestigacion = verificarPlazoInvestigacion(causa, today);
  if (plazoInvestigacion.estado === "vencido") {
    const maxPlazoInvestigacionDias = getMaxPlazoInvestigacionDias(
      causa.tipoInfraccion,
      causa.comprometeAulaSegura,
    );
    const unidadPlazo =
      maxPlazoInvestigacionDias === MAX_PLAZO_INVESTIGACION_DIAS
        ? "corridos"
        : "hábiles";
    result.push(
      `REVISIÓN DE PLAZO: ${plazoInvestigacion.mensaje}. Referencia configurada: ${maxPlazoInvestigacionDias} días ${unidadPlazo}; confirme el procedimiento aplicable, el hito de inicio y el fundamento antes de calificarlo como incumplimiento (Ley 21.809, Art. 16E, letra g; aplicabilidad pendiente de verificación para el caso).`,
    );
  } else if (plazoInvestigacion.estado === "alerta") {
    result.push(legalAlert(plazoInvestigacion.mensaje));
  }

  const plazoInformeConcluyente = verificarPlazoInformeConcluyente(causa);
  if (plazoInformeConcluyente.estado === "vencido") {
    result.push(
      `REVISIÓN DE PLAZO: ${plazoInformeConcluyente.mensaje}. Confirme que corresponde el procedimiento de alta complejidad y su fecha de inicio antes de calificarlo como incumplimiento.`,
    );
  } else if (plazoInformeConcluyente.estado === "alerta") {
    result.push(legalAlert(plazoInformeConcluyente.mensaje));
  }

  const plazoSuspension = verificarPlazoSuspension(causa);
  if (plazoSuspension.estado === "vencido") {
    result.push(
      `INCUMPLIMIENTO LEGAL: ${plazoSuspension.mensaje}. Máximo permitido: ${MAX_PLAZO_SUSPENSION_DIAS} días hábiles (Ley 21809, Art. 16E, letra j).`,
    );
  } else if (plazoSuspension.estado === "alerta") {
    result.push(legalAlert(plazoSuspension.mensaje));
  }

  const plazoNotificacion = verificarPlazoNotificacionSuperintendencia(causa);
  if (plazoNotificacion.estado === "vencido") {
    result.push(
      `INCUMPLIMIENTO LEGAL: ${plazoNotificacion.mensaje}. Plazo: ${MAX_PLAZO_NOTIFICACION_SUPERINTENDENCIA_DIAS} días hábiles (Ley 21809, Art. 16E).`,
    );
  } else if (plazoNotificacion.estado === "alerta") {
    result.push(legalAlert(plazoNotificacion.mensaje));
  }

  if (causa.esDenunciaConfidencial && !causa.identidadReservada) {
    result.push(
      "ALERTA LEGAL: La denuncia está marcada como confidencial pero no se ha reservado la identidad del denunciante (Ley 21809, Art. 16E, letra e).",
    );
  }

  if (causa.fechaInicioSuspension && !causa.monitoreoPedagogico) {
    result.push(
      "ALERTA LEGAL: La suspensión requiere monitoreo pedagógico obligatorio (Ley 21809, Art. 16E, letra j).",
    );
  }

  // Derecho a apelación: la resolución ejecutoriada presupone que se informó el
  // derecho a recurrir (chk_imp_1 = vigencia del plazo de reconsideración).
  const hasApelacionInformada = causa.checklistDebidoProceso.find(
    (c) => c.id === "chk_imp_1",
  )?.completado;
  if (
    (causa.estadoActual === EstadoCausa.RESOLUCION_EJECUTORIADA ||
      causa.estadoActual === EstadoCausa.CAUSA_CERRADA) &&
    !hasApelacionInformada
  ) {
    result.push(
      "ALERTA LEGAL: El expediente alcanzó resolución ejecutoriada sin registrar que se informó al apoderado su derecho a solicitar reconsideración o apelación (chk_imp_1).",
    );
  }

  // Recordatorio de revisión de apoyos, sin presumir una infracción legal.
  const medidas = causa.medidasEjecutadas ?? [];
  const hasMedidaDisciplinaria = medidas.some((m) =>
    /amonestaci|suspensi|expulsi|derivaci|compromiso/i.test(m),
  );
  const hasMedidaFormativa = medidas.some((m) =>
    /pedag|format|acompa|apoyo|taller|orientaci/i.test(m),
  );
  if (
    hasMedidaDisciplinaria &&
    !hasMedidaFormativa &&
    (causa.estadoActual === EstadoCausa.MEDIDA_EJECUCION ||
      causa.estadoActual === EstadoCausa.PROCESO_SEGUIMIENTO ||
      causa.estadoActual === EstadoCausa.CAUSA_CERRADA)
  ) {
    result.push(
      "Revisión de apoyos: Se registraron medidas disciplinarias sin identificar medidas formativas. Verifique los apoyos pertinentes y sus respaldos de acuerdo con el caso y el Reglamento Interno.",
    );
  }

  return result;
}

export function useBreaches(causa: Causa): string[] {
  return useMemo(() => computeBreaches(causa), [causa]);
}
