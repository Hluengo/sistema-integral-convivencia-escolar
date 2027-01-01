/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  BarChart3,
  CalendarClock,
  ClipboardList,
  Gauge,
  ShieldAlert,
  TrendingUp,
  Sparkles,
} from "lucide-react";
import type { Causa } from "../../shared/lib/types";
import {
  TrendChart,
  type ChartSeriesItem,
  type TrendChartPoint,
} from "../../shared/ui/charts";
import {
  buildDashboardTrendSummary,
  type AnnotationTrendRecord,
  type DashboardTrendPoint,
} from "./dashboardTrends";

type TrendMode = "cases" | "annotations";

interface DashboardTrendsPanelProps {
  causas: Causa[];
  schoolYear?: number;
  annotationTrends?: AnnotationTrendRecord[];
  annotationTrendLoading?: boolean;
  annotationTrendError?: Error | null;
}

const TREND_MODE_OPTIONS: Array<{
  id: TrendMode;
  label: string;
  icon: typeof Activity;
}> = [
  { id: "cases", label: "Expedientes", icon: Activity },
  { id: "annotations", label: "Anotaciones", icon: ClipboardList },
];

const TREND_MONTH_COUNT = 6;

const MODE_HELPER_TEXT: Record<TrendMode, string> = {
  cases: "Aperturas, cierres y brecha mensual.",
  annotations: "Comparación mensual entre anotaciones positivas y negativas.",
};

function getSeriesForPoint(
  point: DashboardTrendPoint,
  mode: TrendMode,
): ChartSeriesItem[] {
  if (mode === "annotations") {
    return [
      {
        label: "Total Mensual",
        value: point.annotations,
        className: "bg-slate-700",
      },
      {
        label: "Positivas",
        value: point.positiveAnnotations,
        className: "bg-teal-600",
      },
      {
        label: "Negativas",
        value: point.negativeAnnotations,
        className: "bg-blue-300",
      },
      {
        label: "Alta gravedad",
        value: point.highSeverityAnnotations,
        className: "bg-red-600",
      },
    ];
  }

  return [
    { label: "Aperturas", value: point.opened, className: "bg-brand-600" },
    { label: "Cierres", value: point.closed, className: "bg-leve-500" },
    {
      label: "Brecha",
      value: Math.max(point.netLoad, 0),
      className: "bg-grave-500",
    },
  ];
}

function getModeTotals(
  points: DashboardTrendPoint[],
  mode: TrendMode,
): ChartSeriesItem[] {
  return getSeriesForPoint(
    points.reduce(
      (acc, point) => ({
        ...acc,
        opened: acc.opened + point.opened,
        closed: acc.closed + point.closed,
        netLoad: acc.netLoad + point.netLoad,
        highSeverity: acc.highSeverity + point.highSeverity,
        annotations: acc.annotations + point.annotations,
        positiveAnnotations:
          acc.positiveAnnotations + point.positiveAnnotations,
        negativeAnnotations:
          acc.negativeAnnotations + point.negativeAnnotations,
        highSeverityAnnotations:
          acc.highSeverityAnnotations + point.highSeverityAnnotations,
      }),
      {
        key: "total",
        label: "total",
        opened: 0,
        closed: 0,
        netLoad: 0,
        closureRate: 0,
        highSeverity: 0,
        annotations: 0,
        positiveAnnotations: 0,
        negativeAnnotations: 0,
        highSeverityAnnotations: 0,
        positiveAnnotationShare: 0,
        negativeAnnotationShare: 0,
        highSeverityAnnotationShare: 0,
        isObserved: true,
        isCurrentMonth: false,
      },
    ),
    mode,
  );
}

function SummaryMetric({
  icon: Icon,
  label,
  value,
  helper,
  tone,
}: {
  icon: typeof Activity;
  label: string;
  value: string | number;
  helper: string;
  tone: "neutral" | "brand" | "grave" | "leve";
}) {
  const toneClasses = {
    neutral: "bg-neutral-100 text-neutral-700",
    brand: "bg-brand-100 text-brand-800",
    grave: "bg-grave-100 text-neutral-800",
    leve: "bg-leve-100 text-neutral-800",
  };

  return (
    <div className="px-3 py-2.5 sm:border-r sm:last:border-r-0">
      <div className="flex items-center gap-2">
        <span className={`rounded-lg p-1.5 ${toneClasses[tone]}`}>
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <span className="font-semibold text-neutral-600 text-xs">{label}</span>
      </div>
      <p className="mt-2 font-bold text-2xl text-neutral-900 tabular-nums">
        {value}
      </p>
      <p className="mt-0.5 text-neutral-600 text-xs">{helper}</p>
    </div>
  );
}

export default function DashboardTrendsPanel({
  causas,
  schoolYear,
  annotationTrends = [],
  annotationTrendLoading = false,
  annotationTrendError = null,
}: DashboardTrendsPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [mode, setMode] = useState<TrendMode>("annotations");
  const summary = useMemo(
    () =>
      buildDashboardTrendSummary(
        causas,
        annotationTrends,
        undefined,
        TREND_MONTH_COUNT,
        schoolYear,
      ),
    [causas, annotationTrends, schoolYear],
  );
  const observedPoints = summary.points.filter((point) => point.isObserved);
  const activeModeTotals = getModeTotals(observedPoints, mode);
  const chartPoints: TrendChartPoint[] = summary.points.map((point) => ({
    key: point.key,
    label: point.label,
    series: getSeriesForPoint(point, mode),
    primary:
      mode === "cases"
        ? `${point.opened} apert. · ${point.closed} cierres`
        : `${point.annotations} total · ${point.positiveAnnotations} pos. · ${point.negativeAnnotations} neg.`,
    secondary:
      mode === "cases"
        ? point.netLoad > 0
          ? `Brecha ${point.netLoad}`
          : "Sin brecha"
        : `${point.positiveAnnotationShare}% positivas · ${point.negativeAnnotationShare}% negativas`,
    isObserved: point.isObserved,
    isCurrent: point.isCurrentMonth,
  }));
  const hasData = summary.points.some(
    (point) => point.opened > 0 || point.closed > 0 || point.annotations > 0,
  );

  if (!hasData && !annotationTrendLoading && !annotationTrendError) return null;

  return (
    <section className="card p-3 sm:p-5" aria-label="Tendencias de anotaciones">
      <button
        type="button"
        aria-controls="dashboard-trend-details"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
        className="flex min-h-11 w-full items-center justify-between text-left text-sm font-semibold sm:hidden"
      >
        Tendencias mensuales{" "}
        <span className="text-brand-700">
          {expanded ? "Ocultar" : "Ver detalle"}
        </span>
      </button>
      <div
        id="dashboard-trend-details"
        className={expanded ? "block" : "hidden sm:block"}
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="mb-2 flex items-center gap-2">
              <div className="rounded-lg bg-neutral-100 p-1.5">
                <TrendingUp
                  className="h-3.5 w-3.5 text-neutral-500"
                  aria-hidden="true"
                />
              </div>
              <h2
                id="dashboard-trends-title"
                className="font-semibold text-neutral-800 text-sm"
              >
                Tendencias de Anotaciones – Últimos 6 Meses
              </h2>
            </div>
            <p className="max-w-2xl text-neutral-600 text-sm">
              Datos observados de los últimos 6 meses hasta{" "}
              <span className="font-semibold capitalize text-neutral-800">
                {summary.lastObservedMonthLabel}
              </span>
              .
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 font-medium text-neutral-600">
              <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
              {summary.observedMonthCount} meses observados
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 font-medium text-neutral-600">
              <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
              Cierre {summary.closureRate}%
            </span>
          </div>
        </div>
        <p className="mt-2 text-neutral-600 text-xs">
          Tasa de cierre = cierres registrados ÷ aperturas registradas en los
          meses observados de esta ventana. Puede superar 100% si se cerraron
          expedientes abiertos antes de la ventana.
        </p>

        <div className="hidden">
          <SummaryMetric
            icon={Activity}
            label="Aperturas"
            value={summary.openedTotal}
            helper={`${summary.closedTotal} cierres registrados`}
            tone="brand"
          />
          <SummaryMetric
            icon={Gauge}
            label="Brecha"
            value={Math.max(summary.netLoadTotal, 0)}
            helper={
              summary.netLoadTotal > 0
                ? "aperturas sobre cierres"
                : "sin brecha observada"
            }
            tone={summary.netLoadTotal > 0 ? "grave" : "leve"}
          />
          <SummaryMetric
            icon={ClipboardList}
            label="Anotaciones"
            value={annotationTrendLoading ? "..." : summary.annotationTotal}
            helper={`${summary.positiveAnnotationShare}% positivas · ${summary.negativeAnnotationShare}% negativas`}
            tone="neutral"
          />
          <SummaryMetric
            icon={ShieldAlert}
            label="Alta gravedad"
            value={
              annotationTrendLoading
                ? "..."
                : summary.highSeverityAnnotationTotal
            }
            helper={`${summary.highSeverityAnnotationShare}% de las anotaciones`}
            tone="grave"
          />
        </div>

        <div className="mt-3 rounded-lg border border-brand-100 sm:mt-4 bg-brand-50 px-4 py-3">
          <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
            <div className="min-w-0">
              <div className="flex items-start gap-2">
                <Sparkles
                  className="mt-0.5 size-4 shrink-0 text-brand-600"
                  aria-hidden="true"
                />
                <p className="font-semibold text-brand-900 text-sm">
                  {summary.primaryInsight}
                </p>
              </div>
              <p className="mt-1 text-brand-800 text-xs">
                {summary.secondaryInsight}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3
                className="h-4 w-4 text-neutral-500"
                aria-hidden="true"
              />
              <p className="font-semibold text-neutral-700 text-sm">
                Vista mensual
              </p>
            </div>
            <p className="mt-1 text-neutral-500 text-xs">
              {MODE_HELPER_TEXT[mode]}
            </p>
          </div>
          <div className="inline-flex w-full rounded-lg border border-neutral-200 bg-neutral-50 p-1 sm:w-auto">
            {TREND_MODE_OPTIONS.map((option) => {
              const Icon = option.icon;
              const active = mode === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMode(option.id)}
                  className={`flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-md px-3 font-semibold text-xs transition-colors sm:flex-none ${
                    active
                      ? "bg-white text-neutral-900 shadow-sm"
                      : "text-neutral-500 hover:bg-white/70 hover:text-neutral-800"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-3">
          <TrendChart
            points={chartPoints}
            legend={activeModeTotals}
            title="Resumen mensual"
            description="Meses futuros se muestran pendientes."
            badge={
              TREND_MODE_OPTIONS.find((option) => option.id === mode)?.label ??
              "Vista"
            }
            activeLabel="Mes actual"
            dashboard
          />
        </div>

        {annotationTrendError ? (
          <div
            role="alert"
            className="mt-4 flex items-center gap-2 rounded-lg border border-grave-200 bg-grave-50 px-3 py-2 text-grave-700 text-xs"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            No se pudieron cargar las tendencias de anotaciones.
          </div>
        ) : null}

        <div className="relative overflow-hidden">
          <table className="sr-only">
            <caption>Tendencias mensuales de los últimos 6 meses</caption>
            <thead>
              <tr>
                <th scope="col">Mes</th>
                <th scope="col">Observado</th>
                <th scope="col">Aperturas</th>
                <th scope="col">Cierres</th>
                <th scope="col">Brecha</th>
                <th scope="col">Tasa de cierre</th>
                <th scope="col">Alta gravedad</th>
                <th scope="col">Anotaciones</th>
                <th scope="col">Anotaciones positivas</th>
                <th scope="col">Anotaciones negativas</th>
                <th scope="col">Anotaciones de alta gravedad</th>
                <th scope="col">Porcentaje negativas</th>
                <th scope="col">Porcentaje positivas</th>
              </tr>
            </thead>
            <tbody>
              {summary.points.map((point) => (
                <tr key={point.key}>
                  <td>{point.label}</td>
                  <td>{point.isObserved ? "Sí" : "Pendiente"}</td>
                  <td>{point.opened}</td>
                  <td>{point.closed}</td>
                  <td>{point.netLoad}</td>
                  <td>{point.closureRate}%</td>
                  <td>{point.highSeverity}</td>
                  <td>{point.annotations}</td>
                  <td>{point.positiveAnnotations}</td>
                  <td>{point.negativeAnnotations}</td>
                  <td>{point.highSeverityAnnotations}</td>
                  <td>{point.negativeAnnotationShare}%</td>
                  <td>{point.positiveAnnotationShare}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
