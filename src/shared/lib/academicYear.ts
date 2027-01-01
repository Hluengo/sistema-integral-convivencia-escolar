/** @license SPDX-License-Identifier: Apache-2.0 */

import { CHILE_TIME_ZONE } from "./dateUtils";

const FIRST_SUPPORTED_ACADEMIC_YEAR = 2000;
const LAST_SUPPORTED_ACADEMIC_YEAR = 2200;

export function getAcademicYear(referenceDate = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: CHILE_TIME_ZONE,
    year: "numeric",
    month: "numeric",
  }).formatToParts(referenceDate);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  if (!Number.isInteger(year) || !Number.isInteger(month)) {
    return referenceDate.getUTCFullYear();
  }
  return month < 3 ? year - 1 : year;
}

export function getAcademicYearOptions(
  currentYear: number,
  count = currentYear - FIRST_SUPPORTED_ACADEMIC_YEAR + 1,
): number[] {
  if (!Number.isInteger(currentYear) || !Number.isInteger(count) || count < 1) {
    return [];
  }
  return Array.from(
    { length: count },
    (_, index) => currentYear - index,
  ).filter(
    (year) =>
      year >= FIRST_SUPPORTED_ACADEMIC_YEAR &&
      year <= LAST_SUPPORTED_ACADEMIC_YEAR,
  );
}
