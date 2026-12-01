import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown, Flag, Info, Plus, Repeat, Timer, Trash2, X } from 'lucide-react';
import { useCtx, actions } from '@/state/actions';
import { recoveryToday } from '@/domain/insights';
import { adaptPlanned, exerciseById, exerciseHistory, suggestProgression, estimate1RM, EXERCISES } from '@/domain/training';
import type { PlannedExercise, WorkoutSession } from '@/domain/schemas';
import { navigate } from '@/app/router';
import { success } from '@/native/haptics';
import { Badge, Button, Card, Empty, Field, IconButton, Note, NumberInput, Page, Scale, Select, Sheet, TextInput, cx, fmt, toast } from '@/ui/kit';

export default function SessionView({ params }: { params: Record<string, string> }) {
  const c = useCtx();
  const session = c.s.sessions.find((s) => s.id === params.id);
  const template = session?.templateId ? c.s.templates.find((t) => t.id === session.templateId) : undefined;
  const rec = useMemo(() => recoveryToday(c), [c]);
  const reduced = rec.band === 'reduced' || rec.band === 'poor' || !!rec.painAlert;
  const [rest, setRest] = useState<{ until: number; total: number } | null>(null);
  const [finish, setFinish] = useState(false);
  const [extra, setExtra] = useState<string[]>([]);
  const [addEx, setAddEx] = useState(false);

  if (!session) return <Page title="Sessão" back="/treino"><Empty icon={X} title="Sessão não encontrada" /></Page>;
  const readOnly = session.status !== 'in_progress';
  const plannedList: PlannedExercise[] = [
    ...(template?.exercises.map((p) => adaptPlanned(p, c.prefs.adaptationMode)) ?? []),
    ...[...new Set([...extra, ...session.sets.map((s) => s.exerciseId)])]
      .filter((id) => !template?.exercises.some((p) => (session.substitutions[p.id] ?? p.exerciseId) === id))
      .map((id) => ({ id: `extra_${id}`, exerciseId: id, sets: 3, repMin: 8, repMax: 12, rirTarget: 2, restSec: 90 })),
  ];
  const working = session.sets.filter((s) => s.type === 'working').length;

  return (
    <Page
      title={session.name}
      subtitle={readOnly ? `Sessão ${session.status === 'completed' ? 'concluída' : 'abandonada'}` : `${working} séries de trabalho · iniciado ${new Date(session.startedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: c.tz })}`}
      back="/treino"
      actions={!readOnly && <Button variant="primary" icon={Flag} onClick={() => setFinish(true)}>Concluir</Button>}
    >
      {!readOnly && reduced && <Note tone="warn">Recuperação reduzida hoje: as sugestões de progressão ficam em “manter”. Priorize técnica e RIR 3–4.</Note>}
      {!readOnly && c.prefs.adaptationMode && <Note>Modo adaptação ativo: séries reduzidas e RIR ≥ 3. Falha muscular não é necessária.</Note>}
      {plannedList.map((p) => (
        <ExerciseBlock key={p.id} session={session} planned={p} reduced={reduced} readOnly={readOnly} onRest={(sec) => setRest({ until: Date.now() + sec * 1000, total: sec })} />
      ))}
      {!readOnly && (
        <Button icon={Plus} full onClick={() => setAddEx(true)}>Adicionar exercício</Button>
      )}
      {!readOnly && (
        <Button variant="ghost" full onClick={async () => { if (confirm('Abandonar esta sessão? As séries ficam salvas, mas não contam como treino concluído.')) { await actions.abandonSession(session.id); navigate('/treino'); } }}>Abandonar sessão</Button>
      )}
      {rest && <RestTimer rest={rest} onClose={() => setRest(null)} onAdd={(s) => setRest((r) => (r ? { until: r.until + s * 1000, total: r.total + s } : r))} />}
      <FinishSheet open={finish} onClose={() => setFinish(false)} session={session} />
      <Sheet open={addEx} onClose={() => setAddEx(false)} title="Adicionar exercício">
        <ul className="divide-y divide-line">
          {[...EXERCISES, ...c.s.customExercises.map((x) => ({ ...x, substitutes: [], increment: 1 }))].map((e) => (
            <li key={e.id}><button className="w-full px-1 py-2.5 text-left text-sm hover:bg-surface-2" onClick={() => { setExtra((x) => [...x, e.id]); setAddEx(false); }}>{e.name} <span className="text-text-3">· {e.equipment}</span></button></li>
          ))}
        </ul>
      </Sheet>
    </Page>
  );
}

function ExerciseBlock({ session, planned, reduced, readOnly, onRest }: { session: WorkoutSession; planned: PlannedExercise; reduced: boolean; readOnly: boolean; onRest: (sec: number) => void }) {
  const c = useCtx();
  const exId = session.substitutions[planned.id] ?? planned.exerciseId;
  const ex = exerciseById(exId, c.s.customExercises);
  const sets = session.sets.filter((s) => s.exerciseId === exId);
  const history = exerciseHistory(c.s.sessions.filter((s) => s.id !== session.id && s.date <= session.date), exId);
  const last = history[history.length - 1];
  const sug = suggestProgression(planned, last, ex, reduced);
  const [open, setOpen] = useState(true);
  const [load, setLoad] = useState<number | ''>(sug.loadKg ?? last?.topLoad ?? '');
  const [reps, setReps] = useState<number | ''>(planned.repMax);
  const [rir, setRir] = useState<number | ''>(planned.rirTarget);
  const [warm, setWarm] = useState(false);
  const [sub, setSub] = useState(false);
  const workingDone = sets.filter((s) => s.type === 'working').length;

  async function log() {
    if (reps === '' || load === '') return;
    await actions.addSet(session.id, { exerciseId: exId, plannedId: planned.id, type: warm ? 'warmup' : 'working', reps: reps as number, loadKg: load as number, rir: warm ? undefined : (rir === '' ? undefined : (rir as number)), restSec: planned.restSec });
    if (!warm) {
      const e = estimate1RM(load as number, reps as number, rir === '' ? 0 : (rir as number));
      const pr = c.s.sessions.filter((s) => s.id !== session.id).flatMap((s) => s.sets).filter((s) => s.exerciseId === exId && s.type === 'working').reduce((m, s) => Math.max(m, estimate1RM(s.loadKg, s.reps, s.rir) ?? 0), 0);
      if (e && pr && e > pr) toast(`Novo recorde estimado: ${fmt(e, 1)} kg (1RM)`, 'good');
      onRest(planned.restSec);
    }
  }

  return (
    <Card className="!p-0">
      <div className="flex items-center gap-2 px-4 pt-3.5 pb-2">
        <button className="min-w-0 flex-1 text-left" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <p className="flex items-center gap-2 text-[15px] font-semibold"><span className="truncate">{ex?.name ?? exId}</span>{workingDone >= planned.sets && <Check className="size-4 shrink-0 text-good" aria-label="Séries planejadas concluídas" />}</p>
          <p className="tabular text-xs text-text-2">{planned.sets} × {planned.repMin}–{planned.repMax} · RIR {planned.rirTarget} · descanso {planned.restSec}s · {workingDone}/{planned.sets} feitas</p>
        </button>
        {!readOnly && ex?.substitutes.length ? <IconButton icon={Repeat} label="Substituir exercício" onClick={() => setSub(true)} /> : null}
        <IconButton icon={Info} label="Ver detalhes do exercício" onClick={() => navigate(`/treino/exercicio/${exId}`)} />
        <ChevronDown className={cx('size-4 text-text-3 transition', !open && '-rotate-90')} aria-hidden />
      </div>
      {open && (
        <div className="border-t border-line px-4 py-3">
          {last && <p className="mb-2 text-xs text-text-2">Última vez ({last.date.split('-').reverse().slice(0, 2).join('/')}): {last.sets.map((s) => `${fmt(s.loadKg, 1)}×${s.reps}${s.rir != null ? ` @${s.rir}` : ''}`).join(' · ')}</p>}
          {!readOnly && <p className={cx('mb-3 rounded-lg px-2.5 py-1.5 text-xs', sug.action === 'increase_load' ? 'bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] text-accent-ink' : 'bg-surface-2 text-text-2')}>{sug.text}</p>}
          {sets.length > 0 && (
            <table className="tabular mb-3 w-full text-sm">
              <thead className="text-xs text-text-3"><tr><th className="py-1 text-left font-medium">Série</th><th className="text-right font-medium">Carga</th><th className="text-right font-medium">Reps</th><th className="text-right font-medium">RIR</th><th className="text-right font-medium">1RM est.</th><th /></tr></thead>
              <tbody>
                {sets.map((s, i) => {
                  const e = s.type === 'working' ? estimate1RM(s.loadKg, s.reps, s.rir) : null;
                  return (
                    <tr key={s.id} className="border-t border-line">
                      <td className="py-1.5">{s.type === 'warmup' ? <Badge>Aquec.</Badge> : i + 1 - sets.slice(0, i).filter((x) => x.type === 'warmup').length}</td>
                      <td className="text-right">{fmt(s.loadKg, 1)} kg</td>
                      <td className="text-right">{s.reps}</td>
                      <td className="text-right">{s.rir ?? '—'}</td>
                      <td className="text-right text-text-2">{e ? fmt(e, 1) : '—'}</td>
                      <td className="w-10 text-right">{!readOnly && <button className="p-1 text-text-3 hover:text-crit" aria-label="Remover série" onClick={() => actions.removeSet(session.id, s.id)}><Trash2 className="size-4" /></button>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {!readOnly && (
            <>
              <div className="grid grid-cols-3 gap-2">
                <Field label="Carga"><NumberInput value={load} onChange={setLoad} unit="kg" /></Field>
                <Field label="Repetições"><NumberInput value={reps} onChange={setReps} /></Field>
                <Field label="RIR"><NumberInput value={warm ? '' : rir} onChange={setRir} disabled={warm} /></Field>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <button onClick={() => setWarm((w) => !w)} aria-pressed={warm} className={cx('h-11 rounded-xl border px-3 text-sm', warm ? 'border-transparent bg-surface-3 text-text' : 'border-line text-text-2')}>Aquecimento</button>
                <Button variant="primary" full icon={Check} disabled={reps === '' || load === ''} onClick={log}>Registrar série</Button>
              </div>
              <p className="mt-1.5 text-[11px] text-text-3">RIR = repetições que ainda conseguiria fazer. Não é preciso chegar à falha.</p>
            </>
          )}
        </div>
      )}
      <Sheet open={sub} onClose={() => setSub(false)} title="Substituir exercício">
        <p className="mb-3 text-sm text-text-2">Por equipamento, preferência, desconforto ou experiência. A substituição vale para esta sessão.</p>
        <ul className="space-y-2">
          {ex?.substitutes.map((id) => {
            const alt = exerciseById(id);
            return alt ? (
              <li key={id}><Button full onClick={async () => { await actions.saveSession({ ...session, substitutions: { ...session.substitutions, [planned.id]: id } }); setSub(false); }}>{alt.name} · {alt.equipment}</Button></li>
            ) : null;
          })}
          {session.substitutions[planned.id] && <li><Button variant="ghost" full onClick={async () => { const s = { ...session.substitutions }; delete s[planned.id]; await actions.saveSession({ ...session, substitutions: s }); setSub(false); }}>Voltar ao original</Button></li>}
        </ul>
      </Sheet>
    </Card>
  );
}

function RestTimer({ rest, onClose, onAdd }: { rest: { until: number; total: number }; onClose: () => void; onAdd: (s: number) => void }) {
  const [now, setNow] = useState(Date.now());
  const left = Math.max(0, Math.round((rest.until - now) / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (left === 0) {
      success();
      if ('vibrate' in navigator) navigator.vibrate?.([120, 80, 120]);
    }
  }, [left]);
  const pct = 1 - left / rest.total;
  return (
    <div className="fixed inset-x-3 bottom-20 z-40 mx-auto max-w-md md:bottom-6" role="timer" aria-live="polite" aria-label={`Descanso: ${left} segundos restantes`}>
      <div className="overflow-hidden rounded-2xl border border-line bg-surface-2 shadow-2xl">
        <div className="h-1 bg-accent transition-[width]" style={{ width: `${pct * 100}%` }} />
        <div className="flex items-center gap-3 px-4 py-3">
          <Timer className={cx('size-5', left === 0 ? 'text-good' : 'text-text-2')} aria-hidden />
          <span className="tabular flex-1 text-2xl font-semibold">{left === 0 ? 'Pronto!' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}</span>
          <Button size="sm" onClick={() => onAdd(15)}>+15s</Button>
          <Button size="sm" variant="ghost" onClick={onClose}>{left === 0 ? 'Fechar' : 'Pular'}</Button>
        </div>
      </div>
    </div>
  );
}

function FinishSheet({ open, onClose, session }: { open: boolean; onClose: () => void; session: WorkoutSession }) {
  const [rpe, setRpe] = useState<number | undefined>();
  const [notes, setNotes] = useState('');
  const [preset, setPreset] = useState<'none' | 'pump' | 'joint'>('none');
  return (
    <Sheet open={open} onClose={onClose} title="Concluir treino">
      <div className="space-y-4">
        <Scale label="Dificuldade percebida da sessão" min={1} max={10} value={rpe} onChange={setRpe} low="muito leve" high="máxima" />
        <Field label="Notas técnicas"><TextInput value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ex.: ombro ok, pegada fraca no final" /></Field>
        <Select label="Observação rápida" value={preset} onChange={setPreset} options={[{ value: 'none', label: 'Sem observação' }, { value: 'pump', label: 'Boa sessão' }, { value: 'joint', label: 'Desconforto articular' }]} />
        {preset === 'joint' && <Note tone="warn">Registre o desconforto também no check-in de amanhã. Dor articular persistente merece avaliação profissional.</Note>}
        <Button variant="primary" full onClick={async () => {
          await actions.finishSession(session.id, rpe, [notes, preset === 'joint' ? 'Desconforto articular' : preset === 'pump' ? 'Boa sessão' : ''].filter(Boolean).join(' · ') || undefined);
          toast('Treino concluído');
          onClose();
          navigate('/treino');
        }}>Concluir</Button>
      </div>
    </Sheet>
  );
}
