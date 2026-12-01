import { useMemo, useState } from 'react';
import { Download, FileText, Printer } from 'lucide-react';
import { useCtx } from '@/state/actions';
import { weeklyReport, dayPlan } from '@/domain/insights';
import { dayIntake } from '@/domain/nutrition';
import { sleepMetrics } from '@/domain/sleep';
import { dailyWeights } from '@/domain/adaptive';
import { addDays, daysBetween, fmtDay, lastNDays, weekStart } from '@/domain/time';
import { performedVolume, exerciseHistory, exerciseById, VOLUME_GROUPS } from '@/domain/training';
import { adherence } from '@/domain/supplements';
import { saveTextFile, toCsv } from '@/lib/files';
import { Button, Card, CardTitle, Field, Note, Page, Segmented, Stat, TextInput, fmt, toast } from '@/ui/kit';
import { TimeChart, ChartEmpty } from '@/ui/charts';

const KEY_LIFTS = ['bench_press', 'squat', 'rdl', 'lat_pulldown', 'barbell_curl', 'overhead_cable_ext'];

export default function Reports() {
  const c = useCtx();
  const [mode, setMode] = useState<'week' | 'month' | 'day' | 'custom'>('week');
  const [from, setFrom] = useState(addDays(c.today, -29));
  const [to, setTo] = useState(c.today);
  const range = mode === 'day' ? [c.today, c.today] : mode === 'week' ? [addDays(c.today, -6), c.today] : mode === 'month' ? [addDays(c.today, -29), c.today] : [from, to];
  const days = lastNDays(range[1], Math.max(1, daysBetween(range[0], range[1]) + 1));
  const rows = useMemo(() => days.map((d) => {
    const logs = c.s.foodLogs.filter((l) => l.date === d);
    const di = dayIntake(logs, c.s.supplementIntakes.filter((i) => i.date === d));
    const night = c.s.sleep.find((s) => s.date === d && s.kind === 'main');
    const m = night ? sleepMetrics(night, c.tz) : null;
    const ci = c.s.checkins.find((x) => x.date === d && x.kind === 'morning');
    const w = dailyWeights(c.s.measurements).find((x) => x.date === d);
    const sess = c.s.sessions.filter((s) => s.date === d && s.status === 'completed');
    const water = c.s.hydration.filter((h) => h.date === d).reduce((a, h) => a + h.ml, 0);
    return {
      data: d,
      dia_planejado: dayPlan(d).label,
      peso_kg: w ? Math.round(w.kg * 100) / 100 : null,
      energia_kcal: logs.length ? Math.round(di.total.energy_kcal ?? 0) : null,
      proteina_g: logs.length ? Math.round(di.total.protein_g ?? 0) : null,
      carboidratos_g: logs.length ? Math.round(di.total.carbs_g ?? 0) : null,
      gorduras_g: logs.length ? Math.round(di.total.fat_g ?? 0) : null,
      fibras_g: logs.length ? Math.round(di.total.fiber_g ?? 0) : null,
      agua_ml: water || null,
      sono_estimado_min: m ? Math.round(m.asleepMin) : null,
      tempo_na_cama_min: m ? Math.round(m.timeInBedMin) : null,
      qualidade_sono: night?.quality ?? null,
      energia_matinal: ci?.physicalEnergy ?? null,
      dor_muscular: ci?.soreness ?? null,
      acordou_descansado: ci ? (ci.restorative ? 'sim' : 'não') : null,
      treinos: sess.length,
      series_trabalho: sess.reduce((a, s) => a + s.sets.filter((x) => x.type === 'working').length, 0),
      cafeina_mg: c.s.caffeine.filter((x) => x.date === d).reduce((a, x) => a + x.mg, 0) || null,
    };
  }), [c, days]);
  const rep = useMemo(() => weeklyReport(c), [c]);
  const filled = (k: keyof (typeof rows)[number]) => rows.filter((r) => r[k] != null);
  const avg = (k: keyof (typeof rows)[number]) => { const f = filled(k); return f.length ? f.reduce((a, r) => a + Number(r[k]), 0) / f.length : null; };
  const vol = performedVolume(c.s.sessions, range[0], range[1], c.s.customExercises);
  const restorative = filled('acordou_descansado');
  const weeks = Math.max(1, days.length / 7);
  const supp = c.s.supplementPlans.filter((p) => p.active).map((p) => ({ p, a: adherence(p, c.s.supplementIntakes, range[1], days.length) }));
  const suppCost = c.s.supplementInventory.filter((i) => i.priceBRL && i.openedOn >= range[0] && i.openedOn <= range[1]).reduce((a, i) => a + (i.priceBRL ?? 0), 0);

  return (
    <Page title="Relatórios" subtitle="Somente conclusões sustentadas pelos seus dados" back="/mais" actions={
      <div className="no-print flex gap-2">
        <Button size="sm" icon={Download} onClick={async () => { const p = await saveTextFile(`hypertrophy-os_${range[0]}_${range[1]}.csv`, toCsv(rows), 'text/csv'); toast(`CSV salvo: ${p}`); }}>CSV</Button>
        <Button size="sm" icon={Printer} onClick={() => window.print()}>Imprimir</Button>
      </div>
    }>
      <div className="no-print"><Segmented label="Período" value={mode} onChange={setMode} options={[{ value: 'day', label: 'Dia' }, { value: 'week', label: 'Semana' }, { value: 'month', label: '30 dias' }, { value: 'custom', label: 'Personalizado' }]} /></div>
      {mode === 'custom' && (
        <div className="no-print grid grid-cols-2 gap-3">
          <Field label="De"><TextInput type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="Até"><TextInput type="date" value={to} max={c.today} onChange={(e) => setTo(e.target.value)} /></Field>
        </div>
      )}
      <p className="text-sm text-text-2">{fmtDay(range[0], { year: true })} — {fmtDay(range[1], { year: true })} · {days.length} dia(s)</p>

      {mode === 'week' && (
        <Card tone="accent" className="print-break">
          <CardTitle icon={FileText} color="var(--accent-ink)" hint={`${fmtDay(rep.from)} – ${fmtDay(rep.to)}`}>Relatório de hipertrofia e recuperação</CardTitle>
          {([['Principais avanços', rep.improvements], ['Dificuldades', rep.difficulties], ['Possíveis lacunas nutricionais', rep.nutritionGaps], ['Atenção à recuperação', rep.recoveryConcerns], ['Treino e progressão', rep.training], ['Informações faltando', rep.missing], ['Prioridades da próxima semana', rep.priorities]] as const).map(([t, xs]) => (
            <section key={t} className="mb-3">
              <h3 className="text-sm font-semibold">{t}</h3>
              {xs.length ? <ul className="list-disc space-y-0.5 pl-5 text-sm text-text-2">{xs.map((x) => <li key={x}>{x}</li>)}</ul> : <p className="text-sm text-text-3">Nada a destacar com os dados disponíveis.</p>}
            </section>
          ))}
        </Card>
      )}

      <Card className="print-break">
        <CardTitle>Resumo do período</CardTitle>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat label="Energia média" value={fmt(avg('energia_kcal'))} unit="kcal" sub={`${filled('energia_kcal').length} dias registrados`} />
          <Stat label="Proteína média" value={fmt(avg('proteina_g'))} unit="g" />
          <Stat label="Água média" value={fmt(avg('agua_ml'))} unit="ml" sub={`${filled('agua_ml').length} dias`} />
          <Stat label="Sono médio" value={avg('sono_estimado_min') != null ? `${fmt(avg('sono_estimado_min')! / 60, 1)}` : '—'} unit="h" sub={`${filled('sono_estimado_min').length} noites`} />
          <Stat label="Energia matinal" value={fmt(avg('energia_matinal'), 1)} unit="/5" />
          <Stat label="Dor muscular" value={fmt(avg('dor_muscular'), 1)} unit="/4" />
          <Stat label="Acordou descansado" value={restorative.length ? `${Math.round((restorative.filter((r) => r.acordou_descansado === 'sim').length / restorative.length) * 100)}%` : '—'} sub={`${restorative.length} manhãs`} />
          <Stat label="Treinos" value={rows.reduce((a, r) => a + r.treinos, 0)} sub={`${fmt(rows.reduce((a, r) => a + r.treinos, 0) / weeks, 1)}/semana`} />
          <Stat label="Adesão nutricional" value={c.plan && filled('energia_kcal').length ? `${filled('energia_kcal').filter((r) => Number(r.energia_kcal) >= c.plan!.kcal * 0.9 && Number(r.proteina_g) >= c.plan!.proteinG * 0.9).length}/${filled('energia_kcal').length}` : '—'} sub="dias com ≥90% de energia e proteína" />
          <Stat label="Suplementação" value={supp.length ? `${Math.round((supp.reduce((a, s) => a + s.a.ratio, 0) / supp.length) * 100)}%` : '—'} sub="adesão média aos planos" />
          <Stat label="Gasto com suplementos" value={suppCost ? `R$ ${fmt(suppCost, 2)}` : '—'} sub="embalagens abertas no período" />
          <Stat label="Cafeína média" value={fmt(avg('cafeina_mg'))} unit="mg" />
        </div>
      </Card>

      {days.length > 1 && (
        <>
          <Card className="print-break">
            <CardTitle>Peso</CardTitle>
            {filled('peso_kg').length >= 2 ? <TimeChart title="Peso" description="Pesagens no período" data={rows.map((r) => ({ d: r.data, kg: r.peso_kg }))} x="d" series={[{ key: 'kg', label: 'Peso', color: 'var(--protein)', dot: true }]} unit="kg" fmtX={(v) => fmtDay(String(v))} height={170} /> : <ChartEmpty>Menos de duas pesagens no período.</ChartEmpty>}
          </Card>
          <Card className="print-break">
            <CardTitle>Nutrição</CardTitle>
            {filled('energia_kcal').length ? <TimeChart title="Macronutrientes" description="Proteína, carboidratos e gorduras por dia, empilhados" data={rows.map((r) => ({ d: r.data, p: r.proteina_g, c: r.carboidratos_g, f: r.gorduras_g }))} x="d" series={[{ key: 'p', label: 'Proteína', color: 'var(--protein)', type: 'bar' }, { key: 'c', label: 'Carboidratos', color: 'var(--carbs)', type: 'bar' }, { key: 'f', label: 'Gorduras', color: 'var(--fat)', type: 'bar' }]} unit="g" fmtX={(v) => fmtDay(String(v))} height={200} /> : <ChartEmpty>Sem registros alimentares no período.</ChartEmpty>}
          </Card>
          <Card className="print-break">
            <CardTitle>Sono e recuperação</CardTitle>
            {filled('sono_estimado_min').length ? <TimeChart title="Sono" description="Sono estimado por noite em horas" data={rows.map((r) => ({ d: r.data, h: r.sono_estimado_min != null ? Math.round((r.sono_estimado_min / 60) * 10) / 10 : null }))} x="d" series={[{ key: 'h', label: 'Sono estimado', color: 'var(--sleep)', type: 'bar' }]} unit="h" fmtX={(v) => fmtDay(String(v))} band={{ y1: c.prefs.sleep.durationMinH, y2: c.prefs.sleep.durationMaxH, label: 'Meta' }} height={170} /> : <ChartEmpty>Sem registros de sono no período.</ChartEmpty>}
          </Card>
        </>
      )}

      <Card className="print-break">
        <CardTitle hint="Séries de trabalho no período (diretas · indiretas)">Volume de treino</CardTitle>
        <ul className="tabular grid grid-cols-2 gap-x-6 gap-y-1 text-sm">{Object.entries(VOLUME_GROUPS).map(([g, i]) => <li key={g} className="flex justify-between"><span>{i.label}</span><span className="text-text-2">{vol[g].direct} · {vol[g].indirect}</span></li>)}</ul>
      </Card>
      <Card className="print-break">
        <CardTitle>Progressão de força (1RM estimado)</CardTitle>
        <ul className="tabular divide-y divide-line text-sm">
          {KEY_LIFTS.map((id) => {
            const h = exerciseHistory(c.s.sessions, id).filter((x) => x.date >= range[0] && x.date <= range[1] && x.e1rm != null);
            return <li key={id} className="flex justify-between py-1.5"><span>{exerciseById(id)?.name}</span><span className="text-text-2">{h.length >= 2 ? `${fmt(h[0].e1rm, 1)} → ${fmt(h[h.length - 1].e1rm, 1)} kg` : h.length === 1 ? `${fmt(h[0].e1rm, 1)} kg` : 'sem dados'}</span></li>;
          })}
        </ul>
      </Card>
      <Note>Conclusões só aparecem quando há dados que as sustentem; dias sem registro não são tratados como zero. Semana iniciada em {fmtDay(weekStart(c.today))}.</Note>
    </Page>
  );
}
