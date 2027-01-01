/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Tarjeta de indicador ejecutivo: valor grande, etiqueta breve, icono discreto,
 * información secundaria y acción contextual opcional. Diseño compacto y homogéneo.
 */

import type { ReactNode } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";

interface StatCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: React.ElementType;
  iconBg?: string;
  iconColor?: string;
  onClick?: () => void;
  isAlert?: boolean;
  footer?: ReactNode;
  valueAside?: ReactNode;
  trend?: { value: string; positive: boolean };
}

const ICON_DEFAULT = "bg-brand-50 text-brand-700";

export default function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  iconBg = ICON_DEFAULT,
  iconColor = "text-brand-700",
  onClick,
  isAlert = false,
  footer,
  valueAside,
  trend,
}: StatCardProps) {
  const Comp = onClick ? "button" : "div";
  const interactionProps = onClick
    ? {
        onClick,
        type: "button" as const,
        "aria-label": `Ver detalles de ${label}`,
      }
    : {};

  return (
    <Comp
      {...interactionProps}
      className={`group relative flex h-full w-full flex-col rounded-xl border border-border-default bg-white p-5 shadow-xs transition-colors duration-150 ${onClick ? "cursor-pointer hover:border-brand-200 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-500" : ""}`}
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="font-medium text-neutral-600 text-[13px]">
            {label}
          </span>
          {sublabel && (
            <span className="mt-1 block text-neutral-500 text-[13px] leading-5">
              {sublabel}
            </span>
          )}
        </div>
        <div className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${iconBg}`}>
          <Icon className={`size-[18px] ${iconColor}`} aria-hidden="true" />
        </div>
      </div>

      <div className="flex items-baseline justify-between gap-2">
        <span
          className={`font-semibold tabular-nums text-[32px] leading-none tracking-tight ${isAlert ? "text-danger-700" : "text-neutral-900"}`}
        >
          {value}
        </span>
        {valueAside ? <span className="min-w-0">{valueAside}</span> : null}
        {trend && (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold text-xs ${
              trend.positive
                ? "bg-success-50 text-success-700"
                : "bg-danger-50 text-danger-700"
            }`}
          >
            {trend.positive ? (
              <TrendingUp className="h-3 w-3" aria-hidden="true" />
            ) : (
              <TrendingDown className="h-3 w-3" aria-hidden="true" />
            )}
            {trend.value}
          </span>
        )}
      </div>
      {footer ? (
        <div className="mt-4 border-border-default border-t pt-3">{footer}</div>
      ) : null}
    </Comp>
  );
}

StatCard.displayName = "StatCard";
