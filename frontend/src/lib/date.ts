/**
 * Helpers for the "YYYY.MM" year-month strings used throughout the site data
 * (e.g. "2024.10"), plus the literal "Present" for ongoing ranges.
 */
export type YearMonth = string;

export const PRESENT = 'Present';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Format "2024.10" → "Oct 2024". "Present" is returned unchanged. */
export function formatDate(d: YearMonth): string {
  if (d === PRESENT) return PRESENT;
  const [year, month] = d.split('.');
  return `${MONTHS[Number(month) - 1]} ${year}`;
}

/** Format a start/end pair as "Oct 2024 - Feb 2025". */
export function formatRange(start: YearMonth, end: YearMonth): string {
  return `${formatDate(start)} - ${formatDate(end)}`;
}

/** Numeric sort key: "2026.08" → 202608; "Present" sorts after every date. */
export function sortKey(d: YearMonth): number {
  return d === PRESENT ? 999999 : Number(d.replace('.', ''));
}

/** The year part of "2024.10" → "2024". */
export function yearOf(d: YearMonth): string {
  return d.split('.')[0];
}
