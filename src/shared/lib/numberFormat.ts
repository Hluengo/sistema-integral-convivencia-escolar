/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const CHILE_NUMBER_FORMAT = new Intl.NumberFormat("es-CL", {
  maximumFractionDigits: 2,
});

export function formatChileNumber(value: number): string {
  return CHILE_NUMBER_FORMAT.format(value);
}
