const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Format "2024.10" → "Oct 2024". "Present" is returned unchanged. */
export function formatDate(d: string): string {
  if (d === 'Present') return 'Present';
  const [year, month] = d.split('.');
  return `${MONTHS[Number(month) - 1]} ${year}`;
}

/** Format a start/end pair as "Oct 2024 - Feb 2025". */
export function formatRange(start: string, end: string): string {
  return `${formatDate(start)} - ${formatDate(end)}`;
}

export const SITE_NAME = 'Ruiheng Shao';
