import { useState } from 'react';
import { Apple, ChefHat, Plus, Star, Trash2, Bookmark, Search } from 'lucide-react';
import type { Food } from '@/domain/schemas';
import { useSnapshot, store } from '@/state/store';
import { actions } from '@/state/actions';
import { buildRecipe } from '@/domain/nutrition';
import { newId } from '@/domain/time';
import { useFoods, searchFoods } from '@/lib/foods';
import { Badge, Button, Card, Empty, Field, IconButton, NumberInput, Page, Segmented, Sheet, TextInput, fmt, toast } from '@/ui/kit';
import { FoodForm } from './FoodForm';
import { SOURCE_LABEL } from './FoodPicker';

export default function Foods() {
  const s = useSnapshot();
  const [tab, setTab] = useState<'foods' | 'recipes' | 'meals'>('foods');
  const [edit, setEdit] = useState<Partial<Food> | null>(null);
  const [recipe, setRecipe] = useState(false);
  const mine = s.foods.filter((f) => f.source !== 'recipe');
  const recipes = s.foods.filter((f) => f.source === 'recipe');
  return (
    <Page title="Meus alimentos" subtitle="Cadastros manuais, rótulos, receitas e refeições salvas" back="/nutricao">
      <Segmented label="Tipo" value={tab} onChange={setTab} options={[{ value: 'foods', label: `Alimentos (${mine.length})` }, { value: 'recipes', label: `Receitas (${recipes.length})` }, { value: 'meals', label: `Refeições (${s.savedMeals.length})` }]} />
      {tab === 'foods' && (
        <Card className="!p-2">
          <div className="p-2"><Button icon={Plus} variant="primary" onClick={() => setEdit({})}>Cadastrar alimento</Button></div>
          {mine.length === 0 ? <Empty icon={Apple} title="Nenhum alimento cadastrado">Cadastre produtos a partir do rótulo (com código de barras) ou alimentos não presentes na TACO.</Empty> : (
            <ul className="divide-y divide-line">
              {mine.map((f) => (
                <li key={f.id} className="flex items-center gap-2 px-2 py-2">
                  <button className="min-w-0 flex-1 text-left" onClick={() => setEdit(f)}>
                    <p className="truncate text-[15px]">{f.name}{f.brand ? ` · ${f.brand}` : ''}</p>
                    <p className="flex items-center gap-1.5 text-xs text-text-2"><Badge tone={f.verification === 'unverified' ? 'warn' : 'neutral'}>{SOURCE_LABEL[f.source]}{f.verification === 'unverified' ? ' · não verificado' : ''}</Badge> {fmt(f.nutrients.energy_kcal)} kcal/{f.per}{f.unit}</p>
                  </button>
                  <IconButton icon={Star} label={f.favorite ? 'Remover dos favoritos' : 'Favoritar'} className={f.favorite ? 'text-fat' : ''} onClick={() => actions.saveFood({ ...f, favorite: !f.favorite })} />
                  <IconButton icon={Trash2} label={`Excluir ${f.name}`} onClick={async () => { await actions.deleteFood(f.id); toast('Excluído. Registros antigos mantêm os valores originais.', 'info', { label: 'Desfazer', run: () => store.upsert('foods', f) }); }} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
      {tab === 'recipes' && (
        <Card className="!p-2">
          <div className="p-2"><Button icon={ChefHat} variant="primary" onClick={() => setRecipe(true)}>Nova receita</Button></div>
          {recipes.length === 0 ? <Empty icon={ChefHat} title="Nenhuma receita">Monte receitas com ingredientes pesados crus e o peso final pronto — o app calcula os valores por 100 g.</Empty> : (
            <ul className="divide-y divide-line">
              {recipes.map((f) => (
                <li key={f.id} className="flex items-center gap-2 px-2 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px]">{f.name}</p>
                    <p className="text-xs text-text-2">{f.ingredients?.length} ingredientes · rende {fmt(f.recipeYieldG)} g · {fmt(f.nutrients.energy_kcal)} kcal e {fmt(f.nutrients.protein_g, 1)} g P /100 g</p>
                  </div>
                  <IconButton icon={Trash2} label={`Excluir ${f.name}`} onClick={() => actions.deleteFood(f.id)} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
      {tab === 'meals' && (
        <Card className="!p-2">
          {s.savedMeals.length === 0 ? <Empty icon={Bookmark} title="Nenhuma refeição salva">Use o ícone de salvar em uma refeição do diário.</Empty> : (
            <ul className="divide-y divide-line">
              {s.savedMeals.map((m) => (
                <li key={m.id} className="flex items-center gap-2 px-2 py-2.5">
                  <div className="min-w-0 flex-1"><p className="text-[15px]">{m.name}</p><p className="text-xs text-text-2">{m.items.length} itens</p></div>
                  <IconButton icon={Trash2} label={`Excluir ${m.name}`} onClick={() => store.remove('savedMeals', m.id)} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Editar alimento' : 'Cadastrar alimento'}>
        {edit && <FoodForm initial={edit} onSaved={() => setEdit(null)} />}
      </Sheet>
      <RecipeSheet open={recipe} onClose={() => setRecipe(false)} />
    </Page>
  );
}

function RecipeSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { foods, byId } = useFoods();
  const [name, setName] = useState('');
  const [items, setItems] = useState<{ foodId: string; grams: number }[]>([]);
  const [q, setQ] = useState('');
  const [yieldG, setYieldG] = useState<number | ''>('');
  const results = q ? searchFoods(foods.filter((f) => f.source !== 'recipe'), q, new Map(), 8) : [];
  const total = items.reduce((a, i) => a + i.grams, 0);
  const valid = name.trim() && items.length > 0 && typeof yieldG === 'number' && yieldG > 0;
  return (
    <Sheet open={open} onClose={onClose} title="Nova receita" wide>
      <div className="space-y-4">
        <Field label="Nome da receita"><TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Frango com batata-doce" /></Field>
        <div>
          <p className="mb-2 text-[13px] font-medium text-text-2">Ingredientes (pese como indicado na fonte: cru ou cozido)</p>
          {items.map((it, i) => {
            const f = byId.get(it.foodId);
            return (
              <div key={i} className="mb-2 flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-sm">{f?.name}</span>
                <NumberInput className="w-28" value={it.grams} onChange={(v) => setItems((x) => x.map((y, j) => (j === i ? { ...y, grams: Number(v) || 0 } : y)))} unit="g" />
                <IconButton icon={Trash2} label="Remover" onClick={() => setItems((x) => x.filter((_, j) => j !== i))} />
              </div>
            );
          })}
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-3" />
            <TextInput className="pl-9" placeholder="Adicionar ingrediente" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {results.length > 0 && (
            <ul className="mt-1 rounded-xl border border-line">
              {results.map((f) => (
                <li key={f.id}><button className="w-full px-3 py-2 text-left text-sm hover:bg-surface-2" onClick={() => { setItems((x) => [...x, { foodId: f.id, grams: 100 }]); setQ(''); }}>{f.name}</button></li>
              ))}
            </ul>
          )}
        </div>
        <Field label="Peso final da receita pronta" hint={`Soma dos ingredientes: ${fmt(total)} g. Pese a panela pronta (descontando a tara) para considerar água perdida/absorvida.`}>
          <NumberInput value={yieldG} onChange={setYieldG} unit="g" />
        </Field>
        <Button variant="primary" full disabled={!valid} icon={Plus} onClick={async () => {
          const ing = items.map((i) => ({ food: byId.get(i.foodId)!, grams: i.grams })).filter((i) => i.food);
          const r = buildRecipe(name, ing, yieldG as number);
          await actions.saveFood({ id: newId('recipe'), name: name.trim(), category: 'Receitas', state: 'cooked', ...r, traces: [], notApplicable: [], portions: [], source: 'recipe', verification: 'user_verified', sourceNote: 'Calculada a partir dos ingredientes', ingredients: items, recipeYieldG: yieldG as number, createdAt: new Date().toISOString() });
          toast('Receita salva');
          setName(''); setItems([]); setYieldG('');
          onClose();
        }}>Salvar receita</Button>
      </div>
    </Sheet>
  );
}
