/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { supabase } from "../lib/supabase";
import {
  parseAnnotationStageRows,
  type AnnotationStageCounts,
} from "../../lib/domain/annotationStageCounts";
import type {
  StudentAnnotationRankingItem,
  TeacherAnnotationRankingItem,
} from "../../lib/domain/annotationRankings";
import type {
  Annotation,
  AnotacionStudent,
  DocumentAnalysis,
  TipoInfraccion,
} from "../../lib/types";
import { mapInspectorateToAnnotation } from "../../lib/mappers";
import type { InspectorateRecord } from "../../lib/mappers";
import { calculateDisciplinaryStatus } from "../../lib/domain/disciplinaryStatus";
import { withSupabaseReadRetry } from "../lib/supabaseRetry";
import { getAcademicYear } from "../../lib/academicYear";

const ANNOTATION_COLUMNS =
  "id,student_id,date_time,observation,severity,type,registered_by,created_at,created_by,pdf_file_path";
const ANNUAL_ANNOTATION_TREND_COLUMNS = "date_time,severity,type";
const DOCUMENT_ANALYSIS_COLUMNS =
  "id,student_id,file_name,negativas,positivas,informativas,analyzed_at,tenant_id,created_at,status";

interface AnnualAnnotationTrendRow {
  date_time: string;
  severity: TipoInfraccion;
  type: Annotation["type"];
}

export interface AnnualAnnotationTrendRecord {
  dateTime: string;
  severity: TipoInfraccion;
  type: Annotation["type"];
}

export interface UpdateAnnotationInput {
  id: string;
  text: string;
  date: string;
  severity: Annotation["severity"];
  type: Annotation["type"];
  registeredBy?: string;
}

export async function fetchAnnotations(
  studentId?: string,
): Promise<Annotation[]> {
  let query = supabase
    .from("inspectorate_records")
    .select(ANNOTATION_COLUMNS)
    .order("date_time", { ascending: false });

  if (studentId) {
    query = query.eq("student_id", studentId);
  }

  const { data, error } = await query;

  if (error) {
    console.error("Error fetching annotations:", error);
    return [];
  }
  return ((data || []) as unknown as InspectorateRecord[]).map(
    mapInspectorateToAnnotation,
  );
}

export async function fetchDocumentAnalyses(
  studentId: string,
): Promise<DocumentAnalysis[]> {
  const { data, error } = await withSupabaseReadRetry(() =>
    supabase
      .from("document_analyses")
      .select(DOCUMENT_ANALYSIS_COLUMNS)
      .eq("student_id", studentId)
      .order("analyzed_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false, nullsFirst: false })
      .order("id", { ascending: false }),
  );

  if (error) {
    throw new Error(
      `No se pudo cargar el historial de análisis PDF: ${error.message ?? "error desconocido"}`,
    );
  }
  return (data || []) as DocumentAnalysis[];
}

export async function updateAnnotation(
  input: UpdateAnnotationInput,
  tenantId: string | null,
): Promise<Annotation> {
  if (!tenantId) {
    throw new Error(
      "No se pudo identificar el establecimiento de la sesión actual.",
    );
  }

  const observation = input.text.trim();
  if (!observation) {
    throw new Error("La anotación no puede quedar vacía.");
  }
  const registeredBy = input.registeredBy?.trim() ?? "";
  if (input.registeredBy !== undefined && !registeredBy) {
    throw new Error("El responsable no puede quedar vacío.");
  }
  if (registeredBy.length > 120) {
    throw new Error("El responsable no puede superar los 120 caracteres.");
  }

  const { data, error } = await supabase
    .from("inspectorate_records")
    .update({
      observation,
      date_time: input.date,
      severity: input.severity,
      type: input.type,
      ...(input.registeredBy !== undefined
        ? { registered_by: registeredBy }
        : {}),
    })
    .eq("id", input.id)
    .eq("tenant_id", tenantId)
    .select(ANNOTATION_COLUMNS)
    .single();

  if (error) {
    throw new Error(`No se pudo actualizar la anotación: ${error.message}`);
  }

  return mapInspectorateToAnnotation(data as unknown as InspectorateRecord);
}

export async function fetchAnnualAnnotationTrends(
  schoolYear: number,
  tenantId: string | null,
): Promise<AnnualAnnotationTrendRecord[]> {
  if (!tenantId) {
    throw new Error(
      "No se pudo identificar el establecimiento de la sesión actual.",
    );
  }
  if (!Number.isInteger(schoolYear) || schoolYear < 2000) {
    throw new Error("El año escolar solicitado no es válido.");
  }

  // PERF-04: la RPC agregada devuelve celdas mensuales disjuntas (mar-dic) en
  // una sola query. Si la migración aún no está aplicada (RPC inexistente),
  // se degrada a la lectura previa de inspectorate_records.
  const { data: trendData, error: rpcError } = await withSupabaseReadRetry(() =>
    supabase.rpc("get_annual_annotation_trend", { p_year: schoolYear }),
  );
  const rows = trendData as Array<{
    month_key: number | string;
    total_count: number;
    negative_count: number;
    negative_high_count: number;
    positive_count: number;
    positive_high_count: number;
    other_count: number;
    other_high_count: number;
  }> | null;
  if (!rpcError && Array.isArray(rows) && rows.length > 0) {
    // Reconstruye registros sintéticos por celda mensual disjunta: el
    // dashboard suma por severidad/tipo, por lo que cada subgrupo (high y
    // no-high) se emite por separado sin duplicar el total.
    return rows.flatMap((row) => {
      // La RPC `get_annual_annotation_trend` devuelve month_key como texto
      // 'YYYY-MM' (formato real de la migración); por compatibilidad también
      // aceptamos un mes numérico. Derivamos año y mes desde la clave para
      // evitar fechas inválidas (bug que aplanaba las anotaciones del panel).
      const key = String(row.month_key);
      const dashIndex = key.indexOf("-");
      const isFullKey = dashIndex !== -1;
      const year = isFullKey ? Number(key.slice(0, dashIndex)) : schoolYear;
      const month = isFullKey ? Number(key.slice(dashIndex + 1)) : Number(key);
      const dateTime = `${year}-${String(month).padStart(2, "0")}-15T12:00:00.000Z`;
      const emit = (
        type: Annotation["type"],
        severity: TipoInfraccion,
        count: number,
      ): AnnualAnnotationTrendRecord[] =>
        Array.from({ length: Math.max(0, Number(count) || 0) }, () => ({
          dateTime,
          type,
          severity,
        }));
      return [
        ...emit("Negativa", "Muy Grave", row.negative_high_count),
        ...emit(
          "Negativa",
          "Grave",
          Number(row.negative_count) - Number(row.negative_high_count),
        ),
        ...emit("Positiva", "Muy Grave", row.positive_high_count),
        ...emit(
          "Positiva",
          "Grave",
          Number(row.positive_count) - Number(row.positive_high_count),
        ),
        ...emit("Información", "Muy Grave", row.other_high_count),
        ...emit(
          "Información",
          "Grave",
          Number(row.other_count) - Number(row.other_high_count),
        ),
      ];
    });
  }

  const rangeStart = `${schoolYear}-03-01T00:00:00.000Z`;
  const rangeEnd = `${schoolYear + 1}-01-01T00:00:00.000Z`;
  const { data, error } = await withSupabaseReadRetry(() =>
    supabase
      .from("inspectorate_records")
      .select(ANNUAL_ANNOTATION_TREND_COLUMNS)
      .eq("tenant_id", tenantId)
      .gte("date_time", rangeStart)
      .lt("date_time", rangeEnd)
      .order("date_time", { ascending: true }),
  );

  if (error) {
    console.error("Error fetching annual annotation trends:", error);
    throw new Error(
      `No se pudieron cargar las tendencias de anotaciones: ${error.message}`,
    );
  }

  return ((data ?? []) as AnnualAnnotationTrendRow[]).map((row) => ({
    dateTime: row.date_time,
    severity: row.severity,
    type: row.type,
  }));
}

interface RpcStudentSummary {
  id: string;
  full_name: string;
  course_id: string;
  rut: string;
  apoderado_nombre?: string | null;
  course_name: string;
  annotations_count: number;
  positive_annotations_count: number;
  informative_annotations_count?: number;
  last_annotation_date: string | null;
  disciplinary_status: string;
  ai_analysis: Record<string, number> | null;
}

function mapAnnotationSummaryRows(
  rows: RpcStudentSummary[],
): AnotacionStudent[] {
  return rows.map((row) => {
    const negativeCount = Number(row.annotations_count || 0);
    const positiveCount = Number(row.positive_annotations_count || 0);
    const informativeCount = Number(row.informative_annotations_count || 0);
    return {
      id: row.id,
      full_name: row.full_name,
      course_id: row.course_id,
      teacher_id: "",
      status: "Activo",
      annotations_count: negativeCount,
      positive_annotations_count: positiveCount,
      informative_annotations_count: informativeCount,
      last_annotation_date: row.last_annotation_date || undefined,
      disciplinary_status: calculateDisciplinaryStatus(negativeCount),
      rut: row.rut || "",
      apoderado_nombre: row.apoderado_nombre || null,
      course_name: row.course_name || "Sin curso",
      ai_analysis: row.ai_analysis
        ? {
            negativas: Number(row.ai_analysis.negativas) || 0,
            positivas: Number(row.ai_analysis.positivas) || 0,
            informativas: Number(row.ai_analysis.informativas) || 0,
          }
        : undefined,
    };
  });
}

export async function fetchStudentsWithAnnotationCounts(
  schoolYear = getAcademicYear(),
): Promise<AnotacionStudent[]> {
  const { data: rpcData, error: rpcError } = await withSupabaseReadRetry(() =>
    supabase.rpc("get_student_annotation_summary_for_year", {
      p_school_year: schoolYear,
    }),
  );

  if (rpcError || !rpcData) {
    const error =
      rpcError ??
      new Error("La RPC get_student_annotation_summary no devolvió datos.");
    console.error(
      "RPC get_student_annotation_summary no disponible:",
      error.message,
    );
    throw error;
  }

  return mapAnnotationSummaryRows(rpcData as RpcStudentSummary[]);
}

export interface AnnotationStudentsPage {
  students: AnotacionStudent[];
  totalCount: number;
}

/** Carga una página sin transferir el resumen completo del tenant. */
export async function fetchStudentsWithAnnotationCountsPage(
  limit = 100,
  offset = 0,
  schoolYear = getAcademicYear(),
): Promise<AnnotationStudentsPage> {
  const { data, error } = await withSupabaseReadRetry(() =>
    supabase.rpc("get_student_annotation_summary_page_for_year", {
      p_limit: limit,
      p_offset: offset,
      p_school_year: schoolYear,
    }),
  );

  if (error || !data) {
    throw (
      error ?? new Error("La RPC paginada de anotaciones no devolvió datos.")
    );
  }

  const rows = data as unknown as Array<
    RpcStudentSummary & { total_count: number | string }
  >;
  return {
    students: mapAnnotationSummaryRows(rows),
    totalCount: Number(rows[0]?.total_count ?? 0),
  };
}

/**
 * Lightweight RPC: returns the annotation stage counts for dashboard KPIs.
 * No usa fallback: los KPIs deben reflejar exclusivamente la fuente agregada
 * y tenant-scoped de PostgreSQL.
 */
export async function fetchAnnotationStageCounts(
  schoolYear = getAcademicYear(),
): Promise<AnnotationStageCounts> {
  const { data, error } = await supabase.rpc(
    "get_annotation_stage_counts_for_year",
    { p_school_year: schoolYear },
  );
  if (error || !data) {
    const rpcError =
      error ??
      new Error("La RPC get_annotation_stage_counts no devolvió datos.");
    console.error(
      "RPC get_annotation_stage_counts no disponible:",
      rpcError.message,
    );
    throw rpcError;
  }

  return parseAnnotationStageRows(
    data as Array<{
      stage: string;
      total_count: number | string;
      pending_count: number | string;
      processed_count: number | string;
    }>,
  );
}

/**
 * RPC: returns the top 5 teachers with the most negative annotations.
 * No usa fallback: una falla debe ser visible para no mezclar años o fuentes.
 */
export async function fetchTeacherAnnotationRanking(
  schoolYear = getAcademicYear(),
): Promise<TeacherAnnotationRankingItem[]> {
  try {
    const { data, error } = await supabase.rpc(
      "get_teacher_annotation_ranking_for_year",
      { p_school_year: schoolYear },
    );
    if (error || !data) throw error ?? new Error("No data returned from RPC");

    return (data as Array<Record<string, number | string>>).map((row) => ({
      teacher_name: String(row.teacher_name || "Sin profesor"),
      negative_count: Number(row.negative_count) || 0,
      positive_count: Number(row.positive_count) || 0,
      informative_count: Number(row.informative_count) || 0,
      total_count: Number(row.total_count) || 0,
    }));
  } catch (err) {
    const rpcError =
      err instanceof Error
        ? err
        : new Error("RPC de ranking docente no disponible.");
    console.error(
      "RPC get_teacher_annotation_ranking no disponible:",
      rpcError.message,
    );
    throw rpcError;
  }
}

/**
 * RPC: returns the top 5 students with the most negative annotations.
 * No usa fallback: una falla debe ser visible para no mezclar años o fuentes.
 */
export async function fetchStudentAnnotationRanking(
  schoolYear = getAcademicYear(),
): Promise<StudentAnnotationRankingItem[]> {
  try {
    const { data, error } = await supabase.rpc(
      "get_student_annotation_ranking_for_year",
      { p_school_year: schoolYear },
    );
    if (error || !data) throw error ?? new Error("No data returned from RPC");

    return (data as Array<Record<string, unknown>>).map((row) => ({
      student_id: String(row.student_id || ""),
      student_name: String(row.student_name || "Sin nombre"),
      course_name: String(row.course_name || "Sin curso"),
      negative_count: Number(row.negative_count) || 0,
    }));
  } catch (err) {
    const rpcError =
      err instanceof Error
        ? err
        : new Error("RPC de ranking estudiantil no disponible.");
    console.error(
      "RPC get_student_annotation_ranking no disponible:",
      rpcError.message,
    );
    throw rpcError;
  }
}
