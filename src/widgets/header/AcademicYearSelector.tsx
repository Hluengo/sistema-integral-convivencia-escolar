/** @license SPDX-License-Identifier: Apache-2.0 */

import {
  getAcademicYear,
  getAcademicYearOptions,
} from "@/shared/lib/academicYear";
import { useAcademicYearStore } from "@/shared/lib/stores/academicYearStore";

interface AcademicYearSelectorProps {
  tenantId: string;
}

export default function AcademicYearSelector({
  tenantId,
}: AcademicYearSelectorProps) {
  const storedYear = useAcademicYearStore(
    (state) => state.selectedYearByTenant[tenantId],
  );
  const setSelectedYear = useAcademicYearStore(
    (state) => state.setSelectedYear,
  );
  const currentYear = getAcademicYear();
  const selectedYear = storedYear ?? currentYear;

  return (
    <label className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-neutral-600">
      <span className="hidden sm:inline">Año</span>
      <select
        aria-label="Año académico"
        value={selectedYear}
        onChange={(event) =>
          setSelectedYear(tenantId, Number(event.target.value))
        }
        className="min-h-10 w-[4.25rem] rounded-lg border border-border-default bg-white px-2 text-sm font-semibold text-neutral-800 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 sm:w-24"
      >
        {getAcademicYearOptions(currentYear).map((year) => (
          <option key={year} value={year}>
            {year}
          </option>
        ))}
      </select>
    </label>
  );
}
