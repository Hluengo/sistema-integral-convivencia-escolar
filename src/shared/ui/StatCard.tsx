/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Tarjeta de indicador ejecutivo: valor grande, etiqueta breve, icono discreto,
 * información secundaria y acción contextual opcional. Diseño compacto y homogéneo.
 */

import type { ReactNode } from "react";
import { Info, TrendingDown, TrendingUp } from "lucide-react";
import { formatChileNumber } from "../lib/numberFormat";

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
  helpText?: string;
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
  helpText,
}: StatCardProps) {
  const Comp = onClick ? "button" : "div";
  const interactionProps = onClick
    ? {
        onClick,
        type: "button" as const,
        "aria-label": `Ver detalles de ${label}`,
      }
    : {};
  const displayValue =
    typeof value === "number" ? formatChileNumber(value) : value;

  return (
    <Comp
      {...interactionProps}
      className={`group relative grid h-full w-full grid-rows-[2.5rem_2.5rem_2.5rem_minmax(2rem,1fr)] gap-y-1 rounded-xl border border-border-default bg-white p-4 shadow-xs transition-colors duration-150 ${onClick ? "cursor-pointer hover:border-brand-200 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-500" : ""}`}
    >
      <div className="flex min-w-0 items-center justify-between gap-2">
        <span className="line-clamp-2 min-w-0 font-medium text-neutral-700 text-sm leading-4">
          {label}
        </span>
        <div className="flex shrink-0 items-center gap-1">
          {helpText ? (
            <span className="group/help relative inline-flex">
              <button
                type="button"
                aria-label={`Información sobre ${label}`}
                title={helpText}
                className="inline-flex size-7 items-center justify-center rounded-md text-neutral-500 hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <Info className="size-4" aria-hidden="true" />
              </button>
              <span
                role="tooltip"
                className="pointer-events-none absolute right-0 top-full z-20 mt-1 hidden w-56 rounded-lg border border-border-default bg-white p-2 text-left text-xs font-normal leading-4 text-neutral-700 shadow-md group-hover/help:block group-focus-within/help:block"
              >
                {helpText}
              </span>
            </span>
          ) : null}
          <span
            className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${iconBg}`}
          >
            <Icon className={`size-4 ${iconColor}`} aria-hidden="true" />
          </span>
        </div>
      </div>

      <div className="flex min-w-0 items-center justify-between gap-2">
        <span
          data-testid="stat-card-value"
          className={`min-w-0 font-semibold tabular-nums text-[30px] leading-none tracking-tight ${isAlert ? "text-danger-700" : "text-neutral-900"}`}
        >
          {displayValue}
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
      <p className="line-clamp-2 text-neutral-600 text-[13px] leading-4">
        {sublabel || "\u00a0"}
      </p>
      <div className="self-end">
        {footer ? (
          <div className="border-border-default border-t pt-2">{footer}</div>
        ) : null}
      </div>
    </Comp>
  );
}

StatCard.displayName = "StatCard";
