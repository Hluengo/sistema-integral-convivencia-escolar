/** @license SPDX-License-Identifier: Apache-2.0 */

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ClipboardList,
  Download,
  FileText,
  FolderOpen,
  Loader2,
  MessageSquare,
  Printer,
} from "lucide-react";
import Button from "../../../shared/ui/Button";
import Input from "../../../shared/ui/Input";
import Select from "../../../shared/ui/Select";
import Textarea from "../../../shared/ui/Textarea";
import SummaryCard from "../../../shared/ui/SummaryCard";
import { useAuthStore } from "../../../shared/lib/stores/authStore";
import { useToastStore } from "../../../shared/lib/stores/toastStore";
import {
  fetchIntegralReportData,
  fetchIntegralReportStudents,
} from "../../../shared/api/services/integralReport.service";
import { buildIntegralReportModel } from "./integralReportModel";
import {
  exportIntegralReportDocx,
  exportIntegralReportHtml,
  printIntegralReportPdf,
} from "./integralReportExport";

interface SubmittedFilters {
  studentId: string;
  courseId: string;
  fromDate: string;
  toDate: string;
}

const EMPTY_FILTERS: SubmittedFilters = {
  studentId: "",
  courseId: "",
  fromDate: "",
  toDate: "",
};

export default function IntegralReportPanel() {
  const tenantId = useAuthStore((state) => state.tenantId);
  const addToast = useToastStore((state) => state.addToast);

  const [filters, setFilters] = useState<SubmittedFilters>(EMPTY_FILTERS);
  const [submitted, setSubmitted] = useState<SubmittedFilters | null>(null);
  const [observations, setObservations] = useState("");
  const [privacyMode, setPrivacyMode] = useState(false);
  const [exporting, setExporting] = useState<"docx" | null>(null);

  const studentsQuery = useQuery({
    queryKey: ["reports", "integral", "students", tenantId],
    queryFn: () => fetchIntegralReportStudents({}),
    enabled: Boolean(tenantId),
    retry: false,
  });

  const courses = useMemo(() => {
    const map = new Map<string, string>();
    for (const student of studentsQuery.data ?? []) {
      if (student.courseId && student.courseName) {
        map.set(student.courseId, student.courseName);
      }
    }
    return [...map.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((left, right) => left.name.localeCompare(right.name, "es-CL"));
  }, [studentsQuery.data]);

  const students = useMemo(() => {
    const list = studentsQuery.data ?? [];
    const scoped = filters.courseId
      ? list.filter((student) => student.courseId === filters.courseId)
      : list;
    return [...scoped].sort((left, right) =>
      left.fullName.localeCompare(right.fullName, "es-CL"),
    );
  }, [studentsQuery.data, filters.courseId]);

  const reportQuery = useQuery({
    queryKey: ["reports", "integral", "data", tenantId, submitted],
    queryFn: () =>
      fetchIntegralReportData({
        studentId: submitted?.studentId || undefined,
        courseId: submitted?.courseId || undefined,
        fromDate: submitted?.fromDate || undefined,
        toDate: submitted?.toDate || undefined,
      }),
    enabled: Boolean(tenantId && submitted),
    retry: false,
  });

  const model = useMemo(() => {
    if (!reportQuery.data || !submitted) return null;
    return buildIntegralReportModel({
      filters: {
        studentId: submitted.studentId || undefined,
        courseId: submitted.courseId || undefined,
        fromDate: submitted.fromDate || undefined,
        toDate: submitted.toDate || undefined,
      },
      generatedAt: new Date(),
      institution: reportQuery.data.institution,
      students: reportQuery.data.students,
      annotations: reportQuery.data.annotations,
      causas: reportQuery.data.causas,
      observations,
      privacyMode,
    });
  }, [reportQuery.data, submitted, observations, privacyMode]);

  const updateFilter = (key: keyof SubmittedFilters, value: string) =>
    setFilters((current) => ({
      ...current,
      [key]: value,
      ...(key === "courseId" ? { studentId: "" } : {}),
    }));

  const generate = () => {
    if (
      filters.fromDate &&
      filters.toDate &&
      filters.fromDate > filters.toDate
    ) {
      addToast(
        "warning",
        "La fecha de inicio no puede ser posterior a la fecha de término.",
      );
      return;
    }
    setSubmitted({ ...filters });
  };

  const handleExport = async (format: "html" | "docx" | "pdf") => {
    if (!model) return;
    try {
      if (format === "html") {
        exportIntegralReportHtml(model);
      } else if (format === "docx") {
        setExporting("docx");
        await exportIntegralReportDocx(model);
      } else {
        printIntegralReportPdf(model);
        addToast(
          "info",
          "Se abrió la vista de impresión. Elige «Guardar como PDF» para descargar el informe.",
        );
      }
    } catch (error) {
      addToast(
        "error",
        error instanceof Error
          ? error.message
          : "No fue posible generar el informe.",
      );
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 rounded-lg border border-neutral-200/70 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm font-semibold text-neutral-700">
          Curso
          <Select
            className="mt-1"
            value={filters.courseId}
            onChange={(event) => updateFilter("courseId", event.target.value)}
            disabled={studentsQuery.isLoading}
          >
            <option value="">Todos los cursos</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.name}
              </option>
            ))}
          </Select>
        </label>
        <label className="text-sm font-semibold text-neutral-700">
          Estudiante
          <Select
            className="mt-1"
            value={filters.studentId}
            onChange={(event) => updateFilter("studentId", event.target.value)}
            disabled={studentsQuery.isLoading}
          >
            <option value="">Todos los estudiantes</option>
            {students.map((student) => (
              <option key={student.id} value={student.id}>
                {student.fullName}
              </option>
            ))}
          </Select>
        </label>
        <label
          className="text-sm font-semibold text-neutral-700"
          htmlFor="integral-from-date"
        >
          Desde
          <Input
            id="integral-from-date"
            className="mt-1"
            type="date"
            value={filters.fromDate}
            max={filters.toDate || undefined}
            onChange={(event) => updateFilter("fromDate", event.target.value)}
          />
        </label>
        <label
          className="text-sm font-semibold text-neutral-700"
          htmlFor="integral-to-date"
        >
          Hasta
          <Input
            id="integral-to-date"
            className="mt-1"
            type="date"
            value={filters.toDate}
            min={filters.fromDate || undefined}
            onChange={(event) => updateFilter("toDate", event.target.value)}
          />
        </label>
      </div>

      <div className="rounded-lg border border-neutral-200/70 bg-white p-4 shadow-sm">
        <label
          className="text-sm font-semibold text-neutral-700"
          htmlFor="integral-observations"
        >
          Observaciones y conclusiones (se incluyen en el cierre del informe)
        </label>
        <Textarea
          id="integral-observations"
          className="mt-1"
          rows={4}
          value={observations}
          maxLength={2000}
          placeholder="Ej.: Se observa continuidad en las medidas formativas acordadas con el apoderado; sin nuevas faltas en el período."
          onChange={(event) => setObservations(event.target.value)}
        />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label
            className="flex items-center gap-2 text-sm text-neutral-700"
            htmlFor="integral-privacy-mode"
          >
            <input
              id="integral-privacy-mode"
              type="checkbox"
              aria-label="Modo privacidad (enmascara nombres y RUT)"
              className="size-4 rounded border-neutral-300"
              checked={privacyMode}
              onChange={(event) => setPrivacyMode(event.target.checked)}
            />
            Modo privacidad (enmascara nombres y RUT)
          </label>
          <Button onClick={generate} disabled={reportQuery.isFetching}>
            {reportQuery.isFetching ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />{" "}
                Generando…
              </>
            ) : (
              "Generar informe"
            )}
          </Button>
        </div>
      </div>

      {reportQuery.isError ? (
        <p className="rounded-lg border border-gravisima-200 bg-gravisima-50 p-3 text-sm text-gravisima-700">
          {reportQuery.error instanceof Error
            ? reportQuery.error.message
            : "No fue posible cargar los datos del informe."}
        </p>
      ) : null}

      {reportQuery.data?.causasTruncated ? (
        <p className="rounded-lg border border-amarilla-200 bg-amarilla-50 p-3 text-sm text-amarilla-800">
          El informe incluye los {reportQuery.data.causas.length} expedientes
          más recientes del alcance. Acota por curso o fechas para incluir el
          resto.
        </p>
      ) : null}

      {model ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <SummaryCard
              icon={MessageSquare}
              label="Anotaciones en el período"
              value={String(model.kpis.annotations.total)}
            />
            <SummaryCard
              icon={AlertTriangle}
              label="Faltas muy graves y gravísimas"
              value={String(
                model.kpis.annotations.bySeverity["Muy Grave"] +
                  model.kpis.annotations.bySeverity.Gravísima,
              )}
            />
            <SummaryCard
              icon={FolderOpen}
              label={`Expedientes (${model.kpis.causes.closed} cerrados)`}
              value={String(model.kpis.causes.total)}
            />
            <SummaryCard
              icon={ClipboardList}
              label="Hitos del debido proceso"
              value={String(
                model.causes.reduce(
                  (total, causa) => total + causa.milestones.length,
                  0,
                ),
              )}
            />
          </div>

          <div className="rounded-lg border border-neutral-200/70 bg-white p-4 shadow-sm">
            <p className="text-sm text-neutral-600">
              <strong className="text-neutral-800">{model.scope.label}</strong>{" "}
              · {model.period.label} · {model.students.length} estudiante(s) en
              el alcance.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                onClick={() => void handleExport("docx")}
                disabled={exporting === "docx"}
              >
                <Download className="size-4" aria-hidden="true" />
                {exporting === "docx" ? "Generando…" : "Descargar Word"}
              </Button>
              <Button variant="secondary" onClick={() => handleExport("pdf")}>
                <Printer className="size-4" aria-hidden="true" /> Exportar PDF
              </Button>
              <Button variant="secondary" onClick={() => handleExport("html")}>
                <FileText className="size-4" aria-hidden="true" /> Descargar
                HTML
              </Button>
            </div>
            <p className="mt-2 text-xs text-neutral-500">
              El PDF se obtiene desde el diálogo de impresión del navegador
              («Guardar como PDF»), sin depender de librerías de rasterizado.
            </p>
          </div>
        </div>
      ) : submitted ? null : (
        <p className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-sm text-neutral-600">
          Selecciona un estudiante, un curso o un rango de fechas y presiona
          «Generar informe» para construir la vista previa y habilitar la
          exportación. Sin filtros, el informe cubre el establecimiento completo
          con los expedientes más recientes.
        </p>
      )}
    </div>
  );
}
