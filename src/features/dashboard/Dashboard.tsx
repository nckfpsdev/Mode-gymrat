import { useMemo } from 'react';
import { Activity, BedDouble, ChevronRight, Dumbbell, FlaskConical, Moon, Scale as ScaleIcon, Sparkles, Utensils, Zap, ListChecks, Microscope, CalendarCheck } from 'lucide-react';
import { useCtx } from '@/state/actions';
import { currentWeight, dailyRecommendations, checklist, dayPlan, recoveryToday, todayIntake, adjustment } from '@/domain/insights';
import { BAND_LABEL } from '@/domain/recovery';
import { sleepMetrics } from '@/domain/sleep';
import { fmtDay, fmtDuration, weekStart, weekdayName } from '@/domain/time';
import { dailyWeights, rollingAverage } from '@/domain/adaptive';
import { MICRONUTRIENTS } from '@/domain/nutrients';
import { sessionsInWeek, WEEK_PLAN } from '@/domain/training';
import { navigate } from '@/app/router';
import { Badge, Button, Card, CardTitle, Empty, MacroBar, ProvenanceBadge, Ring, Stat, fmt, cx } from '@/ui/kit';
import { Spark } from '@/ui/charts';
import { RecCard } from '../shared/RecCard';
import { Checklist } from '../shared/Checklist';
import { WaterQuick } from '../hydration/WaterQuick';
import { SupplementToday } from '../supplements/SupplementToday';

function greeting(h: number) {
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}

export default function Dashboard() {
  const c = useCtx();
  const { s, today, plan, prefs, profile } = c;
  const rec = useMemo(() => recoveryToday(c), [c]);
  const recs = useMemo(() => dailyRecommendations(c), [c]);
  const items = useMemo(() => checklist(c), [c]);
  const intake = useMemo(() => todayIntake(c), [c]);
  const w = currentWeight(c);
  const adj = useMemo(() => adjustment(c), [c]);
  const dp = dayPlan(today);
  const checkin = s.checkins.find((x) => x.date === today && x.kind === 'morning');
  const night = s.sleep.find((x) => x.date === today && x.kind === 'main');
  const nm = night ? sleepMetrics(night, c.tz) : null;
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: c.tz, hour: '2-digit', hourCycle: 'h23' }).format(c.now));
  const roll = rollingAverage(dailyWeights(s.measurements)).slice(-21);
  const week = sessionsInWeek(s.sessions, weekStart(today));
  const plannedThisWeek = WEEK_PLAN.filter((d) => d.kind === 'training').length;
  const doneItems = items.filter((i) => i.done).length;
  const microKnown = MICRONUTRIENTS.filter((n) => n.ref && (intake.food.completeness[n.key] ?? 0) >= 0.8);
  const microMet = microKnown.filter((n) => (intake.total[n.key] ?? 0) >= n.ref!.value).length;
  const template = dp.templateId ? s.templates.find((t) => t.id === dp.templateId) : undefined;
  const sessionToday = s.sessions.find((x) => x.date === today && x.status !== 'abandoned');
  const inProgress = s.sessions.find((x) => x.status === 'in_progress');
  const fatigueSignals = [
    checkin && checkin.soreness >= 3 && 'Dor muscular alta',
    checkin && checkin.physicalEnergy <= 2 && 'Energia física baixa',
    checkin && checkin.stress >= 4 && 'Estresse elevado',
    checkin && checkin.daytimeSleepiness >= 4 && 'Sonolência',
    nm && nm.asleepMin < prefs.sleep.durationMinH * 60 - 60 && 'Sono abaixo da meta',
  ].filter(Boolean) as string[];
  const ringColor = rec.band === 'favorable' ? 'var(--good)' : rec.band === 'moderate' ? 'var(--recovery)' : rec.band === 'reduced' ? 'var(--warn)' : 'var(--crit)';

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-28 md:px-8 md:pb-12">
      <header className="flex items-end justify-between gap-3 pt-5 pb-4 md:pt-8">
        <div>
          <p className="text-sm text-text-2 capitalize">{weekdayName(today)}, {fmtDay(today)}</p>
          <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.02em] md:text-3xl">{greeting(hour)}{profile.name ? `, ${profile.name.split(' ')[0]}` : ''}</h1>
        </div>
        <Badge tone={dp.kind === 'training' ? 'accent' : 'recovery'}>{dp.kind === 'training' ? `Treino: ${dp.label}` : dp.label}</Badge>
      </header>

      {/* ── Minha recuperação hoje ── */}
      <Card tone="recovery" className="mb-4" aria-labelledby="rec-today">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 id="rec-today" className="flex items-center gap-2 text-[17px] font-semibold tracking-[-0.01em]">
            <Activity className="size-5 text-recovery" aria-hidden /> Minha recuperação hoje
          </h2>
          <button onClick={() => navigate('/recuperacao')} className="inline-flex h-9 items-center gap-1 rounded-lg px-2 text-sm text-text-2 hover:text-text">
            Lab <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
        {rec.painAlert && <div className="mb-4 rounded-xl bg-[color-mix(in_srgb,var(--crit)_14%,transparent)] px-3 py-2.5 text-sm text-crit">{rec.painAlert}</div>}
        <div className="flex flex-col gap-5 md:flex-row md:items-center">
          <div className="flex items-center gap-4">
            <Ring value={rec.score} max={100} size={112} stroke={10} color={ringColor} label={rec.score != null ? `Estimativa de recuperação ${rec.score} de 100` : 'Dados insuficientes'}>
              {rec.score != null ? (
                <>
                  <span className="tabular text-3xl font-semibold tracking-[-0.03em]">{rec.score}</span>
                  <span className="text-[10px] text-text-3">de 100</span>
                </>
              ) : (
                <span className="px-3 text-[11px] leading-tight text-text-2">Dados insuficientes</span>
              )}
            </Ring>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[15px] font-semibold">{rec.band ? BAND_LABEL[rec.band] : 'Complete os registros'}</span>
                <ProvenanceBadge kind="estimated" />
              </div>
              <p className="mt-1 max-w-xs text-xs text-text-2">Índice heurístico de bem-estar, não clínico. Não representa % de recuperação muscular.</p>
              {rec.status === 'insufficient' && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {!checkin && <Button size="sm" variant="primary" onClick={() => navigate('/recuperacao/checkin')}>Check-in matinal</Button>}
                  {!night && <Button size="sm" icon={BedDouble} onClick={() => navigate('/sono/registro')}>Registrar sono</Button>}
                </div>
              )}
            </div>
          </div>
          <div className="grid flex-1 grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4">
            <Stat label="Sono" value={nm ? fmtDuration(nm.asleepMin) : '—'} prov={!night ? 'missing' : night.source === 'health_connect' ? 'device' : 'estimated'} sub={nm ? `${nm.bedtimeClock}–${nm.wakeClock}` : 'Não registrado'} />
            <Stat label="Qualidade" value={night?.quality ? `${night.quality}/5` : '—'} prov={night?.quality ? 'self_reported' : 'missing'} />
            <Stat label="Energia matinal" value={checkin ? `${checkin.physicalEnergy}/5` : '—'} prov={checkin ? 'self_reported' : 'missing'} />
            <Stat label="Dor muscular" value={checkin ? `${checkin.soreness}/4` : '—'} prov={checkin ? 'self_reported' : 'missing'} />
            <Stat label="Prontidão física" value={checkin ? `${checkin.physicalEnergy}/5` : '—'} prov={checkin ? 'self_reported' : 'missing'} />
            <Stat label="Prontidão mental" value={checkin ? `${checkin.mentalEnergy}/5` : '—'} prov={checkin ? 'self_reported' : 'missing'} />
            <Stat label="Acordou descansado?" value={checkin ? (checkin.restorative ? 'Sim' : 'Não') : '—'} prov={checkin ? 'self_reported' : 'missing'} />
            <div className="min-w-0">
              <div className="text-xs text-text-2">Sinais de fadiga</div>
              <div className="mt-1 text-sm">{fatigueSignals.length ? fatigueSignals.join(', ') : checkin ? <span className="text-text-2">Nenhum relatado</span> : '—'}</div>
            </div>
          </div>
        </div>
        {recs.length > 0 && (
          <div className="mt-5 border-t border-line pt-4">
            <h3 className="mb-2 text-xs font-semibold tracking-wider text-text-3 uppercase">Prioridades de hoje</h3>
            <ol className="space-y-1.5 text-sm">
              {recs.slice(0, 3).map((r, i) => (
                <li key={r.key} className="flex gap-2">
                  <span className="tabular text-text-3">{i + 1}.</span>
                  <button className="text-left hover:underline" onClick={() => r.action && navigate(r.action.route)}>{r.title}</button>
                </li>
              ))}
            </ol>
          </div>
        )}
      </Card>

      {/* ── Labs quick access ── */}
      <div className="mb-4 grid grid-cols-2 gap-3">
        <button onClick={() => navigate('/sono')} className="flex items-center gap-3 rounded-2xl border border-line bg-[color-mix(in_srgb,var(--sleep)_8%,var(--surface))] p-3.5 text-left transition hover:brightness-110">
          <Moon className="size-6 text-sleep" aria-hidden />
          <span>
            <span className="block text-[15px] font-semibold">Sleep Lab</span>
            <span className="block text-xs text-text-2">Meta {prefs.sleep.durationMinH}–{prefs.sleep.durationMaxH} h · deitar {prefs.sleep.bedtime}</span>
          </span>
        </button>
        <button onClick={() => navigate('/suplementos')} className="flex items-center gap-3 rounded-2xl border border-line bg-[color-mix(in_srgb,var(--fat)_8%,var(--surface))] p-3.5 text-left transition hover:brightness-110">
          <FlaskConical className="size-6 text-fat" aria-hidden />
          <span>
            <span className="block text-[15px] font-semibold">Supplement Lab</span>
            <span className="block text-xs text-text-2">Evidência e plano</span>
          </span>
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-6">
        {/* Nutrition */}
        <Card className="md:col-span-4">
          <CardTitle icon={Utensils} color="var(--carbs)" action={<Button size="sm" variant="ghost" onClick={() => navigate('/nutricao')}>Diário</Button>}>Nutrição de hoje</CardTitle>
          {plan ? (
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <Ring value={intake.total.energy_kcal ?? 0} max={plan.kcal} size={120} stroke={10} color="var(--accent)" label={`${Math.round(intake.total.energy_kcal ?? 0)} de ${plan.kcal} kcal`}>
                <span className="tabular text-2xl font-semibold tracking-[-0.02em]">{fmt(intake.total.energy_kcal ?? 0)}</span>
                <span className="text-[10px] text-text-3">de {fmt(plan.kcal)} kcal</span>
              </Ring>
              <div className="flex-1 space-y-3">
                <MacroBar label="Proteína" value={intake.total.protein_g ?? 0} target={plan.proteinG} color="var(--protein)" />
                <MacroBar label="Carboidratos" value={intake.total.carbs_g ?? 0} target={plan.carbsG} color="var(--carbs)" />
                <MacroBar label="Gorduras" value={intake.total.fat_g ?? 0} target={plan.fatG} color="var(--fat)" />
              </div>
            </div>
          ) : (
            <Empty icon={Utensils} title="Sem plano ativo" />
          )}
          {intake.food.items === 0 && <p className="mt-3 text-xs text-text-3">Nenhum alimento registrado hoje.</p>}
        </Card>

        {/* Weight */}
        <Card className="md:col-span-2">
          <CardTitle icon={ScaleIcon} color="var(--protein)" action={<Button size="sm" variant="ghost" onClick={() => navigate('/corpo')}>Registrar</Button>}>Peso</CardTitle>
          <div className="flex items-end justify-between gap-2">
            <Stat label={w.source === 'avg7' ? 'Média 7 dias' : w.source === 'latest' ? 'Última pesagem' : 'Linha de base'} value={fmt(w.kg, 2)} unit="kg" prov="measured" />
            <Spark values={roll.map((r) => r.avg7 ?? r.kg)} color="var(--protein)" />
          </div>
          <div className="mt-3 flex justify-between text-xs text-text-2">
            <span>Meta: <span className="tabular text-text">{fmt(profile.goalWeightKg, 1)} kg</span></span>
            <span>{adj.trend ? `${adj.trend.kgPerWeek >= 0 ? '+' : ''}${fmt(adj.trend.kgPerWeek * 1000)} g/sem` : 'Tendência: dados insuficientes'}</span>
          </div>
        </Card>

        {/* Workout */}
        <Card className="md:col-span-3">
          <CardTitle icon={Dumbbell} color="var(--accent-ink)">Treino de hoje</CardTitle>
          {template ? (
            <>
              <p className="text-[15px] font-semibold">{template.code} · {template.name}</p>
              <p className="text-sm text-text-2">{template.emphasis} · {template.exercises.length} exercícios{prefs.adaptationMode ? ' · modo adaptação' : ''}</p>
              <div className="mt-3 flex gap-2">
                {sessionToday?.status === 'completed' ? (
                  <Badge tone="good">Concluído</Badge>
                ) : (
                  <Button variant="primary" size="sm" icon={Zap} onClick={() => navigate(inProgress ? `/treino/sessao/${inProgress.id}` : '/treino')}>{inProgress ? 'Continuar treino' : 'Iniciar treino'}</Button>
                )}
              </div>
            </>
          ) : (
            <>
              <p className="text-[15px] font-semibold">{dp.label}</p>
              <p className="text-sm text-text-2">Dia planejado sem treino de força. Veja o plano de recuperação.</p>
              <Button size="sm" className="mt-3" onClick={() => navigate('/recuperacao/dia')}>Plano do dia</Button>
            </>
          )}
          <div className="mt-4 flex items-center gap-1.5" aria-label={`${week.length} de ${plannedThisWeek} treinos nesta semana`}>
            {[1, 2, 3, 4, 5, 6, 0].map((wd) => {
                const d = WEEK_PLAN.find((x) => x.weekday === wd)!;
                const done = d.kind === 'training' && week.some((x) => x.templateId === d.templateId);
                return (
                  <span key={wd} title={d.label} className={cx('flex h-8 flex-1 items-center justify-center rounded-lg text-[10px] font-semibold', done ? 'bg-accent text-on-accent' : d.kind === 'training' ? 'bg-surface-3 text-text-2' : 'bg-surface-2 text-text-3')}>
                    {d.kind === 'training' ? d.label.replace('Upper ', 'U').replace('Lower ', 'L') : '·'}
                  </span>
                );
              })}
          </div>
          <p className="mt-2 text-xs text-text-3"><CalendarCheck className="mr-1 inline size-3.5" aria-hidden />{week.length} de {plannedThisWeek} treinos nesta semana</p>
        </Card>

        {/* Hydration */}
        <Card className="md:col-span-3">
          <WaterQuick />
        </Card>

        {/* Supplements */}
        <Card className="md:col-span-3">
          <CardTitle icon={FlaskConical} color="var(--fat)" action={<Button size="sm" variant="ghost" onClick={() => navigate('/suplementos')}>Lab</Button>}>Suplementação de hoje</CardTitle>
          <SupplementToday />
        </Card>

        {/* Micronutrients */}
        <Card className="md:col-span-3">
          <CardTitle icon={Microscope} color="var(--recovery)" action={<Button size="sm" variant="ghost" onClick={() => navigate('/nutricao/micros')}>Mapa</Button>}>Micronutrientes</CardTitle>
          {intake.food.items === 0 ? (
            <p className="text-sm text-text-2">Registre alimentos para estimar micronutrientes.</p>
          ) : (
            <>
              <p className="text-sm"><span className="tabular text-2xl font-semibold">{microMet}</span><span className="text-text-2"> de {microKnown.length} com dados suficientes atingiram a referência hoje</span></p>
              <p className="mt-1 text-xs text-text-3">{MICRONUTRIENTS.length - microKnown.length} nutrientes sem dados suficientes (não contados como zero).</p>
            </>
          )}
        </Card>

        {/* Checklist */}
        <Card className="md:col-span-3">
          <CardTitle icon={ListChecks} hint={`${doneItems} de ${items.length} concluídos`}>Checklist do dia</CardTitle>
          <Checklist items={items} date={today} compact />
        </Card>

        {/* Recommendations */}
        <Card className="md:col-span-3">
          <CardTitle icon={Sparkles} color="var(--accent-ink)" hint="Regras determinísticas e explicáveis">Recomendações</CardTitle>
          {recs.length ? <div className="space-y-2.5">{recs.slice(0, 6).map((r) => <RecCard key={r.key} r={r} today={today} />)}</div> : <Empty icon={Sparkles} title="Nada pendente">Sem recomendações com os dados atuais.</Empty>}
        </Card>
      </div>
    </div>
  );
}
