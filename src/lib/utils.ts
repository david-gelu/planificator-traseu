import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type NormalizedCalendarValue = Date | Date[] | (Date | null)[] | null;

function isValidDate(value: unknown): value is Date {
  return value instanceof Date && Number.isFinite(value.getTime());
}

export function normalizeCalendarValue(
  value: unknown,
): NormalizedCalendarValue {
  if (isValidDate(value)) return value;
  if (!Array.isArray(value)) return null;

  const dates = value.filter(isValidDate);
  if (dates.length === 0) return null;
  if (value.some((item) => item === null || item === undefined)) {
    return value.map((item) => (isValidDate(item) ? item : null));
  }
  return dates;
}
