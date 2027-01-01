/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Badge de estado de evidencia/documento de una actuación.
 * Separa el estado del plazo y del procedimiento.
 */

import type { HTMLAttributes } from "react";

interface EvidenceBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: "documentada" | "registrada_sin_respaldo" | "pendiente" | "no_aplica" | "rectificada" | "invalidada";
  children: React.ReactNode;
}

const VARIANT: Record<string, string> = {
  documentada: "bg-success-50 text-success-700 border-success-100",
  registrada_sin_respaldo: "bg-warning-50 text-warning-700 border-warning-100",
  pendiente: "bg-neutral-50 text-neutral-700 border-neutral-200",
  no_aplica: "bg-info-50 text-info-700 border-info-100",
  rectificada: "bg-warning-50 text-warning-700 border-warning-100",
  invalidada: "bg-danger-50 text-danger-700 border-danger-100",
};

export default function EvidenceBadge({
  variant = "pendiente",
  className = "",
  ...props
}: EvidenceBadgeProps) {
  return (
    <span
      {...props}
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-semibold text-xs whitespace-nowrap transition-colors ${VARIANT[variant] ?? VARIANT.pendiente} ${className}`}
      data-evidence={variant}
    />
  );
}

EvidenceBadge.displayName = "EvidenceBadge";
