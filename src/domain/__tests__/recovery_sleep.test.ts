import { describe, expect, it } from 'vitest';
import { RECOVERY_WEIGHTS, computeRecovery, muscleStatuses } from '../recovery';
import { analyzeCaffeineDay, caffeineRemaining, instantsFromClocks, sleepMetrics, summarizeSleep, analyzeNonRestorative } from '../sleep';
import type { RecoveryCheckIn, WorkoutSession } from '../schemas';
import { TZ, night, prefs, plan } from './fixtures';

const ci = (date: string, o: Partial<RecoveryCheckIn> = {}): RecoveryCheckIn => ({
  id: `c${date}`, date, kind: 'morning', at: `${date}T10:00:00.000Z`, rested: 4, physicalEnergy: 4, mentalEnergy: 4, stress: 2, soreness: 1, muscleSoreness: {},
  jointDiscomfort: 0, unusualPain: false, motivation: 4, daytimeSleepiness: 2, restorative: true, ...o,
});
const base = { today: '2026-12-01', now: new Date('2026-12-01T11:00:00Z'), tz: TZ, sessions: [] as WorkoutSession[], foodLogs: [], hydration: [], plan, sleepGoals: prefs.sleep, hydrationMinMl: 2500 };

describe('recovery score', () => {
  it('weights sum to 100%', () => expect(Object.values(RECOVERY_WEIGHTS).reduce((a, b) => a + b, 0)).toBeCloseTo(1));
  it('insufficient data without check-in or sleep', () => {
    expect(computeRecovery({ ...base, checkins: [], sleep: [] }).status).toBe('insufficient');
    expect(computeRecovery({ ...base, checkins: [ci('2026-12-01')], sleep: [] }).status).toBe('insufficient');
  });
  it('computes a transparent score with check-in + sleep + training history', () => {
    const s: WorkoutSession = { id: 's', date: '2026-11-29', templateId: null, name: 'Lower B', startedAt: '2026-11-29T19:00:00.000Z', finishedAt: '2026-11-29T20:00:00.000Z', status: 'completed', sets: [], substitutions: {}, source: 'manual' };
    const r = computeRecovery({ ...base, sessions: [s], checkins: [ci('2026-12-01')], sleep: [night('2026-12-01', '22:00', '06:30', { quality: 4 })] });
    expect(r.status).toBe('ok');
    expect(r.score).toBeGreaterThan(60);
    expect(r.coverage).toBeCloseTo(0.85); // nutrition + hydration missing → re-normalised
  });
  it('unusual pain always raises an alert, even with a favourable score', () => {
    const r = computeRecovery({ ...base, checkins: [ci('2026-12-01', { unusualPain: true, painNote: 'joelho' })], sleep: [night('2026-12-01', '22:00', '06:30', { quality: 5 })] });
    expect(r.painAlert).toContain('joelho');
  });
  it('muscle map reports insufficient data with no sessions, never a % recovery', () => {
    const m = muscleStatuses([], [], '2026-12-01', new Date());
    expect(m.every((x) => x.state === 'insufficient')).toBe(true);
  });
});

describe('sleep', () => {
  it('handles sessions crossing midnight', () => {
    const m = sleepMetrics(night('2026-12-01', '23:30', '07:00'), TZ);
    expect(m.opportunityMin).toBe(450);
    expect(m.asleepMin).toBe(450);
  });
  it('subtracts onset latency and awake time; distinguishes time in bed', () => {
    const n = night('2026-12-01', '22:00', '06:30', { latencyMin: 30, awakenings: 2, awakeMin: 20 });
    n.inBedAt = new Date(new Date(n.triedSleepAt).getTime() - 30 * 60000).toISOString();
    n.outOfBedAt = new Date(new Date(n.finalWakeAt).getTime() + 15 * 60000).toISOString();
    const m = sleepMetrics(n, TZ);
    expect(m.timeInBedMin).toBe(30 + 510 + 15);
    expect(m.asleepMin).toBe(510 - 50);
    expect(m.efficiency).toBeCloseTo(460 / 555);
  });
  it('8 h in bed ≠ 8 h asleep', () => {
    const m = sleepMetrics(night('2026-12-01', '22:00', '06:00', { latencyMin: 40 }), TZ);
    expect(m.timeInBedMin).toBe(480);
    expect(m.asleepMin).toBe(440);
  });
  it('naps are excluded from the nightly summary', () => {
    const nap = { ...night('2026-12-01', '13:00', '13:30'), id: 'nap', kind: 'nap' as const };
    nap.triedSleepAt = '2026-12-01T16:00:00.000Z';
    nap.inBedAt = nap.triedSleepAt;
    expect(summarizeSleep([night('2026-12-01', '22:00', '06:30'), nap], TZ).nights).toBe(1);
  });
  it('form helper maps bed-side clock times to the previous day', () => {
    const i = instantsFromClocks('2026-12-01', { inBed: '22:30', tried: '22:45', finalWake: '06:30', outOfBed: '06:45' }, TZ);
    expect(i.inBedAt).toBe('2026-12-01T01:30:00.000Z'); // 22:30 on Nov 30 in UTC-3
    expect(i.finalWakeAt).toBe('2026-12-01T09:30:00.000Z');
  });
});

describe('caffeine', () => {
  it('halves every half-life (educational model)', () => {
    const at = new Date('2026-12-01T12:00:00Z');
    expect(caffeineRemaining([{ at: at.toISOString(), mg: 200 }], new Date(at.getTime() + 5 * 3600e3), 5)).toBeCloseTo(100);
  });
  it('flags intake after the cutoff', () => {
    const logs = [{ id: 'c', date: '2026-12-01', at: '2026-12-01T19:00:00.000Z', source: 'Café', mg: 100, verified: false }]; // 16:00 local
    const a = analyzeCaffeineDay('2026-12-01', logs, prefs.sleep, TZ);
    expect(a.afterCutoff).toHaveLength(1);
    expect(a.atBedtimeMg).toBeCloseTo(100 * 0.5 ** (7.5 / 5), 1); // 16:00 → 23:30 bedtime, 5 h half-life
    expect(a.warning).toBeTruthy();
  });
});

describe('non-restorative analysis', () => {
  it('needs ≥5 nights before asserting factors', () => {
    const r = analyzeNonRestorative([night('2026-12-01', '22:00', '06:30')], [], [], [], prefs.sleep, TZ, '2026-12-01');
    expect(r.enoughData).toBe(false);
    expect(r.factors.every((f) => f.present === null)).toBe(true);
  });
  it('witnessed breathing interruptions trigger professional guidance', () => {
    const nights = ['2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01'].map((d) => night(d, '22:00', '06:30'));
    nights[2].breathingInterruptions = 'witnessed';
    const r = analyzeNonRestorative(nights, [], [], [], prefs.sleep, TZ, '2026-12-01');
    expect(r.professionalAdvice).toBe(true);
  });
});
