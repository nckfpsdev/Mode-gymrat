import { describe, expect, it } from 'vitest';
import { addDays, dayKey, weekStart, zonedToInstant, clockTime } from '../time';

describe('time zone handling (America/Fortaleza, UTC−3)', () => {
  it('local day differs from UTC day late in the evening', () => {
    expect(dayKey(new Date('2026-12-02T01:30:00Z'), 'America/Fortaleza')).toBe('2026-12-01');
  });
  it('wall clock → instant', () => {
    expect(zonedToInstant('2026-12-01', '22:00', 'America/Fortaleza').toISOString()).toBe('2026-12-02T01:00:00.000Z');
    expect(clockTime('2026-12-02T01:00:00.000Z', 'America/Fortaleza')).toBe('22:00');
  });
  it('works for DST zones too', () => {
    const i = zonedToInstant('2026-07-01', '08:00', 'Europe/Lisbon');
    expect(clockTime(i, 'Europe/Lisbon')).toBe('08:00');
  });
  it('calendar arithmetic', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(weekStart('2026-12-06')).toBe('2026-11-30'); // Sunday → Monday
  });
});

describe('fmtDurationShort', () => {
  it('formats compact durations', async () => {
    const { fmtDurationShort } = await import('../time');
    expect(fmtDurationShort(465)).toBe('7h45');
    expect(fmtDurationShort(420)).toBe('7h');
    expect(fmtDurationShort(45)).toBe('45min');
    expect(fmtDurationShort(485)).toBe('8h05');
  });
});
