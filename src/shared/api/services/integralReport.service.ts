/** @license SPDX-License-Identifier: Apache-2.0 */

import { supabase } from "../lib/supabase";
import type { Causa, TipoInfraccion } from "../../lib/types";
import { withSupabaseReadRetry } from "../lib/supabaseRetry";
import { fetchCausaDetails } from "./causas.service";
import {
  fetchInstitutionDocumentSettings,
  fetchInstitutionSettings,
} from "./institution.service";

/**
 * Datos de origen del Informe Integral de Convivencia Escolar.
 *
 * Este servicio solo lee y normaliza; el armado del documento (KPIs, secciones
 * y redacción) vive en `features/reports/integral/integralReportModel.ts`.
 */

/** Tope de anotaciones por consulta: PostgREST trunca en silencio pasadas 1000 filas. */
export const INTEGRAL_REPORT_MAX_ANNOTATIONS = 1000;

/** Tope de expedientes con detalle completo (checklist + bitácora) por informe. */
export const INTEGRAL_REPORT_MAX_CAUSAS = 30;

/** Lotes paralelos al hidratar expedientes (evita ráfagas contra PostgREST). */
const CAUSA_DETAIL_CONCURRENCY = 5;

export interface IntegralReportQuery {
  studentId?: string;
  courseId?: string;
  fromDate?: string;
  toDate?: string;
}

export interface IntegralReportHeader {
  officialName: string;
  rut?: string | null;
  address?: string | null;
  commune?: string | null;
  region?: string | null;
  directorName?: string | null;
  logoUrl?: string | null;
}

export interface IntegralReportStudentRow {
  id: string;
  fullName: string;
  rut: string;
  courseId: string;
  courseName: string;
  guardianName?: string | null;
}

export interface IntegralReportAnnotationRow {
  id: string;
  studentId: string;
  studentName: string;
  courseName: string;
  date: string;
  type: "Positiva" | "Negativa" | "Información";
  severity: TipoInfraccion;
  description: string;
  registeredBy: string;
}

export interface IntegralReportData {
  institution: IntegralReportHeader | null;
  students: IntegralReportStudentRow[];
  annotations: IntegralReportAnnotationRow[];
  causas: Causa[];
  /** Indica si se alcanzó el tope de expedientes con detalle. */
  causasTruncated: boolean;
}

const SEVERITIES: TipoInfraccion[] = [
  "Leve",
  "Grave",
  "Muy Grave",
  "Gravísima",
];

function normalizeSeverity(value: string | null): TipoInfraccion {
  return SEVERITIES.includes(value as TipoInfraccion)
    ? (value as TipoInfraccion)
    : "Leve";
}

function normalizeAnnotationType(
  value: string | null,
): IntegralReportAnnotationRow["type"] {
  if (value === "Positiva") return "Positiva";
  if (value === "Información") return "Información";
  return "Negativa";
}

/**
 * Cabecera institucional. La ruta de administración entrega dirección y
 * dirección del establecimiento, pero exige rol admin; si el usuario no lo es
 * se usa la ruta de documentos (disponible para todo miembro) para no romper
 * la generación del informe.
 */
export async function fetchIntegralReportHeader(): Promise<IntegralReportHeader | null> {
  try {
    const settings = await fetchInstitutionSettings();
    return {
      officialName: settings.official_name,
      rut: settings.institution_rut,
      address: settings.address,
      commune: settings.commune,
      region: settings.region,
      directorName: settings.director_name,
      logoUrl: settings.logo_url,
    };
  } catch {
    try {
      const settings = await fetchInstitutionDocumentSettings();
      return {
        officialName: settings.official_name,
        logoUrl: settings.logo_url,
      };
    } catch (error) {
      console.error("No se pudo cargar la cabecera institucional:", error);
      return null;
    }
  }
}

interface StudentRow {
  id: string;
  full_name: string;
  rut: string | null;
  course_id: string | null;
  apoderado_nombre: string | null;
  courses: { name: string | null } | { name: string | null }[] | null;
}

function resolveCourseName(courses: StudentRow["courses"]): string {
  if (!courses) return "";
  const row = Array.isArray(courses) ? courses[0] : courses;
  return row?.name ?? "";
}

export async function fetchIntegralReportStudents(
  query: IntegralReportQuery,
): Promise<IntegralReportStudentRow[]> {
  let request = supabase
    .from("students")
    .select("id,full_name,rut,course_id,apoderado_nombre,courses(name)")
    .order("full_name", { ascending: true })
    .limit(500);

  if (query.studentId) request = request.eq("id", query.studentId);
  else if (query.courseId) request = request.eq("course_id", query.courseId);

  const { data, error } = await withSupabaseReadRetry(() => request);
  if (error || !data) {
    console.error("Error fetching integral report students:", error);
    throw new Error("No se pudo cargar el listado de estudiantes del informe.");
  }

  return (data as unknown as StudentRow[]).map((row) => ({
    id: row.id,
    fullName: row.full_name,
    rut: row.rut ?? "",
    courseId: row.course_id ?? "",
    courseName: resolveCourseName(row.courses),
    guardianName: row.apoderado_nombre ?? null,
  }));
}

interface RecordRow {
  id: string;
  student_id: string | null;
  date_time: string;
  observation: string;
  type: string | null;
  severity: string | null;
  registered_by: string | null;
}

export async function fetchIntegralReportAnnotations(
  query: IntegralReportQuery,
  students: IntegralReportStudentRow[],
): Promise<IntegralReportAnnotationRow[]> {
  let request = supabase
    .from("inspectorate_records")
    .select("id,student_id,date_time,observation,type,severity,registered_by")
    .order("date_time", { ascending: false })
    .limit(INTEGRAL_REPORT_MAX_ANNOTATIONS);

  if (query.studentId) {
    request = request.eq("student_id", query.studentId);
  } else if (query.courseId) {
    if (students.length === 0) return [];
    request = request.in(
      "student_id",
      students.map((student) => student.id),
    );
  }

  const { data, error } = await withSupabaseReadRetry(() => request);
  if (error || !data) {
    console.error("Error fetching integral report annotations:", error);
    throw new Error("No se pudo cargar las anotaciones del informe.");
  }

  const byId = new Map(students.map((student) => [student.id, student]));
  return (data as RecordRow[])
    .filter((row) => Boolean(row.student_id))
    .map((row) => {
      const student = byId.get(row.student_id ?? "");
      return {
        id: row.id,
        studentId: row.student_id ?? "",
        studentName: student?.fullName ?? "Estudiante sin identificar",
        courseName: student?.courseName ?? "",
        date: row.date_time,
        type: normalizeAnnotationType(row.type),
        severity: normalizeSeverity(row.severity),
        description: row.observation,
        registeredBy: row.registered_by ?? "",
      };
    });
}

interface CausaStubRow {
  id: string;
}

/**
 * Hidrata los expedientes del alcance con checklist y bitácora completos.
 * El filtro fino por estudiante/curso/fechas lo aplica el modelo del informe;
 * aquí solo se acota la consulta para no traer todo el colegio.
 */
export async function fetchIntegralReportCausas(
  query: IntegralReportQuery,
  students: IntegralReportStudentRow[],
): Promise<{ causas: Causa[]; truncated: boolean }> {
  let request = supabase
    .from("causas")
    .select("id")
    .order("fecha_apertura", { ascending: false })
    .limit(INTEGRAL_REPORT_MAX_CAUSAS + 1);

  if (query.studentId) {
    const rut = students[0]?.rut?.trim();
    const filters = [`student_id.eq.${query.studentId}`];
    if (rut) filters.push(`run_estudiante.eq.${rut}`);
    request = request.or(filters.join(","));
  } else if (query.courseId) {
    const courseName = students[0]?.courseName;
    if (!courseName) return { causas: [], truncated: false };
    request = request.eq("estudiante_curso", courseName);
  }

  const { data, error } = await withSupabaseReadRetry(() => request);
  if (error || !data) {
    console.error("Error fetching integral report causas:", error);
    throw new Error("No se pudo cargar los expedientes del informe.");
  }

  const ids = (data as CausaStubRow[])
    .map((row) => row.id)
    .slice(0, INTEGRAL_REPORT_MAX_CAUSAS);
  const truncated =
    (data as CausaStubRow[]).length > INTEGRAL_REPORT_MAX_CAUSAS;

  const causas: Causa[] = [];
  for (let index = 0; index < ids.length; index += CAUSA_DETAIL_CONCURRENCY) {
    const chunk = ids.slice(index, index + CAUSA_DETAIL_CONCURRENCY);
    const details = await Promise.all(
      chunk.map((id) =>
        fetchCausaDetails(id).catch((causeError: unknown) => {
          console.error(`No se pudo cargar el expediente ${id}:`, causeError);
          return null;
        }),
      ),
    );
    for (const causa of details) {
      if (causa) causas.push(causa);
    }
  }

  return { causas, truncated };
}

export async function fetchIntegralReportData(
  query: IntegralReportQuery,
): Promise<IntegralReportData> {
  const [institution, students] = await Promise.all([
    fetchIntegralReportHeader(),
    fetchIntegralReportStudents(query),
  ]);
  const [annotations, causasResult] = await Promise.all([
    fetchIntegralReportAnnotations(query, students),
    fetchIntegralReportCausas(query, students),
  ]);

  return {
    institution,
    students,
    annotations,
    causas: causasResult.causas,
    causasTruncated: causasResult.truncated,
  };
}
