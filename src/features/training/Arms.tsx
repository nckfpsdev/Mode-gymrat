import { BicepsFlexed, Ruler } from 'lucide-react';
import { useCtx } from '@/state/actions';
import { performedVolume, lastTrainedByMuscle, exerciseHistory, exerciseById, DEFAULT_VOLUME_TARGETS } from '@/domain/training';
import { addDays, fmtDay, hoursSince } from '@/domain/time';
import { navigate } from '@/app/router';
import { Button, Card, CardTitle, Note, Page, Stat, fmt } from '@/ui/kit';
import { TimeChart, ChartEmpty } from '@/ui/charts';

const ARM_EXERCISES = {
  'Bíceps e braquial': ['barbell_curl', 'incline_db_curl', 'hammer_curl'],
  Tríceps: ['overhead_cable_ext', 'rope_pushdown', 'skull_crusher'],
  Antebraços: ['reverse_curl', 'wrist_curl', 'wrist_extension', 'farmers_walk'],
};

export default function Arms() {
  const c = useCtx();
  const from = addDays(c.today, -6);
  const vol = performedVolume(c.s.sessions, from, c.today, c.s.customExercises);
  const last = lastTrainedByMuscle(c.s.sessions, c.s.customExercises);
  const targets = { ...DEFAULT_VOLUME_TARGETS, ...c.prefs.volumeTargets };
  const ci = c.s.checkins.filter((x) => x.date === c.today)[0];
  const ms = c.s.measurements.filter((m) => m.armLeftCm != null || m.armRightCm != null || m.forearmLeftCm != null || m.forearmRightCm != null).sort((a, b) => a.date.localeCompare(b.date));
  const groups = [['biceps', 'biceps', 'Bíceps e braquial'], ['triceps', 'triceps', 'Tríceps'], ['forearms', 'forearms', 'Antebraços']] as const;

  return (
    <Page title="Especialização de braços" subtitle="Bíceps, tríceps, braquial, braquiorradial, flexores e extensores do punho" back="/treino">
      <div className="grid gap-4 md:grid-cols-3">
        {groups.map(([g, m, label]) => {
          const l = last[m];
          return (
            <Card key={g}>
              <CardTitle icon={BicepsFlexed} color="var(--accent-ink)">{label}</CardTitle>
              <div className="grid grid-cols-2 gap-3">
                <Stat label="Séries diretas (7d)" value={vol[g].direct} sub={`meta ${targets[g].min}–${targets[g].max}/sem`} />
                <Stat label="Indiretas (7d)" value={vol[g].indirect} sub="remadas, puxadas, supinos" />
                <Stat label="Último treino" value={l ? `${Math.round(hoursSince(l.at, c.now))} h` : '—'} sub={l ? `${l.directSets} diretas` : 'sem registro'} />
                <Stat label="Dor hoje" value={ci ? `${ci.muscleSoreness?.[m] ?? 0}/3` : '—'} prov={ci ? 'self_reported' : 'missing'} />
              </div>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardTitle hint="Frequência: bíceps/antebraços no Upper A, tríceps/antebraços/ombros no Upper B — cada grupo treinado ~2×/semana">Exercícios e progressão</CardTitle>
        {Object.entries(ARM_EXERCISES).map(([g, ids]) => (
          <div key={g} className="mb-3">
            <p className="mb-1 text-sm font-semibold">{g}</p>
            <ul className="divide-y divide-line">
              {ids.map((id) => {
                const h = exerciseHistory(c.s.sessions, id);
                const last = h[h.length - 1];
                const first = h[0];
                return (
                  <li key={id}><button className="tabular flex w-full justify-between gap-2 py-2 text-left text-sm hover:bg-surface-2" onClick={() => navigate(`/treino/exercicio/${id}`)}>
                    <span>{exerciseById(id)?.name}</span>
                    <span className="text-text-2">{last ? `${fmt(last.topLoad, 1)} kg${first && h.length > 1 ? ` (início ${fmt(first.topLoad, 1)})` : ''}` : 'sem registro'}</span>
                  </button></li>
                );
              })}
            </ul>
          </div>
        ))}
      </Card>

      <Card>
        <CardTitle icon={Ruler} color="var(--protein)" action={<Button size="sm" onClick={() => navigate('/corpo')}>Registrar medidas</Button>}>Circunferências</CardTitle>
        {ms.length >= 2 ? (
          <TimeChart
            title="Circunferência dos braços"
            description="Braço e antebraço esquerdo e direito ao longo do tempo"
            data={ms.map((m) => ({ date: m.date, al: m.armLeftCm ?? null, ar: m.armRightCm ?? null, fl: m.forearmLeftCm ?? null, fr: m.forearmRightCm ?? null }))}
            x="date"
            series={[
              { key: 'al', label: 'Braço E', color: 'var(--protein)', dot: true },
              { key: 'ar', label: 'Braço D', color: 'var(--protein)', dashed: true, dot: true },
              { key: 'fl', label: 'Antebraço E', color: 'var(--carbs)', dot: true },
              { key: 'fr', label: 'Antebraço D', color: 'var(--carbs)', dashed: true, dot: true },
            ]}
            unit="cm"
            fmtX={(v) => fmtDay(String(v))}
          />
        ) : (
          <ChartEmpty>Registre medidas de braço/antebraço pelo menos duas vezes para ver a evolução. Nenhuma previsão de circunferência futura é gerada.</ChartEmpty>
        )}
        <Note>
          <b>Como medir:</b> braço relaxado ao lado do corpo, fita no ponto médio entre acrômio e olécrano (ou braço contraído a 90°, sempre o mesmo método); antebraço na maior circunferência com o braço estendido e a mão relaxada. Meça no mesmo horário, antes do treino, fita sem apertar a pele, e registre o lado.
        </Note>
      </Card>
    </Page>
  );
}
