import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { Food } from '@/domain/schemas';
import { MICRONUTRIENTS, NUTRIENT_INDEX } from '@/domain/nutrients';
import { kcalFromMacros } from '@/domain/nutrition';
import { actions } from '@/state/actions';
import { newId } from '@/domain/time';
import { Button, Disclosure, Field, IconButton, NumberInput, Note, Select, TextInput, Toggle, toast } from '@/ui/kit';

const BASE_KEYS = ['energy_kcal', 'protein_g', 'carbs_g', 'fat_g', 'fiber_g', 'sugars_g', 'added_sugars_g', 'saturated_fat_g', 'sodium_mg'] as const;
const REQUIRED = ['energy_kcal', 'protein_g', 'carbs_g', 'fat_g'];

/**
 * Manual/label food entry. Every nutrient left blank is stored as UNKNOWN (never zero).
 * The user must confirm they checked the values against the label to mark it verified.
 */
export function FoodForm({ initial, onSaved }: { initial?: Partial<Food>; onSaved?: (f: Food) => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [brand, setBrand] = useState(initial?.brand ?? '');
  const [barcode, setBarcode] = useState(initial?.barcode ?? '');
  const [state, setState] = useState<Food['state']>(initial?.state ?? 'as_sold');
  const [unit, setUnit] = useState<Food['unit']>(initial?.unit ?? 'g');
  const [per, setPer] = useState<number | ''>(initial?.per ?? 100);
  const [source, setSource] = useState<'label' | 'user'>(initial?.source === 'user' ? 'user' : 'label');
  const [verified, setVerified] = useState(initial?.verification === 'manufacturer_label' || initial?.verification === 'user_verified');
  const [vals, setVals] = useState<Record<string, number | ''>>(() => {
    const v: Record<string, number | ''> = {};
    for (const k of [...BASE_KEYS, ...MICRONUTRIENTS.map((m) => m.key)]) v[k] = initial?.nutrients?.[k] ?? '';
    return v;
  });
  const [portions, setPortions] = useState(initial?.portions ?? []);
  const set = (k: string) => (v: number | '') => setVals((x) => ({ ...x, [k]: v }));
  const missing = REQUIRED.filter((k) => vals[k] === '');
  const macroKcal = vals.protein_g !== '' && vals.carbs_g !== '' && vals.fat_g !== '' ? kcalFromMacros(vals.protein_g as number, vals.carbs_g as number, vals.fat_g as number) : null;
  const kcalDiff = macroKcal != null && vals.energy_kcal !== '' ? Math.abs(macroKcal - (vals.energy_kcal as number)) / Math.max(1, vals.energy_kcal as number) : 0;

  async function save() {
    if (!name.trim() || missing.length || !per) return;
    const nutrients: Record<string, number> = {};
    const unknown: string[] = [];
    for (const [k, v] of Object.entries(vals)) {
      if (v === '') unknown.push(k);
      else nutrients[k] = v;
    }
    const food: Food = {
      id: initial?.id ?? newId('food'),
      name: name.trim(),
      brand: brand.trim() || undefined,
      category: initial?.category ?? 'Cadastrados por você',
      state,
      per: per as number,
      unit,
      nutrients,
      traces: [],
      notApplicable: [],
      unknown,
      portions: portions.filter((p) => p.label && p.grams > 0),
      barcode: barcode.trim() || undefined,
      source,
      verification: verified ? (source === 'label' ? 'manufacturer_label' : 'user_verified') : 'unverified',
      sourceNote: source === 'label' ? 'Transcrito do rótulo pelo usuário' : 'Inserido manualmente pelo usuário',
      favorite: initial?.favorite,
      createdAt: initial?.createdAt ?? new Date().toISOString(),
    };
    await actions.saveFood(food);
    toast('Alimento salvo');
    onSaved?.(food);
  }

  return (
    <div className="space-y-4">
      <Field label="Nome"><TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Pão integral" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Marca (opcional)"><TextInput value={brand} onChange={(e) => setBrand(e.target.value)} /></Field>
        <Field label="Código de barras"><TextInput value={barcode} onChange={(e) => setBarcode(e.target.value)} inputMode="numeric" /></Field>
        <Field label="Origem dos dados"><Select label="Origem" value={source} onChange={setSource} options={[{ value: 'label', label: 'Rótulo do fabricante' }, { value: 'user', label: 'Outra fonte / manual' }]} /></Field>
        <Field label="Estado"><Select label="Estado" value={state} onChange={setState} options={[{ value: 'as_sold', label: 'Como vendido' }, { value: 'raw', label: 'Cru' }, { value: 'cooked', label: 'Cozido/preparado' }]} /></Field>
        <Field label="Valores por"><NumberInput value={per} onChange={setPer} /></Field>
        <Field label="Unidade"><Select label="Unidade" value={unit} onChange={setUnit} options={[{ value: 'g', label: 'gramas (g)' }, { value: 'ml', label: 'mililitros (ml)' }]} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {BASE_KEYS.map((k) => (
          <Field key={k} label={`${NUTRIENT_INDEX[k].label}${REQUIRED.includes(k) ? ' *' : ''}`}>
            <NumberInput value={vals[k]} onChange={set(k)} unit={NUTRIENT_INDEX[k].unit} />
          </Field>
        ))}
      </div>
      {kcalDiff > 0.15 && <Note tone="warn">A energia informada difere {Math.round(kcalDiff * 100)}% do calculado pelos macros (4/4/9 = {Math.round(macroKcal!)} kcal). Confira o rótulo — polióis, fibras e álcool podem explicar diferenças.</Note>}
      <Disclosure summary="Vitaminas e minerais (opcional)">
        <div className="grid grid-cols-2 gap-3 pt-2">
          {MICRONUTRIENTS.map((m) => (
            <Field key={m.key} label={m.label}><NumberInput value={vals[m.key]} onChange={set(m.key)} unit={m.unit} /></Field>
          ))}
        </div>
      </Disclosure>
      <div>
        <p className="mb-2 text-[13px] font-medium text-text-2">Medidas caseiras (somente se você pesou)</p>
        {portions.map((p, i) => (
          <div key={i} className="mb-2 flex gap-2">
            <TextInput placeholder="Ex.: 1 fatia" value={p.label} onChange={(e) => setPortions((x) => x.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)))} />
            <NumberInput className="w-32" value={p.grams} onChange={(v) => setPortions((x) => x.map((y, j) => (j === i ? { ...y, grams: Number(v) || 0 } : y)))} unit={unit} />
            <IconButton icon={Trash2} label="Remover medida" onClick={() => setPortions((x) => x.filter((_, j) => j !== i))} />
          </div>
        ))}
        <Button size="sm" icon={Plus} onClick={() => setPortions((x) => [...x, { label: '', grams: 0 }])}>Medida</Button>
      </div>
      <Toggle checked={verified} onChange={setVerified} label="Conferi os valores com a fonte" description="Sem esta confirmação o alimento aparece como “não verificado”." />
      <p className="text-xs text-text-3">Campos em branco ficam como “sem dados” e não são contados como zero.</p>
      <Button variant="primary" full disabled={!name.trim() || missing.length > 0 || !per} onClick={save}>Salvar alimento</Button>
    </div>
  );
}
