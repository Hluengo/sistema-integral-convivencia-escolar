/** @license SPDX-License-Identifier: Apache-2.0 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildPhaseDistributionMetrics } from "./phaseDistributionMetrics";

describe("buildPhaseDistributionMetrics", () => {
  it("separa activos, cerrados y el total sin mezclar el filtro Todos", () => {
    const metrics = buildPhaseDistributionMetrics({
      activePhases: [
        { phase: "Recepción" },
        { phase: "Investigación" },
        { phase: "Investigación" },
      ],
      visiblePhases: [
        { phase: "Recepción" },
        { phase: "Investigación" },
        { phase: "Investigación" },
      ],
      closedCount: 47,
      onTimeCount: 2,
      toResolveCount: 0,
    });

    assert.equal(metrics.totalCases, 50);
    assert.equal(metrics.filterCounts.all, 3);
    assert.equal(metrics.visibleActiveCount, 3);
    assert.equal(metrics.closedPercentage, 94);
    assert.equal(
      metrics.rows.reduce((sum, row) => sum + row.count, 0),
      metrics.visibleActiveCount,
    );
  });

  it("mantiene ceros coherentes cuando no hay activos ni cerrados", () => {
    const metrics = buildPhaseDistributionMetrics({
      activePhases: [],
      visiblePhases: [],
      closedCount: 0,
      onTimeCount: 0,
      toResolveCount: 0,
    });

    assert.equal(metrics.hasAnyCase, false);
    assert.equal(metrics.totalCases, 0);
    assert.equal(metrics.filterCounts.all, 0);
    assert.ok(metrics.rows.every((row) => row.count === 0 && row.percentage === 0));
  });

  it("presenta cerrados aunque no existan casos activos", () => {
    const metrics = buildPhaseDistributionMetrics({
      activePhases: [],
      visiblePhases: [],
      closedCount: 4,
      onTimeCount: 0,
      toResolveCount: 0,
    });

    assert.equal(metrics.hasAnyCase, true);
    assert.equal(metrics.closedPercentage, 100);
    assert.equal(metrics.visibleActiveCount, 0);
  });
});
