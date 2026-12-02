import { useMemo, useState } from 'react';
import { Check, ChevronRight, Droplets, Dumbbell, FlaskConical, Moon, Scale as ScaleIcon, TriangleAlert, Utensils } from 'lucide-react';
import { useCtx, actions } from '@/state/actions';
import { currentWeight, dailyRecommendations, checklist, dayPlan, recoveryToday, todayIntake, adjustment, hydrationTarget } from '@/domain/insights';
import { BAND_LABEL } from '@/domain/recovery';
import { sleepMetrics } from '@/domain/sleep';
import { fmtDay, fmtDurationShort, weekStart, weekdayName } from '@/domain/time';
import { MICRONUTRIENTS } from '@/domain/nutrients';
import { sessionsInWeek, WEEK_PLAN } from '@/domain/training';
import { intakeId } from '@/domain/supplements';
import { navigate } from '@/app/router';
import { Button, Card, ProgressBar, Ring, cx, fmt, toast } from '@/ui/kit';
import { Spark } from '@/ui/charts';
import { dailyWeights, rollingAverage } from '@/domain/adaptive';
import { Checklist } from '../shared/Checklist';
import { tap } from '@/native/haptics';

/** Tappable compact tile. */
function Tile({ icon: Icon, label, color, to, children, className }: { icon: typeof Moon; label: string; color: string; to: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cx('rounded-2xl border border-line bg-surface p-3', className)}>
      <button onClick={() => { tap(); navigate(to); }} className="mb-1.5 flex w-full items-center gap-1.5 text-left text-[12px] font-medium text-text-2">
        <Icon className="size-3.5" style={{ color }} aria-hidden />
        <span className="flex-1">{label}</span>
        <ChevronRight className="size-3.5 text-text-3" aria-hidden />
      </button>
      {children}
    </section>
  );
}

export default function Dashboard() {
  const c = useCtx();
  const { s, today, plan, prefs, profile } = c;
  const rec = useMemo(() => recoveryToday(c), [c]);
  // check-in / sleep prompts are already buttons in the recovery block
  const recs = useMemo(() => dailyRecommendations(c).filter((r) => r.key !== 'checkin' && r.key !== 'sleeplog'), [c]);
  const items = useMemo(() => checklist(c), [c]);
  const intake = useMemo(() => todayIntake(c), [c]);
  const adj = useMemo(() => adjustment(c), [c]);
  const [allRecs, setAllRecs] = useState(false);
  const [allItems, setAllItems] = useState(false);
  const w = currentWeight(c);
  const dp = dayPlan(today);
  const checkin = s.checkins.find((x) => x.date === today && x.kind === 'morning');
  const night = s.sleep.find((x) => x.date === today && x.kind === 'main');
  const nm = night ? sleepMetrics(night, c.tz) : null;
  const roll = rollingAverage(dailyWeights(s.measurements)).slice(-21);
  const week = sessionsInWeek(s.sessions, weekStart(today));
  const template = dp.templateId ? s.templates.find((t) => t.id === dp.templateId) : undefined;
  const sessionToday = s.sessions.find((x) => x.date === today && x.status !== 'abandoned');
  const inProgress = s.sessions.find((x) => x.status === 'in_progress');
  const microKnown = MICRONUTRIENTS.filter((n) => n.ref && (intake.food.completeness[n.key] ?? 0) >= 0.8);
  const microMet = microKnown.filter((n) => (intake.total[n.key] ?? 0) >= n.ref!.value).length;
  const water = s.hydration.filter((h) => h.date === today).reduce((a, h) => a + h.ml, 0);
  const wt = hydrationTarget(c, today);
  const supps = s.supplementPlans.filter((p) => p.active);
  const done = items.filter((i) => i.done).length;
  const pending = items.filter((i) => !i.done);
  const ringColor = rec.band === 'favorable' ? 'var(--good)' : rec.band === 'moderate' ? 'var(--recovery)' : rec.band === 'reduced' ? 'var(--warn)' : 'var(--crit)';
  const kcal = intake.total.energy_kcal ?? 0;
  const shownRecs = allRecs ? recs : recs.slice(0, 3);

  const startWorkout = async () => {
    if (inProgress) return navigate(`/treino/sessao/${inProgress.id}`);
    if (!template) return navigate('/treino');
    const ses = await actions.startSession(template.id, `${template.code} · ${template.name}`, today);
    navigate(`/treino/sessao/${ses.id}`);
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-24 md:px-8 md:pb-10">
      <header className="flex items-center justify-between pt-3 pb-3 md:pt-6">
        <h1 className="text-[21px] font-semibold tracking-[-0.02em] first-letter:uppercase">{weekdayName(today, true)}, {fmtDay(today)}</h1>
        <span className={cx('rounded-lg px-2 py-0.5 text-xs font-semibold', dp.kind === 'training' ? 'bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent-ink' : 'bg-surface-2 text-text-2')}>{dp.label}</span>
      </header>

      <div className="space-y-3">
        {/* Recovery */}
        <Card tone="recovery" className="!p-3" aria-label="Minha recuperação hoje">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/recuperacao')} aria-label="Abrir Recovery Lab">
              <Ring value={rec.score} max={100} size={64} stroke={7} color={ringColor} label={rec.score != null ? `Recuperação ${rec.score} de 100` : 'Recuperação: sem dados'}>
                <span className="tabular text-lg font-semibold">{rec.score ?? '—'}</span>
              </Ring>
            </button>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold">{rec.band ? BAND_LABEL[rec.band] : 'Recuperação'}{rec.band && <span className="ml-1 text-[11px] font-normal text-text-3">≈</span>}</p>
              <dl className="tabular mt-1 grid grid-cols-4 gap-1 text-center">
                {[
                  ['Sono', nm ? fmtDurationShort(nm.asleepMin) : '—'],
                  ['Qualid.', night?.quality ? `${night.quality}/5` : '—'],
                  ['Energia', checkin ? `${checkin.physicalEnergy}/5` : '—'],
                  ['Dor', checkin ? `${checkin.soreness}/4` : '—'],
                ].map(([l, v]) => (
                  <div key={l}>
                    <dd className="text-[14px] font-semibold">{v}</dd>
                    <dt className="text-[10px] text-text-3">{l}</dt>
                  </div>
                ))}
              </dl>
            </div>
          </div>
          {(!checkin || !night) && (
            <div className="mt-2 flex gap-2">
              {!checkin && <Button size="sm" variant="primary" full onClick={() => navigate('/recuperacao/checkin')}>Check-in</Button>}
              {!night && <Button size="sm" full onClick={() => navigate('/sono/registro')}>Sono</Button>}
            </div>
          )}
          {rec.painAlert && <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-crit"><TriangleAlert className="size-3.5" />Dor incomum — não treine a região</p>}
          {recs.length > 0 && (
            <ul className="mt-2 divide-y divide-line border-t border-line">
              {shownRecs.map((r) => (
                <li key={r.key}>
                  <button onClick={() => r.action && navigate(r.action.route)} className="flex w-full items-center gap-2 py-1.5 text-left text-[13px]">
                    <span className={cx('size-1.5 shrink-0 rounded-full', r.priority <= 1 ? 'bg-crit' : r.priority <= 4 ? 'bg-warn' : 'bg-text-3')} aria-hidden />
                    <span className="min-w-0 flex-1 truncate">{r.title}</span>
                    <ChevronRight className="size-3.5 shrink-0 text-text-3" aria-hidden />
                  </button>
                </li>
              ))}
              {recs.length > 3 && (
                <li><button onClick={() => setAllRecs((v) => !v)} className="w-full py-1.5 text-left text-xs text-text-2">{allRecs ? 'Menos' : `+${recs.length - 3}`}</button></li>
              )}
            </ul>
          )}
        </Card>

        {/* Nutrition */}
        <Tile icon={Utensils} label="Nutrição" color="var(--carbs)" to="/nutricao">
          {plan ? (
            <>
              <div className="flex items-baseline justify-between">
                <span className="tabular text-[18px] font-semibold">{fmt(kcal)}<span className="text-xs font-normal text-text-2">/{fmt(plan.kcal)} kcal</span></span>
                <span className="text-[11px] text-text-3">{intake.food.items ? `micros ${microMet}/${microKnown.length}` : 'sem registros'}</span>
              </div>
              <ProgressBar value={kcal} max={plan.kcal} label="Energia" height={5} />
              <div className="tabular mt-2 grid grid-cols-3 gap-3 text-[11px]">
                {([['P', intake.total.protein_g ?? 0, plan.proteinG, 'var(--protein)'], ['C', intake.total.carbs_g ?? 0, plan.carbsG, 'var(--carbs)'], ['G', intake.total.fat_g ?? 0, plan.fatG, 'var(--fat)']] as const).map(([l, v, t, col]) => (
                  <div key={l}>
                    <div className="mb-0.5 flex justify-between"><span className="text-text-2">{l}</span><span><b>{Math.round(v)}</b>/{t}</span></div>
                    <ProgressBar value={v} max={t} color={col} label={`${l}: ${Math.round(v)} de ${t} g`} height={4} />
                  </div>
                ))}
              </div>
            </>
          ) : <p className="text-sm text-text-2">Sem plano ativo</p>}
        </Tile>

        <div className="grid grid-cols-2 gap-3">
          {/* Workout */}
          <Tile icon={Dumbbell} label="Treino" color="var(--accent-ink)" to="/treino">
            <p className="truncate text-[15px] font-semibold">{template ? template.code : dp.label}</p>
            <div className="mt-1.5 flex gap-1" aria-label={`${week.length} treinos nesta semana`}>
              {[1, 2, 3, 4, 5, 6, 0].map((wd) => {
                const d = WEEK_PLAN.find((x) => x.weekday === wd)!;
                const ok = d.kind === 'training' && week.some((x) => x.templateId === d.templateId);
                return <span key={wd} className={cx('h-1.5 flex-1 rounded-full', ok ? 'bg-accent' : d.kind === 'training' ? 'bg-surface-3' : 'bg-bg-2')} />;
              })}
            </div>
            {template && (sessionToday?.status === 'completed'
              ? <p className="mt-2 flex items-center gap-1 text-xs font-semibold text-good"><Check className="size-3.5" />Feito</p>
              : <Button size="sm" variant="primary" full className="mt-2" onClick={startWorkout}>{inProgress ? 'Continuar' : 'Iniciar'}</Button>)}
          </Tile>

          {/* Weight */}
          <Tile icon={ScaleIcon} label="Peso" color="var(--protein)" to="/corpo">
            <p className="tabular text-[18px] font-semibold">{fmt(w.kg, 1)}<span className="text-xs font-normal text-text-2"> kg</span></p>
            <p className="tabular text-[11px] text-text-3">{adj.trend ? `${adj.trend.kgPerWeek >= 0 ? '+' : ''}${fmt(adj.trend.kgPerWeek * 1000)} g/sem` : `meta ${fmt(profile.goalWeightKg)} kg`}</p>
            <div className="mt-1"><Spark values={roll.map((r) => r.avg7 ?? r.kg)} color="var(--protein)" width={120} height={22} /></div>
          </Tile>

          {/* Water */}
          <Tile icon={Droplets} label="Água" color="var(--info)" to="/hidratacao">
            <p className="tabular text-[15px] font-semibold">{fmt(water / 1000, 1)}<span className="text-xs font-normal text-text-2">/{fmt(wt.min / 1000, 1)} L</span></p>
            <ProgressBar value={water} max={wt.min} color="var(--info)" label="Água" height={4} showOver={false} />
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {[250, 500].map((ml) => <Button key={ml} size="sm" onClick={async () => { await actions.addWater(ml, today); toast(`+${ml} ml`); }}>+{ml}</Button>)}
            </div>
          </Tile>

          {/* Sleep */}
          <Tile icon={Moon} label="Sono" color="var(--sleep)" to="/sono">
            <p className="tabular text-[15px] font-semibold">{nm ? fmtDurationShort(nm.asleepMin) : '—'}</p>
            <p className="tabular text-[11px] text-text-3">{nm ? `${nm.bedtimeClock}–${nm.wakeClock}` : 'sem registro'}</p>
            <p className="tabular mt-1.5 text-[11px] text-text-2">Deitar {prefs.sleep.bedtime} · café ≤{prefs.sleep.caffeineCutoff}</p>
          </Tile>
        </div>

        {/* Supplements */}
        {supps.length > 0 && (
          <Tile icon={FlaskConical} label="Suplementos" color="var(--fat)" to="/suplementos">
            <div className="flex flex-wrap gap-2">
              {supps.flatMap((p) => (p.times.length ? p.times : ['']).map((_, slot) => {
                const id = intakeId(p.id, today, slot);
                const taken = s.supplementIntakes.some((i) => i.id === id);
                return (
                  <button
                    key={id}
                    onClick={() => (taken ? actions.undoIntake(id) : actions.registerIntake(p, today, slot))}
                    aria-pressed={taken}
                    className={cx('inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium', taken ? 'bg-[color-mix(in_srgb,var(--good)_16%,transparent)] text-good' : 'bg-surface-2 text-text')}
                  >
                    {taken && <Check className="size-3.5" aria-hidden />}
                    {p.name.split(' ')[0]} {fmt(p.dose, 1)} {p.doseUnit}
                  </button>
                );
              }))}
            </div>
          </Tile>
        )}

        {/* Checklist */}
        <Card className="!p-3">
          <button onClick={() => setAllItems((v) => !v)} className="flex w-full items-center gap-2 text-left">
            <span className="text-[12px] font-medium text-text-2">Checklist</span>
            <span className="tabular ml-auto text-xs font-semibold">{done}/{items.length}</span>
            <ChevronRight className={cx('size-3.5 text-text-3 transition', allItems && 'rotate-90')} aria-hidden />
          </button>
          <div className="mt-1.5"><ProgressBar value={done} max={items.length} label="Checklist" height={4} showOver={false} /></div>
          <div className="mt-1"><Checklist items={allItems ? items : pending.slice(0, 4)} date={today} compact /></div>
          {!allItems && pending.length > 4 && <button onClick={() => setAllItems(true)} className="text-xs text-text-2">+{pending.length - 4}</button>}
        </Card>
      </div>
    </div>
  );
}
