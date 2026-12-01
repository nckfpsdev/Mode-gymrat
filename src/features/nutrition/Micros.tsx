import { useMemo, useState } from 'react';
import { Map as MapIcon, Microscope, FlaskConical, BookOpen } from 'lucide-react';
import { useCtx } from '@/state/actions';
import { dayIntake } from '@/domain/nutrition';
import { MICRONUTRIENTS, NUTRIENT_INDEX, NOT_IN_TACO, DRI_SOURCE, fmtAmount, type NutrientInfo } from '@/domain/nutrients';
import { addDays, lastNDays } from '@/domain/time';
import { navigate } from '@/app/router';
import { Badge, Card, CardTitle, Disclosure, Note, Page, ProgressBar, Segmented, Sheet, cx } from '@/ui/kit';

interface Row {
  info: NutrientInfo;
  today: number | null;
  todayComp: number;
  avg7: number | null;
  comp7: number;
  avg30: number | null;
  comp30: number;
  food7: number | null;
  supp7: number;
  lowDays: number;
  evaluatedDays: number;
}

function windowStats(c: ReturnType<typeof useCtx>, key: string, end: string, n: number) {
  const days = lastNDays(end, n).filter((d) => c.s.foodLogs.some((l) => l.date === d));
  if (!days.length) return { avg: null, comp: 0, food: null, supp: 0, lowDays: 0, evaluated: 0 };
  let tot = 0;
  let food = 0;
  let supp = 0;
  let comp = 0;
  let low = 0;
  let evaluated = 0;
  const ref = NUTRIENT_INDEX[key].ref?.value ?? Infinity;
  for (const d of days) {
    const di = dayIntake(c.s.foodLogs.filter((l) => l.date === d), c.s.supplementIntakes.filter((i) => i.date === d));
    const cp = di.food.completeness[key] ?? 0;
    tot += di.total[key] ?? 0;
    food += di.food.values[key] ?? 0;
    supp += di.supplements[key] ?? 0;
    comp += cp;
    if (cp >= 0.8) {
      evaluated++;
      if ((di.total[key] ?? 0) < ref * 0.7) low++;
    }
  }
  return { avg: tot / days.length, comp: comp / days.length, food: food / days.length, supp: supp / days.length, lowDays: low, evaluated };
}

const status = (r: Row): { label: string; tone: 'good' | 'warn' | 'neutral' | 'info' | 'crit' } => {
  const ul = r.info.ul;
  if (ul && r.avg7 != null) {
    const compared = ul.scope === 'supplemental' ? r.supp7 : r.avg7;
    if (compared > ul.value) return { label: 'Acima do limite superior', tone: 'crit' };
  }
  if (r.comp7 < 0.8) return { label: 'Dados insuficientes', tone: 'neutral' };
  if (r.info.limit && r.avg7! > r.info.limit.value) return { label: 'Acima do recomendado', tone: 'warn' };
  const pct = r.avg7! / r.info.ref!.value;
  if (pct >= 1) return { label: 'Referência atingida', tone: 'good' };
  if (pct >= 0.7) return { label: 'Próximo da referência', tone: 'info' };
  return { label: 'Abaixo de 70%', tone: 'warn' };
};

export default function Micros() {
  const c = useCtx();
  const [view, setView] = useState<'map' | 'all'>('map');
  const [sel, setSel] = useState<Row | null>(null);
  const yesterday = addDays(c.today, -1);
  const rows: Row[] = useMemo(() => {
    const today = dayIntake(c.s.foodLogs.filter((l) => l.date === c.today), c.s.supplementIntakes.filter((i) => i.date === c.today));
    return MICRONUTRIENTS.filter((n) => n.ref).map((info) => {
      const w7 = windowStats(c, info.key, yesterday, 7);
      const w30 = windowStats(c, info.key, yesterday, 30);
      return {
        info,
        today: today.food.items ? today.total[info.key] ?? null : null,
        todayComp: today.food.completeness[info.key] ?? 0,
        avg7: w7.avg,
        comp7: w7.comp,
        avg30: w30.avg,
        comp30: w30.comp,
        food7: w7.food,
        supp7: w7.supp,
        lowDays: w7.lowDays,
        evaluatedDays: w7.evaluated,
      };
    });
  }, [c, yesterday]);

  const gaps = rows.filter((r) => r.evaluatedDays >= 3 && r.lowDays >= Math.ceil(r.evaluatedDays * 0.6));
  const excess = rows.filter((r) => status(r).tone === 'crit');
  const noData = rows.filter((r) => r.comp7 < 0.8);
  const anyLogs = c.s.foodLogs.length > 0;

  return (
    <Page title="Micronutrientes" subtitle={`Referências: ${DRI_SOURCE}`} back="/nutricao">
      <Segmented label="Visualização" value={view} onChange={setView} options={[{ value: 'map', label: 'Mapa nutricional' }, { value: 'all', label: 'Todos os nutrientes' }]} />
      <Note>Registros alimentares <b>não diagnosticam deficiências</b>. Nutrientes sem dados na fonte (ex.: vitamina D, B12, selênio não existem na TACO) aparecem como “dados insuficientes” — nunca como zero. Médias consideram apenas dias com registro, encerrando ontem.</Note>

      {view === 'map' && (
        <>
          <Card>
            <CardTitle icon={MapIcon} color="var(--recovery)" hint="Possíveis lacunas recorrentes em ≥60% dos dias avaliados (últimos 7)">Mapa nutricional</CardTitle>
            {!anyLogs ? (
              <p className="text-sm text-text-2">Registre a alimentação por alguns dias para ver padrões.</p>
            ) : gaps.length === 0 && excess.length === 0 ? (
              <p className="text-sm text-text-2">Nenhuma lacuna recorrente entre os nutrientes com dados suficientes.</p>
            ) : (
              <ul className="space-y-3">
                {excess.map((r) => (
                  <li key={r.info.key} className="rounded-xl bg-[color-mix(in_srgb,var(--crit)_10%,transparent)] p-3">
                    <p className="font-semibold text-crit">{r.info.label}: ingestão combinada acima do limite superior</p>
                    <p className="text-sm text-text-2">Revise doses de suplementos com um profissional.</p>
                  </li>
                ))}
                {gaps.map((r) => (
                  <li key={r.info.key} className="rounded-xl bg-surface-2 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold">{r.info.label}</p>
                      <Badge tone="warn">{r.lowDays} de {r.evaluatedDays} dias &lt; 70%</Badge>
                    </div>
                    <p className="mt-1 text-sm text-text-2">Alimentos para priorizar: {r.info.sources?.slice(0, 4).join(', ')}.</p>
                    {['magnesium_mg', 'zinc_mg', 'calcium_mg', 'vitamin_c_mg', 'iron_mg'].includes(r.info.key) && (
                      <button className="mt-2 inline-flex items-center gap-1 text-sm text-accent-ink" onClick={() => navigate('/suplementos')}><FlaskConical className="size-4" /> Ver avaliação no Supplement Lab</button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <CardTitle icon={Microscope} hint="Sem dados suficientes para avaliar (completude < 80%)">Dados insuficientes ({noData.length})</CardTitle>
            <div className="flex flex-wrap gap-1.5">
              {noData.map((r) => (
                <button key={r.info.key} onClick={() => setSel(r)} className="rounded-lg bg-surface-2 px-2 py-1 text-xs text-text-2 hover:text-text">
                  {r.info.label}{NOT_IN_TACO.includes(r.info.key) ? ' · fora da TACO' : ''}
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-text-3">Para esses nutrientes, cadastre alimentos com rótulo completo ou consulte um nutricionista. Status corporal (ex.: vitamina D, ferro, B12) só é avaliado por exame laboratorial.</p>
          </Card>
        </>
      )}

      {view === 'all' && (
        <Card className="!p-0">
          <ul className="divide-y divide-line">
            {rows.map((r) => {
              const st = status(r);
              const pct = r.avg7 != null ? r.avg7 / r.info.ref!.value : 0;
              return (
                <li key={r.info.key}>
                  <button onClick={() => setSel(r)} className="w-full px-4 py-3 text-left hover:bg-surface-2">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="text-sm font-medium">{r.info.label}</span>
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </div>
                    <ProgressBar value={r.comp7 >= 0.8 ? pct : 0} max={1} color={st.tone === 'good' ? 'var(--good)' : 'var(--recovery)'} label={`${r.info.label}: ${Math.round(pct * 100)}% da referência`} height={6} showOver={false} />
                    <div className="tabular mt-1 flex justify-between text-xs text-text-2">
                      <span>Média 7d: {r.comp7 >= 0.8 ? fmtAmount(r.avg7, r.info.unit) : '—'} ({Math.round(pct * 100)}%)</span>
                      <span>Ref. {r.info.ref!.type}: {fmtAmount(r.info.ref!.value, r.info.unit)}</span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      <NutrientSheet row={sel} onClose={() => setSel(null)} />
    </Page>
  );
}

function NutrientSheet({ row, onClose }: { row: Row | null; onClose: () => void }) {
  if (!row) return null;
  const i = row.info;
  const cell = (label: string, v: number | null, comp: number) => (
    <div className="rounded-xl bg-surface-2 p-3">
      <p className="text-xs text-text-2">{label}</p>
      <p className="tabular text-lg font-semibold">{comp >= 0.8 && v != null ? fmtAmount(v, i.unit) : '—'}</p>
      <p className="text-[11px] text-text-3">{v == null ? 'sem registros' : `${Math.round(comp * 100)}% de dados`}</p>
    </div>
  );
  return (
    <Sheet open={!!row} onClose={onClose} title={i.label}>
      <div className="space-y-4 text-sm">
        <div className="grid grid-cols-3 gap-2">
          {cell('Hoje', row.today, row.todayComp)}
          {cell('Média 7 dias', row.avg7, row.comp7)}
          {cell('Média 30 dias', row.avg30, row.comp30)}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-surface-2 p-3"><p className="text-xs text-text-2">Alimentos (7d)</p><p className="tabular font-semibold">{fmtAmount(row.food7, i.unit)}</p></div>
          <div className="rounded-xl bg-surface-2 p-3"><p className="text-xs text-text-2">Suplementos (7d)</p><p className="tabular font-semibold">{fmtAmount(row.supp7, i.unit)}</p></div>
        </div>
        <dl className="space-y-1">
          <div className="flex justify-between"><dt className="text-text-2">Referência</dt><dd className="tabular">{fmtAmount(i.ref!.value, i.unit)} · {i.ref!.type === 'RDA' ? 'RDA (Ingestão Dietética Recomendada)' : 'AI (Ingestão Adequada)'}{i.ref!.note ? ` · ${i.ref!.note}` : ''}</dd></div>
          {i.ul && <div className="flex justify-between gap-3"><dt className="text-text-2">Limite superior (UL)</dt><dd className="tabular text-right">{fmtAmount(i.ul.value, i.unit)}{i.ul.scope === 'supplemental' ? ' — apenas suplementos' : i.ul.scope === 'preformed' ? ' — retinol pré-formado' : ''}</dd></div>}
          {i.limit && <div className="flex justify-between gap-3"><dt className="text-text-2">Limite</dt><dd className="text-right">{i.limit.label}</dd></div>}
        </dl>
        {i.functions && <p><b>Funções:</b> <span className="text-text-2">{i.functions}</span></p>}
        {i.muscle && <p><b>Desempenho muscular:</b> <span className="text-text-2">{i.muscle}</span></p>}
        {i.recovery && <p><b>Recuperação:</b> <span className="text-text-2">{i.recovery}</span></p>}
        {i.sources && <p><b>Principais fontes:</b> <span className="text-text-2">{i.sources.join(', ')}</span></p>}
        {i.dataNote && <Note>{i.dataNote}</Note>}
        <Disclosure summary={<span className="flex items-center gap-2"><BookOpen className="size-4" /> Referências</span>}>
          <p>{DRI_SOURCE}. Fichas do NIH Office of Dietary Supplements (ods.od.nih.gov). Composição de alimentos: TACO 4ª ed. (NEPA/UNICAMP).</p>
        </Disclosure>
        <p className={cx('text-xs text-text-3')}>Nenhuma meta de micronutriente é ajustada pelo peso corporal.</p>
      </div>
    </Sheet>
  );
}
