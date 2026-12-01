import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import { App } from '@capacitor/app';
import { isNative } from './platform';
import type { Reminder, SupplementPlan, UserPreferences } from '@/domain/schemas';
import { hm, zonedParts } from '@/domain/time';

/**
 * Native reminders via @capacitor/local-notifications (Android).
 * - Weekly repeating schedules, one notification per weekday.
 * - Times are defined in the profile time zone and converted to the device
 *   clock; everything is rescheduled on app resume (handles TZ changes).
 * - Nothing is scheduled inside quiet hours (sleep period).
 * - Actions: "Adiar 15 min" and "Feito" (supplement reminders register intake).
 * On the web build this module is a no-op (documented limitation).
 */

const ACTION_TYPE = 'HOS_REMINDER';
let lastSignature = '';

export function inQuietHours(time: string, start: string, end: string): boolean {
  const t = hm(time);
  const s = hm(start);
  const e = hm(end);
  return s <= e ? t >= s && t < e : t >= s || t < e;
}

function hashId(key: string): number {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (Math.imul(31, h) + key.charCodeAt(i)) | 0;
  return Math.abs(h % 2_000_000_000) + 1;
}

/** Minutes to add to a profile-zone clock time to get the device-zone clock time. */
function deviceShiftMinutes(profileTz: string): number {
  const now = new Date();
  const p = zonedParts(now, profileTz);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  const profileOffset = (asUtc - Math.floor(now.getTime() / 60000) * 60000) / 60000;
  const deviceOffset = -now.getTimezoneOffset();
  return deviceOffset - profileOffset;
}

export interface PlannedNotification {
  key: string;
  title: string;
  body: string;
  weekday: number; // 0 = Sunday
  time: string; // profile-zone HH:MM
  extra?: Record<string, string>;
}

export function planNotifications(reminders: Reminder[], prefs: UserPreferences, plans: SupplementPlan[]): PlannedNotification[] {
  const out: PlannedNotification[] = [];
  for (const r of reminders) {
    if (!r.enabled) continue;
    if (inQuietHours(r.time, prefs.quietStart, prefs.quietEnd)) continue;
    if (r.kind === 'creatine') continue; // handled by its supplement plan below
    for (const wd of r.weekdays) out.push({ key: `${r.id}:${wd}`, title: r.label, body: r.body, weekday: wd, time: r.time, extra: { route: routeFor(r.kind) } });
  }
  for (const p of plans) {
    if (!p.active || !p.remindersEnabled) continue;
    p.times.forEach((t, slot) => {
      if (inQuietHours(t, prefs.quietStart, prefs.quietEnd)) return;
      for (let wd = 0; wd < 7; wd++) out.push({ key: `supp:${p.id}:${slot}:${wd}`, title: p.name, body: `${p.dose} ${p.doseUnit} — toque em "Feito" para registrar.`, weekday: wd, time: t, extra: { planId: p.id, slot: String(slot), route: '/suplementos' } });
    });
  }
  return out;
}

function routeFor(kind: Reminder['kind']): string {
  return { meal: '/nutricao', hydration: '/hidratacao', creatine: '/suplementos', supplement: '/suplementos', workout: '/treino', checkin: '/recuperacao/checkin', caffeine_cutoff: '/sono/cafeina', routine: '/sono/rotina', bedtime: '/sono/rotina', measurement: '/corpo', inventory: '/suplementos' }[kind];
}

export async function notificationPermission(): Promise<'granted' | 'denied' | 'prompt' | 'unsupported'> {
  if (!isNative) return 'unsupported';
  const p = await LocalNotifications.checkPermissions();
  return p.display === 'granted' ? 'granted' : p.display === 'denied' ? 'denied' : 'prompt';
}

export async function requestNotificationPermission() {
  if (!isNative) return 'unsupported' as const;
  const p = await LocalNotifications.requestPermissions();
  try {
    const exact = await LocalNotifications.checkExactNotificationSetting();
    if (exact.exact_alarm !== 'granted') await LocalNotifications.changeExactNotificationSetting();
  } catch {
    /* Android < 12 or unsupported */
  }
  return p.display;
}

export async function rescheduleAll(reminders: Reminder[], prefs: UserPreferences | undefined, plans: SupplementPlan[], profileTz = 'America/Fortaleza') {
  if (!isNative || !prefs) return;
  const planned = planNotifications(reminders, prefs, plans);
  const signature = JSON.stringify([planned, deviceShiftMinutes(profileTz)]);
  if (signature === lastSignature) return;
  lastSignature = signature;
  if ((await notificationPermission()) !== 'granted') return;
  const pending = await LocalNotifications.getPending();
  if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
  const shift = deviceShiftMinutes(profileTz);
  const notifs: LocalNotificationSchema[] = planned.map((p) => {
    let mins = hm(p.time) + shift;
    let wd = p.weekday;
    while (mins < 0) { mins += 1440; wd = (wd + 6) % 7; }
    while (mins >= 1440) { mins -= 1440; wd = (wd + 1) % 7; }
    return {
      id: hashId(p.key),
      title: p.title,
      body: p.body,
      actionTypeId: ACTION_TYPE,
      extra: p.extra,
      smallIcon: 'ic_stat_hos',
      schedule: { on: { weekday: wd + 1, hour: Math.floor(mins / 60), minute: mins % 60 }, allowWhileIdle: true },
    };
  });
  if (notifs.length) await LocalNotifications.schedule({ notifications: notifs });
}

export async function setupNotifications(onDone: (planId: string, slot: number) => void, onRoute: (route: string) => void, reschedule: () => void) {
  if (!isNative) return;
  await LocalNotifications.registerActionTypes({
    types: [{ id: ACTION_TYPE, actions: [{ id: 'snooze', title: 'Adiar 15 min' }, { id: 'done', title: 'Feito' }] }],
  });
  await LocalNotifications.addListener('localNotificationActionPerformed', async (ev) => {
    const n = ev.notification;
    if (ev.actionId === 'snooze') {
      await LocalNotifications.schedule({ notifications: [{ id: hashId(`snooze:${n.id}:${Date.now()}`), title: n.title ?? 'Lembrete', body: n.body ?? '', extra: n.extra, actionTypeId: ACTION_TYPE, schedule: { at: new Date(Date.now() + 15 * 60_000), allowWhileIdle: true } }] });
    } else if (ev.actionId === 'done' && n.extra?.planId) {
      onDone(n.extra.planId, Number(n.extra.slot ?? 0));
    } else if (n.extra?.route) {
      onRoute(n.extra.route);
    }
  });
  App.addListener('resume', () => {
    lastSignature = '';
    reschedule();
  });
}

export async function sendTestNotification() {
  if (!isNative) return false;
  await LocalNotifications.schedule({ notifications: [{ id: hashId(`test:${Date.now()}`), title: 'Hypertrophy OS', body: 'Notificações funcionando.', schedule: { at: new Date(Date.now() + 3000), allowWhileIdle: true } }] });
  return true;
}
