/** @license SPDX-License-Identifier: Apache-2.0 */

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { useAcademicYearStore } from "./academicYearStore";

describe("academicYearStore", () => {
  beforeEach(() => {
    useAcademicYearStore.setState({ selectedYearByTenant: {} });
  });

  it("keeps selections separate by tenant", () => {
    const { setSelectedYear } = useAcademicYearStore.getState();
    setSelectedYear("tenant-a", 2025);
    setSelectedYear("tenant-b", 2026);

    assert.deepEqual(useAcademicYearStore.getState().selectedYearByTenant, {
      "tenant-a": 2025,
      "tenant-b": 2026,
    });
  });

  it("ignores invalid tenant ids and years", () => {
    const { setSelectedYear } = useAcademicYearStore.getState();
    setSelectedYear("", 2026);
    setSelectedYear("tenant-a", 1999);
    setSelectedYear("tenant-a", 2201);
    setSelectedYear("tenant-a", 2026.5);

    assert.deepEqual(useAcademicYearStore.getState().selectedYearByTenant, {});
  });
});
