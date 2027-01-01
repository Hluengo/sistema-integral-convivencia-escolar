/** @license SPDX-License-Identifier: Apache-2.0 */

import {
  useState,
  useCallback,
  lazy,
  useMemo,
  useEffect,
  Suspense,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FileUp, Plus, MoreHorizontal } from "lucide-react";
import type { Annotation, AnotacionStudent } from "../../shared/lib/types";
import {
  fetchAnnotations,
  fetchStudentsWithAnnotationCounts,
} from "../../shared/api/services/annotations.service";
import { fetchCartaTableStates } from "../../shared/api/services/cartas.service";
import AnotacionesStudentTable from "./AnotacionesStudentTable";
import { AnnotationsSkeleton, ModalSkeleton } from "../../shared/Skeleton";
import type { ActiveTab } from "./AnotacionesStudentDetailModal/constants";
import Button from "@/shared/ui/Button";
import PageHeader from "@/shared/ui/PageHeader";
import FilterBar from "@/shared/ui/FilterBar";
import { useAuthStore } from "../../shared/lib/stores/authStore";
import {
  applyCartaStatesToStudents,
  buildCartaStatusLabels,
} from "./annotationStudentCartaStates";
import { getYearInChile } from "../../shared/lib/dateUtils";

const AnotacionesStudentDetailModal = lazy(
  () => import("./AnotacionesStudentDetailModal"),
);
const NewDisciplinaryProcessModal = lazy(
  () => import("./NewDisciplinaryProcessModal"),
);
const BulkAnnotationsImportModal = lazy(
  () => import("./BulkAnnotationsImportModal"),
);

const DETAIL_STORAGE_PREFIX = "anotaciones-detail";

function detailStorageKey(tenantId: string) {
  return `${DETAIL_STORAGE_PREFIX}:${tenantId}`;
}

function clearStoredDetail(tenantId: string | null) {
  if (!tenantId || typeof window === "undefined") return;
  window.sessionStorage.removeItem(detailStorageKey(tenantId));
}

interface AnotacionesViewProps {
  privacyMode: boolean;
}

export default function AnotacionesView({ privacyMode }: AnotacionesViewProps) {
  const tenantId = useAuthStore((state) => state.tenantId);
  const profileRole = useAuthStore((state) => state.profileRole);
  const queryClient = useQueryClient();
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    null,
  );
  const [detailInitialTab, setDetailInitialTab] = useState<ActiveTab>("estado");
  const [isNewProcessModalOpen, setIsNewProcessModalOpen] =
    useState<boolean>(false);
  const [isBulkImportModalOpen, setIsBulkImportModalOpen] =
    useState<boolean>(false);
  const [activeFilter, setActiveFilter] = useState<string>("todos");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const studentsQuery = useQuery({
    queryKey: ["anotaciones", "students", tenantId],
    queryFn: fetchStudentsWithAnnotationCounts,
    enabled: Boolean(tenantId),
    staleTime: 1000 * 60 * 5,
  });
  const cartaStatesQuery = useQuery({
    queryKey: ["anotaciones", "carta-states", tenantId],
    queryFn: fetchCartaTableStates,
    enabled: Boolean(tenantId),
    staleTime: 1000 * 60 * 5,
  });
  const rawStudents = useMemo(
    () => studentsQuery.data ?? [],
    [studentsQuery.data],
  );
  const students = useMemo(
    () => applyCartaStatesToStudents(rawStudents, cartaStatesQuery.data),
    [cartaStatesQuery.data, rawStudents],
  );
  const selectedStudent = useMemo(
    () =>
      selectedStudentId
        ? (students.find((student) => student.id === selectedStudentId) ?? null)
        : null,
    [selectedStudentId, students],
  );
  useEffect(() => {
    if (!tenantId || typeof window === "undefined") return;
    const storedId = window.sessionStorage.getItem(detailStorageKey(tenantId));
    setSelectedStudentId(storedId);
  }, [tenantId]);
  useEffect(() => {
    if (!tenantId || !studentsQuery.data || !selectedStudentId) return;
    if (!students.some((student) => student.id === selectedStudentId)) {
      clearStoredDetail(tenantId);
      setSelectedStudentId(null);
    }
  }, [selectedStudentId, students, studentsQuery.data, tenantId]);
  const openStudentDetail = useCallback(
    (student: AnotacionStudent, initialTab: ActiveTab) => {
      setDetailInitialTab(initialTab);
      setSelectedStudentId(student.id);
      if (tenantId && typeof window !== "undefined") {
        window.sessionStorage.setItem(detailStorageKey(tenantId), student.id);
      }
    },
    [tenantId],
  );
  const closeStudentDetail = useCallback(() => {
    clearStoredDetail(tenantId);
    setSelectedStudentId(null);
  }, [tenantId]);
  const cartaStatuses = useMemo(
    () => buildCartaStatusLabels(students, cartaStatesQuery.data),
    [cartaStatesQuery.data, students],
  );
  const annotationsQuery = useQuery({
    queryKey: ["anotaciones", "student", tenantId, selectedStudent?.id],
    queryFn: () => fetchAnnotations(selectedStudent?.id),
    enabled: Boolean(tenantId && selectedStudent?.id),
    staleTime: 1000 * 60 * 5,
  });
  const isLoading = studentsQuery.isLoading || cartaStatesQuery.isLoading;
  const loadData = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["anotaciones", "students", tenantId],
      }),
      queryClient.invalidateQueries({
        queryKey: ["anotaciones", "carta-states", tenantId],
      }),
    ]);
  }, [queryClient, tenantId]);
  const refreshStudentTable = loadData;

  const FILTER_LABELS: Record<string, string> = {
    con_registro: "Con registro disciplinario",
    sin_carta: "Sin carta",
    amonestacion: "Amonestación",
    compromiso: "Compromiso",
    derivacion: "Derivación",
  };

  const activeFilterLabel = FILTER_LABELS[activeFilter] ?? activeFilter;

  if (isLoading) {
    return <AnnotationsSkeleton />;
  }

  return (
    <div className="animate-fade-in space-y-3 sm:space-y-6">
      <PageHeader
        eyebrow="Convivencia Escolar · Debido Proceso"
        title="Anotaciones"
        description="Registro de anotaciones disciplinarias de estudiantes"
        compactOnMobile
        action={
          <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
            <div className="hidden flex-wrap justify-end gap-2 sm:flex">
              {(["superadmin", "admin", "direccion"] as string[]).includes(
                profileRole ?? "",
              ) && (
                <Button
                  variant="secondary"
                  onClick={() => setIsBulkImportModalOpen(true)}
                  className="shrink-0"
                  aria-label="Importar fichas PDF"
                >
                  <FileUp className="h-4 w-4" aria-hidden="true" />
                  Importar fichas PDF
                </Button>
              )}
              <Button
                onClick={() => setIsNewProcessModalOpen(true)}
                className="shrink-0"
                aria-label="Crear nuevo proceso"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Nuevo proceso
              </Button>
            </div>
            <Button
              onClick={() => setIsNewProcessModalOpen(true)}
              className="min-h-10 shrink-0 px-3 sm:hidden"
              aria-label="Crear nuevo proceso"
            >
              <Plus className="size-4" aria-hidden="true" />
              Nuevo
            </Button>
            {(["superadmin", "admin", "direccion"] as string[]).includes(
              profileRole ?? "",
            ) ? (
              <details className="relative sm:hidden">
                <summary
                  aria-label="Más acciones de anotaciones"
                  className="flex min-h-10 min-w-10 cursor-pointer list-none items-center justify-center rounded-lg border border-border-default bg-white text-neutral-700 hover:bg-surface-hover"
                >
                  <MoreHorizontal className="size-5" aria-hidden="true" />
                </summary>
                <div className="absolute right-0 z-30 mt-1 w-56 rounded-lg border border-border-default bg-white p-1.5 shadow-lg">
                  <button
                    type="button"
                    onClick={() => setIsBulkImportModalOpen(true)}
                    className="flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-left text-sm text-neutral-700 hover:bg-surface-hover"
                  >
                    <FileUp className="size-4" aria-hidden="true" />
                    Importar fichas PDF
                  </button>
                </div>
              </details>
            ) : null}
          </div>
        }
      />

      <FilterBar
        onSearchChange={setSearchQuery}
        searchValue={searchQuery}
        activeFilters={
          activeFilter !== "todos"
            ? [
                {
                  key: activeFilter,
                  label: activeFilterLabel,
                  onRemove: () => setActiveFilter("todos"),
                },
              ]
            : []
        }
        onClearAll={() => setActiveFilter("todos")}
        labelBusqueda="Buscar estudiantes"
        placeholder="Buscar por nombre, RUN o curso…"
      />
      {/* Student Table - full width */}
      {cartaStatesQuery.isError ? (
        <p role="alert" className="text-sm text-gravisima-700">
          No fue posible verificar las cartas. Su estado no se considera
          pendiente hasta reintentar la consulta.
          <button
            type="button"
            className="ml-2 underline"
            onClick={() => void cartaStatesQuery.refetch()}
          >
            Reintentar
          </button>
        </p>
      ) : cartaStatesQuery.isPending ? (
        <p role="status" className="text-sm text-neutral-600">
          Verificando estado de cartas…
        </p>
      ) : null}
      <AnotacionesStudentTable
        students={students}
        privacyMode={privacyMode}
        onSelectStudent={(student) => openStudentDetail(student, "estado")}
        activeFilter={activeFilter}
        setActiveFilter={setActiveFilter}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        isLoading={false}
        cartaStatuses={cartaStatuses}
        studentsError={studentsQuery.isError}
        onRetry={() => void studentsQuery.refetch()}
        periodLabel={`Periodo consultado: año escolar ${getYearInChile(new Date())}`}
      />

      {/* Student Detail Modal */}
      {selectedStudent && (
        <Suspense fallback={<ModalSkeleton />}>
          <AnotacionesStudentDetailModal
            student={selectedStudent}
            annotations={(annotationsQuery.data ?? []).filter(
              (annotation: Annotation) =>
                annotation.student_id === selectedStudent.id,
            )}
            privacyMode={privacyMode}
            initialTab={detailInitialTab}
            onClose={closeStudentDetail}
            onDataChanged={refreshStudentTable}
          />
        </Suspense>
      )}

      {/* New Process Modal */}
      {isNewProcessModalOpen && (
        <Suspense fallback={<ModalSkeleton />}>
          <NewDisciplinaryProcessModal
            students={students}
            onClose={() => setIsNewProcessModalOpen(false)}
            currentUserEmail=""
            onProcessCreated={loadData}
            onOpenExistingStudent={(studentId) => {
              const student = students.find(
                (candidate) => candidate.id === studentId,
              );
              if (!student) return;
              setIsNewProcessModalOpen(false);
              openStudentDetail(student, "historial");
            }}
          />
        </Suspense>
      )}
      {isBulkImportModalOpen && (
        <Suspense fallback={<ModalSkeleton />}>
          <BulkAnnotationsImportModal
            privacyMode={privacyMode}
            onClose={() => setIsBulkImportModalOpen(false)}
            onImported={loadData}
          />
        </Suspense>
      )}
    </div>
  );
}
