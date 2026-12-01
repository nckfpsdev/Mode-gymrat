import { useMemo } from 'react';
import { BicepsFlexed, CalendarDays, Dumbbell, History, ListOrdered, Play, Zap } from 'lucide-react';
import { useCtx, actions } from '@/state/actions';
import { dayPlan, recoveryToday } from '@/domain/insights';
import { DEFAULT_VOLUME_TARGETS, VOLUME_GROUPS, WEEK_PLAN, adaptPlanned, performedVolume, plannedWeeklyVolume, exerciseById } from '@/domain/training';
import { addDays, weekStart, weekdayName } from '@/domain/time';
import { navigate } from '@/app/router';
import { Badge, Button, Card, CardTitle, LinkRow, Note, Page, Toggle, cx } from '@/ui/kit';

const DAY_KIND = { training: 'Treino', recovery: 'Recuperação', active_recovery: 'Recuperação ativa', rest: 'Descanso' } as const;

export default function Training() {
  const c = useCtx();
  const dp = dayPlan(c.today);
  const template = dp.templateId ? c.s.templates.find((t) => t.id === dp.templateId) : undefined;
  const inProgress = c.s.sessions.find((s) => s.status === 'in_progress');
  const done = c.s.sessions.find((s) => s.date === c.today && s.status === 'completed');
  const rec = recoveryToday(c);
  const ws = weekStart(c.today);
  const performed = useMemo(() => performedVolume(c.s.sessions, ws, addDays(ws, 6), c.s.customExercises), [c.s.sessions, ws, c.s.customExercises]);
  const planned = useMemo(() => plannedWeeklyVolume(c.s.templates, c.prefs.adaptationMode, c.s.customExercises), [c.s.templates, c.prefs.adaptationMode, c.s.customExercises]);
  const targets = { ...DEFAULT_VOLUME_TARGETS, ...c.prefs.volumeTargets };

  async function start(templateId: string) {
    const t = c.s.templates.find((x) => x.id === templateId)!;
    const s = await actions.startSession(t.id, `${t.code} · ${t.name}`, c.today);
    navigate(`/treino/sessao/${s.id}`);
  }

  return (
    <Page title="Treinamento" subtitle="Upper/Lower · 4 dias por semana" actions={<Button size="sm" icon={History} onClick={() => navigate('/treino/historico')}>Histórico</Button>}>
      {inProgress && (
        <Card tone="accent">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-text-2">Em andamento</p>
              <p className="text-[17px] font-semibold">{inProgress.name}</p>
              <p className="text-xs text-text-2">{inProgress.sets.filter((s) => s.type === 'working').length} séries registradas</p>
            </div>
            <Button variant="primary" icon={Play} onClick={() => navigate(`/treino/sessao/${inProgress.id}`)}>Continuar</Button>
          </div>
        </Card>
      )}

      <Card>
        <CardTitle icon={Dumbbell} color="var(--accent-ink)" action={done ? <Badge tone="good">Concluído hoje</Badge> : undefined}>Hoje: {dp.label}</CardTitle>
        {template ? (
          <>
            <p className="text-sm text-text-2">Ênfase: {template.emphasis}</p>
            <ul className="mt-3 divide-y divide-line">
              {template.exercises.map((p) => {
                const a = adaptPlanned(p, c.prefs.adaptationMode);
                const ex = exerciseById(p.exerciseId, c.s.customExercises);
                return (
                  <li key={p.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                    <button className="min-w-0 truncate text-left hover:underline" onClick={() => navigate(`/treino/exercicio/${p.exerciseId}`)}>{ex?.name ?? p.exerciseId}</button>
                    <span className="tabular shrink-0 text-text-2">{a.sets} × {a.repMin}–{a.repMax} · RIR {a.rirTarget}</span>
                  </li>
                );
              })}
            </ul>
            {rec.band === 'reduced' || rec.band === 'poor' || rec.painAlert ? (
              <Note tone="warn">Indicadores de recuperação reduzidos hoje. Considere manter as cargas, trabalhar com RIR 3–4 ou reduzir 1 série por exercício. Nenhuma mudança é feita automaticamente.</Note>
            ) : null}
            {!inProgress && !done && <Button className="mt-4" variant="primary" icon={Zap} full onClick={() => start(template.id)}>Iniciar {template.code}</Button>}
          </>
        ) : (
          <>
            <p className="text-sm text-text-2">{dp.kind === 'rest' ? 'Dia de descanso — recuperação genuína.' : 'Dia de recuperação. Movimento leve é opcional.'}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => navigate('/recuperacao/dia')}>Plano de recuperação</Button>
              <span className="text-xs text-text-3 self-center">Ou inicie um treino manualmente:</span>
              {c.s.templates.map((t) => <Button key={t.id} size="sm" variant="ghost" onClick={() => start(t.id)}>{t.code}</Button>)}
            </div>
          </>
        )}
      </Card>

      <Card>
        <CardTitle icon={CalendarDays}>Semana</CardTitle>
        <ol className="grid grid-cols-7 gap-1.5">
          {[1, 2, 3, 4, 5, 6, 0].map((wd, i) => {
            const d = WEEK_PLAN.find((x) => x.weekday === wd)!;
            const day = addDays(ws, i);
            const did = c.s.sessions.some((s) => s.date === day && s.status === 'completed');
            const isToday = day === c.today;
            return (
              <li key={wd} className={cx('rounded-xl p-2 text-center', isToday ? 'ring-2 ring-[var(--accent-ink)]' : '', did ? 'bg-accent text-on-accent' : d.kind === 'training' ? 'bg-surface-2' : 'bg-bg-2')}>
                <p className="text-[10px] uppercase opacity-80">{weekdayName(day, true)}</p>
                <p className="mt-1 text-[11px] leading-tight font-semibold">{d.kind === 'training' ? d.label : DAY_KIND[d.kind]}</p>
              </li>
            );
          })}
        </ol>
      </Card>

      <Card>
        <CardTitle icon={ListOrdered} hint="Séries de trabalho diretas desta semana · indiretas mostradas à parte">Volume semanal</CardTitle>
        <div className="space-y-2.5">
          {Object.entries(VOLUME_GROUPS).map(([g, info]) => {
            const t = targets[g];
            const p = performed[g];
            const pl = planned[g];
            const max = Math.max(t.max, p.direct, pl.direct) + 2;
            return (
              <div key={g}>
                <div className="mb-1 flex items-baseline justify-between text-sm">
                  <span className="font-medium">{info.label}{c.profile.priorityMuscles.some((m) => info.muscles.includes(m as never)) && <span className="ml-1.5 text-[11px] text-accent-ink">prioridade</span>}</span>
                  <span className="tabular text-xs text-text-2"><b className="text-text">{p.direct}</b> diretas · +{p.indirect} indiretas · plano {pl.direct} · meta {t.min}–{t.max}</span>
                </div>
                <div className="relative h-2.5 overflow-hidden rounded-full bg-surface-3" role="img" aria-label={`${info.label}: ${p.direct} séries diretas de meta ${t.min} a ${t.max}`}>
                  <div className="absolute inset-y-0 bg-[color-mix(in_srgb,var(--accent)_22%,transparent)]" style={{ left: `${(t.min / max) * 100}%`, width: `${((t.max - t.min) / max) * 100}%` }} />
                  <div className="absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${(p.direct / max) * 100}%` }} />
                  <div className="absolute inset-y-0 w-0.5 bg-text-2" style={{ left: `${(pl.direct / max) * 100}%` }} title="Planejado" />
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-text-3">Faixa clara = meta pós-adaptação. Traço = volume planejado {c.prefs.adaptationMode ? '(modo adaptação)' : ''}. Séries indiretas (ex.: bíceps em remadas) são estímulo adicional, não contam como diretas.</p>
      </Card>

      <Card>
        <Toggle
          checked={c.prefs.adaptationMode}
          onChange={(v) => actions.updatePrefs({ adaptationMode: v, adaptationStartedOn: v ? c.today : c.prefs.adaptationStartedOn })}
          label="Modo adaptação"
          description="~60% das séries e RIR 3–4. Indicado para as primeiras 3–4 semanas após inatividade. O volume nunca aumenta automaticamente."
        />
      </Card>

      <Card className="!p-2">
        <LinkRow icon={BicepsFlexed} color="var(--accent-ink)" title="Especialização de braços" subtitle="Bíceps, tríceps, braquial e antebraços" to="/treino/bracos" />
        <LinkRow icon={ListOrdered} title="Programa e exercícios" subtitle="Editar séries, repetições, RIR, descanso e substituições" to="/treino/programa" />
        <LinkRow icon={History} title="Histórico e recordes" subtitle="Sessões anteriores e progressão" to="/treino/historico" />
      </Card>
    </Page>
  );
}
