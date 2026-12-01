import { useMemo, useState } from 'react';
import { Coffee, Trash2 } from 'lucide-react';
import { useCtx, actions } from '@/state/actions';
import { store } from '@/state/store';
import { analyzeCaffeineDay, caffeineCurve } from '@/domain/sleep';
import { addDays, clockTime, fmtDay, lastNDays, zonedToInstant } from '@/domain/time';
import { Button, Card, CardTitle, Field, IconButton, Note, NumberInput, Page, Pill, TextInput, fmt, toast } from '@/ui/kit';
import { TimeChart } from '@/ui/charts';

/** Typical caffeine contents (ESTIMATES, very variable). Values per serving shown. */
const PRESETS = [
  { label: 'Café coado (xícara 150 ml)', mg: 90, note: 'estimativa; varia de ~60 a 150 mg' },
  { label: 'Espresso (dose 30 ml)', mg: 65, note: 'estimativa' },
  { label: 'Café com leite (copo)', mg: 70, note: 'estimativa' },
  { label: 'Chá preto/mate (copo 240 ml)', mg: 40, note: 'estimativa' },
  { label: 'Refrigerante cola (lata 350 ml)', mg: 35, note: 'estimativa — confira o rótulo' },
  { label: 'Energético (lata 250 ml)', mg: 80, note: 'confira o rótulo' },
];

export default function Caffeine() {
  const c = useCtx();
  const [hl, setHl] = useState(c.prefs.sleep.caffeineHalfLifeH);
  const [time, setTime] = useState(clockTime(c.now, c.tz));
  const [mg, setMg] = useState<number | ''>('');
  const [src, setSrc] = useState('');
  const goals = { ...c.prefs.sleep, caffeineHalfLifeH: hl };
  const a = analyzeCaffeineDay(c.today, c.s.caffeine, goals, c.tz);
  const today = c.s.caffeine.filter((x) => x.date === c.today).sort((x, y) => x.at.localeCompare(y.at));
  const curve = useMemo(() => {
    const from = zonedToInstant(c.today, '06:00', c.tz);
    const to = new Date(a.bedtimeInstant.getTime() + 2 * 3600e3);
    return caffeineCurve(today, from, to, hl, 30).map((p) => ({ t: clockTime(new Date(p.t), c.tz), mg: Math.round(p.mg) }));
  }, [today, hl, a.bedtimeInstant, c.today, c.tz]);
  const week = lastNDays(c.today, 7).map((d) => ({ d, mg: c.s.caffeine.filter((x) => x.date === d).reduce((s, x) => s + x.mg, 0) || null }));

  async function add(m: number, label: string, verified = false) {
    await actions.addCaffeine({ date: c.today, at: zonedToInstant(c.today, time, c.tz).toISOString(), source: label, mg: m, verified });
    const after = time > c.prefs.sleep.caffeineCutoff;
    toast(after ? `Registrado após o limite (${c.prefs.sleep.caffeineCutoff}).` : `${m} mg registrados`, after ? 'warn' : 'good');
  }

  return (
    <Page title="Cafeína" subtitle={`Limite: ${c.prefs.sleep.caffeineCutoff} · deitar: ${c.prefs.sleep.bedtime}`} back="/sono">
      <Card>
        <CardTitle icon={Coffee} color="var(--fat)">Registrar</CardTitle>
        <Field label="Horário"><TextInput type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
        <div className="mt-3 flex flex-wrap gap-2">{PRESETS.map((p) => <Pill key={p.label} active={false} onClick={() => add(p.mg, p.label)}>{p.label} · ~{p.mg} mg</Pill>)}</div>
        <div className="mt-3 grid grid-cols-[1fr_120px_auto] gap-2">
          <TextInput placeholder="Fonte (ex.: rótulo do produto)" value={src} onChange={(e) => setSrc(e.target.value)} />
          <NumberInput aria-label="Cafeína (mg)" value={mg} onChange={setMg} unit="mg" />
          <Button disabled={!mg} onClick={() => { add(mg as number, src || 'Outro', true); setMg(''); setSrc(''); }}>Adicionar</Button>
        </div>
        <p className="mt-2 text-xs text-text-3">Valores das opções rápidas são estimativas típicas e variam muito. Para valor exato, use o rótulo (entrada manual é marcada como verificada). Suplementos com cafeína registrados no Supplement Lab entram aqui automaticamente.</p>
      </Card>
      <Card>
        <CardTitle hint="Modelo educativo de eliminação — NÃO é medição de concentração no sangue">Curva estimada de hoje</CardTitle>
        <div className="mb-3 flex items-center gap-3 text-sm">
          <label htmlFor="hl" className="text-text-2">Meia-vida</label>
          <input id="hl" type="range" min={3} max={7} step={0.5} value={hl} onChange={(e) => setHl(Number(e.target.value))} className="flex-1 accent-[var(--accent)]" />
          <span className="tabular w-12 text-right">{fmt(hl, 1)} h</span>
        </div>
        {today.length ? (
          <TimeChart title="Cafeína estimada" description="Quantidade estimada remanescente ao longo do dia" data={curve} x="t" series={[{ key: 'mg', label: 'Cafeína estimada', color: 'var(--fat)', type: 'area' }]} unit="mg" height={180} />
        ) : <p className="text-sm text-text-2">Nenhuma cafeína registrada hoje.</p>}
        <p className="tabular mt-2 text-sm">Total hoje: <b>{fmt(a.totalMg)} mg</b> · na hora de dormir: <b>~{fmt(a.atBedtimeMg)} mg</b>{a.hoursBeforeBedLast != null ? ` · última dose ${fmt(a.hoursBeforeBedLast, 1)} h antes de deitar` : ''}</p>
        {a.warning && <Note tone="warn">{a.warning}</Note>}
        <Note>A meia-vida da cafeína em adultos costuma ficar entre 3 e 7 h e varia com genética, tabagismo, medicamentos e outros fatores. Em estudo controlado, 400 mg até 6 h antes de deitar reduziram o sono (Drake 2013).</Note>
      </Card>
      <Card>
        <CardTitle>Registros de hoje</CardTitle>
        {today.length === 0 ? <p className="text-sm text-text-2">—</p> : (
          <ul className="divide-y divide-line">{today.map((x) => <li key={x.id} className="tabular flex items-center justify-between py-1.5 text-sm"><span>{clockTime(x.at, c.tz)} · {x.source} · {x.mg} mg{x.verified ? '' : ' (estimado)'}</span><IconButton icon={Trash2} label="Remover" onClick={() => store.remove('caffeine', x.id)} /></li>)}</ul>
        )}
      </Card>
      <Card>
        <CardTitle>Últimos 7 dias</CardTitle>
        <TimeChart title="Cafeína diária" description="Total de cafeína por dia" data={week} x="d" series={[{ key: 'mg', label: 'Cafeína', color: 'var(--fat)', type: 'bar' }]} unit="mg" fmtX={(v) => fmtDay(String(v))} height={150} />
        <p className="mt-2 text-xs text-text-3">Dias com registro após o limite: {lastNDays(addDays(c.today, 0), 7).filter((d) => analyzeCaffeineDay(d, c.s.caffeine, c.prefs.sleep, c.tz).afterCutoff.length).length} de 7.</p>
      </Card>
    </Page>
  );
}
