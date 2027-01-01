/** @license SPDX-License-Identifier: Apache-2.0 */

import type { FaseProcedimental } from "../../shared/lib/types";
import { PHASE_STAGE_TONES } from "../../shared/lib/domain/phaseTones";

export interface PhaseDistributionInput {
  activePhases: Array<{ phase: FaseProcedimental }>;
  visiblePhases: Array<{ phase: FaseProcedimental }>;
  closedCount: number;
  onTimeCount: number;
  toResolveCount: number;
}

export interface PhaseDistributionRow {
  phase: FaseProcedimental;
  count: number;
  /** Porcentaje sobre los casos activos visibles en la vista. 0 si no hay activos. */
  percentage: number;
}

export interface PhaseDistributionMetrics {
  /** Universo total: activos + cerrados. */
  totalCases: number;
  activeCount: number;
  closedCount: number;
  /** Casos activos que cumplen el filtro de la vista. */
  visibleActiveCount: number;
  filterCounts: {
    all: number;
    onTime: number;
    toResolve: number;
  };
  rows: PhaseDistributionRow[];
  /** Porcentaje de cerrados sobre el universo total. 0 si no hay casos. */
  closedPercentage: number;
  hasAnyCase: boolean;
}

function percentage(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

/**
 * Calcula los indicadores de distribución separando dos universos:
 * - Etapas/filtros: solo expedientes activos (la vista visible).
 * - Cerrados: universo propio, informado como porcentaje del total.
 * Evita mezclar cerrados en el denominador de las etapas activas.
 */
export function buildPhaseDistributionMetrics(
  input: PhaseDistributionInput,
): PhaseDistributionMetrics {
  const activeCount = input.activePhases.length;
  const closedCount = input.closedCount;
  const visibleActiveCount = input.visiblePhases.length;
  const totalCases = activeCount + closedCount;
  const rows = PHASE_STAGE_TONES.map(({ phase }) => {
    const count = input.visiblePhases.filter(
      (item) => item.phase === phase,
    ).length;
    return {
      phase,
      count,
      percentage: percentage(count, visibleActiveCount),
    };
  });
  return {
    totalCases,
    activeCount,
    closedCount,
    visibleActiveCount,
    filterCounts: {
      all: activeCount,
      onTime: input.onTimeCount,
      toResolve: input.toResolveCount,
    },
    rows,
    closedPercentage: percentage(closedCount, totalCases),
    hasAnyCase: totalCases > 0,
  };
}
