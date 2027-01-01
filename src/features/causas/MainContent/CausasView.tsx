/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, lazy, useCallback, useMemo, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  GraduationCap,
  RefreshCw,
  Scale,
  Search,
  Users,
} from "lucide-react";
import EmptyState from "../../../shared/EmptyState";
import ViewLoader from "../../../shared/ui/ViewLoader";
import { type Causa, EstadoCausa } from "../../../shared/lib/types";
import { useCausasStore } from "../../../shared/lib/stores/causasStore";
import { useUIStore } from "../../../shared/lib/stores/uiStore";
import Button from "@/shared/ui/Button";
import PageHeader from "@/shared/ui/PageHeader";
import CausasTable from "../CausasTable";
import type {
  CausaWorkspaceViewModel,
  CreateCausaActions,
  MainNavigationActions,
} from "./viewContracts";

const ClosedCases = lazy(() => import("../ClosedCases"));

interface CausasViewProps {
  workspace: CausaWorkspaceViewModel;
  createCausa: CreateCausaActions;
  navigation: MainNavigationActions;
}

export default function CausasView({
  workspace,
  createCausa,
  navigation,
}: CausasViewProps) {
  const { onNavigate, onSelectCausaFromDashboard } = navigation;
  const { setSelectedCausaId } = workspace;
  const selectedFaseFilter = useCausasStore(
    (state) => state.selectedFaseFilter,
  );
  const setSelectedFaseFilter = useCausasStore(
    (state) => state.setSelectedFaseFilter,
  );
  const searchQuery = useCausasStore((state) => state.searchQuery);
  const setSearchQuery = useCausasStore((state) => state.setSearchQuery);
  const privacyMode = useUIStore((state) => state.privacyMode);
  const [selectedCourse, setSelectedCourse] = useState("");
  const courseOptions = useMemo(
    () =>
      [
        ...new Set(
          workspace.causas
            .map((causa) => causa.estudianteCurso)
            .filter(Boolean),
        ),
      ].sort((left, right) =>
        left.localeCompare(right, "es-CL", {
          numeric: true,
          sensitivity: "base",
        }),
      ),
    [workspace.causas],
  );
  const visibleCausas = useMemo(
    () =>
      selectedCourse
        ? workspace.filteredCausas.filter(
            (causa) => causa.estudianteCurso === selectedCourse,
          )
        : workspace.filteredCausas,
    [workspace.filteredCausas, selectedCourse],
  );
  const visibleAulaSeguraCount = visibleCausas.filter(
    (causa) => causa.comprometeAulaSegura,
  ).length;
  const showClosedCases = selectedFaseFilter === "Cerrados";
  const closedCausasCount = useMemo(
    () =>
      workspace.causas.filter(
        (causa) =>
          causa.estadoActual === EstadoCausa.CAUSA_CERRADA ||
          causa.estadoActual === EstadoCausa.RESOLUCION_EJECUTORIADA,
      ).length,
    [workspace.causas],
  );
  const hasActiveFilters = Boolean(
    selectedCourse || searchQuery || selectedFaseFilter !== "Todas",
  );
  const hasAnyActiveCausa = useMemo(
    () =>
      workspace.causas.some(
        (causa) =>
          causa.estadoActual !== EstadoCausa.CAUSA_CERRADA &&
          causa.estadoActual !== EstadoCausa.RESOLUCION_EJECUTORIADA,
      ),
    [workspace.causas],
  );
  const hasLoadError = Boolean(workspace.loadError);
  const noActiveCasesConfirmed =
    !hasAnyActiveCausa && !workspace.hasMoreCausas;

  const handleSelectCausa = useCallback(
    (cause: Causa) => {
      onSelectCausaFromDashboard(cause.id);
    },
    [onSelectCausaFromDashboard],
  );
  const clearSelectedCausa = useCallback(() => {
    setSelectedCausaId("");
    onNavigate("causas");
  }, [onNavigate, setSelectedCausaId]);

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        eyebrow="Expedientes"
        title={showClosedCases ? "Expedientes cerrados" : "Expedientes activos"}
        description={
          workspace.isCausasLoading
            ? "Cargando expedientes…"
            : showClosedCases
              ? `${closedCausasCount} registro${closedCausasCount !== 1 ? "s" : ""} cerrado${closedCausasCount !== 1 ? "s" : ""}`
              : `${visibleCausas.length} registro${visibleCausas.length !== 1 ? "s" : ""} activo${visibleCausas.length !== 1 ? "s" : ""}`
        }
        metric={
          visibleAulaSeguraCount > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-gravisima-50 px-2.5 py-1 font-semibold text-gravisima-700 text-xs">
              {visibleAulaSeguraCount} Aula Segura
            </span>
          ) : null
        }
        action={
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="secondary"
              onClick={createCausa.onOpenGroup}
              className="shrink-0"
              aria-label="Crear incidente grupal"
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              Incidente grupal
            </Button>
            <Button
              onClick={createCausa.onToggle}
              className="shrink-0"
              aria-label="Crear nuevo expediente"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              Nuevo expediente
            </Button>
          </div>
        }
      />

      <section
        aria-label="Filtros de expedientes"
        className={`card sticky z-20 space-y-4 border-border-default bg-white p-4 shadow-xs sm:p-5 ${privacyMode ? "top-[93px]" : "top-[69px]"}`}
      >
        {!showClosedCases && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-400"
                aria-hidden="true"
              />
              <input
                type="search"
                id="search-active-causes"
                placeholder={
                  privacyMode
                    ? "Buscar por expediente o curso..."
                    : "Buscar estudiante, RUT o curso..."
                }
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                aria-label="Buscar expedientes"
                className="min-h-11 w-full rounded-lg border border-neutral-200 bg-neutral-50 py-2 pr-4 pl-10 font-medium text-neutral-800 text-sm transition-colors placeholder:text-neutral-500 hover:border-neutral-300 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
            <div className="relative sm:w-72">
              <GraduationCap
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-400"
                aria-hidden="true"
              />
              <select
                id="active-causes-course-filter"
                value={selectedCourse}
                onChange={(event) => {
                  setSelectedCourse(event.target.value);
                  clearSelectedCausa();
                }}
                aria-label="Filtrar expedientes por curso"
                className="min-h-11 w-full appearance-none rounded-lg border border-neutral-200 bg-neutral-50 py-2 pr-9 pl-10 font-medium text-neutral-800 text-sm transition-colors hover:border-neutral-300 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              >
                <option value="">Todos los cursos</option>
                {courseOptions.map((course) => (
                  <option key={course} value={course}>
                    {course}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-neutral-400"
                aria-hidden="true"
              />
            </div>
          </div>
        )}

        <div
          className="inline-flex flex-wrap gap-1 rounded-xl bg-neutral-100 p-1"
          role="group"
          aria-label="Filtro por fase"
        >
          {(
            [
              "Todas",
              "Recepción",
              "Investigación",
              "Resolución",
              "Apelación",
              "Seguimiento",
              "Cerrados",
            ] as const
          ).map((fase) => (
            <button
              key={fase}
              type="button"
              onClick={() => {
                setSelectedFaseFilter(fase);
                clearSelectedCausa();
              }}
              aria-pressed={selectedFaseFilter === fase}
              className={`min-h-11 rounded-lg px-3.5 py-1.5 font-semibold text-sm transition-colors duration-150 ${
                selectedFaseFilter === fase
                  ? "bg-white text-neutral-900 shadow-sm"
                  : "text-neutral-700 hover:text-neutral-900"
              }`}
            >
              {fase}
            </button>
          ))}
        </div>
      </section>

      {/* Table follows the same hierarchy as Anotaciones. */}
      {workspace.isCausasLoading ? (
        <ViewLoader view="causas" compact />
      ) : (
        <div className="space-y-3">
          {hasLoadError && (
            <div
              role="alert"
              className="card flex flex-col gap-3 border border-grave-200 bg-grave-50 p-4 text-grave-900 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2">
                <AlertCircle
                  className="mt-0.5 size-4 shrink-0 text-grave-600"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold text-sm">
                    No se pudieron cargar los expedientes
                  </p>
                  <p className="mt-0.5 text-xs">{workspace.loadError}</p>
                </div>
              </div>
              {workspace.retryLoad && (
                <button
                  type="button"
                  onClick={workspace.retryLoad}
                  className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-grave-300 bg-white px-3 py-2 font-semibold text-grave-800 text-sm transition-colors hover:bg-grave-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-grave-500"
                >
                  <RefreshCw className="size-4" aria-hidden="true" />
                  Reintentar carga
                </button>
              )}
            </div>
          )}

          {hasLoadError && visibleCausas.length === 0 ? null : showClosedCases ? (
            <Suspense fallback={<ViewLoader view="causas" compact />}>
              <ClosedCases
                causas={workspace.causas}
                privacyMode={privacyMode}
                onReopenCausa={navigation.onReopenCausa}
                onSelectCausa={handleSelectCausa}
              />
            </Suspense>
          ) : visibleCausas.length > 0 ? (
            <>
              <CausasTable
                causas={visibleCausas}
                privacyMode={privacyMode}
                onSelectCausa={handleSelectCausa}
              />
              {workspace.hasMoreCausas && (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={workspace.onLoadMoreCausas}
                    disabled={workspace.isLoadingMoreCausas}
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-brand-200 bg-white px-4 py-2 font-semibold text-brand-700 text-sm shadow-sm transition-colors hover:bg-brand-50 disabled:cursor-wait disabled:opacity-60"
                  >
                    {workspace.isLoadingMoreCausas
                      ? "Cargando expedientes…"
                      : "Cargar más expedientes"}
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="card p-8">
                <EmptyState
                  icon={Scale}
                  title={
                    noActiveCasesConfirmed
                      ? "No hay expedientes activos"
                      : hasAnyActiveCausa
                        ? "No se encontraron expedientes con los filtros seleccionados"
                        : "Aún no se han cargado expedientes activos"
                  }
                  description={
                    noActiveCasesConfirmed
                      ? "Aún no hay expedientes activos. Cree un nuevo expediente para comenzar."
                      : hasAnyActiveCausa
                        ? "Ajuste la búsqueda o limpie los filtros para ver todos los expedientes activos."
                        : "Hay más registros por cargar; continúe la carga para confirmar si existen expedientes activos."
                  }
                  action={
                    noActiveCasesConfirmed
                      ? {
                          label: "Crear expediente",
                          onClick: createCausa.onOpen,
                        }
                      : hasActiveFilters
                        ? {
                            label: "Limpiar filtros",
                            onClick: () => {
                              setSearchQuery("");
                              setSelectedCourse("");
                              setSelectedFaseFilter("Todas");
                              clearSelectedCausa();
                            },
                          }
                        : undefined
                  }
                />
              </div>
              {workspace.hasMoreCausas && (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={workspace.onLoadMoreCausas}
                    disabled={workspace.isLoadingMoreCausas}
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-brand-200 bg-white px-4 py-2 font-semibold text-brand-700 text-sm shadow-sm transition-colors hover:bg-brand-50 disabled:cursor-wait disabled:opacity-60"
                  >
                    {workspace.isLoadingMoreCausas
                      ? "Cargando expedientes…"
                      : "Cargar más expedientes"}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
