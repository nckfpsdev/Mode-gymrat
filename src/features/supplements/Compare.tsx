import { useState } from 'react';
import { GitCompare } from 'lucide-react';
import { useCtx } from '@/state/actions';
import { productMetrics, recommend, REC_STATE_LABEL } from '@/domain/supplements';
import { currentWeight } from '@/domain/insights';
import { INGREDIENT_INDEX } from '@/data/ingredients';
import { Card, Empty, Note, Page, Pill, fmt, toast } from '@/ui/kit';

export default function Compare() {
  const c = useCtx();
  const groups = [...new Set(c.s.supplementProducts.map((p) => p.ingredientId))];
  const [ing, setIng] = useState(groups[0] ?? 'creatine');
  const [sel, setSel] = useState<string[]>([]);
  const products = c.s.supplementProducts.filter((p) => p.ingredientId === ing).sort((a, b) => a.manufacturer.localeCompare(b.manufacturer, 'pt-BR'));
  const MAX = 4;
  const chosenIds = sel.length ? sel : products.slice(0, 3).map((p) => p.id);
  const chosen = products.filter((p) => chosenIds.includes(p.id));
  const toggle = (id: string) => {
    if (chosenIds.includes(id)) {
      if (chosenIds.length > 1) setSel(chosenIds.filter((x) => x !== id));
      return;
    }
    if (chosenIds.length >= MAX) {
      toast(`Compare até ${MAX} produtos por vez — desmarque um primeiro.`, 'info');
      return;
    }
    setSel([...chosenIds, id]);
  };
  const recs = recommend({ profile: c.profile, plan: c.plan, foodLogs: c.s.foodLogs, intakes: c.s.supplementIntakes, plans: c.s.supplementPlans, products: c.s.supplementProducts, today: c.today, weightKg: currentWeight(c).kg });
  const rec = recs.find((r) => r.ingredient.id === ing);
  const line = (p: (typeof products)[number], key: string) => {
    const l = p.label?.lines.find((x) => x.key === key);
    return l ? `${fmt(l.amount, l.amount < 10 ? 1 : 0)} ${l.unit}` : '—';
  };
  const rows: [string, (p: (typeof products)[number]) => string][] = [
    ['Fabricante', (p) => p.manufacturer],
    ['Preço', (p) => (p.priceBRL ? `R$ ${fmt(p.priceBRL, 2)}` : '—')],
    ['Verificado em', (p) => p.priceVerifiedAt?.split('-').reverse().join('/') ?? '—'],
    ['Embalagem', (p) => (p.packageSize ? `${fmt(p.packageSize)} ${p.packageUnit}` : '—')],
    ['Porção', (p) => (p.label ? `${p.label.servingSize} ${p.label.servingUnit}` : '—')],
    ['Custo por porção', (p) => { const m = productMetrics(p); return m.costPerServing != null ? `R$ ${fmt(m.costPerServing, 2)}` : '—'; }],
    ...(ing === 'creatine' ? [['R$ por g de creatina', (p: (typeof products)[number]) => { const m = productMetrics(p); return m.costPerActiveG != null ? `R$ ${fmt(m.costPerActiveG, 3)}` : '—'; }] as [string, (p: (typeof products)[number]) => string]] : []),
    ...(INGREDIENT_INDEX[ing]?.nutrientKey === 'protein_g' ? [
      ['Proteína por porção', (p: (typeof products)[number]) => line(p, 'protein_g')],
      ['% proteína (peso)', (p: (typeof products)[number]) => { const m = productMetrics(p); return m.proteinPct != null ? `${fmt(m.proteinPct, 1)}%` : '—'; }],
      ['R$ por g de proteína', (p: (typeof products)[number]) => { const m = productMetrics(p); return m.costPerProteinG != null ? `R$ ${fmt(m.costPerProteinG, 3)}` : '—'; }],
    ] as [string, (p: (typeof products)[number]) => string][] : []),
    ...(ing === 'omega3' ? [['EPA + DHA por porção', (p: (typeof products)[number]) => line(p, 'epa_dha_mg')] as [string, (p: (typeof products)[number]) => string]] : []),
    ['Energia', (p) => line(p, 'energy_kcal')],
    ['Carboidratos', (p) => line(p, 'carbs_g')],
    ['Gorduras', (p) => line(p, 'fat_g')],
    ['Açúcares adicionados', (p) => line(p, 'added_sugars_g')],
    ['Sódio', (p) => line(p, 'sodium_mg')],
    ['Ingredientes', (p) => p.label?.ingredients ?? '—'],
    ['Alergênicos', (p) => p.label?.allergens ?? '—'],
    ['Verificação', (p) => (p.verification === 'manufacturer_page' ? 'Site do fabricante' : p.verification === 'user_label' ? 'Conferido por você' : 'Não verificado')],
    ['Certificações', (p) => p.certifications ?? '—'],
    ['Adequação para você', () => (rec ? REC_STATE_LABEL[rec.state] : '—')],
  ];
  return (
    <Page title="Comparar produtos" subtitle="Lado a lado com dados verificados — sem ranking" back="/suplementos">
      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4">{groups.map((g) => <Pill key={g} active={g === ing} onClick={() => { setIng(g); setSel([]); }}>{INGREDIENT_INDEX[g]?.name ?? g}</Pill>)}</div>
      {products.length < 2 ? <Card><Empty icon={GitCompare} title="Cadastre pelo menos dois produtos deste ingrediente" /></Card> : (
        <>
          <p className="text-xs text-text-2">Comparando {chosen.length} de {products.length} · toque para escolher (máx. {MAX})</p>
          <div className="flex flex-wrap gap-2">{products.map((p) => <Pill key={p.id} active={chosenIds.includes(p.id)} onClick={() => toggle(p.id)}>{p.manufacturer} · {p.name}</Pill>)}</div>
          <Card className="!p-0 overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead><tr className="border-b border-line bg-surface-2"><th className="sticky left-0 bg-surface-2 px-3 py-2 text-left text-xs font-medium text-text-2">Critério</th>{chosen.map((p) => <th key={p.id} className="px-3 py-2 text-left font-semibold">{p.name}</th>)}</tr></thead>
              <tbody className="tabular">{rows.map(([l, f]) => <tr key={l} className="border-b border-line"><td className="sticky left-0 bg-surface px-3 py-2 text-xs text-text-2">{l}</td>{chosen.map((p) => <td key={p.id} className="px-3 py-2 align-top">{f(p)}</td>)}</tr>)}</tbody>
            </table>
          </Card>
          <Note>Comparação factual. Preços mudam — confira a data. Para creatina, o custo é calculado por grama de creatina real; para minerais, compare o conteúdo elementar; para ômega-3, EPA + DHA.</Note>
        </>
      )}
    </Page>
  );
}
