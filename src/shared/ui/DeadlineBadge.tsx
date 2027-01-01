/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Badge de plazo: vigente, próximo a vencer, vencido o cumplido.
 * Nunca interpreta el cierre administrativo como acreditación legal.
 */

import type { HTMLAttributes } from "react";

interface DeadlineBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: "vigente" | "proximo" | "vencido" | "cumplido";
  children: React.ReactNode;
}

const VARIANT: Record<string, string> = {
  vigente: "bg-success-50 text-success-700 border-success-100",
  proximo: "bg-warning-50 text-warning-700 border-warning-100",
  vencido: "bg-danger-50 text-danger-700 border-danger-100",
  cumplido: "bg-neutral-50 text-neutral-700 border-neutral-200",
};

export default function DeadlineBadge({
  variant = "vigente",
  className = "",
  ...props
}: DeadlineBadgeProps) {
  return (
    <span
      {...props}
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-semibold text-xs whitespace-nowrap transition-colors ${VARIANT[variant] ?? VARIANT.vigente} ${className}`}
      data-deadline={variant}
    />
  );
}

DeadlineBadge.displayName = "DeadlineBadge";
