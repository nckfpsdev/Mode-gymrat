import { useState } from 'react';
import { useCtx, actions } from '@/state/actions';
import { MUSCLES, MUSCLE_KEYS } from '@/domain/training';
import type { RecoveryCheckIn } from '@/domain/schemas';
import { navigate } from '@/app/router';
import { Button, Card, Field, Note, Page, Scale, Segmented, TextInput, Toggle, cx, toast } from '@/ui/kit';

export default function CheckIn() {
  const c = useCtx();
  const [kind, setKind] = useState<'morning' | 'evening'>('morning');
  const existing = c.s.checkins.find((x) => x.date === c.today && x.kind === kind);
  return <CheckInForm key={kind + (existing?.id ?? '')} kind={kind} setKind={setKind} existing={existing} />;
}

function CheckInForm({ kind, setKind, existing }: { kind: 'morning' | 'evening'; setKind: (k: 'morning' | 'evening') => void; existing?: RecoveryCheckIn }) {
  const c = useCtx();
  const [v, setV] = useState<Partial<RecoveryCheckIn>>(existing ?? { soreness: 0, jointDiscomfort: 0, unusualPain: false, muscleSoreness: {}, restorative: true });
  const set = <K extends keyof RecoveryCheckIn>(k: K) => (x: RecoveryCheckIn[K]) => setV((p) => ({ ...p, [k]: x }));
  const ready = v.rested && v.physicalEnergy && v.mentalEnergy && v.stress && v.motivation && v.daytimeSleepiness;
  return (
    <Page title="Check-in de recuperação" back="/recuperacao">
      <Segmented label="Momento" value={kind} onChange={setKind} options={[{ value: 'morning', label: 'Matinal' }, { value: 'evening', label: 'Noturno (opcional)' }]} />
      <Card className="space-y-4">
        <Scale label={kind === 'morning' ? 'Quão descansado você acordou?' : 'Quão descansado você se sente agora?'} value={v.rested} onChange={set('rested')} low="nada" high="totalmente" />
        <Toggle checked={v.restorative ?? true} onChange={set('restorative')} label={kind === 'morning' ? 'O sono pareceu reparador?' : 'O dia foi restaurador?'} />
        <Scale label="Energia física" value={v.physicalEnergy} onChange={set('physicalEnergy')} low="muito baixa" high="muito alta" />
        <Scale label="Energia mental" value={v.mentalEnergy} onChange={set('mentalEnergy')} low="muito baixa" high="muito alta" />
        <Scale label="Estresse" value={v.stress} onChange={set('stress')} low="nenhum" high="muito alto" />
        <Scale label="Dor muscular geral" min={0} max={4} value={v.soreness} onChange={set('soreness')} low="nenhuma" high="intensa" />
        <details open={Object.values(v.muscleSoreness ?? {}).some(Boolean)}>
          <summary className="cursor-pointer text-[13px] font-medium text-text-2">Dor por músculo</summary>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {MUSCLE_KEYS.map((m) => {
              const val = v.muscleSoreness?.[m] ?? 0;
              return (
                <button key={m} onClick={() => setV((p) => ({ ...p, muscleSoreness: { ...p.muscleSoreness, [m]: (val + 1) % 4 } }))} className={cx('flex h-11 items-center justify-between rounded-xl border px-3 text-sm', val ? 'border-transparent bg-[color-mix(in_srgb,var(--crit)_14%,transparent)]' : 'border-line bg-bg-2 text-text-2')} aria-label={`${MUSCLES[m]}: dor ${val} de 3. Toque para alterar.`}>
                  <span className="truncate">{MUSCLES[m]}</span>
                  <span className="tabular font-semibold">{['—', 'leve', 'mod.', 'alta'][val]}</span>
                </button>
              );
            })}
          </div>
        </details>
        <Scale label="Desconforto articular" min={0} max={3} value={v.jointDiscomfort} onChange={set('jointDiscomfort')} low="nenhum" high="alto" />
        <Toggle checked={v.unusualPain ?? false} onChange={set('unusualPain')} label="Dor incomum (aguda, articular, pontual)" description="Diferente da dor muscular tardia típica." />
        {v.unusualPain && (
          <>
            <Field label="Onde e como é a dor?"><TextInput value={v.painNote ?? ''} onChange={(e) => setV((p) => ({ ...p, painNote: e.target.value }))} /></Field>
            <Note tone="crit">Não treine a região afetada. Procure avaliação se a dor persistir, piorar ou vier com inchaço, perda de força ou formigamento.</Note>
          </>
        )}
        <Scale label="Motivação para treinar" value={v.motivation} onChange={set('motivation')} low="nenhuma" high="muito alta" />
        <Scale label="Sonolência durante o dia" value={v.daytimeSleepiness} onChange={set('daytimeSleepiness')} low="nenhuma" high="muito alta" />
        <Button variant="primary" full disabled={!ready} onClick={async () => {
          await actions.saveCheckin({ ...(v as RecoveryCheckIn), id: existing?.id, date: c.today, kind, muscleSoreness: v.muscleSoreness ?? {} });
          toast('Check-in salvo');
          navigate(kind === 'morning' && !c.s.sleep.some((s) => s.date === c.today && s.kind === 'main') ? '/sono/registro' : '/recuperacao');
        }}>Salvar check-in</Button>
      </Card>
    </Page>
  );
}
