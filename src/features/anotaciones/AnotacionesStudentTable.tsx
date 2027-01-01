/**
 * @license SPDX-License-Identifier: Apache-2.0
 */

import { memo, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileCheck2,
  GraduationCap,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  maskName,
  getSemaphoricStyle,
} from "../../shared/lib/anotacionesUtils";
import type { DisciplinaryStatus } from "../../shared/lib/types";
import {
  ANNOTATION_EXPORT_OPTIONS,
  downloadAnnotationsExcel,
  getStudentsForAnnotationExport,
  type AnnotationExportScope,
  type AnnotationExportStudent,
} from "./annotationsExcelExport";
import {
  getEffectiveDisciplinaryStage,
  type LetterType,
} from "../../shared/lib/domain/disciplinaryStage";
import {
  matchesAnnotationFilter,
  matchesCartaStatusFilter,
  matchesCourseFilter,
  compareCourseLabels,
  WITHOUT_COURSE_FILTER,
  ANNOTATION_FILTER_OPTIONS,
  getAnnotationEmptyMessage,
} from "./annotationStudentFilters";
import { formatChileDate } from "../../shared/lib/dateTime";
import { formatChileNumber } from "../../shared/lib/numberFormat";
import Drawer from "@/shared/ui/Drawer";
import Button from "@/shared/ui/Button";

/** @license SPDX-License-Identifier: Apache-2.0 */

interface StudentRowData extends AnnotationExportStudent {
  course_id: string;
  teacher_id: string;
  status: string;
  disciplinary_status: DisciplinaryStatus;
  ai_analysis?: { negativas: number; positivas: number; informativas: number };
}

const DISC_STATUS: Record<string, { text: string; bg: string }> = {
  Verde: { text: "Sin medida activa", bg: "bg-leve-100 text-leve-800" },
  Amarillo: {
    text: "Amonestación Escrita",
    bg: "bg-grave-100 text-grave-800",
  },
  Naranja: {
    text: "Carta de Compromiso Conductual",
    bg: "bg-muygrave-100 text-muygrave-800",
  },
  Rojo: {
    text: "Derivación a Convivencia Escolar",
    bg: "bg-gravisima-100 text-gravisima-800",
  },
};

const CARD_STATUS_BADGE: Record<string, { bg: string; textClass: string }> = {
  Vigente: { bg: "bg-leve-50", textClass: "text-leve-800" },
  Archivada: { bg: "bg-neutral-100", textClass: "text-neutral-700" },
  Procesada: { bg: "bg-brand-50", textClass: "text-brand-800" },
  Pendiente: { bg: "bg-grave-50", textClass: "text-grave-800" },
  Cumplida: { bg: "bg-brand-50", textClass: "text-brand-800" },
  Incumplida: { bg: "bg-gravisima-50", textClass: "text-gravisima-800" },
  Anulada: { bg: "bg-neutral-200", textClass: "text-neutral-700" },
};

const getDisciplinaryStatusLabel = (
  count: number,
  effectiveLetterType?: LetterType | null,
): { text: string; bg: string } => {
  const stage = getEffectiveDisciplinaryStage(count, effectiveLetterType);
  if (stage.key === "amonestacion") return DISC_STATUS.Amarillo;
  if (stage.key === "compromiso_conductual") return DISC_STATUS.Naranja;
  if (stage.key === "derivacion") return DISC_STATUS.Rojo;
  return DISC_STATUS.Verde;
};

interface AnotacionesStudentTableProps {
  students: StudentRowData[];
  privacyMode: boolean;
  onSelectStudent: (student: StudentRowData) => void;
  activeFilter: string;
  setActiveFilter: (filter: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  isLoading: boolean;
  cartaStatuses?: Record<string, string[]>;
  studentsError?: boolean;
  onRetry?: () => void;
  periodLabel?: string;
}

function getEffectiveNegCount(s: { annotations_count: number }): number {
  return Number(s.annotations_count) || 0;
}

function filterStudents(
  students: AnotacionesStudentTableProps["students"],
  activeFilter: string,
  searchQuery: string,
  selectedCourseId: string,
  selectedCartaStatus: string,
  cartaStatuses: Record<string, string[]>,
) {
  let filtered = students;

  filtered = filtered.filter((student) =>
    matchesAnnotationFilter(student, activeFilter),
  );
  filtered = filtered.filter((student) =>
    matchesCourseFilter(student, selectedCourseId),
  );
  filtered = filtered.filter((student) =>
    matchesCartaStatusFilter(
      { cartaStatuses: cartaStatuses[student.id] },
      selectedCartaStatus,
    ),
  );

  if (searchQuery.trim()) {
    const q = searchQuery.trim().toLowerCase();
    filtered = filtered.filter(
      (s) =>
        s.full_name.toLowerCase().includes(q) ||
        s.rut?.toLowerCase().includes(q) ||
        s.course_name?.toLowerCase().includes(q),
    );
  }

  return filtered;
}

export default memo(function AnotacionesStudentTable({
  students,
  privacyMode,
  onSelectStudent,
  activeFilter,
  setActiveFilter,
  searchQuery,
  setSearchQuery,
  isLoading,
  cartaStatuses = {},
  studentsError = false,
  onRetry,
  periodLabel,
}: AnotacionesStudentTableProps) {
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedCartaStatus, setSelectedCartaStatus] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [draftCourseId, setDraftCourseId] = useState("");
  const [draftCartaStatus, setDraftCartaStatus] = useState("");
  const [draftActiveFilter, setDraftActiveFilter] = useState(activeFilter);
  const courseOptions = useMemo(() => {
    const courses = new Map<string, string>();
    for (const student of students) {
      const value = student.course_id || WITHOUT_COURSE_FILTER;
      const label = student.course_name?.trim() || "Sin curso asignado";
      if (!courses.has(value)) courses.set(value, label);
    }
    return [...courses.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((left, right) => compareCourseLabels(left.label, right.label));
  }, [students]);
  const filteredStudents = filterStudents(
    students,
    activeFilter,
    searchQuery,
    selectedCourseId,
    selectedCartaStatus,
    cartaStatuses,
  );
  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
    selectedCourseId ||
    selectedCartaStatus ||
    activeFilter !== "todos",
  );
  const clearFilters = () => {
    setSearchQuery("");
    setSelectedCourseId("");
    setSelectedCartaStatus("");
    setActiveFilter("todos");
    setDraftCourseId("");
    setDraftCartaStatus("");
    setDraftActiveFilter("todos");
  };
  const activeFilterCount = [
    activeFilter !== "todos",
    Boolean(selectedCourseId),
    Boolean(selectedCartaStatus),
  ].filter(Boolean).length;
  const emptyMessage = studentsError
    ? ""
    : getAnnotationEmptyMessage({
        studentCount: students.length,
        filteredCount: filteredStudents.length,
        activeFilter,
        hasSearchOrCourseFilter: Boolean(
          searchQuery.trim() || selectedCourseId || selectedCartaStatus,
        ),
      });
  const openFilters = () => {
    setDraftCourseId(selectedCourseId);
    setDraftCartaStatus(selectedCartaStatus);
    setDraftActiveFilter(activeFilter);
    setFiltersOpen(true);
  };
  const applyMobileFilters = () => {
    setSelectedCourseId(draftCourseId);
    setSelectedCartaStatus(draftCartaStatus);
    setActiveFilter(draftActiveFilter);
    setFiltersOpen(false);
  };
  const exportMenuRef = useRef<HTMLDetailsElement>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const handleExport = async (scope: AnnotationExportScope) => {
    const selectedStudents = getStudentsForAnnotationExport(
      students,
      filteredStudents,
      scope,
    );
    if (selectedStudents.length === 0) {
      setExportError("No hay estudiantes para exportar con ese criterio.");
      return;
    }

    setIsExporting(true);
    setExportError(null);
    try {
      await downloadAnnotationsExcel({
        students: selectedStudents,
        cartaStatuses,
        privacyMode,
        scope,
      });
      exportMenuRef.current?.removeAttribute("open");
    } catch (error: unknown) {
      console.error("Error exportando anotaciones a Excel:", error);
      setExportError(
        "No se pudo generar el archivo Excel. Inténtalo nuevamente.",
      );
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <section
        aria-label="Filtros de anotaciones"
        className="card space-y-3 border-border-default p-3 sm:space-y-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          {!studentsError ? (
            <p
              className="text-[13px] font-medium text-neutral-700"
              role="status"
              aria-live="polite"
            >
              Mostrando {formatChileNumber(filteredStudents.length)} de{" "}
              {formatChileNumber(students.length)} estudiante
              {students.length !== 1 ? "s" : ""}
            </p>
          ) : null}
          {periodLabel ? (
            <span className="text-neutral-500 text-xs">{periodLabel}</span>
          ) : null}
        </div>
        <div className="hidden flex-col gap-3 sm:flex sm:flex-row sm:items-center sm:justify-between">
          <div className="relative sm:w-56">
            <GraduationCap
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-400"
              aria-hidden="true"
            />
            <select
              id="annotation-course-filter"
              value={selectedCourseId}
              onChange={(event) => setSelectedCourseId(event.target.value)}
              aria-label="Filtrar estudiantes por curso"
              className="min-h-11 w-full appearance-none rounded-lg border border-neutral-200 bg-neutral-50 py-2 pr-9 pl-10 font-medium text-neutral-800 text-sm transition-colors hover:border-neutral-300 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            >
              <option value="">Todos los cursos</option>
              {courseOptions.map((course) => (
                <option key={course.value} value={course.value}>
                  {course.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-neutral-400"
              aria-hidden="true"
            />
          </div>
          <div className="relative sm:w-52">
            <FileCheck2
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-400"
              aria-hidden="true"
            />
            <select
              id="annotation-carta-status-filter"
              value={selectedCartaStatus}
              onChange={(event) => setSelectedCartaStatus(event.target.value)}
              aria-label="Filtrar estudiantes por estado de carta"
              className="min-h-11 w-full appearance-none rounded-lg border border-neutral-200 bg-neutral-50 py-2 pr-9 pl-10 font-medium text-neutral-800 text-sm transition-colors hover:border-neutral-300 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            >
              <option value="">Todos los estados</option>
              <option value="Procesada">Procesada</option>
              <option value="Pendiente">Pendiente</option>
              <option value="Archivada">Archivada</option>
            </select>
            <ChevronDown
              className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-neutral-400"
              aria-hidden="true"
            />
          </div>
          <details ref={exportMenuRef} className="group relative shrink-0">
            <summary className="inline-flex min-h-11 w-full cursor-pointer list-none items-center justify-center gap-2 rounded-lg border border-leve-200 bg-leve-50 px-4 py-2 font-semibold text-neutral-800 text-sm transition-colors hover:bg-leve-100 focus:outline-none focus:ring-2 focus:ring-leve-500/30 sm:w-auto">
              <Download className="size-4" aria-hidden="true" />
              {isExporting ? "Generando Excel…" : "Exportar Excel"}
              <ChevronDown
                className="size-4 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="absolute right-0 z-30 mt-2 w-72 overflow-hidden rounded-xl border border-neutral-200 bg-white p-1.5 shadow-xl">
              {ANNOTATION_EXPORT_OPTIONS.map((option) => {
                const count = getStudentsForAnnotationExport(
                  students,
                  filteredStudents,
                  option.scope,
                ).length;
                return (
                  <button
                    key={option.scope}
                    type="button"
                    onClick={() => void handleExport(option.scope)}
                    disabled={isExporting || count === 0}
                    className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-neutral-700 text-sm transition-colors hover:bg-leve-50 hover:text-neutral-800 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <span className="flex items-center gap-2">
                      <FileSpreadsheet
                        className="size-4 shrink-0"
                        aria-hidden="true"
                      />
                      {option.label}
                    </span>
                    <span className="rounded-full bg-neutral-100 px-2 py-0.5 font-semibold text-neutral-600 text-xs">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </details>
        </div>

        <div className="hidden flex-wrap gap-1 rounded-xl bg-neutral-100 p-1 sm:inline-flex">
          {ANNOTATION_FILTER_OPTIONS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveFilter(tab.key)}
              aria-pressed={activeFilter === tab.key}
              className={`min-h-11 rounded-lg px-3.5 py-1.5 font-semibold text-sm transition-colors duration-150 ${
                activeFilter === tab.key
                  ? "bg-white text-neutral-900 shadow-sm"
                  : "text-neutral-600 hover:text-neutral-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-2 sm:hidden">
          <details className="relative">
            <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-lg border border-border-default bg-white px-3 text-[13px] font-semibold text-neutral-700 hover:bg-surface-hover">
              Exportar
              <ChevronDown className="size-4" aria-hidden="true" />
            </summary>
            <div className="absolute left-0 z-30 mt-1 w-64 rounded-lg border border-border-default bg-white p-1.5 shadow-lg">
              {ANNOTATION_EXPORT_OPTIONS.map((option) => {
                const count = getStudentsForAnnotationExport(
                  students,
                  filteredStudents,
                  option.scope,
                ).length;
                return (
                  <button
                    key={option.scope}
                    type="button"
                    onClick={() => void handleExport(option.scope)}
                    disabled={isExporting || count === 0}
                    className="flex min-h-10 w-full items-center justify-between gap-2 rounded-md px-2.5 text-left text-xs font-medium text-neutral-700 hover:bg-surface-hover disabled:opacity-50"
                  >
                    <span className="flex items-center gap-2">
                      <FileSpreadsheet className="size-4" aria-hidden="true" />
                      {option.label}
                    </span>
                    {formatChileNumber(count)}
                  </button>
                );
              })}
            </div>
          </details>
          <button
            type="button"
            onClick={openFilters}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border-default bg-white px-3 text-sm font-semibold text-neutral-700 hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" />
            Filtros
            {activeFilterCount > 0 ? (
              <span className="rounded-full bg-brand-100 px-1.5 py-0.5 text-xs text-brand-800">
                {activeFilterCount}
              </span>
            ) : null}
          </button>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="min-h-10 rounded-lg px-2 text-[13px] font-semibold text-brand-700 hover:bg-brand-50"
            >
              Limpiar filtros
            </button>
          ) : null}
        </div>
        {activeFilterCount > 0 ? (
          <div
            className="flex flex-wrap gap-1.5 sm:hidden"
            aria-label="Filtros aplicados"
          >
            {activeFilter !== "todos" ? (
              <button
                type="button"
                onClick={() => setActiveFilter("todos")}
                className="inline-flex min-h-8 items-center gap-1 rounded-full border border-brand-200 bg-brand-50 px-2.5 text-xs font-medium text-brand-800"
              >
                {
                  ANNOTATION_FILTER_OPTIONS.find(
                    (item) => item.key === activeFilter,
                  )?.label
                }
                <X className="size-3" aria-hidden="true" />
              </button>
            ) : null}
            {selectedCourseId ? (
              <button
                type="button"
                onClick={() => setSelectedCourseId("")}
                className="inline-flex min-h-8 items-center gap-1 rounded-full border border-border-default bg-surface-secondary px-2.5 text-xs font-medium text-neutral-700"
              >
                {courseOptions.find(({ value }) => value === selectedCourseId)
                  ?.label ?? "Curso"}
                <X className="size-3" aria-hidden="true" />
              </button>
            ) : null}
            {selectedCartaStatus ? (
              <button
                type="button"
                onClick={() => setSelectedCartaStatus("")}
                className="inline-flex min-h-8 items-center gap-1 rounded-full border border-border-default bg-surface-secondary px-2.5 text-xs font-medium text-neutral-700"
              >
                {selectedCartaStatus}
                <X className="size-3" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        ) : null}
      </section>

      <Drawer
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        title="Filtros de anotaciones"
        description="Ajusta los resultados del periodo consultado."
        size="sm"
        className="max-w-[calc(100vw-24px)]"
      >
        <div className="space-y-5">
          <fieldset className="space-y-2">
            <legend className="font-semibold text-neutral-800 text-sm">
              Tipo de seguimiento
            </legend>
            <div className="grid gap-1">
              {ANNOTATION_FILTER_OPTIONS.map((filter) => (
                <label
                  key={filter.key}
                  className="flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm hover:bg-surface-hover"
                >
                  <input
                    type="radio"
                    name="annotation-mobile-filter"
                    value={filter.key}
                    aria-label={filter.label}
                    checked={draftActiveFilter === filter.key}
                    onChange={() => setDraftActiveFilter(filter.key)}
                    className="accent-brand-700"
                  />
                  {filter.label}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block space-y-1.5 text-sm font-semibold text-neutral-800">
            Curso
            <select
              value={draftCourseId}
              onChange={(event) => setDraftCourseId(event.target.value)}
              className="min-h-11 w-full rounded-lg border border-border-default bg-white px-3 font-normal"
            >
              <option value="">Todos los cursos</option>
              {courseOptions.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5 text-sm font-semibold text-neutral-800">
            Estado de carta
            <select
              value={draftCartaStatus}
              onChange={(event) => setDraftCartaStatus(event.target.value)}
              className="min-h-11 w-full rounded-lg border border-border-default bg-white px-3 font-normal"
            >
              <option value="">Todos los estados</option>
              <option value="Procesada">Procesada</option>
              <option value="Pendiente">Pendiente</option>
              <option value="Archivada">Archivada</option>
            </select>
          </label>
          <div className="flex gap-2 border-t border-border-default pt-4">
            <Button
              variant="secondary"
              onClick={clearFilters}
              className="flex-1"
            >
              Limpiar
            </Button>
            <Button
              variant="ghost"
              onClick={() => setFiltersOpen(false)}
              className="flex-1"
            >
              Cancelar
            </Button>
            <Button onClick={applyMobileFilters} className="flex-1">
              Aplicar
            </Button>
          </div>
        </div>
      </Drawer>

      {exportError && (
        <p className="text-gravisima-600 text-sm" role="alert">
          {exportError}
        </p>
      )}
      {studentsError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-700"
        >
          <span>No fue posible cargar los estudiantes.</span>
          {onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className="min-h-9 rounded-md px-2 font-semibold underline underline-offset-2"
            >
              Reintentar
            </button>
          ) : null}
        </div>
      ) : null}

      {!studentsError ? (
        <div
          className="grid gap-2 sm:hidden"
          aria-label="Resultados de anotaciones"
        >
          {filteredStudents.length === 0 ? (
            <div className="rounded-xl border border-border-default bg-white px-4 py-5 text-center">
              <p className="text-neutral-600 text-sm">{emptyMessage}</p>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-2 min-h-10 rounded-lg px-3 font-semibold text-brand-700 hover:bg-brand-50"
                >
                  Limpiar filtros
                </button>
              ) : null}
            </div>
          ) : (
            filteredStudents.map((student, index) => {
              const negativeCount = getEffectiveNegCount(student);
              const stage = getEffectiveDisciplinaryStage(
                negativeCount,
                student.effective_letter_type,
              );
              const status = getDisciplinaryStatusLabel(
                negativeCount,
                student.effective_letter_type,
              );
              const label = privacyMode
                ? `Ver detalle de estudiante ${index + 1}`
                : `Ver detalle de ${student.full_name}`;
              return (
                <button
                  key={student.id}
                  type="button"
                  onClick={() => onSelectStudent(student)}
                  aria-label={label}
                  className="flex min-h-[76px] w-full items-center justify-between gap-3 rounded-xl border border-border-default bg-white px-3 py-2.5 text-left transition-colors hover:border-brand-200 hover:bg-surface-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-neutral-900 text-sm">
                      {maskName(student.full_name, privacyMode)}
                    </span>
                    <span className="mt-0.5 block truncate text-neutral-600 text-[13px]">
                      {student.course_name || "Sin curso"} ·{" "}
                      {formatChileNumber(
                        Number(student.positive_annotations_count) || 0,
                      )}{" "}
                      positivas · {formatChileNumber(negativeCount)} negativas
                    </span>
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${status.bg}`}
                  >
                    {stage.key === "none" ? "Sin medida" : status.text}
                  </span>
                </button>
              );
            })
          )}
        </div>
      ) : null}

      {/* Table */}
      {!studentsError ? (
        <div className="hidden overflow-hidden rounded-xl border border-neutral-200/60 bg-white shadow-sm sm:block">
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="border-b border-neutral-200/60 bg-neutral-50">
                <tr aria-label="Estado de carga de estudiantes">
                  <th
                    scope="col"
                    className="px-4 py-3 text-left font-semibold text-neutral-700 text-xs"
                  >
                    Estudiante
                  </th>

                  <th
                    scope="col"
                    className="hidden px-4 py-3 text-left font-semibold text-neutral-700 text-xs md:table-cell"
                  >
                    Curso
                  </th>

                  <th
                    scope="col"
                    className="px-4 py-3 text-center font-semibold text-neutral-700 text-xs"
                  >
                    Positivas
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-center font-semibold text-neutral-700 text-xs"
                  >
                    Negativas
                  </th>
                  <th
                    scope="col"
                    className="hidden px-4 py-3 text-left font-semibold text-neutral-700 text-xs lg:table-cell"
                  >
                    Último Registro
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-left font-semibold text-neutral-700 text-xs"
                  >
                    Estado
                  </th>
                  <th
                    scope="col"
                    className="hidden px-4 py-3 text-left font-semibold text-neutral-700 text-xs md:table-cell"
                  >
                    Estado de cartas
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {isLoading ? (
                  <tr aria-label="Estado de carga de estudiantes">
                    <td
                      colSpan={7}
                      className="px-4 py-12 text-center text-neutral-500 text-sm"
                    >
                      <div className="flex items-center justify-center gap-2">
                        <div
                          className="size-4 animate-spin rounded-full border-2 border-brand-600 border-t-transparent"
                          aria-hidden="true"
                        />
                        Cargando estudiantes...
                      </div>
                    </td>
                  </tr>
                ) : filteredStudents.length === 0 ? (
                  <tr aria-label="Sin resultados">
                    <td colSpan={7} className="px-4 py-12 text-center">
                      <p className="text-neutral-600 text-sm">{emptyMessage}</p>
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={clearFilters}
                          className="mt-3 rounded-lg border border-brand-200 bg-white px-3 py-2 font-semibold text-brand-700 text-sm transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                        >
                          Limpiar filtros
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((student, index) => {
                    const effectiveNeg = getEffectiveNegCount(student);
                    const effectiveStage = getEffectiveDisciplinaryStage(
                      effectiveNeg,
                      student.effective_letter_type,
                    );
                    const style = getSemaphoricStyle(effectiveStage.min);
                    const status = getDisciplinaryStatusLabel(
                      effectiveNeg,
                      student.effective_letter_type,
                    );
                    const negativeCount = student.annotations_count || 0;
                    const studentLabel = privacyMode
                      ? `estudiante ${index + 1}`
                      : student.full_name;

                    return (
                      <tr
                        key={student.id}
                        className={`transition-colors ${style.rowBg}`}
                      >
                        <td className="whitespace-nowrap px-4 py-3 font-medium text-neutral-900 text-sm">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onSelectStudent(student)}
                              className="-my-3 inline-flex cursor-pointer items-center rounded-md py-3 text-left font-semibold text-neutral-900 transition-colors hover:text-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                              aria-label={`Ver detalle de ${studentLabel}`}
                            >
                              {maskName(student.full_name, privacyMode)}
                            </button>
                          </div>
                        </td>
                        <td className="hidden whitespace-nowrap px-4 py-3 text-neutral-600 text-sm md:table-cell">
                          {student.course_name || "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-center text-neutral-600 text-sm">
                          <span className="inline-flex items-center justify-center rounded-full bg-leve-100 px-2.5 py-0.5 font-semibold text-neutral-800 text-xs">
                            {formatChileNumber(
                              Number(student.positive_annotations_count) || 0,
                            )}
                          </span>
                          {student.ai_analysis &&
                            student.ai_analysis.positivas > 0 && (
                              <span className="ml-1 inline-flex items-center rounded-full bg-brand-100 px-1.5 py-0.5 font-semibold text-11px text-brand-800">
                                +{student.ai_analysis.positivas}
                              </span>
                            )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-center text-neutral-600 text-sm">
                          <span
                            className={`inline-flex items-center justify-center rounded-full px-2.5 py-0.5 font-semibold text-xs ${style.badge}`}
                          >
                            {formatChileNumber(effectiveNeg)}
                          </span>
                          {student.ai_analysis &&
                            student.ai_analysis.negativas > negativeCount && (
                              <span
                                className="ml-1 inline-flex items-center rounded-full bg-brand-50 px-1.5 py-0.5 font-semibold text-11px text-brand-600"
                                title={`${negativeCount} registradas + ${student.ai_analysis.negativas} IA`}
                              >
                                IA
                              </span>
                            )}
                        </td>
                        <td className="hidden whitespace-nowrap px-4 py-3 text-neutral-600 text-sm lg:table-cell">
                          {formatChileDate(student.last_annotation_date)}
                        </td>
                        <td
                          className="whitespace-nowrap px-4 py-3 text-sm"
                          aria-label={`Estado disciplinario: ${status.text}`}
                        >
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium text-xs ${status.bg}`}
                          >
                            <span
                              className={`inline-block size-2 rounded-full ${style.dot}`}
                              aria-hidden="true"
                            />
                            <span className="hidden md:inline">
                              {status.text}
                            </span>
                          </span>
                        </td>
                        <td className="hidden whitespace-nowrap px-4 py-3 text-sm md:table-cell">
                          {(() => {
                            const statuses = cartaStatuses[student.id];
                            if (!statuses || statuses.length === 0) {
                              return (
                                <span className="text-neutral-500">—</span>
                              );
                            }
                            const sorted = [...statuses].sort((a, b) => {
                              if (a === "Pendiente") return -1;
                              if (b === "Pendiente") return 1;
                              if (a === "Procesada" && b === "Archivada")
                                return -1;
                              if (a === "Archivada" && b === "Procesada")
                                return 1;
                              return 0;
                            });
                            return (
                              <div className="flex flex-wrap gap-1">
                                {sorted.map((s) => {
                                  const badge = CARD_STATUS_BADGE[s];
                                  if (!badge) return null;
                                  return (
                                    <span
                                      key={s}
                                      className={`inline-flex items-center rounded-full px-2 py-0.5 font-medium text-11px ${badge.bg} ${badge.textClass}`}
                                    >
                                      {s}
                                    </span>
                                  );
                                })}
                              </div>
                            );
                          })()}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* Footer: Pagination info and color legend */}
      <div className="hidden flex-col gap-3 sm:flex sm:flex-row sm:items-center sm:justify-between">
        <p className="text-neutral-600 text-sm">
          Mostrando{" "}
          <span className="font-medium text-neutral-700">
            {formatChileNumber(filteredStudents.length)}
          </span>{" "}
          de{" "}
          <span className="font-medium text-neutral-700">
            {formatChileNumber(students.length)}
          </span>{" "}
          estudiantes
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <span className="font-medium text-neutral-600 text-xs">Leyenda:</span>
          <span className="inline-flex items-center gap-1 text-neutral-600 text-xs">
            <span className="inline-block size-2.5 rounded-full bg-grave-500" />
            Amonestación (5–9)
          </span>
          <span className="inline-flex items-center gap-1 text-neutral-600 text-xs">
            <span className="inline-block size-2.5 rounded-full bg-muygrave-500" />
            Compromiso (10–14)
          </span>
          <span className="inline-flex items-center gap-1 text-neutral-600 text-xs">
            <span className="inline-block size-2.5 rounded-full bg-gravisima-500" />
            Derivación (15+)
          </span>
        </div>
      </div>
    </div>
  );
});
