/** @license SPDX-License-Identifier: Apache-2.0 */

import {
  Activity,
  CalendarDays,
  CheckCircle2,
  Clock3,
  GitCompareArrows,
  Archive,
} from "lucide-react";
import StatCard from "../../shared/ui/StatCard";
import { formatChileNumber } from "../../shared/lib/numberFormat";

interface DashboardExecutiveSummaryProps {
  total: number;
  newThisMonth: number;
  closed: number;
  closureRate: number;
  active: number;
  investigatingCount: number;
  resolvingCount: number;
  annotationTotal: number;
  negativeAnnotations: number;
  positiveAnnotations: number;
  otherAnnotations: number;
  annotationPeriod: string;
  overdueDeadlines: number;
  dueWithin48Hours: number;
  withoutDelay: number;
  onFaseSelect: () => void;
  onClosedSelect: () => void;
}

export default function DashboardExecutiveSummary({
  total,
  newThisMonth,
  closed,
  closureRate,
  active,
  investigatingCount,
  resolvingCount,
  annotationTotal,
  negativeAnnotations,
  positiveAnnotations,
  otherAnnotations,
  annotationPeriod,
  overdueDeadlines,
  dueWithin48Hours,
  withoutDelay,
  onFaseSelect,
  onClosedSelect,
}: DashboardExecutiveSummaryProps) {
  return (
    <section
      aria-label="Resumen ejecutivo"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5"
    >
      <StatCard
        label="Expedientes abiertos"
        value={active}
        sublabel={`de ${total} del ciclo`}
        icon={Activity}
        iconBg="bg-neutral-50"
        iconColor="text-neutral-600"
        onClick={onFaseSelect}
        footer={
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-neutral-600 text-[13px]">
            <span>
              <strong className="text-neutral-900 tabular-nums">
                {formatChileNumber(investigatingCount)}
              </strong>{" "}
              en investigación
            </span>
            <span>
              <strong className="text-neutral-900 tabular-nums">
                {formatChileNumber(resolvingCount)}
              </strong>{" "}
              en resolución
            </span>
          </div>
        }
      />
      <StatCard
        label="Plazos vencidos"
        value={overdueDeadlines}
        sublabel="Investigación, resolución o apelación"
        icon={overdueDeadlines > 0 ? Clock3 : CheckCircle2}
        iconBg={overdueDeadlines > 0 ? "bg-danger-50" : "bg-success-50"}
        iconColor={
          overdueDeadlines > 0 ? "text-danger-700" : "text-success-700"
        }
        isAlert={overdueDeadlines > 0}
        footer={
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-neutral-600 text-[13px]">
            <span>
              <strong className="text-neutral-900 tabular-nums">
                {formatChileNumber(dueWithin48Hours)}
              </strong>{" "}
              vencen en 48 h
            </span>
            <span>
              <strong className="text-neutral-900 tabular-nums">
                {formatChileNumber(withoutDelay)}
              </strong>{" "}
              dentro de plazo
            </span>
          </div>
        }
      />
      <StatCard
        label="Expedientes cerrados"
        value={closed}
        sublabel="Finalizados o archivados"
        icon={Archive}
        iconBg="bg-success-50"
        iconColor="text-success-700"
        footer={
          <button
            type="button"
            onClick={onClosedSelect}
            className="min-h-8 rounded-md px-1 text-left font-semibold text-brand-700 text-[13px] hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            Ver expedientes cerrados
          </button>
        }
      />
      <StatCard
        label="Anotaciones recientes"
        value={annotationTotal}
        sublabel={annotationPeriod}
        icon={CalendarDays}
        iconBg="bg-neutral-50"
        iconColor="text-neutral-600"
        footer={
          <div className="flex flex-wrap gap-x-2 gap-y-1 font-medium text-[13px]">
            <span className="text-danger-800 tabular-nums">
              {formatChileNumber(negativeAnnotations)} negativas
            </span>
            <span className="text-success-800 tabular-nums">
              {formatChileNumber(positiveAnnotations)} positivas
            </span>
            {otherAnnotations >= 0 ? (
              <span className="text-neutral-700 tabular-nums">
                {formatChileNumber(otherAnnotations)} otras
              </span>
            ) : (
              <span
                className="text-warning-700"
                title="Los subtotales visibles superan el total; revisar la fuente de datos."
              >
                Desglose inconsistente
              </span>
            )}
          </div>
        }
      />
      <StatCard
        label="Tasa de cierre"
        value={`${closureRate}%`}
        sublabel="Cierres sobre el total del ciclo"
        icon={GitCompareArrows}
        iconBg="bg-brand-50"
        iconColor="text-brand-700"
        helpText="Proporción de expedientes cerrados respecto del total registrado. No representa cumplimiento legal."
        valueAside={
          <span className="rounded-full bg-brand-50 px-2 py-1 font-semibold text-[13px] text-brand-700">
            +{formatChileNumber(newThisMonth)} este mes
          </span>
        }
      />
    </section>
  );
}
