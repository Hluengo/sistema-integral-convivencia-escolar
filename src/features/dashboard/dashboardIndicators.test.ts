/** @license SPDX-License-Identifier: Apache-2.0 */

import assert from "node:assert/strict";
import test from "node:test";
import { splitAnnotationTotals } from "../../features/dashboard/dashboardTrends";

test("splitAnnotationTotals desglosa totales sin producir otros negativos", () => {
  const r = splitAnnotationTotals({ total: 1251, negative: 744, positive: 332 });
  assert.strictEqual(r.total, 1251);
  assert.strictEqual(r.negative, 744);
  assert.strictEqual(r.positive, 332);
  assert.strictEqual(r.other, 175);
  assert.strictEqual(r.negative + r.positive + r.other, r.total);
});

test("splitAnnotationTotals limita 'otras' a cero cuando los subtotales superan el total", () => {
  const r = splitAnnotationTotals({ total: 100, negative: 60, positive: 60 });
  assert.strictEqual(r.other, 0);
  assert.strictEqual(r.negative + r.positive + r.other, 120);
});

test("splitAnnotationTotals con cero en todas las categorías", () => {
  const r = splitAnnotationTotals({ total: 0, negative: 0, positive: 0 });
  assert.deepStrictEqual(r, { total: 0, negative: 0, positive: 0, other: 0 });
});
