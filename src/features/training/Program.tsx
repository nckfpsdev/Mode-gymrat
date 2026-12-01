import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useCtx } from '@/state/actions';
import { store } from '@/state/store';
import { DEFAULT_VOLUME_TARGETS, EXERCISES, VOLUME_GROUPS, defaultTemplates, exerciseById, plannedWeeklyVolume } from '@/domain/training';
import type { PlannedExercise, WorkoutTemplate } from '@/domain/schemas';
import { actions } from '@/state/actions';
import { Button, Card, CardTitle, IconButton, Note, NumberInput, Page, Segmented, Select, Sheet, cx, toast } from '@/ui/kit';

export default function Program() {
  const c = useCtx();
  const [tid, setTid] = useState(c.s.templates.sort((a, b) => a.order - b.order)[0]?.id ?? 'upper_a');
  const [adding, setAdding] = useState(false);
  const t = c.s.templates.find((x) => x.id === tid);
  const vol = plannedWeeklyVolume(c.s.templates, false, c.s.customExercises);
  const targets = { ...DEFAULT_VOLUME_TARGETS, ...c.prefs.volumeTargets };
  const save = (next: WorkoutTemplate) => store.upsert('templates', next);
  const upd = (i: number, patch: Partial<PlannedExercise>) => t && save({ ...t, exercises: t.exercises.map((e, j) => (j === i ? { ...e, ...patch } : e)) });

  return (
    <Page title="Programa" subtitle="Valores pós-adaptação. O modo adaptação reduz automaticamente na execução." back="/treino">
      <Segmented label="Sessão" value={tid} onChange={setTid} options={[...c.s.templates].sort((a, b) => a.order - b.order).map((x) => ({ value: x.id, label: x.code }))} />
      {t && (
        <Card className="!p-0">
          <div className="px-4 pt-4 pb-2"><p className="font-semibold">{t.name} · {t.emphasis}</p></div>
          <ul className="divide-y divide-line">
            {t.exercises.map((p, i) => (
              <li key={p.id} className="px-4 py-3">
                <div className="mb-2 flex items-center gap-1">
                  <Select label="Exercício" className="flex-1" value={p.exerciseId} onChange={(v) => upd(i, { exerciseId: v })} options={[...EXERCISES, ...c.s.customExercises].map((e) => ({ value: e.id, label: e.name }))} />
                  <IconButton icon={ArrowUp} label="Mover para cima" disabled={i === 0} onClick={() => { const ex = [...t.exercises]; [ex[i - 1], ex[i]] = [ex[i], ex[i - 1]]; save({ ...t, exercises: ex }); }} />
                  <IconButton icon={ArrowDown} label="Mover para baixo" disabled={i === t.exercises.length - 1} onClick={() => { const ex = [...t.exercises]; [ex[i + 1], ex[i]] = [ex[i], ex[i + 1]]; save({ ...t, exercises: ex }); }} />
                  <IconButton icon={Trash2} label="Remover exercício" onClick={() => save({ ...t, exercises: t.exercises.filter((_, j) => j !== i) })} />
                </div>
                <div className="grid grid-cols-5 gap-2 text-xs">
                  {([['Séries', 'sets'], ['Reps mín', 'repMin'], ['Reps máx', 'repMax'], ['RIR', 'rirTarget'], ['Desc. (s)', 'restSec']] as const).map(([l, k]) => (
                    <label key={k}><span className="mb-1 block text-text-2">{l}</span><NumberInput value={p[k]} onChange={(v) => typeof v === 'number' && v >= 0 && upd(i, { [k]: v })} /></label>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          <div className="flex gap-2 p-4">
            <Button icon={Plus} onClick={() => setAdding(true)}>Adicionar exercício</Button>
          </div>
        </Card>
      )}
      <Card>
        <CardTitle hint="Séries diretas planejadas por semana (pós-adaptação) vs. metas">Verificação de volume</CardTitle>
        <ul className="tabular grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
          {Object.entries(VOLUME_GROUPS).map(([g, info]) => {
            const v = vol[g].direct;
            const ok = v >= targets[g].min && v <= targets[g].max;
            return <li key={g} className="flex justify-between"><span>{info.label}</span><span className={cx(ok ? 'text-good' : 'text-warn')}>{v} ({targets[g].min}–{targets[g].max})</span></li>;
          })}
        </ul>
      </Card>
      <Card>
        <CardTitle>Metas semanais (séries diretas)</CardTitle>
        <div className="grid grid-cols-2 gap-3 text-sm">
          {Object.entries(VOLUME_GROUPS).map(([g, info]) => (
            <div key={g}>
              <p className="mb-1 text-xs text-text-2">{info.label}</p>
              <div className="flex gap-2">
                <NumberInput aria-label={`${info.label}: mínimo de séries`} value={targets[g].min} onChange={(v) => typeof v === 'number' && actions.updatePrefs({ volumeTargets: { ...targets, [g]: { ...targets[g], min: v } } })} />
                <NumberInput aria-label={`${info.label}: máximo de séries`} value={targets[g].max} onChange={(v) => typeof v === 'number' && actions.updatePrefs({ volumeTargets: { ...targets, [g]: { ...targets[g], max: v } } })} />
              </div>
            </div>
          ))}
        </div>
        <Note>As metas são para depois da adaptação, não volumes obrigatórios de início.</Note>
      </Card>
      <Button variant="ghost" icon={RotateCcw} onClick={async () => { if (confirm('Restaurar os 4 treinos originais? Seu histórico não é alterado.')) { await store.upsertMany('templates', defaultTemplates()); toast('Programa restaurado'); } }}>Restaurar programa padrão</Button>
      <Sheet open={adding} onClose={() => setAdding(false)} title="Adicionar exercício">
        <ul className="divide-y divide-line">
          {[...EXERCISES, ...c.s.customExercises].map((e) => (
            <li key={e.id}><button className="w-full px-1 py-2.5 text-left text-sm hover:bg-surface-2" onClick={() => {
              if (!t) return;
              const def = exerciseById(e.id, c.s.customExercises);
              const iso = def?.kind === 'isolation';
              save({ ...t, exercises: [...t.exercises, { id: `${e.id}_${Date.now().toString(36)}`, exerciseId: e.id, sets: 2, repMin: iso ? 10 : 6, repMax: iso ? 15 : 10, rirTarget: 2, restSec: iso ? 75 : 150 }] });
              setAdding(false);
            }}>{e.name}</button></li>
          ))}
        </ul>
      </Sheet>
    </Page>
  );
}
