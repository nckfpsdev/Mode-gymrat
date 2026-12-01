import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useCtx } from '@/state/actions';
import { store } from '@/state/store';
import { INGREDIENTS, INGREDIENT_INDEX } from '@/data/ingredients';
import type { SupplementPlan } from '@/domain/schemas';
import { newId } from '@/domain/time';
import { Button, Field, IconButton, Note, NumberInput, Select, Sheet, TextInput, Toggle, toast } from '@/ui/kit';
import { requestNotificationPermission } from '@/native/notifications';

export function PlanSheet({ open, onClose, ingredientId, productId, planId }: { open: boolean; onClose: () => void; ingredientId?: string; productId?: string; planId?: string }) {
  const c = useCtx();
  const existing = c.s.supplementPlans.find((p) => p.id === planId);
  const initialProduct = c.s.supplementProducts.find((p) => p.id === (existing?.productId ?? productId));
  const [ing, setIng] = useState(existing?.ingredientId ?? initialProduct?.ingredientId ?? ingredientId ?? 'creatine');
  const [prod, setProd] = useState(existing?.productId ?? productId ?? '');
  const [dose, setDose] = useState<number | ''>(existing?.dose ?? (initialProduct?.label?.servingSize ?? ''));
  const [unit, setUnit] = useState(existing?.doseUnit ?? initialProduct?.label?.servingUnit ?? 'g');
  const [times, setTimes] = useState<string[]>(existing?.times ?? ['12:00']);
  const [active, setActive] = useState(existing?.active ?? true);
  const [rem, setRem] = useState(existing?.remindersEnabled ?? false);
  const [note, setNote] = useState(existing?.note ?? '');
  const products = c.s.supplementProducts.filter((p) => p.ingredientId === ing);
  const ingredient = INGREDIENT_INDEX[ing];
  const stim = ingredient?.stimulant;
  const lateTime = times.some((t) => t > c.prefs.sleep.caffeineCutoff);

  async function save() {
    if (typeof dose !== 'number' || dose <= 0) return;
    const p: SupplementPlan = {
      id: existing?.id ?? newId('supp'),
      ingredientId: ing,
      productId: prod || undefined,
      name: existing?.name && existing.ingredientId === ing ? existing.name : ingredient?.name ?? ing,
      dose,
      doseUnit: unit,
      servingsPerDay: Math.max(1, times.length),
      times,
      everyDay: true,
      active,
      startedOn: existing?.startedOn ?? c.today,
      remindersEnabled: rem,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
      note: note || undefined,
    };
    if (rem) await requestNotificationPermission();
    await store.upsert('supplementPlans', p);
    toast(existing ? 'Plano atualizado' : 'Plano criado');
    onClose();
  }

  return (
    <Sheet open={open} onClose={onClose} title={existing ? 'Editar plano' : 'Novo plano de suplementação'} footer={
      <div className="flex gap-2">
        {existing && <Button variant="danger" icon={Trash2} onClick={async () => { if (confirm('Excluir este plano? O histórico de consumo é mantido.')) { await store.remove('supplementPlans', existing.id); onClose(); } }}>Excluir</Button>}
        <Button variant="primary" full disabled={typeof dose !== 'number' || dose <= 0} onClick={save}>Salvar</Button>
      </div>
    }>
      <div className="space-y-3">
        <Field label="Ingrediente"><Select label="Ingrediente" value={ing} onChange={(v) => { setIng(v); setProd(''); }} options={INGREDIENTS.filter((i) => i.category !== 'sleep').map((i) => ({ value: i.id, label: i.name }))} /></Field>
        <Field label="Produto (opcional)" hint="Selecionar um produto com rótulo permite somar nutrientes ao diário e calcular custos.">
          <Select label="Produto" value={prod} onChange={(v) => { setProd(v); const p = c.s.supplementProducts.find((x) => x.id === v); if (p?.label) { setDose(p.label.servingSize); setUnit(p.label.servingUnit); } }} options={[{ value: '', label: 'Sem produto específico' }, ...products.map((p) => ({ value: p.id, label: `${p.manufacturer} · ${p.name}` }))]} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Dose por tomada"><NumberInput value={dose} onChange={setDose} /></Field>
          <Field label="Unidade"><Select label="Unidade" value={unit} onChange={setUnit} options={['g', 'mg', 'mcg', 'caps', 'tabs', 'ml'].map((u) => ({ value: u, label: u }))} /></Field>
        </div>
        <div>
          <p className="mb-1.5 text-[13px] font-medium text-text-2">Horários</p>
          {times.map((t, i) => (
            <div key={i} className="mb-2 flex gap-2">
              <TextInput type="time" value={t} onChange={(e) => setTimes((x) => x.map((y, j) => (j === i ? e.target.value : y)))} />
              {times.length > 1 && <IconButton icon={Trash2} label="Remover horário" onClick={() => setTimes((x) => x.filter((_, j) => j !== i))} />}
            </div>
          ))}
          <Button size="sm" icon={Plus} onClick={() => setTimes((x) => [...x, '18:00'])}>Horário</Button>
        </div>
        {ing === 'creatine' && <Note>Creatina: a dose aprovada só muda por sua decisão — mudanças de peso não alteram a dose automaticamente. Use todos os dias, inclusive nos de descanso.</Note>}
        {(stim || lateTime) && stim && <Note tone="warn">Estimulante: com sua prioridade de sono, prefira não usar ou use apenas antes do horário limite ({c.prefs.sleep.caffeineCutoff}).</Note>}
        <Toggle checked={active} onChange={setActive} label="Plano ativo" />
        <Toggle checked={rem} onChange={setRem} label="Lembretes" description="Notificações no Android; nunca durante o período de sono." />
        <Field label="Observação"><TextInput value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </div>
    </Sheet>
  );
}

export function InventorySheet({ planId, onClose }: { planId: string; onClose: () => void }) {
  const c = useCtx();
  const plan = c.s.supplementPlans.find((p) => p.id === planId)!;
  const prod = c.s.supplementProducts.find((p) => p.id === plan.productId);
  const [amount, setAmount] = useState<number | ''>(prod?.packageSize ?? '');
  const [price, setPrice] = useState<number | ''>(prod?.priceBRL ?? '');
  const [date, setDate] = useState(c.today);
  return (
    <Sheet open onClose={onClose} title={`Abrir embalagem · ${plan.name}`}>
      <div className="space-y-3">
        <p className="text-sm text-text-2">Registra uma nova embalagem. A anterior deixa de ser contada.</p>
        <div className="grid grid-cols-2 gap-3">
          <Field label={`Quantidade (${plan.doseUnit})`}><NumberInput value={amount} onChange={setAmount} unit={plan.doseUnit} /></Field>
          <Field label="Preço pago"><NumberInput value={price} onChange={setPrice} unit="R$" /></Field>
        </div>
        <Field label="Aberta em"><TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        {typeof amount === 'number' && amount > 0 && <p className="text-sm text-text-2">Duração estimada: ~{Math.floor(amount / (plan.dose * plan.servingsPerDay))} dias a {plan.dose * plan.servingsPerDay} {plan.doseUnit}/dia.</p>}
        <Button variant="primary" full disabled={typeof amount !== 'number' || amount <= 0} onClick={async () => {
          const old = c.s.supplementInventory.filter((i) => i.planId === planId && i.active).map((i) => ({ ...i, active: false }));
          await store.upsertMany('supplementInventory', [...old, { id: newId('inv'), planId, productId: plan.productId, openedOn: date, packageAmount: amount as number, unit: plan.doseUnit, priceBRL: typeof price === 'number' ? price : undefined, active: true }]);
          toast('Embalagem registrada');
          onClose();
        }}>Salvar</Button>
      </div>
    </Sheet>
  );
}

export function AdverseSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const c = useCtx();
  const [planId, setPlanId] = useState('');
  const [desc, setDesc] = useState('');
  const [sev, setSev] = useState<'mild' | 'moderate' | 'severe'>('mild');
  return (
    <Sheet open={open} onClose={onClose} title="Registrar efeito adverso">
      <div className="space-y-3">
        <Field label="Suplemento"><Select label="Suplemento" value={planId} onChange={setPlanId} options={[{ value: '', label: 'Não sei / geral' }, ...c.s.supplementPlans.map((p) => ({ value: p.id, label: p.name }))]} /></Field>
        <Field label="O que aconteceu?"><TextInput value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Ex.: desconforto gástrico" /></Field>
        <Field label="Intensidade"><Select label="Intensidade" value={sev} onChange={setSev} options={[{ value: 'mild', label: 'Leve' }, { value: 'moderate', label: 'Moderada' }, { value: 'severe', label: 'Grave' }]} /></Field>
        {sev === 'severe' && <Note tone="crit">Interrompa o uso e procure atendimento médico.</Note>}
        <Button variant="primary" full disabled={!desc.trim()} onClick={async () => { await store.upsert('adverseEffects', { id: newId('ae'), date: c.today, planId: planId || undefined, description: desc.trim(), severity: sev }); setDesc(''); onClose(); }}>Salvar</Button>
      </div>
    </Sheet>
  );
}
