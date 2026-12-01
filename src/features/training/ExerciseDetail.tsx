import { Dumbbell, Trophy, Target } from 'lucide-react';
import { useCtx } from '@/state/actions';
import { exerciseById, exerciseHistory, personalRecords, MUSCLES } from '@/domain/training';
import { fmtDay } from '@/domain/time';
import { Badge, Card, CardTitle, Empty, Note, Page, Stat, fmt } from '@/ui/kit';
import { TimeChart, ChartEmpty } from '@/ui/charts';

export default function ExerciseDetail({ params }: { params: Record<string, string> }) {
  const c = useCtx();
  const ex = exerciseById(params.id, c.s.customExercises);
  if (!ex) return <Page title="Exercício" back="/treino"><Empty icon={Dumbbell} title="Exercício não encontrado" /></Page>;
  const hist = exerciseHistory(c.s.sessions, ex.id);
  const pr = personalRecords(c.s.sessions)[ex.id];
  return (
    <Page title={ex.name} subtitle={`${ex.equipment} · ${ex.kind === 'compound' ? 'multiarticular' : 'isolado'}`} back="/treino">
      <Card>
        <CardTitle icon={Target}>Músculos</CardTitle>
        <div className="flex flex-wrap gap-1.5">
          {ex.primary.map((m) => <Badge key={m} tone="accent">{MUSCLES[m]} · direto</Badge>)}
          {ex.secondary.map((m) => <Badge key={m}>{MUSCLES[m]} · indireto</Badge>)}
        </div>
        <h3 className="mt-4 mb-1 text-sm font-semibold">Execução</h3>
        <ul className="list-disc space-y-1 pl-5 text-sm text-text-2">{ex.cues.map((q) => <li key={q}>{q}</li>)}</ul>
        <Note>Demonstrações em vídeo não estão incluídas: não há fonte autorizada integrada. Se houver dor, interrompa e procure orientação de um profissional de educação física.</Note>
        {ex.substitutes.length > 0 && <p className="mt-3 text-xs text-text-2">Substituições: {ex.substitutes.map((id) => exerciseById(id)?.name).filter(Boolean).join(' · ')}</p>}
      </Card>
      <Card>
        <CardTitle icon={Trophy} color="var(--fat)">Recordes</CardTitle>
        <div className="grid grid-cols-2 gap-4">
          <Stat label="Maior carga" value={pr?.load ? fmt(pr.load.value, 1) : '—'} unit="kg" prov={pr?.load ? 'measured' : 'missing'} sub={pr?.load ? fmtDay(pr.load.date, { year: true }) : undefined} />
          <Stat label="1RM estimado (Epley)" value={pr?.e1rm ? fmt(pr.e1rm.value, 1) : '—'} unit="kg" prov={pr?.e1rm ? 'estimated' : 'missing'} sub={pr?.e1rm ? fmtDay(pr.e1rm.date, { year: true }) : 'Só para ≤ 12 repetições + RIR'} />
        </div>
      </Card>
      <Card>
        <CardTitle>Progressão</CardTitle>
        {hist.length >= 2 ? (
          <TimeChart
            title={`Progressão de ${ex.name}`}
            description="Carga máxima e 1RM estimado por sessão"
            data={hist.map((h) => ({ date: h.date, top: h.topLoad, e1rm: h.e1rm }))}
            x="date"
            series={[{ key: 'top', label: 'Maior carga', color: 'var(--accent-ink)', dot: true }, { key: 'e1rm', label: '1RM estimado', color: 'var(--protein)', dashed: true }]}
            unit="kg"
            fmtX={(v) => fmtDay(String(v))}
          />
        ) : (
          <ChartEmpty>Registre ao menos duas sessões com este exercício.</ChartEmpty>
        )}
        {hist.length > 0 && (
          <ul className="tabular mt-3 divide-y divide-line text-sm">
            {[...hist].reverse().slice(0, 10).map((h) => (
              <li key={h.sessionId} className="flex justify-between py-1.5"><span className="text-text-2">{fmtDay(h.date, { year: true })}</span><span>{h.sets.map((s) => `${fmt(s.loadKg, 1)}×${s.reps}`).join(' · ')}</span></li>
            ))}
          </ul>
        )}
      </Card>
    </Page>
  );
}
