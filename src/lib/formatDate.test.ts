import { describe, it, expect } from 'vitest';
import { formatDate, formatDateTime } from './formatDate';

describe('formatDate', () => {
  it('formats a date string to French locale', () => {
    const result = formatDate('2026-05-17');
    expect(result).toContain('2026');
    expect(result).toContain('mai');
  });

  it('formats a Date object', () => {
    const result = formatDate(new Date('2026-01-15'));
    expect(result).toContain('2026');
    expect(result).toContain('janvier');
  });

  it('returns empty string for invalid input', () => {
    expect(formatDate(null)).toBe('');
    expect(formatDate(undefined)).toBe('');
    expect(formatDate('invalid')).toBe('');
  });
});

describe('formatDateTime', () => {
  it('includes time in the output', () => {
    const result = formatDateTime('2026-05-17T14:30:00');
    expect(result).toContain('2026');
    expect(result).toContain('mai');
    expect(result).toContain('14');
  });
});
