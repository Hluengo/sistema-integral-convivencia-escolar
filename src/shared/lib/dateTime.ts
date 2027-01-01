/** @license SPDX-License-Identifier: Apache-2.0 */

import { CHILE_TIME_ZONE } from "./dateUtils";

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function getValidDate(value: string): Date | null {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatCivilDateParts(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: CHILE_TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(date);
  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );
  return `${values.day}/${values.month}/${values.year}`;
}

export function formatChileDate(
  value?: string | null,
  emptyValue = "—",
): string {
  if (!value) return emptyValue;

  const dateOnlyMatch = DATE_ONLY_PATTERN.exec(value);
  if (dateOnlyMatch) {
    const [, year, month, day] = dateOnlyMatch;
    return `${day}/${month}/${year}`;
  }

  const date = getValidDate(value);
  if (!date) return value;

  return formatCivilDateParts(date);
}

export function formatChileLongDate(value?: string | null): string {
  if (!value) return "-";
  const dateOnlyMatch = DATE_ONLY_PATTERN.exec(value);
  const date = dateOnlyMatch
    ? new Date(`${value}T12:00:00.000Z`)
    : getValidDate(value);
  if (!date || Number.isNaN(date.getTime())) return value;
  const formatted = new Intl.DateTimeFormat("es-CL", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: CHILE_TIME_ZONE,
  }).format(date);
  return formatted.charAt(0).toLocaleUpperCase("es-CL") + formatted.slice(1);
}

export function formatChileDateTime(
  value?: string | null,
  emptyValue = "—",
): string {
  if (!value) return emptyValue;

  const dateOnlyMatch = DATE_ONLY_PATTERN.exec(value);
  if (dateOnlyMatch) return formatChileDate(value, emptyValue);

  const date = getValidDate(value);
  if (!date) return value;

  const time = new Intl.DateTimeFormat("es-CL", {
    timeZone: CHILE_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
  return `${formatCivilDateParts(date)} · ${time}`;
}
