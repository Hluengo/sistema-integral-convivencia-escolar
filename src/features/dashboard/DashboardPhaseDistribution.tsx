/** @license SPDX-License-Identifier: Apache-2.0 */

import type { Causa, FaseProcedimental } from "../../shared/lib/types";
import type { SidebarView } from "../../widgets/sidebar/Sidebar";
import { PHASE_STAGE_TONES as PHASE_CARDS } from "../../shared/lib/domain/phaseTones";
import { Archive, FileText } from "lucide-react";
import { buildPhaseDistributionMetrics } from "./phaseDistributionMetrics";

type ActivePhase = { causa: Causa; phase: FaseProcedimental };
type PhaseFilter = "all" | "onTime" | "toResolve";

interface DashboardPhaseDistributionProps {
  activePhases: ActivePhase[];
  closedCount: number;
  visiblePhases: ActivePhase[];
  onTimeCount: number;
  toResolveCount: number;
  phaseFilter: PhaseFilter;
  setPhaseFilter: (value: PhaseFilter) => void;
  onFaseSelect: (fase: FaseProcedimental | "Todas" | "Cerrados") => void;
  onNavigate?: (view: SidebarView) => void;
}

export default function DashboardPhaseDistribution({
  activePhases,
  closedCount,
  visiblePhases,
  onTimeCount,
  toResolveCount,
  phaseFilter,
  setPhaseFilter,
  onFaseSelect,
  onNavigate,
}: DashboardPhaseDistributionProps) {
  const metrics = buildPhaseDistributionMetrics({
    activePhases,
    closedCount,
    visiblePhases,
    onTimeCount,
    toResolveCount,
  });
  const rowByPhase = new Map(
    metrics.rows.map((row) => [row.phase, row] as const),
  );
  return (
    <section
      aria-labelledby="dashboard-phases-title"
      className="card p-3 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-100 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-brand-50 p-2 text-brand-600">
              <FileText className="size-4" aria-hidden="true" />
            </span>
            <h2
              id="dashboard-phases-title"
              className="font-bold text-neutral-900 text-sm sm:text-base"
            >
              Distribución de Casos por Etapa Procesal
            </h2>
            <span className="rounded-full bg-slate-100 px-2 py-1 font-semibold text-neutral-700 text-xs">
              {metrics.totalCases} casos en total
            </span>
          </div>
          <p className="mt-1 text-neutral-500 text-xs">
            Universo: {metrics.activeCount} activos y {metrics.closedCount}{" "}
            cerrados. Los filtros y porcentajes de etapas se calculan solo sobre
            expedientes activos; los cerrados se informan aparte.
          </p>
        </div>
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filtrar etapas procesales de casos activos"
        >
          <span className="mr-1 text-neutral-500 text-xs">
            Filtrar activos:
          </span>
          {(
            [
              ["all", "Todos", metrics.filterCounts.all],
              ["onTime", "Investigación en plazo", metrics.filterCounts.onTime],
              [
                "toResolve",
                "Resolución / apelación",
                metrics.filterCounts.toResolve,
              ],
            ] as const
          ).map(([value, label, count]) => (
            <button
              key={value}
              type="button"
              onClick={() => setPhaseFilter(value)}
              aria-pressed={phaseFilter === value}
              title={`${label}: ${count} expediente${count === 1 ? "" : "s"} activo${count === 1 ? "" : "s"}`}
              className={`min-h-9 rounded-lg px-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${phaseFilter === value ? "bg-brand-600 text-white" : "bg-slate-100 text-neutral-700 hover:bg-slate-200"}`}
            >
              {label} ({count})
            </button>
          ))}
        </div>
      </div>
      {metrics.activeCount === 0 ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-secondary px-3 py-2.5">
          <p className="text-neutral-700 text-sm">
            No hay expedientes activos.{" "}
            <span className="font-semibold tabular-nums">
              {metrics.closedCount}
            </span>{" "}
            cerrados.
          </p>
          <button
            type="button"
            onClick={() => {
              onFaseSelect("Cerrados");
              onNavigate?.("causas");
            }}
            className="min-h-10 rounded-lg px-3 font-semibold text-brand-700 text-[13px] hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            Ver expedientes cerrados
          </button>
        </div>
      ) : null}
      <details
        open={metrics.activeCount > 0}
        className={metrics.activeCount === 0 ? "mt-2" : ""}
      >
        {metrics.activeCount === 0 ? (
          <summary className="min-h-10 cursor-pointer rounded-lg px-2 py-2 font-semibold text-brand-700 text-[13px] hover:bg-brand-50">
            Ver distribución completa por etapa
          </summary>
        ) : null}
        <div className={metrics.activeCount === 0 ? "mt-2" : ""}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-neutral-600 text-xs">
            <span>
              Secuencia procesal: {metrics.visibleActiveCount} activos en la
              vista
            </span>
            <span>
              {metrics.closedCount} cerrados fuera de la secuencia activa
            </span>
          </div>
          <div
            className="mt-2 flex h-2 overflow-hidden rounded-full bg-slate-100"
            role="img"
            aria-label={
              metrics.visibleActiveCount > 0
                ? `Distribución de ${metrics.visibleActiveCount} casos activos por fase`
                : "Sin casos activos para graficar"
            }
          >
            {metrics.visibleActiveCount > 0
              ? PHASE_CARDS.map(({ phase, color }) => {
                  const count = rowByPhase.get(phase)?.count ?? 0;
                  return count > 0 ? (
                    <span
                      key={phase}
                      className={color}
                      style={{
                        width: `${(count / metrics.visibleActiveCount) * 100}%`,
                      }}
                      aria-hidden="true"
                    />
                  ) : null;
                })
              : null}
          </div>
          <div className="mt-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
              {PHASE_CARDS.map(
                ({ phase, description, tone, badge, badgeTone }, index) => {
                  const row = rowByPhase.get(phase) ?? {
                    count: 0,
                    percentage: 0,
                  };
                  return (
                    <button
                      key={phase}
                      type="button"
                      onClick={() => {
                        onFaseSelect(phase);
                        onNavigate?.("causas");
                      }}
                      aria-label={`Ver expedientes activos en etapa ${phase} (${row.count})`}
                      className="flex min-h-32 flex-col rounded-xl border border-neutral-200 bg-neutral-50/60 p-2.5 text-left transition-colors sm:min-h-36 sm:p-3 hover:border-brand-300 hover:bg-brand-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded px-1.5 py-0.5 font-bold text-xs ${tone}`}
                        >
                          ETAPA {index + 1}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs ${badgeTone}`}
                        >
                          {badge}
                        </span>
                      </div>
                      <h3 className="mt-2 font-semibold text-neutral-900 text-sm">
                        {phase}
                      </h3>
                      <p className="mt-1 flex-1 text-neutral-600 text-xs leading-relaxed">
                        {description}
                      </p>
                      <div className="mt-3 flex items-end justify-between gap-2 border-t border-neutral-200 pt-2">
                        <span className="text-neutral-500 text-xs">
                          <strong className="mr-1 text-lg text-neutral-950 tabular-nums">
                            {row.count}
                          </strong>
                          activos
                        </span>
                        <span
                          className={`rounded-md px-2 py-1 font-semibold text-xs tabular-nums ${tone}`}
                        >
                          {row.percentage}%
                        </span>
                      </div>
                    </button>
                  );
                },
              )}
              <button
                type="button"
                onClick={() => {
                  onFaseSelect("Cerrados");
                  onNavigate?.("causas");
                }}
                aria-label={`Ver expedientes cerrados (${metrics.closedCount})`}
                className="flex min-h-32 flex-col rounded-xl border border-leve-200 bg-leve-50/30 p-2.5 text-left transition-colors hover:border-leve-300 hover:bg-leve-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leve-500 sm:min-h-36 sm:p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded px-1.5 py-0.5 font-bold text-leve-700 text-xs">
                    ARCHIVADOS
                  </span>
                  <Archive
                    className="size-4 text-leve-700"
                    aria-hidden="true"
                  />
                </div>
                <h3 className="mt-2 font-semibold text-neutral-900 text-sm">
                  Cerrados
                </h3>
                <p className="mt-1 flex-1 text-neutral-600 text-xs leading-relaxed">
                  Expedientes finalizados y disponibles para consulta.
                  Porcentaje sobre el total de casos.
                </p>
                <div className="mt-3 flex items-end justify-between gap-2 border-t border-leve-200 pt-2">
                  <span className="text-neutral-500 text-xs">
                    <strong className="mr-1 text-lg text-neutral-950 tabular-nums">
                      {metrics.closedCount}
                    </strong>
                    cerrados
                  </span>
                  <span className="rounded-md bg-leve-100 px-2 py-1 font-semibold text-leve-700 text-xs tabular-nums">
                    {metrics.closedPercentage}%
                  </span>
                </div>
              </button>
            </div>
            {!metrics.hasAnyCase && (
              <p className="mt-3 text-neutral-600 text-xs">
                No hay expedientes activos ni cerrados para distribuir.
              </p>
            )}
            {metrics.hasAnyCase && metrics.activeCount === 0 && (
              <p className="mt-3 text-neutral-600 text-xs">
                No hay expedientes activos; los filtros de etapas muestran 0 y
                los cerrados se contabilizan aparte.
              </p>
            )}
          </div>
        </div>
      </details>
    </section>
  );
}
