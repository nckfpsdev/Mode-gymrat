import { registerPlugin } from '@capacitor/core';
import { isNative, platform } from './platform';
import { store } from '@/state/store';
import type { BodyMeasurement, ImportedHealthRecord, SleepLog } from '@/domain/schemas';
import { dayKey } from '@/domain/time';

/**
 * Optional Android Health Connect integration through a custom Kotlin bridge
 * (android/app/src/main/java/com/hypertrophyos/app/HealthConnectPlugin.kt).
 * Everything imported is labelled as device-derived (not clinical).
 * Duplicate prevention: imported ids are `hc_<recordUid>`.
 */

export type HCType = 'sleep' | 'weight' | 'steps' | 'resting_hr' | 'hrv' | 'exercise' | 'active_energy';
export const HC_TYPES: { type: HCType; label: string }[] = [
  { type: 'sleep', label: 'Sessões de sono (com estágios, se disponíveis)' },
  { type: 'weight', label: 'Peso corporal' },
  { type: 'steps', label: 'Passos' },
  { type: 'resting_hr', label: 'Frequência cardíaca de repouso' },
  { type: 'hrv', label: 'Variabilidade da frequência cardíaca (RMSSD)' },
  { type: 'exercise', label: 'Sessões de exercício' },
  { type: 'active_energy', label: 'Energia ativa gasta' },
];

interface HCRecord {
  uid: string;
  start: string;
  end: string;
  value?: number;
  unit?: string;
  origin: string;
  stages?: Record<string, number>; // minutes per stage name
  title?: string;
}

interface HealthConnectPlugin {
  availability(): Promise<{ status: 'available' | 'not_installed' | 'update_required' | 'unsupported' }>;
  requestHealthPermissions(o: { types: HCType[] }): Promise<{ granted: HCType[] }>;
  getGrantedPermissions(): Promise<{ granted: HCType[] }>;
  read(o: { type: HCType; start: string; end: string }): Promise<{ records: HCRecord[] }>;
  openSettings(): Promise<void>;
}

const HC = registerPlugin<HealthConnectPlugin>('HealthConnect');

export async function hcAvailability(): Promise<'available' | 'not_installed' | 'update_required' | 'unsupported'> {
  if (!isNative || platform !== 'android') return 'unsupported';
  try {
    return (await HC.availability()).status;
  } catch {
    return 'unsupported';
  }
}

export const hcRequest = (types: HCType[]) => HC.requestHealthPermissions({ types });
export const hcGranted = () => HC.getGrantedPermissions();
export const hcOpenSettings = () => HC.openSettings();

export interface SyncResult {
  imported: Record<string, number>;
  skipped: number;
  errors: string[];
}

/** Pull the last `days` of data for granted types. Never overwrites manual entries. */
export async function hcSync(days = 30): Promise<SyncResult> {
  const end = new Date();
  const start = new Date(end.getTime() - days * 86_400_000);
  const tz = store.snapshot.profile[0].timezone;
  const res: SyncResult = { imported: {}, skipped: 0, errors: [] };
  let granted: HCType[] = [];
  try {
    granted = (await HC.getGrantedPermissions()).granted;
  } catch (e) {
    res.errors.push(`Permissões: ${String(e)}`);
  }
  const existing = new Set([...store.snapshot.healthRecords.map((r) => r.id), ...store.snapshot.sleep.map((s) => s.id), ...store.snapshot.measurements.map((m) => m.id)]);
  for (const type of granted) {
    try {
      const { records } = await HC.read({ type, start: start.toISOString(), end: end.toISOString() });
      let n = 0;
      for (const r of records) {
        const id = `hc_${type}_${r.uid}`;
        if (existing.has(id)) {
          res.skipped++;
          continue;
        }
        if (type === 'sleep') {
          const mins = r.stages ? Object.entries(r.stages).filter(([k]) => !/awake|acordado|out_of_bed/i.test(k)).reduce((a, [, v]) => a + v, 0) : undefined;
          const log: SleepLog = {
            id, date: dayKey(r.end, tz), kind: 'main', inBedAt: r.start, triedSleepAt: r.start, latencyMin: 0, awakenings: 0, awakeMin: r.stages?.awake ?? 0, finalWakeAt: r.end, outOfBedAt: r.end,
            headache: false, snoring: 'unknown', breathingInterruptions: 'unknown', alcohol: false, eveningTraining: false, screensLate: false, lightNoise: false,
            source: 'health_connect', deviceAsleepMin: mins, deviceStages: r.stages, deviceOrigin: r.origin,
          };
          await store.upsert('sleep', log);
        } else if (type === 'weight' && r.value != null) {
          const m: BodyMeasurement = { id, date: dayKey(r.start, tz), takenAt: r.start, weightKg: Math.round(r.value * 100) / 100, source: 'health_connect', note: `Importado de ${r.origin}` };
          await store.upsert('measurements', m);
        }
        const rec: ImportedHealthRecord = { id, type, start: r.start, end: r.end, value: r.value ?? 0, unit: r.unit ?? '', origin: r.origin, importedAt: new Date().toISOString() };
        await store.upsert('healthRecords', rec);
        existing.add(id);
        n++;
      }
      res.imported[type] = n;
    } catch (e) {
      const msg = String(e);
      res.errors.push(/SecurityException|permission/i.test(msg) ? `${type}: permissão revogada ou ausente` : `${type}: ${msg}`);
    }
  }
  const prev = store.snapshot.syncState[0] ?? { id: 'health_connect' as const, granted: [] };
  await store.upsert('syncState', { ...prev, id: 'health_connect', lastSyncAt: new Date().toISOString(), lastError: res.errors.join('; ') || undefined, granted });
  return res;
}
