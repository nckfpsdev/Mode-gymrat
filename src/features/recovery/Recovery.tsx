import { useMemo, useState } from 'react';
import { Activity, BedDouble, ClipboardCheck, HeartPulse, LifeBuoy, Moon, TriangleAlert } from 'lucide-react';
import { useCtx } from '@/state/actions';
import { recoveryToday, dayPlan } from '@/domain/insights';
import { computeRecovery, muscleStatuses, analyzeFatigue, BAND_LABEL, COMPONENT_LABELS, RECOVERY_WEIGHTS, MUSCLE_STATE_LABEL, type RecoveryComponent } from '@/domain/recovery';
import { sleepMetrics } from '@/domain/sleep';
import { MUSCLES, type Muscle } from '@/domain/training';
import { addDays, fmtDay, lastNDays, zonedToInstant } from '@/domain/time';
import { navigate } from '@/app/router';
import { Badge, Button, Card, CardTitle, Disclosure, LinkRow, Note, Page, ProgressBar, ProvenanceBadge, Ring, Segmented, Toggle } from '@/ui/kit';
import { TimeChart, ChartEmpty } from '@/ui/charts';
import { actions } from '@/state/actions';
import { BodyMap } from './BodyMap';

export default function Recovery() {
  const c = useCtx();
  const rec = useMemo(() => recoveryToday(c), [c]);
  const statuses = useMemo(() => muscleStatuses(c.s.sessions, c.s.checkins, c.today, c.now, c.s.customExercises), [c]);
  const [sel, setSel] = useState<Muscle | null>(null);
  const fatigue = useMemo(() => analyzeFatigue({ today: c.today, tz: c.tz, checkins: c.s.checkins, sleep: c.s.sleep, sessions: c.s.sessions, foodLogs: c.s.foodLogs, plan: c.plan, sleepGoals: c.prefs.sleep }), [c]);
  const checkin = c.s.checkins.find((x) => x.date === c.today && x.kind === 'morning');
  const dp = dayPlan(c.today);
  const history = useMemo(() => lastNDays(c.today, 14).map((d) => {
    const r = computeRecovery({ today: d, now: zonedToInstant(d, '12:00', c.tz), tz: c.tz, checkins: c.s.checkins, sleep: c.s.sleep, sessions: c.s.sessions.filter((s) => s.date < d), foodLogs: c.s.foodLogs, hydration: c.s.hydration, plan: c.plan, sleepGoals: c.prefs.sleep, hydrationMinMl: c.prefs.hydrationMinMl });
    const n = c.s.sleep.find((s) => s.date === d && s.kind === 'main');
    const ci = c.s.checkins.find((x) => x.date === d && x.kind === 'morning');
    return { d, score: r.score, sleepH: n ? Math.round((sleepMetrics(n, c.tz).asleepMin / 60) * 10) / 10 : null, energy: ci?.physicalEnergy ?? null, soreness: ci?.soreness ?? null };
  }), [c]);
  const selSt = statuses.find((s) => s.muscle === sel);
  const restDaysKept = lastNDays(addDays(c.today, -1), 7).filter((d) => dayPlan(d).kind !== 'training' && !c.s.sessions.some((s) => s.date === d && s.status === 'completed')).length;
  const restDaysPlanned = lastNDays(addDays(c.today, -1), 7).filter((d) => dayPlan(d).kind !== 'training').length;

  return (
    <Page title="Recovery Lab" subtitle="Treino, descanso, sono, nutrição e estresse — conectados" actions={<Button variant="primary" icon={ClipboardCheck} onClick={() => navigate('/recuperacao/checkin')}>{checkin ? 'Editar check-in' : 'Check-in'}</Button>}>
      <Segmented label="Lab" value="recovery" onChange={(v) => v === 'sleep' && navigate('/sono')} options={[{ value: 'recovery', label: 'Recovery Lab' }, { value: 'sleep', label: 'Sleep Lab' }]} />
      {rec.painAlert && <Card tone="crit"><CardTitle icon={TriangleAlert} color="var(--crit)">Dor incomum relatada</CardTitle><p className="text-sm">{rec.painAlert}</p></Card>}

      <Card tone="recovery">
        <CardTitle icon={Activity} color="var(--recovery)" action={<ProvenanceBadge kind="estimated" />}>Estimativa de recuperação</CardTitle>
        {c.prefs.recoveryScoreEnabled ? (
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <Ring value={rec.score} max={100} size={120} stroke={10} color={rec.band === 'favorable' ? 'var(--good)' : rec.band === 'moderate' ? 'var(--recovery)' : rec.band === 'reduced' ? 'var(--warn)' : 'var(--crit)'} label={rec.score != null ? `${rec.score} de 100` : 'Dados insuficientes'}>
              {rec.score != null ? <><span className="tabular text-3xl font-semibold">{rec.score}</span><span className="text-[10px] text-text-3">de 100</span></> : <span className="px-3 text-xs text-text-2">Dados insuficientes</span>}
            </Ring>
            <div className="flex-1 space-y-2.5">
              <p className="text-sm font-semibold">{rec.band ? BAND_LABEL[rec.band] : 'Dados insuficientes'}{rec.status === 'ok' && <span className="ml-2 text-xs font-normal text-text-3">cobertura de dados {Math.round(rec.coverage * 100)}%</span>}</p>
              {(Object.keys(RECOVERY_WEIGHTS) as RecoveryComponent[]).map((k) => (
                <div key={k}>
                  <div className="flex justify-between text-xs"><span>{COMPONENT_LABELS[k]} <span className="text-text-3">· peso {Math.round(RECOVERY_WEIGHTS[k] * 100)}%</span></span><span className="tabular text-text-2">{rec.components[k] != null ? Math.round(rec.components[k]!) : 'sem dados'}</span></div>
                  <ProgressBar value={rec.components[k] ?? 0} max={100} color="var(--recovery)" label={COMPONENT_LABELS[k]} height={5} showOver={false} />
                </div>
              ))}
              {rec.missing.length > 0 && <p className="text-xs text-text-3">Faltando: {rec.missing.join(', ')}.</p>}
            </div>
          </div>
        ) : <p className="text-sm text-text-2">Índice desativado nas configurações. Os demais indicadores continuam disponíveis.</p>}
        <Disclosure summary="Como este índice funciona">
          <p className="text-xs">Heurística transparente de bem-estar (0–100). Pesos e faixas são suposições ilustrativas do produto, não validadas clinicamente. Não representa porcentagem de recuperação muscular. Exige check-in matinal e registro de sono; componentes ausentes são excluídos e os pesos renormalizados; abaixo de 65% de cobertura, mostra “Dados insuficientes”. Dor incomum sempre prevalece sobre um índice favorável. Faixas: 80–100 favoráveis · 60–79 moderados · 40–59 reduzidos · &lt;40 baixos.</p>
        </Disclosure>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-xs text-text-2">Exibir índice numérico</span>
          <div className="w-14"><Toggle checked={c.prefs.recoveryScoreEnabled} onChange={(v) => actions.updatePrefs({ recoveryScoreEnabled: v })} label="" ariaLabel="Exibir índice numérico de recuperação" /></div>
        </div>
      </Card>

      <Card>
        <CardTitle icon={LifeBuoy} color="var(--accent-ink)">Prioridades de recuperação hoje</CardTitle>
        <ul className="list-disc space-y-1 pl-5 text-sm text-text-2">
          {!checkin && <li>Faça o check-in matinal (menos de 1 minuto).</li>}
          {rec.band === 'reduced' || rec.band === 'poor' ? <li>Indicadores reduzidos: se treinar, mantenha cargas e RIR 3–4; considere menos séries.</li> : null}
          {dp.kind !== 'training' && <li>Dia de {dp.label.toLowerCase()}: descanso genuíno ou movimento leve; mantenha a proteína.</li>}
          {checkin && checkin.soreness >= 3 && <li>Dor muscular alta: aumente intervalos, evite falha e prefira grupos não doloridos.</li>}
          <li>Sono: deitar às {c.prefs.sleep.bedtime}; cafeína só até {c.prefs.sleep.caffeineCutoff}.</li>
          <li>Proteína: {c.plan?.proteinG ?? '—'} g distribuídos em 4+ refeições, também nos dias sem treino.</li>
        </ul>
        {c.s.sessions.length > 0 && <p className="mt-3 text-xs text-text-3">Descanso cumprido: {restDaysKept} de {restDaysPlanned} dias de recuperação nos últimos 7.</p>}
      </Card>

      <Card>
        <CardTitle icon={HeartPulse} hint="Toque em um músculo para detalhes. Sem porcentagens de “recuperação” inventadas.">Mapa muscular</CardTitle>
        <div className="grid gap-4 md:grid-cols-[1fr_1fr]">
          <BodyMap statuses={statuses} selected={sel} onSelect={setSel} />
          <div>
            {selSt ? (
              <div className="rounded-2xl bg-surface-2 p-4">
                <p className="text-[17px] font-semibold">{MUSCLES[selSt.muscle]}</p>
                <Badge tone={selSt.state === 'sore' ? 'crit' : selSt.state === 'residual' ? 'warn' : selSt.state === 'favorable' ? 'good' : 'neutral'}>{MUSCLE_STATE_LABEL[selSt.state]}</Badge>
                <dl className="tabular mt-3 grid grid-cols-2 gap-2 text-sm">
                  <dt className="text-text-2">Último treino</dt><dd>{selSt.lastAt ? fmtDay(selSt.lastAt.slice(0, 10)) : '—'}</dd>
                  <dt className="text-text-2">Tempo decorrido</dt><dd>{selSt.hoursAgo != null ? `${Math.round(selSt.hoursAgo)} h` : '—'}</dd>
                  <dt className="text-text-2">Séries diretas (última sessão)</dt><dd>{selSt.directSets}</dd>
                  <dt className="text-text-2">Séries indiretas (última sessão)</dt><dd>{selSt.indirectSets}</dd>
                  <dt className="text-text-2">Diretas / indiretas (7d)</dt><dd>{selSt.weekDirect} / {selSt.weekIndirect}</dd>
                  <dt className="text-text-2">Dor relatada hoje</dt><dd>{selSt.soreness != null ? `${selSt.soreness}/3` : 'sem check-in'}</dd>
                </dl>
                <p className="mt-3 text-sm text-text-2">{selSt.guidance}</p>
              </div>
            ) : (
              <ul className="divide-y divide-line text-sm">
                {statuses.map((s) => (
                  <li key={s.muscle}><button className="flex w-full justify-between py-2 text-left hover:bg-surface-2" onClick={() => setSel(s.muscle)}><span>{MUSCLES[s.muscle]}</span><span className="text-text-2">{MUSCLE_STATE_LABEL[s.state]}</span></button></li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Card>

      <Card>
        <CardTitle hint="Padrões repetidos em ~10 dias. Não diagnostica overtraining nem altera o treino.">Gestão de fadiga</CardTitle>
        {!fatigue.enoughData ? <p className="text-sm text-text-2">Registre check-ins e sono por pelo menos 4 dias.</p> : fatigue.signals.length === 0 ? <p className="text-sm text-text-2">Nenhum padrão de fadiga acumulada detectado.</p> : (
          <>
            <ul className="space-y-1.5 text-sm">{fatigue.signals.map((s) => <li key={s.key}><b>{s.label}:</b> <span className="text-text-2">{s.detail}</span></li>)}</ul>
            {fatigue.suggestions.length > 0 && <Note>{fatigue.suggestions.join(' ')}</Note>}
          </>
        )}
      </Card>

      <Card>
        <CardTitle>Últimos 14 dias</CardTitle>
        {history.some((h) => h.sleepH != null || h.energy != null) ? (
          <div className="space-y-5">
            <TimeChart title="Sono estimado" description="Horas de sono estimadas por noite" data={history.map((h) => ({ d: h.d, sleep: h.sleepH }))} x="d" series={[{ key: 'sleep', label: 'Sono', color: 'var(--sleep)', type: 'bar' }]} unit="h" fmtX={(v) => fmtDay(String(v))} band={{ y1: c.prefs.sleep.durationMinH, y2: c.prefs.sleep.durationMaxH, label: 'Meta' }} height={160} />
            <TimeChart title="Energia e dor" description="Energia física (1–5) e dor muscular (0–4) relatadas" data={history.map((h) => ({ d: h.d, energy: h.energy, soreness: h.soreness }))} x="d" series={[{ key: 'energy', label: 'Energia física', color: 'var(--recovery)', dot: true }, { key: 'soreness', label: 'Dor muscular', color: 'var(--warn)', dot: true, dashed: true }]} fmtX={(v) => fmtDay(String(v))} yDomain={[0, 5]} height={160} />
          </div>
        ) : <ChartEmpty>Sem registros de sono ou check-in nas últimas 2 semanas.</ChartEmpty>}
      </Card>

      <Card className="!p-2">
        <LinkRow icon={ClipboardCheck} color="var(--recovery)" title="Check-in" subtitle="Matinal (e noturno opcional)" to="/recuperacao/checkin" />
        <LinkRow icon={BedDouble} color="var(--recovery)" title="Planejador de dias de recuperação" subtitle="Quarta, sábado e domingo" to="/recuperacao/dia" />
        <LinkRow icon={LifeBuoy} title="Biblioteca de estratégias" subtitle="O que ajuda (e o que não ajuda) na recuperação" to="/recuperacao/protocolos" />
        <LinkRow icon={Moon} color="var(--sleep)" title="Sleep Lab" subtitle="Sono e rotina noturna" to="/sono" />
      </Card>
    </Page>
  );
}
