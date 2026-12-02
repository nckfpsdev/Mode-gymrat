import { useMemo, useState } from 'react';
import { BedDouble, ClipboardCheck, LifeBuoy, TriangleAlert } from 'lucide-react';
import { useCtx } from '@/state/actions';
import { recoveryToday } from '@/domain/insights';
import { computeRecovery, muscleStatuses, analyzeFatigue, BAND_LABEL, RECOVERY_WEIGHTS, MUSCLE_STATE_LABEL, type RecoveryComponent } from '@/domain/recovery';
import { sleepMetrics } from '@/domain/sleep';
import { MUSCLES, type Muscle } from '@/domain/training';
import { fmtDay, lastNDays, zonedToInstant } from '@/domain/time';
import { navigate } from '@/app/router';
import { Badge, Button, Card, CardTitle, Page, ProgressBar, Ring, Segmented } from '@/ui/kit';
import { TimeChart } from '@/ui/charts';
import { BodyMap } from './BodyMap';

const SHORT: Record<RecoveryComponent, string> = { sleep: 'Sono', soreness: 'Dor/fadiga', workload: 'Carga', readiness: 'Prontidão', nutrition: 'Nutrição', hydration: 'Água' };

export default function Recovery() {
  const c = useCtx();
  const rec = useMemo(() => recoveryToday(c), [c]);
  const statuses = useMemo(() => muscleStatuses(c.s.sessions, c.s.checkins, c.today, c.now, c.s.customExercises), [c]);
  const [sel, setSel] = useState<Muscle | null>(null);
  const fatigue = useMemo(() => analyzeFatigue({ today: c.today, tz: c.tz, checkins: c.s.checkins, sleep: c.s.sleep, sessions: c.s.sessions, foodLogs: c.s.foodLogs, plan: c.plan, sleepGoals: c.prefs.sleep }), [c]);
  const checkin = c.s.checkins.find((x) => x.date === c.today && x.kind === 'morning');
  const history = useMemo(() => lastNDays(c.today, 14).map((d) => {
    const r = computeRecovery({ today: d, now: zonedToInstant(d, '12:00', c.tz), tz: c.tz, checkins: c.s.checkins, sleep: c.s.sleep, sessions: c.s.sessions.filter((s) => s.date < d), foodLogs: c.s.foodLogs, hydration: c.s.hydration, plan: c.plan, sleepGoals: c.prefs.sleep, hydrationMinMl: c.prefs.hydrationMinMl });
    const n = c.s.sleep.find((s) => s.date === d && s.kind === 'main');
    const ci = c.s.checkins.find((x) => x.date === d && x.kind === 'morning');
    return { d, score: r.score, sleepH: n ? Math.round((sleepMetrics(n, c.tz).asleepMin / 60) * 10) / 10 : null, energy: ci?.physicalEnergy ?? null, soreness: ci?.soreness ?? null };
  }), [c]);
  const hasHistory = history.some((h) => h.sleepH != null || h.energy != null);
  const selSt = statuses.find((s) => s.muscle === sel);
  const ringColor = rec.band === 'favorable' ? 'var(--good)' : rec.band === 'moderate' ? 'var(--recovery)' : rec.band === 'reduced' ? 'var(--warn)' : 'var(--crit)';

  return (
    <Page title="Recovery Lab" actions={<Button size="sm" variant="primary" icon={ClipboardCheck} onClick={() => navigate('/recuperacao/checkin')}>{checkin ? 'Check-in ✓' : 'Check-in'}</Button>}>
      <Segmented label="Lab" value="recovery" onChange={(v) => v === 'sleep' && navigate('/sono')} options={[{ value: 'recovery', label: 'Recuperação' }, { value: 'sleep', label: 'Sono' }]} />
      {rec.painAlert && <Card tone="crit" className="!p-3"><p className="flex items-start gap-2 text-[13px] text-crit"><TriangleAlert className="mt-0.5 size-4 shrink-0" />{rec.painAlert}</p></Card>}

      {c.prefs.recoveryScoreEnabled && (
        <Card tone="recovery" className="!p-3">
          <div className="flex items-center gap-3">
            <Ring value={rec.score} max={100} size={64} stroke={7} color={ringColor} label={rec.score != null ? `${rec.score} de 100` : 'Sem dados'}>
              <span className="tabular text-lg font-semibold">{rec.score ?? '—'}</span>
            </Ring>
            <div className="grid flex-1 grid-cols-2 gap-x-3 gap-y-1.5">
              {(Object.keys(RECOVERY_WEIGHTS) as RecoveryComponent[]).map((k) => (
                <div key={k}>
                  <div className="tabular flex justify-between text-[11px]"><span className="text-text-2">{SHORT[k]}</span><span>{rec.components[k] != null ? Math.round(rec.components[k]!) : '—'}</span></div>
                  <ProgressBar value={rec.components[k] ?? 0} max={100} color="var(--recovery)" label={SHORT[k]} height={3} showOver={false} />
                </div>
              ))}
            </div>
          </div>
          <p className="mt-2 text-xs text-text-2">{rec.band ? `${BAND_LABEL[rec.band]} ≈` : `Faltam: ${rec.missing.slice(0, 2).join(', ').toLowerCase()}`}</p>
        </Card>
      )}

      <Card className="!p-3">
        <div className="grid items-start gap-3 md:grid-cols-2">
          <BodyMap statuses={statuses} selected={sel} onSelect={setSel} />
          {selSt && (
            <div className="rounded-xl bg-surface-2 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold">{MUSCLES[selSt.muscle]}</p>
                <Badge tone={selSt.state === 'sore' ? 'crit' : selSt.state === 'residual' ? 'warn' : selSt.state === 'favorable' ? 'good' : 'neutral'}>{MUSCLE_STATE_LABEL[selSt.state]}</Badge>
              </div>
              <dl className="tabular mt-2 grid grid-cols-2 gap-x-3 gap-y-0.5 text-[13px]">
                <dt className="text-text-2">Último</dt><dd>{selSt.lastAt ? `${fmtDay(selSt.lastAt.slice(0, 10))} · ${Math.round(selSt.hoursAgo ?? 0)} h` : '—'}</dd>
                <dt className="text-text-2">Séries (últ.)</dt><dd>{selSt.directSets} + {selSt.indirectSets} ind.</dd>
                <dt className="text-text-2">Séries (7d)</dt><dd>{selSt.weekDirect} + {selSt.weekIndirect} ind.</dd>
                <dt className="text-text-2">Dor hoje</dt><dd>{selSt.soreness != null ? `${selSt.soreness}/3` : '—'}</dd>
              </dl>
            </div>
          )}
        </div>
      </Card>

      {fatigue.signals.length > 0 && (
        <Card tone="warn" className="!p-3">
          <CardTitle>Fadiga</CardTitle>
          <ul className="space-y-0.5 text-[13px]">{fatigue.signals.map((s) => <li key={s.key}>{s.label} <span className="text-text-3">· {s.detail}</span></li>)}</ul>
          {fatigue.suggestions[0] && <p className="mt-2 text-[13px] font-medium">{fatigue.suggestions[0]}</p>}
        </Card>
      )}

      {hasHistory && (
        <Card className="!p-3">
          <CardTitle>14 dias</CardTitle>
          <TimeChart title="Energia e dor" description="Energia física (1–5) e dor muscular (0–4)" data={history.map((h) => ({ d: h.d, energy: h.energy, soreness: h.soreness }))} x="d" series={[{ key: 'energy', label: 'Energia', color: 'var(--recovery)', dot: true }, { key: 'soreness', label: 'Dor', color: 'var(--warn)', dot: true, dashed: true }]} fmtX={(v) => fmtDay(String(v))} yDomain={[0, 5]} height={140} />
        </Card>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Button icon={BedDouble} onClick={() => navigate('/recuperacao/dia')}>Dia de descanso</Button>
        <Button icon={LifeBuoy} onClick={() => navigate('/recuperacao/protocolos')}>Estratégias</Button>
      </div>
    </Page>
  );
}
