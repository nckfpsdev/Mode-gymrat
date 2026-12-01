import { useState } from 'react';
import { Camera, Plus, Trash2 } from 'lucide-react';
import type { SupplementProduct, SupplementLabel } from '@/domain/schemas';
import { store } from '@/state/store';
import { INGREDIENTS } from '@/data/ingredients';
import { NUTRIENTS } from '@/domain/nutrients';
import { newId } from '@/domain/time';
import { fileToDataUrl } from '@/lib/image';
import { useCtx } from '@/state/actions';
import { Button, Field, IconButton, Note, NumberInput, Select, Sheet, TextInput, Toggle, toast } from '@/ui/kit';

type Line = SupplementLabel['lines'][number];
const LINE_KEYS = [...NUTRIENTS.filter((n) => n.group !== 'energy' || n.key === 'energy_kcal').map((n) => ({ key: n.key, label: n.label, unit: n.unit })), { key: 'trans_fat_g', label: 'Gorduras trans', unit: 'g' }, { key: 'other', label: 'Outro ativo', unit: 'mg' }];

/**
 * Manual product registration/editing. Imported or typed label data is marked
 * "unverified" until the user confirms it against the package. Editing a label
 * archives the previous version (labelHistory); past intakes keep their snapshot.
 */
export function ProductForm({ open, onClose, product }: { open: boolean; onClose: () => void; product?: SupplementProduct }) {
  const c = useCtx();
  const [name, setName] = useState(product?.name ?? '');
  const [man, setMan] = useState(product?.manufacturer ?? '');
  const [ing, setIng] = useState(product?.ingredientId ?? 'whey_concentrate');
  const [flavor, setFlavor] = useState(product?.flavor ?? '');
  const [pkg, setPkg] = useState<number | ''>(product?.packageSize ?? '');
  const [pkgUnit, setPkgUnit] = useState<NonNullable<SupplementProduct['packageUnit']>>(product?.packageUnit ?? 'g');
  const [servings, setServings] = useState<number | ''>(product?.servings ?? '');
  const [ss, setSs] = useState<number | ''>(product?.label?.servingSize ?? '');
  const [ssUnit, setSsUnit] = useState(product?.label?.servingUnit ?? 'g');
  const [lines, setLines] = useState<Line[]>(product?.label?.lines ?? []);
  const [ingredients, setIngredients] = useState(product?.label?.ingredients ?? '');
  const [allergens, setAllergens] = useState(product?.label?.allergens ?? '');
  const [warnings, setWarnings] = useState(product?.label?.warnings ?? '');
  const [price, setPrice] = useState<number | ''>(product?.priceBRL ?? '');
  const [url, setUrl] = useState(product?.officialUrl ?? '');
  const [img, setImg] = useState(product?.imageDataUrl);
  const [labelImg, setLabelImg] = useState<string | undefined>();
  const [verified, setVerified] = useState(product?.verification === 'manufacturer_page' || product?.verification === 'user_label');

  async function save() {
    const label: SupplementLabel | undefined = typeof ss === 'number' && ss > 0 && lines.length ? { servingSize: ss, servingUnit: ssUnit, lines, ingredients: ingredients || undefined, allergens: allergens || undefined, warnings: warnings || undefined } : undefined;
    const changed = product?.label && JSON.stringify(product.label) !== JSON.stringify(label);
    const p: SupplementProduct = {
      ...(product ?? { createdBy: 'user' as const, labelHistory: [] }),
      id: product?.id ?? newId('prod'),
      name: name.trim(),
      manufacturer: man.trim(),
      ingredientId: ing,
      category: INGREDIENTS.find((i) => i.id === ing)?.category ?? 'other',
      flavor: flavor || undefined,
      packageSize: typeof pkg === 'number' ? pkg : undefined,
      packageUnit: pkgUnit,
      servings: typeof servings === 'number' ? servings : typeof pkg === 'number' && typeof ss === 'number' && ss > 0 && ssUnit === pkgUnit ? Math.floor(pkg / ss) : undefined,
      label,
      officialUrl: url || undefined,
      purchaseUrl: product?.purchaseUrl ?? (url || undefined),
      imageDataUrl: img,
      imageSource: img ? (product?.imageDataUrl === img ? product.imageSource : 'Foto enviada pelo usuário') : undefined,
      priceBRL: typeof price === 'number' ? price : undefined,
      priceVerifiedAt: typeof price === 'number' && price !== product?.priceBRL ? c.today : product?.priceVerifiedAt,
      priceSource: typeof price === 'number' && price !== product?.priceBRL ? 'Informado pelo usuário' : product?.priceSource,
      labelSource: labelImg ? 'Rótulo fotografado e transcrito pelo usuário' : product?.labelSource ?? 'Transcrito pelo usuário',
      verification: verified ? (product?.createdBy === 'catalog' && !changed ? 'manufacturer_page' : 'user_label') : 'unverified',
      verifiedAt: verified ? c.today : product?.verifiedAt,
      completeness: label ? Math.min(1, 0.5 + lines.length * 0.05 + (ingredients ? 0.1 : 0) + (allergens ? 0.1 : 0)) : 0.3,
      labelHistory: changed && product?.label ? [...(product.labelHistory ?? []), { changedAt: new Date().toISOString(), label: product.label }] : product?.labelHistory ?? [],
    };
    await store.upsert('supplementProducts', p);
    toast('Produto salvo');
    onClose();
  }

  return (
    <Sheet open={open} onClose={onClose} title={product ? 'Editar produto' : 'Cadastrar produto'} wide footer={<Button variant="primary" full disabled={!name.trim() || !man.trim()} onClick={save}>Salvar</Button>}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Nome comercial"><TextInput value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Fabricante"><TextInput value={man} onChange={(e) => setMan(e.target.value)} /></Field>
          <Field label="Ingrediente principal"><Select label="Ingrediente" value={ing} onChange={setIng} options={INGREDIENTS.map((i) => ({ value: i.id, label: i.name }))} /></Field>
          <Field label="Sabor"><TextInput value={flavor} onChange={(e) => setFlavor(e.target.value)} /></Field>
          <Field label="Conteúdo da embalagem"><NumberInput value={pkg} onChange={setPkg} /></Field>
          <Field label="Unidade"><Select label="Unidade" value={pkgUnit} onChange={setPkgUnit} options={(['g', 'ml', 'caps', 'tabs', 'units'] as const).map((u) => ({ value: u, label: u }))} /></Field>
          <Field label="Porções por embalagem"><NumberInput value={servings} onChange={setServings} /></Field>
          <Field label="Preço (R$)"><NumberInput value={price} onChange={setPrice} /></Field>
          <Field label="Porção"><NumberInput value={ss} onChange={setSs} /></Field>
          <Field label="Unidade da porção"><Select label="Unidade da porção" value={ssUnit} onChange={setSsUnit} options={['g', 'ml', 'caps', 'tabs'].map((u) => ({ value: u, label: u }))} /></Field>
        </div>
        <div>
          <p className="mb-1.5 text-[13px] font-medium text-text-2">Tabela nutricional (por porção)</p>
          {lines.map((l, i) => (
            <div key={i} className="mb-2 grid grid-cols-[1fr_90px_70px_70px_44px] gap-2">
              <Select label="Nutriente" value={l.key} onChange={(k) => { const d = LINE_KEYS.find((x) => x.key === k)!; setLines((x) => x.map((y, j) => (j === i ? { ...y, key: k, label: d.label, unit: d.unit } : y))); }} options={LINE_KEYS.map((k) => ({ value: k.key, label: k.label }))} />
              <NumberInput value={l.amount} onChange={(v) => setLines((x) => x.map((y, j) => (j === i ? { ...y, amount: Number(v) || 0 } : y)))} />
              <Select label="Unidade" value={l.unit} onChange={(u) => setLines((x) => x.map((y, j) => (j === i ? { ...y, unit: u } : y)))} options={['g', 'mg', 'mcg', 'kcal'].map((u) => ({ value: u, label: u }))} />
              <NumberInput value={l.dvPct ?? ''} onChange={(v) => setLines((x) => x.map((y, j) => (j === i ? { ...y, dvPct: v === '' ? undefined : v } : y)))} unit="%" />
              <IconButton icon={Trash2} label="Remover linha" onClick={() => setLines((x) => x.filter((_, j) => j !== i))} />
            </div>
          ))}
          <Button size="sm" icon={Plus} onClick={() => setLines((x) => [...x, { key: 'protein_g', label: 'Proteína', amount: 0, unit: 'g' }])}>Linha</Button>
          <p className="mt-1 text-xs text-text-3">Minerais: informe o conteúdo ELEMENTAR (ex.: magnésio, não “citrato de magnésio”). Ômega-3: informe EPA + DHA, não o total de óleo.</p>
        </div>
        <Field label="Ingredientes"><TextInput value={ingredients} onChange={(e) => setIngredients(e.target.value)} /></Field>
        <Field label="Alergênicos"><TextInput value={allergens} onChange={(e) => setAllergens(e.target.value)} /></Field>
        <Field label="Advertências"><TextInput value={warnings} onChange={(e) => setWarnings(e.target.value)} /></Field>
        <Field label="Link oficial"><TextInput type="url" value={url} onChange={(e) => setUrl(e.target.value)} /></Field>
        <div className="flex flex-wrap gap-3">
          {img && <img src={img} alt="Foto do produto" className="size-20 rounded-xl object-cover" />}
          <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface-2 px-4 text-sm"><Camera className="size-4" /> Foto da embalagem<input type="file" accept="image/*" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setImg(await fileToDataUrl(f, 800)); }} /></label>
          {labelImg && <img src={labelImg} alt="Foto do rótulo" className="size-20 rounded-xl object-cover" />}
          <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface-2 px-4 text-sm"><Camera className="size-4" /> Foto do rótulo (referência)<input type="file" accept="image/*" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setLabelImg(await fileToDataUrl(f, 1200)); }} /></label>
        </div>
        {labelImg && <Note>A foto do rótulo serve como referência para você transcrever os valores acima — o app não lê rótulos automaticamente.</Note>}
        <Toggle checked={verified} onChange={setVerified} label="Conferi os dados com a embalagem" description="Sem esta confirmação o produto fica marcado como não verificado." />
        {product?.labelHistory?.length ? <p className="text-xs text-text-3">{product.labelHistory.length} versão(ões) anterior(es) do rótulo preservada(s).</p> : null}
      </div>
    </Sheet>
  );
}
