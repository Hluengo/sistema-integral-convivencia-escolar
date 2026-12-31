/** @license SPDX-License-Identifier: Apache-2.0 */

import { maskName, maskRut } from "../../../shared/lib/anotacionesUtils";
import { getFaseForEstado } from "../../../shared/lib/data";
import {
  EstadoCausa,
  type Causa,
  type ChecklistItem,
  type TipoInfraccion,
} from "../../../shared/lib/types";
import type { Annotation } from "../../../shared/lib/types";

export const INTEGRAL_REPORT_TITLE = "Informe Integral de Convivencia Escolar";

export const ANNOTATION_TYPES: Annotation["type"][] = [
  "Positiva",
  "Negativa",
  "Información",
];

export const ANNOTATION_SEVERITIES: TipoInfraccion[] = [
  "Leve",
  "Grave",
  "Muy Grave",
  "Gravísima",
];

export interface IntegralReportInstitution {
  officialName: string;
  rut?: string | null;
  address?: string | null;
  commune?: string | null;
  region?: string | null;
  directorName?: string | null;
  logoUrl?: string | null;
}

export interface IntegralReportStudent {
  id: string;
  fullName: string;
  rut: string;
  courseId: string;
  courseName: string;
  guardianName?: string | null;
}

export interface IntegralReportAnnotation {
  id: string;
  studentId: string;
  studentName: string;
  courseName: string;
  /** Fecha y hora ISO del registro original. */
  date: string;
  type: Annotation["type"];
  severity: TipoInfraccion;
  description: string;
  registeredBy: string;
}

export interface IntegralReportFilters {
  studentId?: string;
  courseId?: string;
  courseName?: string;
  fromDate?: string;
  toDate?: string;
}

export interface BuildIntegralReportInput {
  filters: IntegralReportFilters;
  generatedAt: Date;
  institution?: IntegralReportInstitution | null;
  students: IntegralReportStudent[];
  annotations: IntegralReportAnnotation[];
  causas: Causa[];
  observations?: string;
  privacyMode?: boolean;
}

export type IntegralReportMilestoneCategory =
  "Entrevista" | "Acuerdo" | "Medida" | "Derivación" | "Resolución" | "Otro";

export interface IntegralReportCauseMilestone {
  date: string | null;
  category: IntegralReportMilestoneCategory;
  title: string;
  description: string;
  participants: string[];
  responsible: string | null;
}

export interface IntegralReportCause {
  id: string;
  studentName: string;
  courseName: string;
  tipoInfraccion: TipoInfraccion;
  status: EstadoCausa;
  openedAt: string;
  responsible: string;
  measures: string[];
  completedMilestones: number;
  totalMilestones: number;
  milestones: IntegralReportCauseMilestone[];
  pendingMilestones: string[];
}

export interface IntegralReportModel {
  title: string;
  generatedAt: string;
  period: { fromDate: string; toDate: string; label: string };
  scope: {
    kind: "student" | "course" | "all";
    label: string;
    fileSlug: string;
  };
  institution: IntegralReportInstitution;
  students: IntegralReportStudent[];
  kpis: {
    annotations: {
      total: number;
      byType: Record<Annotation["type"], number>;
      bySeverity: Record<TipoInfraccion, number>;
    };
    causes: {
      total: number;
      open: number;
      inFollowUp: number;
      closed: number;
    };
  };
  annotations: IntegralReportAnnotation[];
  causes: IntegralReportCause[];
  observations: string;
  privacyMode: boolean;
}

const CLOSED_STATES = new Set<EstadoCausa>([
  EstadoCausa.CAUSA_CERRADA,
  EstadoCausa.SEGUIMIENTO_FINALIZADO,
  EstadoCausa.RESOLUCION_EJECUTORIADA,
]);

const FOLLOW_UP_STATES = new Set<EstadoCausa>([
  EstadoCausa.MEDIDA_EJECUCION,
  EstadoCausa.PROCESO_SEGUIMIENTO,
]);

/** Convierte una fecha ISO o YYYY-MM-DD a su día calendario en Chile. */
export function toIntegralDateKey(value?: string | null): string {
  if (!value) return "";
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? `${value}T12:00:00.000Z`
    : value;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-CA", { timeZone: "America/Santiago" });
}

/** Formatea una fecha para el documento, sin corrimientos de día. */
export function formatIntegralDate(value?: string | null): string {
  if (!value) return "—";
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? `${value}T12:00:00.000Z`
    : value;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("es-CL", {
    timeZone: "America/Santiago",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatPeriodLabel(fromDate?: string, toDate?: string): string {
  if (!fromDate && !toDate) return "Registro completo (sin filtro de fechas)";
  if (fromDate && toDate) {
    return `Desde ${formatIntegralDate(fromDate)} hasta ${formatIntegralDate(toDate)}`;
  }
  if (fromDate) return `Desde ${formatIntegralDate(fromDate)} en adelante`;
  return `Hasta ${formatIntegralDate(toDate)}`;
}

function normalizeName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function normalizeRut(value: string): string {
  return value.replace(/[.\s]/g, "").toUpperCase();
}

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);
}

function withinPeriod(
  keys: string[],
  fromDate?: string,
  toDate?: string,
): boolean {
  if (!fromDate && !toDate) return true;
  return keys.some(
    (key) =>
      Boolean(key) &&
      (!fromDate || key >= fromDate) &&
      (!toDate || key <= toDate),
  );
}

function causeActivityKeys(causa: Causa): string[] {
  const keys = [toIntegralDateKey(causa.fechaApertura)];
  for (const entry of causa.bitacora) {
    keys.push(toIntegralDateKey(entry.fecha));
  }
  for (const item of causa.checklistDebidoProceso) {
    if (item.fechaCompletado) {
      keys.push(toIntegralDateKey(item.fechaCompletado));
    }
  }
  return keys.filter(Boolean);
}

function isChecklistItemDone(item: ChecklistItem): boolean {
  return item.completado || item.estado === "cumplido";
}

function isChecklistItemApplicable(item: ChecklistItem): boolean {
  return item.aplicabilidad !== "no_aplica" && item.estado !== "no_aplica";
}

function classifyMilestone(
  title: string,
  fallback: IntegralReportMilestoneCategory,
): IntegralReportMilestoneCategory {
  const text = title.toLowerCase();
  if (text.includes("derivaci")) return "Derivación";
  if (text.includes("entrevista")) return "Entrevista";
  if (text.includes("acuerdo") || text.includes("mediaci")) return "Acuerdo";
  if (
    text.includes("medida") ||
    text.includes("formativa") ||
    text.includes("disciplin") ||
    text.includes("reparator")
  ) {
    return "Medida";
  }
  if (text.includes("resoluci") || text.includes("informe")) {
    return "Resolución";
  }
  return fallback;
}

function buildMilestones(
  causa: Causa,
  maskParticipant: (value: string) => string,
  fromDate?: string,
  toDate?: string,
): IntegralReportCauseMilestone[] {
  const milestones: IntegralReportCauseMilestone[] = [];

  for (const entry of causa.bitacora) {
    // Los hitos del checklist ya describen el avance formal; evitar duplicarlos
    // con el registro automático de bitácora.
    if (/^(Registro|Rectificación) de Hito:/i.test(entry.titulo)) continue;
    if (!withinPeriod([toIntegralDateKey(entry.fecha)], fromDate, toDate)) {
      continue;
    }
    milestones.push({
      date: entry.fecha,
      category: classifyMilestone(
        `${entry.titulo} ${entry.descripcion}`,
        entry.tipo === "Entrevista"
          ? "Entrevista"
          : entry.tipo === "Mediación"
            ? "Acuerdo"
            : entry.tipo === "Resolución"
              ? "Resolución"
              : "Otro",
      ),
      title: entry.titulo,
      description: entry.descripcion,
      participants: entry.participantes.map(maskParticipant),
      responsible: null,
    });
  }

  for (const item of causa.checklistDebidoProceso) {
    if (!isChecklistItemDone(item)) continue;
    const date = item.fechaCompletado;
    if (!withinPeriod([toIntegralDateKey(date)], fromDate, toDate)) continue;
    milestones.push({
      date: date ?? null,
      category: classifyMilestone(item.label, "Otro"),
      title: item.label,
      description: item.observaciones || item.resultado || "",
      participants: [],
      responsible: item.registradoPor ?? null,
    });
  }

  return milestones.sort((left, right) => {
    const leftKey = toIntegralDateKey(left.date);
    const rightKey = toIntegralDateKey(right.date);
    if (leftKey === rightKey) return left.title.localeCompare(right.title);
    if (!leftKey) return 1;
    if (!rightKey) return -1;
    return leftKey.localeCompare(rightKey);
  });
}

function buildMeasures(causa: Causa): string[] {
  const explicit = (causa.medidasEjecutadas ?? []).filter(Boolean);
  const fromChecklist = causa.checklistDebidoProceso
    .filter(
      (item) =>
        isChecklistItemDone(item) &&
        /medida|formativa|disciplin|reparator/i.test(item.label),
    )
    .map((item) => item.label);
  return [...new Set([...explicit, ...fromChecklist])];
}

function buildPendingMilestones(causa: Causa): string[] {
  return causa.checklistDebidoProceso
    .filter(
      (item) => isChecklistItemApplicable(item) && !isChecklistItemDone(item),
    )
    .map((item) => item.label);
}

export function buildIntegralReportModel(
  input: BuildIntegralReportInput,
): IntegralReportModel {
  const {
    filters,
    generatedAt,
    institution: rawInstitution,
    students: rawStudents,
    annotations: rawAnnotations,
    causas: rawCausas,
    observations = "",
    privacyMode = false,
  } = input;

  const institution: IntegralReportInstitution = {
    officialName:
      rawInstitution?.officialName?.trim() || "Establecimiento educacional",
    rut: rawInstitution?.rut ?? null,
    address: rawInstitution?.address ?? null,
    commune: rawInstitution?.commune ?? null,
    region: rawInstitution?.region ?? null,
    directorName: rawInstitution?.directorName ?? null,
    logoUrl: rawInstitution?.logoUrl ?? null,
  };

  const scopedStudents = rawStudents.filter((student) => {
    if (filters.studentId) return student.id === filters.studentId;
    if (filters.courseId) return student.courseId === filters.courseId;
    if (filters.courseName) return student.courseName === filters.courseName;
    return true;
  });

  const courseName =
    filters.courseName ||
    (filters.courseId ? (scopedStudents[0]?.courseName ?? "") : "");

  const visibleStudents = scopedStudents.map((student) => ({
    ...student,
    fullName: maskName(student.fullName, privacyMode),
    rut: maskRut(student.rut, privacyMode),
    guardianName: student.guardianName
      ? maskName(student.guardianName, privacyMode)
      : student.guardianName,
  }));

  const studentById = new Map(
    scopedStudents.map((student) => [student.id, student]),
  );
  const studentIds = new Set(studentById.keys());
  const studentRuts = new Set(
    scopedStudents.map((student) => normalizeRut(student.rut)),
  );
  const studentNames = new Set(
    scopedStudents.map((student) => normalizeName(student.fullName)),
  );

  const annotationMatchesScope = (
    annotation: IntegralReportAnnotation,
  ): boolean => {
    if (filters.studentId) return annotation.studentId === filters.studentId;
    if (filters.courseId) {
      return studentIds.has(annotation.studentId);
    }
    if (filters.courseName) {
      return annotation.courseName === filters.courseName;
    }
    return true;
  };

  const annotations = rawAnnotations
    .filter((annotation) => annotationMatchesScope(annotation))
    .filter((annotation) =>
      withinPeriod(
        [toIntegralDateKey(annotation.date)],
        filters.fromDate,
        filters.toDate,
      ),
    )
    .map((annotation) => {
      const student = studentById.get(annotation.studentId);
      return {
        ...annotation,
        studentName: maskName(
          student?.fullName ?? annotation.studentName,
          privacyMode,
        ),
        courseName: student?.courseName ?? annotation.courseName,
      };
    })
    .sort((left, right) => left.date.localeCompare(right.date));

  const causeMatchesScope = (causa: Causa): boolean => {
    if (filters.studentId) {
      if (causa.studentId) return causa.studentId === filters.studentId;
      return (
        studentRuts.has(normalizeRut(causa.runEstudiante)) ||
        studentNames.has(normalizeName(causa.estudianteNombre))
      );
    }
    if (filters.courseId || filters.courseName) {
      return Boolean(courseName) && causa.estudianteCurso === courseName;
    }
    return true;
  };

  const maskParticipant = (value: string): string => {
    const isVisibleStudent = scopedStudents.some(
      (student) => normalizeName(student.fullName) === normalizeName(value),
    );
    return isVisibleStudent ? maskName(value, privacyMode) : value;
  };

  const causes: IntegralReportCause[] = rawCausas
    .filter(causeMatchesScope)
    .filter((causa) =>
      withinPeriod(causeActivityKeys(causa), filters.fromDate, filters.toDate),
    )
    .map((causa) => {
      const checklist = causa.checklistDebidoProceso;
      const totalMilestones = checklist.filter(
        isChecklistItemApplicable,
      ).length;
      const completedMilestones = checklist.filter(
        (item) => isChecklistItemApplicable(item) && isChecklistItemDone(item),
      ).length;
      const student = causa.studentId
        ? studentById.get(causa.studentId)
        : scopedStudents.find(
            (candidate) =>
              normalizeRut(candidate.rut) ===
                normalizeRut(causa.runEstudiante) ||
              normalizeName(candidate.fullName) ===
                normalizeName(causa.estudianteNombre),
          );
      return {
        id: causa.id,
        studentName: maskName(
          student?.fullName ?? causa.estudianteNombre,
          privacyMode,
        ),
        courseName: causa.estudianteCurso,
        tipoInfraccion: causa.tipoInfraccion,
        status: causa.estadoActual,
        openedAt: causa.fechaApertura,
        responsible: causa.responsable,
        measures: buildMeasures(causa),
        completedMilestones,
        totalMilestones,
        milestones: buildMilestones(
          causa,
          maskParticipant,
          filters.fromDate,
          filters.toDate,
        ),
        pendingMilestones: buildPendingMilestones(causa),
      };
    })
    .sort((left, right) => {
      const leftKey = toIntegralDateKey(left.openedAt);
      const rightKey = toIntegralDateKey(right.openedAt);
      return leftKey.localeCompare(rightKey);
    });

  const byType = Object.fromEntries(
    ANNOTATION_TYPES.map((type) => [type, 0]),
  ) as Record<Annotation["type"], number>;
  const bySeverity = Object.fromEntries(
    ANNOTATION_SEVERITIES.map((severity) => [severity, 0]),
  ) as Record<TipoInfraccion, number>;
  for (const annotation of annotations) {
    byType[annotation.type] += 1;
    if (annotation.type === "Negativa") {
      bySeverity[annotation.severity] += 1;
    }
  }

  const causesKpi = { total: causes.length, open: 0, inFollowUp: 0, closed: 0 };
  for (const causa of causes) {
    if (CLOSED_STATES.has(causa.status)) causesKpi.closed += 1;
    else if (FOLLOW_UP_STATES.has(causa.status)) causesKpi.inFollowUp += 1;
    else if (getFaseForEstado(causa.status) === "Seguimiento") {
      causesKpi.inFollowUp += 1;
    } else causesKpi.open += 1;
  }

  const scopeKind: "student" | "course" | "all" = filters.studentId
    ? "student"
    : filters.courseId || filters.courseName
      ? "course"
      : "all";
  const scopeLabel =
    scopeKind === "student"
      ? `Estudiante: ${visibleStudents[0]?.fullName ?? "Sin identificar"}${
          visibleStudents[0]?.courseName
            ? ` — ${visibleStudents[0].courseName}`
            : ""
        }`
      : scopeKind === "course"
        ? `Curso: ${courseName || "Sin identificar"}`
        : "Establecimiento: todos los registros";
  const fileSlug =
    scopeKind === "student"
      ? slugify(
          `${visibleStudents[0]?.fullName ?? filters.studentId ?? "estudiante"} ${shownCourse(
            visibleStudents,
            courseName,
          )}`,
        ) || "estudiante"
      : scopeKind === "course"
        ? slugify(courseName || filters.courseId || "curso") || "curso"
        : "establecimiento";

  return {
    title: INTEGRAL_REPORT_TITLE,
    generatedAt: generatedAt.toISOString(),
    period: {
      fromDate: filters.fromDate ?? "",
      toDate: filters.toDate ?? "",
      label: formatPeriodLabel(filters.fromDate, filters.toDate),
    },
    scope: { kind: scopeKind, label: scopeLabel, fileSlug },
    institution,
    students: visibleStudents,
    kpis: {
      annotations: { total: annotations.length, byType, bySeverity },
      causes: causesKpi,
    },
    annotations,
    causes,
    observations: observations.trim(),
    privacyMode,
  };
}

function shownCourse(
  students: IntegralReportStudent[],
  fallback: string,
): string {
  return students[0]?.courseName || fallback;
}
