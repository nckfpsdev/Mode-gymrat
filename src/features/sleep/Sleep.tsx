import { useMemo, useState } from 'react';
import { BedDouble, Coffee, HelpCircle, ListChecks, Pill, Plus } from 'lucide-react';
import { useCtx } from '@/state/actions';
import { sleepMetrics, summarizeSleep, sleepAssociations, analyzeCaffeineDay } from '@/domain/sleep';
import { fmtDay, fmtDurationShort, hm, lastNDays } from '@/domain/time';
import { navigate } from '@/app/router';
import { Button, Card, CardTitle, Note, Page, Segmented, fmt } from '@/ui/kit';
import { TimeChart, ChartEmpty } from '@/ui/charts';

export default function Sleep() {
  const c = useCtx();
  const [range, setRange] = useState<'7' | '30' | '90'>('7');
  const n = Number(range);
  const days = lastNDays(c.today, n);
  const logs = c.s.sleep.filter((s) => s.date >= days[0] && s.date <= c.today);
  const sum = useMemo(() => summarizeSleep(logs, c.tz), [logs, c.tz]);
  const last = [...c.s.sleep].filter((s) => s.kind === 'main').sort((a, b) => b.date.localeCompare(a.date))[0];
  const lm = last ? sleepMetrics(last, c.tz) : null;
  const ci = last ? c.s.checkins.find((x) => x.date === last.date && x.kind === 'morning') : undefined;
  const assoc = useMemo(() => sleepAssociations(c.s.sleep.filter((s) => s.date >= lastNDays(c.today, 90)[0]), c.s.caffeine, c.s.sessions, c.prefs.sleep, c.tz), [c]);
  const caf = analyzeCaffeineDay(c.today, c.s.caffeine, c.prefs.sleep, c.tz);
  const goalBed = hm(c.prefs.sleep.bedtime) / 60 + (hm(c.prefs.sleep.bedtime) < 720 ? 24 : 0);
  const chart = days.map((d) => {
    const l = c.s.sleep.find((s) => s.date === d && s.kind === 'main');
    if (!l) return { d, asleep: null, bed: null };
    const m = sleepMetrics(l, c.tz);
    let bed = hm(m.bedtimeClock);
    if (bed < 12 * 60) bed += 1440;
    return { d, asleep: Math.round((m.asleepMin / 60) * 10) / 10, bed: Math.round((bed / 60) * 100) / 100 };
  });

  return (
    <Page title="Sleep Lab" subtitle={`${c.prefs.sleep.bedtime}–${c.prefs.sleep.wake} · meta ${c.prefs.sleep.durationMinH}–${c.prefs.sleep.durationMaxH} h · café ≤${c.prefs.sleep.caffeineCutoff}`} actions={<Button size="sm" variant="primary" icon={Plus} onClick={() => navigate('/sono/registro')}>Noite</Button>}>
      <Segmented label="Lab" value="sleep" onChange={(v) => v === 'recovery' && navigate('/recuperacao')} options={[{ value: 'recovery', label: 'Recuperação' }, { value: 'sleep', label: 'Sono' }]} />

      <Card tone="sleep" className="!p-3">
        {lm && last ? (
          <>
            <div className="flex items-baseline justify-between">
              <p className="tabular text-[24px] font-semibold tracking-[-0.02em]">{fmtDurationShort(lm.asleepMin)}{last.source === 'health_connect' ? <span className="ml-1 text-xs text-text-3">⌚</span> : <span className="ml-1 text-xs text-text-3">≈</span>}</p>
              <button onClick={() => navigate(`/sono/registro?id=${last.id}`)} className="tabular text-xs text-text-2">{fmtDay(last.date)} · {lm.bedtimeClock}–{lm.wakeClock}</button>
            </div>
            <dl className="tabular mt-2 grid grid-cols-4 gap-1 text-center">
              {[
                ['Na cama', fmtDurationShort(lm.timeInBedMin)],
                ['Latência', `${last.latencyMin}′`],
                ['Despert.', `${last.awakenings}×`],
                ['Qualid.', last.quality ? `${last.quality}/5` : '—'],
              ].map(([l, v]) => (
                <div key={l}><dd className="text-[14px] font-semibold">{v}</dd><dt className="text-[10px] text-text-3">{l}</dt></div>
              ))}
            </dl>
            {ci && !ci.restorative && <p className="mt-2 text-xs text-warn">Acordou sem se sentir descansado</p>}
          </>
        ) : (
          <Button variant="primary" full icon={BedDouble} onClick={() => navigate('/sono/registro')}>Registrar última noite</Button>
        )}
      </Card>

      {caf.warning && <Note tone="warn" icon={Coffee}>{caf.warning}</Note>}

      <Card className="!p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="tabular flex gap-4 text-[13px]">
            <span><b>{sum.avgAsleepMin != null ? fmtDurationShort(sum.avgAsleepMin) : '—'}</b> <span className="text-text-3">média</span></span>
            <span><b>{sum.avgQuality != null ? fmt(sum.avgQuality, 1) : '—'}</b> <span className="text-text-3">qualid.</span></span>
            <span><b>{sum.midpointSdMin != null ? `±${Math.round(sum.midpointSdMin)}′` : '—'}</b> <span className="text-text-3">regul.</span></span>
          </div>
          <div className="w-32"><Segmented size="sm" label="Período" value={range} onChange={setRange} options={[{ value: '7', label: '7d' }, { value: '30', label: '30d' }, { value: '90', label: '90d' }]} /></div>
        </div>
        {sum.nights >= 2 ? (
          <div className="space-y-3">
            <TimeChart title="Duração" description="Sono estimado por noite com a faixa da meta" data={chart} x="d" series={[{ key: 'asleep', label: 'Sono', color: 'var(--sleep)', type: 'bar' }]} unit="h" fmtX={(v) => fmtDay(String(v))} band={{ y1: c.prefs.sleep.durationMinH, y2: c.prefs.sleep.durationMaxH, label: 'Meta' }} height={140} />
            <TimeChart title="Horário de dormir" description="Horário em que tentou dormir (24 = meia-noite)" data={chart.map((x) => ({ d: x.d, bed: x.bed }))} x="d" series={[{ key: 'bed', label: 'Dormir', color: 'var(--sleep)', dot: true }]} fmtX={(v) => fmtDay(String(v))} refLines={[{ y: goalBed, label: c.prefs.sleep.bedtime }]} height={110} />
          </div>
        ) : <ChartEmpty>{sum.nights}/{n} noites</ChartEmpty>}
      </Card>

      {assoc.length > 0 && (
        <Card className="!p-3">
          <CardTitle>Padrões</CardTitle>
          <ul className="tabular divide-y divide-line text-[13px]">
            {assoc.map((a) => (
              <li key={a.key} className="flex justify-between gap-2 py-1.5">
                <span className="min-w-0 truncate">{a.label}</span>
                <span className="shrink-0 text-text-2">{fmtDurationShort(a.sleepWithMin)} vs {fmtDurationShort(a.sleepWithoutMin)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Button icon={ListChecks} onClick={() => navigate('/sono/rotina')}>Rotina</Button>
        <Button icon={Coffee} onClick={() => navigate('/sono/cafeina')}>Cafeína{caf.totalMg ? ` ${fmt(caf.totalMg)}mg` : ''}</Button>
        <Button icon={HelpCircle} onClick={() => navigate('/sono/nao-reparador')}>Não descansado?</Button>
        <Button icon={Pill} onClick={() => navigate('/sono/suplementos')}>Suplementos</Button>
      </div>
    </Page>
  );
}
