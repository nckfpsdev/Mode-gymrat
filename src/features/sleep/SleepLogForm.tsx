import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useCtx, actions } from '@/state/actions';
import { store } from '@/state/store';
import { instantsFromClocks, sleepMetrics } from '@/domain/sleep';
import type { SleepLog } from '@/domain/schemas';
import { addDays, clockTime, fmtDuration, zonedToInstant } from '@/domain/time';
import { navigate, query, useRoute } from '@/app/router';
import { Button, Card, Disclosure, Field, Note, NumberInput, Page, Scale, Segmented, Select, TextInput, Toggle, cx, fmt, toast } from '@/ui/kit';

export default function SleepLogForm() {
  const c = useCtx();
  const route = useRoute();
  const editId = query(route).get('id');
  const existing = c.s.sleep.find((s) => s.id === editId);
  const [kind, setKind] = useState<'main' | 'nap'>(existing?.kind ?? 'main');
  const [date, setDate] = useState(existing?.date ?? c.today);
  const t = (iso: string | undefined, d: string) => (iso ? clockTime(iso, c.tz) : d);
  const [inBed, setInBed] = useState(t(existing?.inBedAt, '22:00'));
  const [tried, setTried] = useState(t(existing?.triedSleepAt, '22:15'));
  const [wake, setWake] = useState(t(existing?.finalWakeAt, c.prefs.sleep.wake));
  const [outBed, setOutBed] = useState(t(existing?.outOfBedAt, c.prefs.sleep.wake));
  const [latency, setLatency] = useState<number | ''>(existing?.latencyMin ?? 15);
  const [aw, setAw] = useState<number | ''>(existing?.awakenings ?? 0);
  const [awMin, setAwMin] = useState<number | ''>(existing?.awakeMin ?? 0);
  const [f, setF] = useState<Partial<SleepLog>>(existing ?? { headache: false, snoring: 'unknown', breathingInterruptions: 'unknown', alcohol: false, eveningTraining: false, screensLate: false, lightNoise: false });
  const set = <K extends keyof SleepLog>(k: K) => (v: SleepLog[K]) => setF((p) => ({ ...p, [k]: v }));

  const inst = kind === 'main'
    ? instantsFromClocks(date, { inBed, tried, finalWake: wake, outOfBed: outBed }, c.tz)
    : { inBedAt: zonedToInstant(date, tried, c.tz).toISOString(), triedSleepAt: zonedToInstant(date, tried, c.tz).toISOString(), finalWakeAt: zonedToInstant(date, wake, c.tz).toISOString(), outOfBedAt: zonedToInstant(date, wake, c.tz).toISOString() };
  const draft: SleepLog = { id: existing?.id ?? 'draft', date, kind, ...inst, latencyMin: Number(latency) || 0, awakenings: Number(aw) || 0, awakeMin: Number(awMin) || 0, source: existing?.source ?? 'manual', ...f } as SleepLog;
  const m = sleepMetrics(draft, c.tz);
  const invalid = m.opportunityMin <= 0 || m.timeInBedMin <= 0 || m.opportunityMin > 18 * 60 || new Date(inst.inBedAt) > new Date(inst.triedSleepAt) || new Date(inst.finalWakeAt) > new Date(inst.outOfBedAt);
  const duplicate = kind === 'main' && c.s.sleep.some((s) => s.kind === 'main' && s.date === date && s.id !== existing?.id);

  return (
    <Page title={existing ? 'Editar registro de sono' : 'Diário de sono'} subtitle="Estimativas a partir dos horários que você informa" back="/sono">
      <Segmented label="Tipo" value={kind} onChange={setKind} options={[{ value: 'main', label: 'Noite' }, { value: 'nap', label: 'Cochilo' }]} />
      <Card className="space-y-4">
        <Field label={kind === 'main' ? 'Data em que acordou' : 'Data do cochilo'}><TextInput type="date" value={date} max={c.today} onChange={(e) => setDate(e.target.value)} /></Field>
        {kind === 'main' ? (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Foi para a cama"><TextInput type="time" value={inBed} onChange={(e) => setInBed(e.target.value)} /></Field>
            <Field label="Tentou dormir"><TextInput type="time" value={tried} onChange={(e) => setTried(e.target.value)} /></Field>
            <Field label="Despertar final"><TextInput type="time" value={wake} onChange={(e) => setWake(e.target.value)} /></Field>
            <Field label="Saiu da cama"><TextInput type="time" value={outBed} onChange={(e) => setOutBed(e.target.value)} /></Field>
            <Field label="Tempo para adormecer"><NumberInput value={latency} onChange={setLatency} unit="min" /></Field>
            <Field label="Despertares"><NumberInput value={aw} onChange={setAw} /></Field>
            <Field label="Tempo acordado (total)"><NumberInput value={awMin} onChange={setAwMin} unit="min" /></Field>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Início"><TextInput type="time" value={tried} onChange={(e) => setTried(e.target.value)} /></Field>
            <Field label="Fim"><TextInput type="time" value={wake} onChange={(e) => setWake(e.target.value)} /></Field>
          </div>
        )}
        <div className={cx('tabular grid grid-cols-3 gap-2 rounded-2xl p-3 text-center', invalid ? 'bg-[color-mix(in_srgb,var(--crit)_10%,transparent)]' : 'bg-surface-2')}>
          <div><p className="text-lg font-semibold">{invalid ? '—' : fmtDuration(m.asleepMin)}</p><p className="text-[11px] text-text-2">sono estimado</p></div>
          <div><p className="text-lg font-semibold">{invalid ? '—' : fmtDuration(m.timeInBedMin)}</p><p className="text-[11px] text-text-2">na cama</p></div>
          <div><p className="text-lg font-semibold">{invalid ? '—' : `${fmt(m.efficiency * 100)}%`}</p><p className="text-[11px] text-text-2">eficiência</p></div>
        </div>
        {invalid && <Note tone="crit">Horários inconsistentes. Verifique a ordem: cama → tentar dormir → despertar → sair da cama.</Note>}
        {duplicate && <Note tone="warn">Já existe um registro de noite para esta data — salvar criará outro registro.</Note>}
        {kind === 'main' && (
          <>
            <Scale label="Qualidade do sono" value={f.quality} onChange={set('quality')} low="péssima" high="excelente" />
            <Scale label="Energia ao acordar" value={f.morningEnergy} onChange={set('morningEnergy')} low="muito baixa" high="muito alta" />
            <Scale label="Sonolência durante o dia" value={f.daytimeSleepiness} onChange={set('daytimeSleepiness')} low="nenhuma" high="muito alta" />
            <Disclosure summary="Fatores da noite (opcional)">
              <div className="space-y-2 pt-2">
                <Toggle checked={!!f.screensLate} onChange={set('screensLate')} label="Telas até tarde" />
                <Toggle checked={!!f.eveningTraining} onChange={set('eveningTraining')} label="Treino à noite" />
                <Toggle checked={!!f.alcohol} onChange={set('alcohol')} label="Álcool" />
                <Toggle checked={!!f.lightNoise} onChange={set('lightNoise')} label="Luz ou ruído incomodaram" />
                <Toggle checked={!!f.headache} onChange={set('headache')} label="Dor de cabeça ao acordar" />
                <Scale label="Estresse ao deitar" value={f.stress} onChange={set('stress')} low="nenhum" high="muito alto" />
                <Field label="Temperatura do quarto"><Select label="Temperatura" value={f.roomTemp ?? 'ok'} onChange={(v) => set('roomTemp')(v)} options={[{ value: 'cold', label: 'Frio' }, { value: 'ok', label: 'Confortável' }, { value: 'warm', label: 'Quente' }, { value: 'hot', label: 'Muito quente' }]} /></Field>
                <Field label="Ronco (relatado por alguém)"><Select label="Ronco" value={f.snoring ?? 'unknown'} onChange={(v) => set('snoring')(v)} options={[{ value: 'unknown', label: 'Não sei' }, { value: 'none', label: 'Não' }, { value: 'some', label: 'Leve' }, { value: 'loud', label: 'Alto' }]} /></Field>
                <Field label="Pausas na respiração (testemunhadas)"><Select label="Pausas" value={f.breathingInterruptions ?? 'unknown'} onChange={(v) => set('breathingInterruptions')(v)} options={[{ value: 'unknown', label: 'Não sei' }, { value: 'none', label: 'Não' }, { value: 'witnessed', label: 'Sim, alguém viu' }]} /></Field>
                <Field label="Observação"><TextInput value={f.note ?? ''} onChange={(e) => set('note')(e.target.value)} /></Field>
              </div>
            </Disclosure>
          </>
        )}
        <div className="flex gap-2">
          {existing && <Button variant="danger" icon={Trash2} onClick={async () => { await store.remove('sleep', existing.id); navigate('/sono'); }}>Excluir</Button>}
          <Button variant="primary" full disabled={invalid} onClick={async () => {
            const { id: _drop, ...rest } = draft;
            void _drop;
            await actions.saveSleep({ ...rest, id: existing?.id });
            toast('Sono registrado');
            navigate('/sono');
          }}>Salvar</Button>
        </div>
        {kind === 'main' && date === c.today && <p className="text-xs text-text-3">Noite de {addDays(date, -1).split('-').reverse().slice(0, 2).join('/')} para {date.split('-').reverse().slice(0, 2).join('/')}.</p>}
      </Card>
    </Page>
  );
}
