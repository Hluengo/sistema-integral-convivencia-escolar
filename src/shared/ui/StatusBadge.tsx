/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Badge de estado semántico (activo, cerrado, pendiente, etc.).
 * Nunca usa el color como único portador de significado: siempre lleva texto.
 */

import type { HTMLAttributes } from "react";

interface StatusBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: "active" | "closed" | "pending" | "warning" | "error" | "info";
  children: React.ReactNode;
}

const VARIANT: Record<string, string> = {
  active: "bg-success-50 text-success-700 border-success-100",
  closed: "bg-neutral-50 text-neutral-700 border-neutral-200",
  pending: "bg-warning-50 text-warning-700 border-warning-100",
  warning: "bg-warning-50 text-warning-700 border-warning-100",
  error: "bg-danger-50 text-danger-700 border-danger-100",
  info: "bg-info-50 text-info-700 border-info-100",
};

export default function StatusBadge({
  variant = "active",
  className = "",
  ...props
}: StatusBadgeProps) {
  return (
    <span
      {...props}
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-semibold text-xs whitespace-nowrap transition-colors ${VARIANT[variant] ?? VARIANT.active} ${className}`}
      data-status={variant}
    />
  );
}

StatusBadge.displayName = "StatusBadge";
