import { useMemo, useState } from 'react';
import { BedDouble, Coffee, HelpCircle, ListChecks, Moon, Pill, Plus, Sunrise } from 'lucide-react';
import { useCtx, actions } from '@/state/actions';
import { sleepMetrics, summarizeSleep, sleepAssociations, analyzeCaffeineDay } from '@/domain/sleep';
import { fmtDay, fmtDuration, fmtHM, hm, lastNDays } from '@/domain/time';
import { navigate } from '@/app/router';
import { Button, Card, CardTitle, LinkRow, Note, Page, ProvenanceBadge, Segmented, Stat, fmt } from '@/ui/kit';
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
  const naps = c.s.sleep.filter((s) => s.kind === 'nap' && s.date === c.today);
  const assoc = useMemo(() => sleepAssociations(c.s.sleep.filter((s) => s.date >= lastNDays(c.today, 90)[0]), c.s.caffeine, c.s.sessions, c.prefs.sleep, c.tz), [c]);
  const caf = analyzeCaffeineDay(c.today, c.s.caffeine, c.prefs.sleep, c.tz);
  const routineDays = days.filter((d) => {
    const r = c.s.routineLogs.find((x) => x.id === `${d}:evening`);
    return r && r.done.length >= Math.ceil(c.prefs.routine.filter((x) => x.kind === 'evening').length * 0.8);
  }).length;
  const chart = days.map((d) => {
    const l = c.s.sleep.find((s) => s.date === d && s.kind === 'main');
    if (!l) return { d, asleep: null, inbed: null, bed: null, wake: null, q: null };
    const m = sleepMetrics(l, c.tz);
    let bed = hm(m.bedtimeClock);
    if (bed < 12 * 60) bed += 1440;
    return { d, asleep: Math.round((m.asleepMin / 60) * 10) / 10, inbed: Math.round((m.timeInBedMin / 60) * 10) / 10, bed: bed / 60, wake: hm(m.wakeClock) / 60, q: l.quality ?? null };
  });
  const prov = last?.source === 'health_connect' ? 'device' : 'estimated';

  return (
    <Page title="Sleep Lab" subtitle={`Meta: ${c.prefs.sleep.durationMinH}–${c.prefs.sleep.durationMaxH} h · deitar ${c.prefs.sleep.bedtime} · acordar ${c.prefs.sleep.wake}`} actions={<Button variant="primary" icon={Plus} onClick={() => navigate('/sono/registro')}>Registrar</Button>}>
      <Segmented label="Lab" value="sleep" onChange={(v) => v === 'recovery' && navigate('/recuperacao')} options={[{ value: 'recovery', label: 'Recovery Lab' }, { value: 'sleep', label: 'Sleep Lab' }]} />

      <Card tone="sleep">
        <CardTitle icon={Moon} color="var(--sleep)" hint={last ? `Noite que terminou em ${fmtDay(last.date, { weekday: true })}` : undefined} action={last && <ProvenanceBadge kind={prov} />}>Última noite</CardTitle>
        {lm && last ? (
          <>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Stat label="Sono estimado" value={fmtDuration(lm.asleepMin)} prov={prov} sub={lm.asleepMin >= c.prefs.sleep.durationMinH * 60 ? 'dentro da meta' : `meta ${c.prefs.sleep.durationMinH} h`} />
              <Stat label="Tempo na cama" value={fmtDuration(lm.timeInBedMin)} sub={`eficiência ${Math.round(lm.efficiency * 100)}%`} />
              <Stat label="Oportunidade de sono" value={fmtDuration(lm.opportunityMin)} />
              <Stat label="Horários" value={`${lm.bedtimeClock}–${lm.wakeClock}`} />
              <Stat label="Para adormecer" value={`${last.latencyMin} min`} prov="self_reported" />
              <Stat label="Despertares" value={last.awakenings} sub={`${last.awakeMin} min acordado`} prov="self_reported" />
              <Stat label="Qualidade" value={last.quality ? `${last.quality}/5` : '—'} prov={last.quality ? 'self_reported' : 'missing'} />
              <Stat label="Acordou descansado?" value={ci ? (ci.restorative ? 'Sim' : 'Não') : '—'} prov={ci ? 'self_reported' : 'missing'} sub={last.morningEnergy ? `energia ${last.morningEnergy}/5` : undefined} />
            </div>
            {last.deviceStages && <p className="mt-3 text-xs text-text-2">Estágios (estimativa do dispositivo{last.deviceOrigin ? `: ${last.deviceOrigin}` : ''}): {Object.entries(last.deviceStages).map(([k, v]) => `${k} ${fmtDuration(v)}`).join(' · ')}</p>}
            {last.source === 'manual' && <p className="mt-3 text-xs text-text-3">Diário manual não estima estágios do sono. Tempo na cama ≠ tempo dormindo.</p>}
          </>
        ) : (
          <div className="py-4 text-center">
            <p className="text-sm text-text-2">Nenhuma noite registrada.</p>
            <Button className="mt-3" variant="primary" icon={BedDouble} onClick={() => navigate('/sono/registro')}>Registrar a última noite</Button>
          </div>
        )}
        {naps.length > 0 && <p className="mt-2 text-xs text-text-2">Cochilos hoje: {naps.map((x) => fmtDuration(sleepMetrics(x, c.tz).asleepMin)).join(', ')}</p>}
      </Card>

      <Card className="!p-2">
        <LinkRow icon={HelpCircle} color="var(--sleep)" title="Por que não estou acordando descansado?" subtitle="Fatores possíveis nos seus registros — sem diagnósticos" to="/sono/nao-reparador" />
      </Card>

      <Card>
        <CardTitle action={<div className="w-48"><Segmented size="sm" label="Período" value={range} onChange={setRange} options={[{ value: '7', label: '7d' }, { value: '30', label: '30d' }, { value: '90', label: '90d' }]} /></div>}>Tendências</CardTitle>
        <div className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat label="Sono médio" value={sum.avgAsleepMin != null ? fmtDuration(sum.avgAsleepMin) : '—'} prov={sum.nights ? 'estimated' : 'missing'} sub={`${sum.nights} de ${n} noites registradas`} />
          <Stat label="Qualidade média" value={sum.avgQuality != null ? fmt(sum.avgQuality, 1) : '—'} unit="/5" />
          <Stat label="Regularidade" value={sum.regularity ?? '—'} sub={sum.midpointSdMin != null ? `meio do sono ±${Math.round(sum.midpointSdMin)} min` : 'mín. 3 noites'} />
          <Stat label="Rotina noturna" value={`${routineDays}/${n}`} sub="dias com ≥ 80% concluída" />
        </div>
        {sum.nights >= 2 ? (
          <div className="space-y-5">
            <TimeChart title="Duração do sono" description="Sono estimado e tempo na cama por noite, com a faixa da meta" data={chart} x="d" series={[{ key: 'asleep', label: 'Sono estimado', color: 'var(--sleep)', type: 'bar' }, { key: 'inbed', label: 'Tempo na cama', color: 'var(--text-3)', dashed: true }]} unit="h" fmtX={(v) => fmtDay(String(v))} band={{ y1: c.prefs.sleep.durationMinH, y2: c.prefs.sleep.durationMaxH, label: 'Meta' }} height={190} />
            <TimeChart title="Horários" description="Horário de dormir e de acordar por noite" data={chart.map((x) => ({ d: x.d, bed: x.bed, wake: x.wake }))} x="d" series={[{ key: 'bed', label: 'Dormir (h)', color: 'var(--sleep)', dot: true }]} fmtX={(v) => fmtDay(String(v))} refLines={[{ y: hm(c.prefs.sleep.bedtime) / 60 + (hm(c.prefs.sleep.bedtime) < 720 ? 24 : 0), label: `Meta ${c.prefs.sleep.bedtime}` }]} height={150} />
            <p className="text-xs text-text-3">Horário de dormir em horas (24 = meia-noite, 25 = 01:00). Meta: {fmtHM(hm(c.prefs.sleep.bedtime))}.</p>
          </div>
        ) : <ChartEmpty>Registre pelo menos duas noites para ver tendências.</ChartEmpty>}
      </Card>

      <Card>
        <CardTitle hint="Associação não é causalidade. Mostrado só com ≥ 3 noites em cada grupo (últimos 90 dias).">Padrões nos seus registros</CardTitle>
        {assoc.length === 0 ? <p className="text-sm text-text-2">Ainda não há dados suficientes para comparar noites com e sem cada fator.</p> : (
          <ul className="divide-y divide-line">
            {assoc.map((a) => (
              <li key={a.key} className="py-2.5 text-sm">
                <p className="font-medium">{a.label}</p>
                <p className="tabular text-text-2">Com ({a.withN} noites): {fmtDuration(a.sleepWithMin)}{a.qualityWith != null ? `, qualidade ${fmt(a.qualityWith, 1)}` : ''} · Sem ({a.withoutN}): {fmtDuration(a.sleepWithoutMin)}{a.qualityWithout != null ? `, qualidade ${fmt(a.qualityWithout, 1)}` : ''}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardTitle icon={Coffee} color="var(--fat)" action={<Button size="sm" variant="ghost" onClick={() => navigate('/sono/cafeina')}>Abrir</Button>}>Cafeína hoje</CardTitle>
          <p className="tabular text-2xl font-semibold">{fmt(caf.totalMg)} <span className="text-sm font-normal text-text-2">mg</span></p>
          <p className="text-xs text-text-2">Limite: {c.prefs.sleep.caffeineCutoff} · estimativa na hora de dormir: ~{fmt(caf.atBedtimeMg)} mg</p>
          {caf.warning && <Note tone="warn">{caf.warning}</Note>}
        </Card>
        <Card>
          <CardTitle icon={BedDouble} color="var(--sleep)">Ambiente do quarto</CardTitle>
          <BedroomChecklist />
        </Card>
      </div>

      <Card className="!p-2">
        <LinkRow icon={ListChecks} color="var(--sleep)" title="Rotina noturna" subtitle="Linha do tempo, timers e modo noturno" to="/sono/rotina" />
        <LinkRow icon={Sunrise} color="var(--fat)" title="Rotina da manhã" subtitle="Horário fixo, luz natural, check-in" to="/sono/rotina?m=1" />
        <LinkRow icon={Coffee} title="Inteligência de cafeína" subtitle="Registro e curva educativa de decaimento" to="/sono/cafeina" />
        <LinkRow icon={Pill} title="Suplementos e sono (educativo)" subtitle="O que a evidência diz — sem recomendações automáticas" to="/sono/suplementos" />
      </Card>
    </Page>
  );
}

function BedroomChecklist() {
  const c = useCtx();
  const items = [
    ['temp', 'Temperatura confortável (fresco)'],
    ['dark', 'Escuro (cortina, sem luzes de LED)'],
    ['noise', 'Ruído reduzido (ou ruído branco)'],
    ['bed', 'Cama e travesseiro confortáveis'],
    ['air', 'Ventilação'],
    ['screens', 'Celular fora do alcance da cama'],
    ['light', 'Luz da noite quente e baixa'],
  ];
  const log = c.s.routineLogs.find((r) => r.id === `${c.today}:bedroom`);
  return (
    <ul className="space-y-1">
      {items.map(([id, label]) => {
        const on = log?.done.includes(id);
        return (
          <li key={id}>
            <label className="flex cursor-pointer items-center gap-3 py-1.5 text-sm">
              <input type="checkbox" className="size-5 accent-[var(--accent)]" checked={!!on} onChange={() => actions.toggleRoutine(c.today, 'bedroom', id)} />
              {label}
            </label>
          </li>
        );
      })}
      <li className="pt-1 text-xs text-text-3">O app não mede o ambiente — é um checklist de autorrelato.</li>
    </ul>
  );
}
