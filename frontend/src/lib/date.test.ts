import { describe, expect, it } from 'vitest';
import { formatDate, formatRange, PRESENT, sortKey, yearOf } from './date';
import { formatBytes } from './bytes';

describe('date helpers', () => {
  it('formats year-month strings', () => {
    expect(formatDate('2024.10')).toBe('Oct 2024');
    expect(formatDate('2019.01')).toBe('Jan 2019');
    expect(formatDate(PRESENT)).toBe('Present');
    expect(formatRange('2024.07', 'Present')).toBe('Jul 2024 - Present');
  });

  it('sorts chronologically with Present last', () => {
    const dates = ['2025.01', 'Present', '2024.12', '2024.02'];
    expect([...dates].sort((a, b) => sortKey(a) - sortKey(b))).toEqual([
      '2024.02',
      '2024.12',
      '2025.01',
      'Present',
    ]);
  });

  it('extracts the year', () => {
    expect(yearOf('2023.11')).toBe('2023');
  });
});

describe('formatBytes', () => {
  it.each([
    [0, '0 B'],
    [1023, '1023 B'],
    [1024, '1.0 KB'],
    [1536, '1.5 KB'],
    [1024 * 1024, '1.00 MB'],
    [5.5 * 1024 * 1024, '5.50 MB'],
  ])('%i -> %s', (bytes, expected) => {
    expect(formatBytes(bytes)).toBe(expected);
  });
});
