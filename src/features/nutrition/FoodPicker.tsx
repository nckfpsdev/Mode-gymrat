import { useMemo, useState } from 'react';
import { Barcode, Plus, Search, Star, Bookmark } from 'lucide-react';
import type { Food } from '@/domain/schemas';
import { useFoods, searchFoods } from '@/lib/foods';
import { useSnapshot } from '@/state/store';
import { actions, useCtx } from '@/state/actions';
import { scaleNutrients } from '@/domain/nutrition';
import { NUTRIENT_INDEX } from '@/domain/nutrients';
import { scanBarcode, barcodeSupported } from '@/native/barcode';
import { Badge, Button, Empty, Field, NumberInput, Note, Pill, Segmented, Select, Sheet, Skeleton, TextInput, cx, fmt, toast } from '@/ui/kit';
import { FoodForm } from './FoodForm';

export const SOURCE_LABEL: Record<Food['source'], string> = { taco: 'TACO', usda: 'USDA', label: 'Rótulo', user: 'Manual', recipe: 'Receita' };
export const STATE_LABEL: Record<Food['state'], string> = { raw: 'cru', cooked: 'cozido/preparado', as_sold: 'como vendido' };

export function FoodPicker({ open, onClose, date, mealId: initialMeal }: { open: boolean; onClose: () => void; date: string; mealId: string }) {
  const c = useCtx();
  const s = useSnapshot();
  const { foods, loading } = useFoods();
  const [tab, setTab] = useState<'search' | 'saved' | 'new'>('search');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<Food | null>(null);
  const [mealId, setMealId] = useState(initialMeal);
  const [barcode, setBarcode] = useState<string | undefined>();
  const freq = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of s.foodLogs) m.set(l.foodId, (m.get(l.foodId) ?? 0) + 1);
    return m;
  }, [s.foodLogs]);
  const results = useMemo(() => searchFoods(foods, q, freq), [foods, q, freq]);

  const close = () => {
    setSel(null);
    setQ('');
    setTab('search');
    setBarcode(undefined);
    onClose();
  };

  async function scan() {
    const code = await scanBarcode();
    if (!code) {
      toast('Leitura cancelada ou indisponível.', 'info');
      return;
    }
    const found = foods.find((f) => f.barcode === code);
    if (found) setSel(found);
    else {
      setBarcode(code);
      setTab('new');
      toast('Código não encontrado na sua base. Cadastre a partir do rótulo.', 'info');
    }
  }

  return (
    <Sheet open={open} onClose={close} title={sel ? 'Quantidade' : 'Adicionar alimento'} wide>
      {sel ? (
        <AmountStep food={sel} mealId={mealId} setMealId={setMealId} meals={c.prefs.meals} onBack={() => setSel(null)} onDone={async (amount, label) => {
          await actions.logFood(sel, amount, mealId, date, label);
          toast(`${sel.name.split(',')[0]} adicionado`);
          setSel(null);
        }} />
      ) : (
        <div className="space-y-3">
          <Segmented label="Modo" value={tab} onChange={setTab} options={[{ value: 'search', label: 'Buscar' }, { value: 'saved', label: 'Refeições salvas' }, { value: 'new', label: 'Cadastrar' }]} />
          {tab === 'search' && (
            <>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-3" aria-hidden />
                  <TextInput autoFocus placeholder="Ex.: arroz cozido, frango grelhado" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" aria-label="Buscar alimento" />
                </div>
                {barcodeSupported && <Button icon={Barcode} onClick={scan} aria-label="Ler código de barras">Código</Button>}
              </div>
              {!q && <p className="text-xs text-text-3">{freq.size ? 'Frequentes e favoritos' : 'Digite para buscar entre 597 alimentos da TACO e seus alimentos cadastrados.'}</p>}
              {loading ? (
                <div className="space-y-2">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-14" />)}</div>
              ) : results.length === 0 && q ? (
                <Empty icon={Search} title="Nada encontrado" action={<Button icon={Plus} onClick={() => setTab('new')}>Cadastrar alimento</Button>}>Tente outro termo ou cadastre a partir do rótulo.</Empty>
              ) : (
                <ul className="divide-y divide-line">
                  {results.map((f) => (
                    <li key={f.id}>
                      <button onClick={() => setSel(f)} className="flex w-full items-center gap-3 px-1 py-2.5 text-left hover:bg-surface-2">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[15px]">{f.favorite && <Star className="mr-1 inline size-3.5 text-fat" aria-label="Favorito" />}{f.name}{f.brand ? ` · ${f.brand}` : ''}</p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-text-2">
                            <Badge tone={f.source === 'taco' ? 'info' : f.verification === 'unverified' ? 'warn' : 'neutral'}>{SOURCE_LABEL[f.source]}</Badge>
                            <span>{STATE_LABEL[f.state]}</span>
                            <span className="tabular">· {fmt(f.nutrients.energy_kcal)} kcal · {fmt(f.nutrients.protein_g, 1)} g P /{f.per}{f.unit}</span>
                          </p>
                        </div>
                        <Plus className="size-5 shrink-0 text-text-3" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
          {tab === 'saved' && <SavedMeals date={date} mealId={mealId} onDone={close} />}
          {tab === 'new' && (
            <FoodForm initial={barcode ? { barcode } : undefined} onSaved={(f) => { setTab('search'); setSel(f); }} />
          )}
        </div>
      )}
    </Sheet>
  );
}

function AmountStep({ food, mealId, setMealId, meals, onBack, onDone }: { food: Food; mealId: string; setMealId: (m: string) => void; meals: { id: string; label: string }[]; onBack: () => void; onDone: (amount: number, label?: string) => void }) {
  const [amount, setAmount] = useState<number | ''>(food.portions[0]?.grams ?? 100);
  const [label, setLabel] = useState<string | undefined>(food.portions[0]?.label);
  const n = typeof amount === 'number' && amount > 0 ? scaleNutrients(food.nutrients, food.per, amount) : {};
  const unknownMicros = food.unknown.filter((k) => NUTRIENT_INDEX[k]?.group === 'vitamin' || NUTRIENT_INDEX[k]?.group === 'mineral');
  return (
    <div className="space-y-4">
      <div>
        <p className="text-[17px] font-semibold">{food.name}</p>
        <p className="mt-1 flex flex-wrap gap-1.5 text-xs text-text-2">
          <Badge tone="info">{SOURCE_LABEL[food.source]}</Badge>
          <Badge>{STATE_LABEL[food.state]}</Badge>
          {food.verification === 'unverified' && <Badge tone="warn">Não verificado</Badge>}
        </p>
      </div>
      {food.state === 'raw' && <Note tone="warn">Valores para o alimento <b>cru</b>. Pese antes de cozinhar — o peso cozido muda com a água absorvida ou perdida.</Note>}
      {food.state === 'cooked' && <Note>Valores para o alimento <b>cozido/preparado</b>. Pese depois de pronto.</Note>}
      <div className="grid grid-cols-2 gap-3">
        <Field label={`Quantidade (${food.unit})`}>
          <NumberInput value={amount} onChange={(v) => { setAmount(v); setLabel(undefined); }} unit={food.unit} autoFocus />
        </Field>
        <Field label="Refeição">
          <Select label="Refeição" value={mealId} onChange={setMealId} options={meals.map((m) => ({ value: m.id, label: m.label }))} />
        </Field>
      </div>
      <div className="flex flex-wrap gap-2">
        {food.portions.map((p) => (
          <Pill key={p.label} active={label === p.label} onClick={() => { setAmount(p.grams); setLabel(p.label); }}>{p.label} · {p.grams}{food.unit}</Pill>
        ))}
        {[50, 100, 150, 200].map((g) => (
          <Pill key={g} active={!label && amount === g} onClick={() => { setAmount(g); setLabel(undefined); }}>{g} {food.unit}</Pill>
        ))}
      </div>
      {food.portions.length === 0 && <p className="text-xs text-text-3">Medidas caseiras só aparecem quando você cadastra uma conversão confiável (ex.: pesando sua colher).</p>}
      <div className="grid grid-cols-5 gap-2 rounded-2xl bg-surface-2 p-3 text-center">
        {[
          ['kcal', n.energy_kcal, ''],
          ['Proteína', n.protein_g, 'g'],
          ['Carbo', n.carbs_g, 'g'],
          ['Gordura', n.fat_g, 'g'],
          ['Fibra', food.unknown.includes('fiber_g') ? null : n.fiber_g, 'g'],
        ].map(([l, v, u]) => (
          <div key={l as string}>
            <div className="tabular text-[15px] font-semibold">{v == null ? '—' : fmt(v as number, 1)}{u}</div>
            <div className="text-[11px] text-text-2">{l as string}</div>
          </div>
        ))}
      </div>
      {unknownMicros.length > 0 && <p className="text-xs text-text-3">Sem dados na fonte para: {unknownMicros.map((k) => NUTRIENT_INDEX[k].short ?? NUTRIENT_INDEX[k].label).join(', ')}. Não serão contados como zero.</p>}
      <div className="flex gap-2">
        <Button onClick={onBack}>Voltar</Button>
        <Button variant="primary" full disabled={!(typeof amount === 'number' && amount > 0)} onClick={() => onDone(amount as number, label)}>Adicionar</Button>
      </div>
    </div>
  );
}

function SavedMeals({ date, mealId, onDone }: { date: string; mealId: string; onDone: () => void }) {
  const s = useSnapshot();
  const { byId } = useFoods();
  if (!s.savedMeals.length) return <Empty icon={Bookmark} title="Nenhuma refeição salva">No diário, use “Salvar refeição” em uma refeição para reutilizá-la.</Empty>;
  return (
    <ul className="space-y-2">
      {s.savedMeals.map((m) => {
        const missing = m.items.filter((i) => !byId.get(i.foodId));
        return (
          <li key={m.id} className={cx('flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-2.5')}>
            <div className="min-w-0 flex-1">
              <p className="font-medium">{m.name}</p>
              <p className="text-xs text-text-2">{m.items.length} itens{missing.length ? ` · ${missing.length} alimento(s) removido(s)` : ''}</p>
            </div>
            <Button size="sm" variant="primary" onClick={async () => {
              for (const it of m.items) {
                const f = byId.get(it.foodId);
                if (f) await actions.logFood(f, it.amount, mealId, date);
              }
              toast(`${m.name} adicionada`);
              onDone();
            }}>Adicionar</Button>
          </li>
        );
      })}
    </ul>
  );
}
