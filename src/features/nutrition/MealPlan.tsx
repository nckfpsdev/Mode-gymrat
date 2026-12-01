import { useMemo, useState } from 'react';
import { CalendarRange, ClipboardCheck, Trash2, Wand2 } from 'lucide-react';
import { useCtx, actions } from '@/state/actions';
import { store } from '@/state/store';
import { aggregate } from '@/domain/nutrition';
import { addDays, fmtDay, newId, weekdayName } from '@/domain/time';
import { EXAMPLE_DAY } from '@/data/exampleDay';
import { useFoods } from '@/lib/foods';
import { Badge, Button, Card, CardTitle, Empty, IconButton, Note, Page, Skeleton, fmt, toast } from '@/ui/kit';

export default function MealPlan() {
  const c = useCtx();
  const { foods, byId, loading } = useFoods();
  const [date, setDate] = useState(addDays(c.today, 1));
  const byName = useMemo(() => new Map(foods.map((f) => [f.name, f])), [foods]);
  const example = EXAMPLE_DAY.map((e) => ({ ...e, food: byName.get(e.name) }));
  const exTotals = aggregate(example.filter((e) => e.food).map((e) => ({ nutrients: e.food!.nutrients, unknown: e.food!.unknown, per: e.food!.per, amount: e.grams }))).values;
  const planned = c.s.mealPlan.filter((p) => p.date === date);
  const plTotals = aggregate(planned.map((p) => byId.get(p.foodId)).map((f, i) => (f ? { nutrients: f.nutrients, unknown: f.unknown, per: f.per, amount: planned[i].amount } : null)).filter(Boolean) as never).values;
  const plan = c.plan;
  const diff = (v: number | undefined, t: number | undefined) => (t == null ? '' : `${(v ?? 0) - t >= 0 ? '+' : ''}${fmt((v ?? 0) - t)}`);
  const protByMeal = c.prefs.meals.map((m) => ({ m, p: example.filter((e) => e.mealId === m.id && e.food).reduce((a, e) => a + ((e.food!.nutrients.protein_g ?? 0) * e.grams) / 100, 0) }));

  return (
    <Page title="Planejamento de refeições" subtitle="Estrutura do dia e planejamento com valores calculados" back="/nutricao">
      <Card>
        <CardTitle icon={CalendarRange} hint="Horários editáveis em Configurações">Estrutura do dia</CardTitle>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {c.prefs.meals.map((m) => <li key={m.id} className="rounded-xl bg-surface-2 px-3 py-2"><p className="tabular text-xs text-text-2">{m.time}</p><p className="text-sm font-medium">{m.label}</p></li>)}
        </ul>
      </Card>

      <Card>
        <CardTitle icon={Wand2} color="var(--accent-ink)" hint="Alimentos acessíveis e comuns no Brasil, valores da TACO">Exemplo de dia calculado</CardTitle>
        {loading ? <Skeleton className="h-40" /> : (
          <>
            <div className="tabular mb-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
              {([['Energia', exTotals.energy_kcal, plan?.kcal, 'kcal'], ['Proteína', exTotals.protein_g, plan?.proteinG, 'g'], ['Carboidratos', exTotals.carbs_g, plan?.carbsG, 'g'], ['Gorduras', exTotals.fat_g, plan?.fatG, 'g']] as const).map(([l, v, t, u]) => (
                <div key={l} className="rounded-xl bg-surface-2 p-2.5">
                  <p className="text-xs text-text-2">{l}</p>
                  <p className="font-semibold">{fmt(v)} {u}</p>
                  <p className="text-[11px] text-text-3">meta {fmt(t)} · {diff(v, t)}</p>
                </div>
              ))}
            </div>
            <Note>Totais calculados agora a partir da TACO — o exemplo <b>não</b> atinge exatamente as metas; as diferenças estão acima. Fibras: {fmt(exTotals.fiber_g)} g. Pese os alimentos no estado indicado (cru/cozido).</Note>
            <div className="mt-3 space-y-3">
              {c.prefs.meals.map((m) => {
                const items = example.filter((e) => e.mealId === m.id);
                if (!items.length) return null;
                return (
                  <div key={m.id}>
                    <p className="text-sm font-semibold">{m.label} <span className="font-normal text-text-3">· {fmt(protByMeal.find((x) => x.m.id === m.id)?.p, 0)} g de proteína</span></p>
                    <ul className="mt-1 text-sm text-text-2">{items.map((e, i) => <li key={i}>• {e.name} — {e.grams} g <span className="text-text-3">({e.household})</span>{!e.food && ' — não encontrado'}</li>)}</ul>
                  </div>
                );
              })}
            </div>
            <Button className="mt-4" icon={CalendarRange} onClick={async () => {
              await store.upsertMany('mealPlan', example.filter((e) => e.food).map((e) => ({ id: newId('mp'), date, mealId: e.mealId, foodId: e.food!.id, amount: e.grams })));
              toast(`Exemplo copiado para ${fmtDay(date)}`);
            }}>Usar como plano para {date === addDays(c.today, 1) ? 'amanhã' : fmtDay(date)}</Button>
          </>
        )}
      </Card>

      <Card>
        <CardTitle icon={ClipboardCheck} action={
          <div className="flex gap-1">
            <Button size="sm" variant="ghost" onClick={() => setDate(addDays(date, -1))}>‹</Button>
            <Button size="sm" variant="ghost" onClick={() => setDate(addDays(date, 1))}>›</Button>
          </div>
        }>Plano de {weekdayName(date)}, {fmtDay(date)}</CardTitle>
        {planned.length === 0 ? <Empty icon={CalendarRange} title="Nada planejado para este dia" /> : (
          <>
            <p className="tabular mb-2 text-sm">{fmt(plTotals.energy_kcal)} kcal · {fmt(plTotals.protein_g)} g P · {fmt(plTotals.carbs_g)} g C · {fmt(plTotals.fat_g)} g G</p>
            <ul className="divide-y divide-line">
              {planned.map((p) => {
                const f = byId.get(p.foodId);
                return (
                  <li key={p.id} className="flex items-center gap-2 py-2 text-sm">
                    <Badge>{c.prefs.meals.find((m) => m.id === p.mealId)?.label ?? p.mealId}</Badge>
                    <span className="min-w-0 flex-1 truncate">{f?.name ?? 'Alimento removido'} — {p.amount} g</span>
                    <IconButton icon={Trash2} label="Remover do plano" onClick={() => store.remove('mealPlan', p.id)} />
                  </li>
                );
              })}
            </ul>
            <Button className="mt-3" variant="primary" disabled={date > c.today} onClick={async () => {
              for (const p of planned) { const f = byId.get(p.foodId); if (f) await actions.logFood(f, p.amount, p.mealId, date); }
              toast('Plano registrado no diário');
            }}>{date > c.today ? 'Registro disponível no dia' : 'Registrar como consumido'}</Button>
          </>
        )}
      </Card>
    </Page>
  );
}
