import { useMemo, useState } from 'react';
import { Camera, Flag, Plus, Ruler, Scale as ScaleIcon, Trash2, Images } from 'lucide-react';
import { useCtx, actions } from '@/state/actions';
import { store } from '@/state/store';
import { dailyWeights, rollingAverage, latestAverage } from '@/domain/adaptive';
import { MeasurementFields, type BodyMeasurement, type MeasurementField, type ProgressPhoto } from '@/domain/schemas';
import { addDays, fmtDay, newId, zonedToInstant } from '@/domain/time';
import { bmi } from '@/domain/metabolic';
import { fileToDataUrl } from '@/lib/image';
import { Badge, Button, Card, CardTitle, Disclosure, Empty, Field, IconButton, Note, NumberInput, Page, ProvenanceBadge, Segmented, Select, Sheet, Stat, TextInput, fmt, toast } from '@/ui/kit';
import { TimeChart, ChartEmpty } from '@/ui/charts';

const LABEL: Record<MeasurementField, string> = {
  weightKg: 'Peso', chestCm: 'Peitoral', shouldersCm: 'Ombros', waistCm: 'Cintura', hipCm: 'Quadril', armLeftCm: 'Braço esquerdo', armRightCm: 'Braço direito',
  forearmLeftCm: 'Antebraço esquerdo', forearmRightCm: 'Antebraço direito', thighLeftCm: 'Coxa esquerda', thighRightCm: 'Coxa direita', calfLeftCm: 'Panturrilha esquerda', calfRightCm: 'Panturrilha direita', bodyFatPct: '% de gordura',
};
const UNIT = (f: MeasurementField) => (f === 'weightKg' ? 'kg' : f === 'bodyFatPct' ? '%' : 'cm');
const POSE: Record<ProgressPhoto['pose'], string> = { front: 'Frente', side: 'Lado', back: 'Costas', arms: 'Braços', other: 'Outra' };

export default function Body() {
  const c = useCtx();
  const [form, setForm] = useState(false);
  const [field, setField] = useState<MeasurementField>('waistCm');
  const [tab, setTab] = useState<'weight' | 'measures' | 'photos'>('weight');
  const daily = dailyWeights(c.s.measurements);
  const roll = rollingAverage(daily);
  const now7 = latestAverage(daily, c.today);
  const prev7 = latestAverage(daily, addDays(c.today, -7));
  const prev30 = latestAverage(daily, addDays(c.today, -30));
  const start = c.profile.baselineWeightKg;
  const sorted = [...c.s.measurements].sort((a, b) => b.takenAt.localeCompare(a.takenAt));
  const fieldSeries = c.s.measurements.filter((m) => m[field] != null).sort((a, b) => a.date.localeCompare(b.date));
  const milestones = useMemo(() => {
    const out: { label: string; date: string }[] = [];
    const goal = c.profile.goalWeightKg;
    const half = start + (goal - start) / 2;
    let got1 = false, gotHalf = false, gotGoal = false;
    for (const r of roll) {
      if (r.avg7 == null) continue;
      if (!got1 && r.avg7 >= start + 1) { out.push({ label: '+1 kg na média de 7 dias', date: r.date }); got1 = true; }
      if (!gotHalf && goal > start && r.avg7 >= half) { out.push({ label: 'Metade do caminho até a meta', date: r.date }); gotHalf = true; }
      if (!gotGoal && goal > start && r.avg7 >= goal) { out.push({ label: 'Meta de peso alcançada (média de 7 dias)', date: r.date }); gotGoal = true; }
    }
    return out;
  }, [roll, start, c.profile.goalWeightKg]);

  return (
    <Page title="Evolução corporal" subtitle={`Peso inicial ${fmt(start, 2)} kg · meta ${fmt(c.profile.goalWeightKg, 1)} kg`} back="/mais" actions={<Button variant="primary" icon={Plus} onClick={() => setForm(true)}>Registrar</Button>}>
      <Segmented label="Seção" value={tab} onChange={setTab} options={[{ value: 'weight', label: 'Peso' }, { value: 'measures', label: 'Medidas' }, { value: 'photos', label: 'Fotos' }]} />
      {tab === 'weight' && (
        <>
          <Card>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Stat label="Média 7 dias" value={fmt(now7, 2)} unit="kg" prov={now7 != null ? 'measured' : 'missing'} sub={now7 == null ? 'Mín. 3 pesagens em 7 dias' : undefined} />
              <Stat label="vs. semana anterior" value={now7 != null && prev7 != null ? `${now7 - prev7 >= 0 ? '+' : ''}${fmt((now7 - prev7) * 1000)}` : '—'} unit="g" />
              <Stat label="vs. 30 dias atrás" value={now7 != null && prev30 != null ? `${now7 - prev30 >= 0 ? '+' : ''}${fmt((now7 - prev30) * 1000)}` : '—'} unit="g" />
              <Stat label="IMC atual" value={fmt(bmi(now7 ?? daily[daily.length - 1]?.kg ?? start, c.profile.heightCm), 1)} prov="estimated" />
            </div>
          </Card>
          <Card>
            <CardTitle icon={ScaleIcon} color="var(--protein)">Peso e média móvel</CardTitle>
            {roll.length >= 2 ? (
              <TimeChart title="Peso corporal" description="Pesagens e média móvel de 7 dias com a meta" data={roll.map((r) => ({ date: r.date, kg: r.kg, avg7: r.avg7 }))} x="date" series={[{ key: 'kg', label: 'Pesagem', color: 'var(--text-3)', dot: true }, { key: 'avg7', label: 'Média 7 dias', color: 'var(--protein)' }]} unit="kg" fmtX={(v) => fmtDay(String(v))} refLines={[{ y: c.profile.goalWeightKg, label: 'Meta', color: 'var(--accent-ink)' }]} />
            ) : <ChartEmpty>Apenas a linha de base registrada. Pese-se 3–7×/semana para ver a tendência.</ChartEmpty>}
            <Note>O peso diário oscila com água, glicogênio, sódio, conteúdo intestinal e creatina. Use a média. Ganho de peso não significa apenas ganho muscular.</Note>
          </Card>
          <Card>
            <CardTitle icon={Flag} color="var(--accent-ink)">Marcos</CardTitle>
            {milestones.length ? <ul className="space-y-1.5 text-sm">{milestones.map((m) => <li key={m.label} className="flex justify-between"><span>{m.label}</span><span className="text-text-2">{fmtDay(m.date, { year: true })}</span></li>)}</ul> : <p className="text-sm text-text-2">Os marcos aparecem quando a média de 7 dias os atinge.</p>}
          </Card>
        </>
      )}
      {tab === 'measures' && (
        <Card>
          <CardTitle icon={Ruler} action={<Select label="Medida" value={field} onChange={setField} options={MeasurementFields.filter((f) => f !== 'weightKg').map((f) => ({ value: f, label: LABEL[f] }))} className="w-48" />}>Tendência</CardTitle>
          {fieldSeries.length >= 2 ? (
            <TimeChart title={LABEL[field]} description={`Evolução de ${LABEL[field]}`} data={fieldSeries.map((m) => ({ date: m.date, v: m[field] as number }))} x="date" series={[{ key: 'v', label: LABEL[field], color: 'var(--protein)', dot: true }]} unit={UNIT(field)} fmtX={(v) => fmtDay(String(v))} />
          ) : <ChartEmpty>Registre {LABEL[field].toLowerCase()} pelo menos duas vezes.</ChartEmpty>}
          <MeasureGuide />
        </Card>
      )}
      {tab === 'photos' && <Photos />}
      <Card className="!p-2">
        <h2 className="px-2 pt-2 text-[15px] font-semibold">Registros</h2>
        <ul className="divide-y divide-line">
          {sorted.map((m) => (
            <li key={m.id} className="flex items-start gap-2 px-2 py-2.5 text-sm">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2"><span className="font-medium">{fmtDay(m.date, { weekday: true, year: true })}</span>{m.source === 'baseline' ? <Badge>Linha de base</Badge> : m.source === 'health_connect' ? <ProvenanceBadge kind="device" /> : <ProvenanceBadge kind="measured" />}</p>
                <p className="tabular text-text-2">{MeasurementFields.filter((f) => m[f] != null).map((f) => `${LABEL[f]} ${fmt(m[f] as number, f === 'weightKg' ? 2 : 1)} ${UNIT(f)}`).join(' · ')}</p>
                {m.conditions && <p className="text-xs text-text-3">{m.conditions}</p>}
              </div>
              {m.source !== 'baseline' && <IconButton icon={Trash2} label="Excluir registro" onClick={async () => { await store.remove('measurements', m.id); toast('Removido', 'info', { label: 'Desfazer', run: () => store.upsert('measurements', m) }); }} />}
            </li>
          ))}
        </ul>
      </Card>
      <MeasureSheet open={form} onClose={() => setForm(false)} />
    </Page>
  );
}

function MeasureGuide() {
  return (
    <Disclosure summary="Como medir de forma padronizada">
      <ul className="list-disc space-y-1 pl-4 text-xs">
        <li><b>Peso:</b> ao acordar, após ir ao banheiro, antes de comer/beber, mesma balança, roupas mínimas.</li>
        <li><b>Cintura:</b> no ponto médio entre a última costela e a crista ilíaca, ao final de uma expiração normal.</li>
        <li><b>Quadril:</b> maior circunferência dos glúteos, pés juntos.</li>
        <li><b>Peitoral:</b> na linha dos mamilos, braços relaxados, após expiração normal.</li>
        <li><b>Ombros:</b> maior circunferência passando pelos deltoides.</li>
        <li><b>Braço:</b> ponto médio entre ombro e cotovelo; use sempre o mesmo método (relaxado ou contraído).</li>
        <li><b>Antebraço:</b> maior circunferência, braço estendido, mão relaxada.</li>
        <li><b>Coxa:</b> ponto médio entre virilha e patela, em pé, peso distribuído.</li>
        <li><b>Panturrilha:</b> maior circunferência, em pé.</li>
        <li>Fita firme sem comprimir a pele; antes de treinar; mesmo horário; idealmente a mesma pessoa medindo.</li>
      </ul>
    </Disclosure>
  );
}

function MeasureSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const c = useCtx();
  const [date, setDate] = useState(c.today);
  const [time, setTime] = useState('07:00');
  const [vals, setVals] = useState<Partial<Record<MeasurementField, number | ''>>>({});
  const [method, setMethod] = useState('');
  const [conditions, setConditions] = useState('Ao acordar, após banheiro, em jejum');
  const any = MeasurementFields.some((f) => typeof vals[f] === 'number');
  return (
    <Sheet open={open} onClose={onClose} title="Registrar medidas" footer={
      <Button variant="primary" full disabled={!any || (typeof vals.bodyFatPct === 'number' && !method.trim())} onClick={async () => {
        const m: Omit<BodyMeasurement, 'id'> = { date, takenAt: zonedToInstant(date, time, c.tz).toISOString(), source: 'manual', conditions: conditions || undefined };
        for (const f of MeasurementFields) if (typeof vals[f] === 'number') (m as Record<string, unknown>)[f] = vals[f];
        if (m.bodyFatPct != null) m.bodyFatMethod = method;
        await actions.addMeasurement(m);
        toast('Medidas registradas');
        setVals({});
        onClose();
      }}>Salvar</Button>
    }>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Data"><TextInput type="date" value={date} max={c.today} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Horário"><TextInput type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {MeasurementFields.map((f) => (
            <Field key={f} label={LABEL[f]}><NumberInput value={vals[f] ?? ''} onChange={(v) => setVals((x) => ({ ...x, [f]: v }))} unit={UNIT(f)} /></Field>
          ))}
        </div>
        {typeof vals.bodyFatPct === 'number' && <Field label="Método da % de gordura *" hint="Ex.: DEXA, bioimpedância (marca), dobras cutâneas (protocolo). Estimativas por foto não são aceitas."><TextInput value={method} onChange={(e) => setMethod(e.target.value)} /></Field>}
        <Field label="Condições"><TextInput value={conditions} onChange={(e) => setConditions(e.target.value)} /></Field>
        <MeasureGuide />
      </div>
    </Sheet>
  );
}

function Photos() {
  const c = useCtx();
  const [pose, setPose] = useState<ProgressPhoto['pose']>('front');
  const [cmp, setCmp] = useState<[string | null, string | null]>([null, null]);
  const photos = [...c.s.photos].sort((a, b) => a.date.localeCompare(b.date));
  const ofPose = photos.filter((p) => p.pose === pose);
  const a = photos.find((p) => p.id === cmp[0]) ?? ofPose[0];
  const b = photos.find((p) => p.id === cmp[1]) ?? ofPose[ofPose.length - 1];
  return (
    <>
      <Card>
        <CardTitle icon={Camera} hint="Armazenadas somente neste dispositivo, nunca enviadas">Fotos de progresso</CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          <Select label="Pose" value={pose} onChange={setPose} options={Object.entries(POSE).map(([value, label]) => ({ value: value as ProgressPhoto['pose'], label }))} className="w-40" />
          <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent">
            <Camera className="size-4" /> Adicionar foto
            <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              await store.upsert('photos', { id: newId('ph'), date: c.today, pose, dataUrl: await fileToDataUrl(f, 1280), createdAt: new Date().toISOString() });
              toast('Foto salva localmente');
            }} />
          </label>
        </div>
        <p className="mt-2 text-xs text-text-3">Para comparar: mesma luz, distância, horário e pose. Fotos estão incluídas nos backups que você exportar.</p>
      </Card>
      <Card>
        <CardTitle icon={Images}>Antes e depois · {POSE[pose]}</CardTitle>
        {ofPose.length < 2 ? <Empty icon={Images} title="Adicione pelo menos duas fotos desta pose" /> : (
          <>
            <div className="grid grid-cols-2 gap-2">
              {[a, b].map((p, i) => p && (
                <figure key={i}>
                  <img src={p.dataUrl} alt={`${POSE[p.pose]} em ${fmtDay(p.date, { year: true })}`} className="aspect-[3/4] w-full rounded-xl object-cover" />
                  <figcaption className="mt-1 text-center text-xs text-text-2">{fmtDay(p.date, { year: true })}</figcaption>
                </figure>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Select label="Foto antes" value={a?.id ?? ''} onChange={(v) => setCmp([v, cmp[1]])} options={ofPose.map((p) => ({ value: p.id, label: fmtDay(p.date, { year: true }) }))} />
              <Select label="Foto depois" value={b?.id ?? ''} onChange={(v) => setCmp([cmp[0], v])} options={ofPose.map((p) => ({ value: p.id, label: fmtDay(p.date, { year: true }) }))} />
            </div>
          </>
        )}
      </Card>
      {photos.length > 0 && (
        <Card>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {[...photos].reverse().map((p) => (
              <div key={p.id} className="relative">
                <img src={p.dataUrl} alt={`${POSE[p.pose]} em ${fmtDay(p.date)}`} className="aspect-[3/4] w-full rounded-lg object-cover" />
                <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1 text-[10px] text-white">{fmtDay(p.date)}</span>
                <button className="absolute top-1 right-1 rounded-lg bg-black/60 p-1 text-white" aria-label="Excluir foto" onClick={() => { if (confirm('Excluir esta foto?')) store.remove('photos', p.id); }}><Trash2 className="size-3.5" /></button>
              </div>
            ))}
          </div>
        </Card>
      )}
    </>
  );
}
