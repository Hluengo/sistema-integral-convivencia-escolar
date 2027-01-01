/** @license SPDX-License-Identifier: Apache-2.0 */

import { create } from "zustand";

interface AcademicYearState {
  selectedYearByTenant: Record<string, number>;
  setSelectedYear: (tenantId: string, year: number) => void;
}

export const useAcademicYearStore = create<AcademicYearState>((set) => ({
  selectedYearByTenant: {},
  setSelectedYear: (tenantId, year) => {
    if (!tenantId || !Number.isInteger(year) || year < 2000 || year > 2200) {
      return;
    }
    set((state) => ({
      selectedYearByTenant: {
        ...state.selectedYearByTenant,
        [tenantId]: year,
      },
    }));
  },
}));
