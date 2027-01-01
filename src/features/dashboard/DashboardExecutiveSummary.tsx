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
  overdueDeadlines: number;
  dueWithin48Hours: number;
  withoutDelay: number;
  onFaseSelect: () => void;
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
  overdueDeadlines,
  dueWithin48Hours,
  withoutDelay,
  onFaseSelect,
}: DashboardExecutiveSummaryProps) {
  return (
    <section
      aria-label="Resumen ejecutivo"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5"
    >
      <StatCard
        label="Expedientes abiertos"
        value={active}
        sublabel={`de ${total} expedientes del ciclo`}
        icon={Activity}
        iconBg="bg-neutral-50"
        iconColor="text-neutral-600"
        onClick={onFaseSelect}
        footer={
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-neutral-600 text-[13px]">
            <span>
              <strong className="text-neutral-900">{investigatingCount}</strong>{" "}
              en investigación
            </span>
            <span>
              <strong className="text-neutral-900">{resolvingCount}</strong> en
              resolución
            </span>
          </div>
        }
      />
      <StatCard
        label="Plazos vencidos"
        value={overdueDeadlines}
        sublabel="Plazos de investigación, resolución o apelación expirados"
        icon={overdueDeadlines > 0 ? Clock3 : CheckCircle2}
        iconBg={overdueDeadlines > 0 ? "bg-danger-50" : "bg-success-50"}
        iconColor={overdueDeadlines > 0 ? "text-danger-700" : "text-success-700"}
        isAlert={overdueDeadlines > 0}
        footer={
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-neutral-600 text-[13px]">
            <span>
              <strong className="text-neutral-900">{dueWithin48Hours}</strong>{" "}
              vencen en 48 h
            </span>
            <span>
              <strong className="text-neutral-900">{withoutDelay}</strong>{" "}
              dentro de plazo
            </span>
          </div>
        }
      />
      <StatCard
        label="Expedientes cerrados"
        value={closed}
        sublabel="Expedientes finalizados y archivados"
        icon={Archive}
        iconBg="bg-success-50"
        iconColor="text-success-700"
        valueAside={
            <span className="rounded-full bg-success-50 px-2 py-1 font-semibold text-[13px] text-success-700">
            {closureRate}% del total registrado
          </span>
        }
        footer={
          <span className="block text-neutral-600 text-[13px]">
            Disponibles en la vista de expedientes cerrados
          </span>
        }
      />
      <StatCard
        label="Anotaciones del ciclo"
        value={annotationTotal}
        sublabel="Total de anotaciones registradas en la ventana observada"
        icon={CalendarDays}
        iconBg="bg-neutral-50"
        iconColor="text-neutral-600"
        footer={
          <div className="flex flex-wrap gap-x-3 gap-y-1 font-medium text-[13px]">
            <span className="text-danger-800">
              {negativeAnnotations} negativas
            </span>
            <span className="text-success-800">
              {positiveAnnotations} positivas
            </span>
            {otherAnnotations >= 0 ? (
              <span className="text-neutral-700">
                {otherAnnotations} otras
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
        sublabel="Cierres ÷ total de expedientes registrados"
        icon={GitCompareArrows}
        iconBg="bg-brand-50"
        iconColor="text-brand-700"
        valueAside={
          <span className="rounded-full bg-brand-50 px-2 py-1 font-semibold text-[13px] text-brand-700">
            +{newThisMonth} este mes
          </span>
        }
        footer={
          <span className="block text-neutral-600 text-[13px]">
            Esta tasa no supera 100% y no es un indicador de cumplimiento legal.
          </span>
        }
      />
    </section>
  );
}
