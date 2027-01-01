/** @license SPDX-License-Identifier: Apache-2.0 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getAcademicYear, getAcademicYearOptions } from "./academicYear";

describe("academicYear", () => {
  it("starts the school year in March in the Chile timezone", () => {
    assert.equal(getAcademicYear(new Date("2026-02-28T23:30:00-03:00")), 2025);
    assert.equal(getAcademicYear(new Date("2026-03-01T00:00:00-03:00")), 2026);
  });

  it("handles the Chile daylight-saving offset at the year boundary", () => {
    assert.equal(getAcademicYear(new Date("2026-03-01T03:30:00Z")), 2026);
    assert.equal(getAcademicYear(new Date("2026-02-28T23:30:00Z")), 2025);
  });

  it("offers a descending bounded range that always includes the current year", () => {
    assert.deepEqual(getAcademicYearOptions(2026, 4), [2026, 2025, 2024, 2023]);
    assert.deepEqual(getAcademicYearOptions(2001, 5), [2001, 2000]);
    assert.equal(getAcademicYearOptions(2026).length, 27);
  });
});
