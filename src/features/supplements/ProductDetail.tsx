import { useMemo, useState } from 'react';
import { ExternalLink, FlaskConical, Pencil, Plus, ShieldCheck, Sparkles, Check } from 'lucide-react';
import { useCtx, actions } from '@/state/actions';
import { currentWeight } from '@/domain/insights';
import { productMetrics, recommend, whyForMe, REC_STATE_LABEL } from '@/domain/supplements';
import { INGREDIENT_INDEX, GRADE_LABEL } from '@/data/ingredients';
import { REFERENCE_INDEX } from '@/data/references';
import { navigate } from '@/app/router';
import { Badge, Button, Card, CardTitle, Empty, Note, Page, fmt, toast } from '@/ui/kit';
import { STATE_TONE } from './Supplements';
import { PlanSheet } from './PlanSheets';
import { ProductForm } from './ProductForm';

export default function ProductDetail({ params }: { params: Record<string, string> }) {
  const c = useCtx();
  const p = c.s.supplementProducts.find((x) => x.id === params.id);
  const [plan, setPlan] = useState(false);
  const [edit, setEdit] = useState(false);
  const w = currentWeight(c).kg;
  const input = { profile: c.profile, plan: c.plan, foodLogs: c.s.foodLogs, intakes: c.s.supplementIntakes, plans: c.s.supplementPlans, products: c.s.supplementProducts, today: c.today, weightKg: w };
  const recs = useMemo(() => recommend(input), [c]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!p) return <Page title="Produto" back="/suplementos"><Empty icon={FlaskConical} title="Produto não encontrado" /></Page>;
  const ing = INGREDIENT_INDEX[p.ingredientId];
  const m = productMetrics(p);
  const why = whyForMe(p, recs, input);
  const linkedPlan = c.s.supplementPlans.find((x) => x.active && x.productId === p.id);
  const creatinePlan = c.s.supplementPlans.find((x) => x.active && x.ingredientId === 'creatine' && x.doseUnit === 'g');
  const creatineDaily = creatinePlan ? creatinePlan.dose * creatinePlan.servingsPerDay : 0;

  return (
    <Page title={p.name} subtitle={`${p.manufacturer} · ${p.category}`} back="/suplementos" actions={<Button size="sm" icon={Pencil} onClick={() => setEdit(true)}>Editar</Button>}>
      <Card>
        <div className="flex flex-col gap-5 sm:flex-row">
          <div className="flex aspect-square w-full max-w-[220px] shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-surface-2">
            {p.imageDataUrl ? <img src={p.imageDataUrl} alt={`Embalagem de ${p.name}`} className="size-full object-cover" /> : <div className="p-6 text-center text-xs text-text-3"><FlaskConical className="mx-auto mb-2 size-8" />Foto não incluída (direitos autorais). Adicione uma foto da sua embalagem em Editar.</div>}
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap gap-1.5">
              <Badge tone={STATE_TONE[why.verdict]}>{REC_STATE_LABEL[why.verdict]}</Badge>
              <Badge>{GRADE_LABEL[ing.grade]}</Badge>
              <Badge tone={p.verification === 'unverified' ? 'warn' : 'good'}><ShieldCheck className="size-3" />{p.verification === 'manufacturer_page' ? `Verificado no site do fabricante (${p.verifiedAt?.split('-').reverse().join('/')})` : p.verification === 'user_label' ? 'Conferido por você' : 'Não verificado'}</Badge>
            </div>
            <dl className="tabular grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              <dt className="text-text-2">Embalagem</dt><dd>{p.packageSize ? `${fmt(p.packageSize)} ${p.packageUnit}` : '—'}</dd>
              <dt className="text-text-2">Porção</dt><dd>{p.label ? (p.label.servingDescription ?? `${p.label.servingSize} ${p.label.servingUnit}`) : '—'}</dd>
              <dt className="text-text-2">Porções</dt><dd>{p.servings ?? '—'}</dd>
              <dt className="text-text-2">Sabor</dt><dd>{p.flavor ?? '—'}</dd>
              <dt className="text-text-2">Preço</dt><dd>{p.priceBRL ? `R$ ${fmt(p.priceBRL, 2)}` : '—'}</dd>
              <dt className="text-text-2">Verificado em</dt><dd>{p.priceVerifiedAt?.split('-').reverse().join('/') ?? '—'}</dd>
            </dl>
            {p.priceSource && <p className="text-xs text-text-3">{p.priceSource}</p>}
            <div className="flex flex-wrap gap-2 pt-1">
              {linkedPlan ? (
                <Button variant="primary" icon={Check} onClick={async () => { const r = await actions.registerIntake(linkedPlan, c.today, 0); toast(r.duplicate ? 'Já registrado hoje' : 'Consumo registrado', r.duplicate ? 'warn' : 'good'); }}>Registrar consumo</Button>
              ) : (
                <Button variant="primary" icon={Plus} onClick={() => setPlan(true)}>Adicionar ao meu plano</Button>
              )}
              {p.officialUrl && <a href={p.officialUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-surface-2 px-4 text-sm"><ExternalLink className="size-4" /> Site oficial</a>}
            </div>
          </div>
        </div>
      </Card>

      <Card tone="accent">
        <CardTitle icon={Sparkles} color="var(--accent-ink)">Por que este suplemento faz sentido para mim?</CardTitle>
        <ul className="list-disc space-y-1 pl-5 text-sm">{why.lines.map((l) => <li key={l}>{l}</li>)}</ul>
        <p className="mt-3 text-sm text-text-2"><b className="text-text">Pode ser desnecessário quando:</b> {why.unnecessaryWhen}</p>
      </Card>

      <Card>
        <CardTitle hint={p.labelSource}>Tabela nutricional</CardTitle>
        {p.label ? (
          <>
            <table className="tabular w-full text-sm">
              <thead className="text-xs text-text-2"><tr className="border-b border-line"><th className="py-1.5 text-left font-medium">Porção de {p.label.servingSize} {p.label.servingUnit}</th><th className="text-right font-medium">Quantidade</th><th className="text-right font-medium">%VD</th></tr></thead>
              <tbody>{p.label.lines.map((l) => <tr key={l.key + l.label} className="border-b border-line"><td className="py-1.5">{l.label}</td><td className="text-right">{fmt(l.amount, l.amount < 10 ? 1 : 0)} {l.unit}</td><td className="text-right text-text-2">{l.dvPct != null ? `${l.dvPct}%` : '—'}</td></tr>)}</tbody>
            </table>
            <dl className="mt-3 space-y-1 text-sm">
              {p.label.ingredients && <div><dt className="inline font-medium">Ingredientes: </dt><dd className="inline text-text-2">{p.label.ingredients}</dd></div>}
              {p.label.allergens && <div><dt className="inline font-medium">Alergênicos: </dt><dd className="inline text-text-2">{p.label.allergens}</dd></div>}
              {p.label.warnings && <div><dt className="inline font-medium">Advertências: </dt><dd className="inline text-text-2">{p.label.warnings}</dd></div>}
            </dl>
          </>
        ) : <Note tone="warn">Rótulo incompleto. {p.labelSource}</Note>}
      </Card>

      <Card>
        <CardTitle>Análise de custo</CardTitle>
        <div className="tabular grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          <div className="rounded-xl bg-surface-2 p-3"><p className="text-xs text-text-2">Custo por porção</p><p className="font-semibold">{m.costPerServing != null ? `R$ ${fmt(m.costPerServing, 2)}` : '—'}</p></div>
          {m.costPerActiveG != null && <div className="rounded-xl bg-surface-2 p-3"><p className="text-xs text-text-2">Por grama de creatina</p><p className="font-semibold">R$ {fmt(m.costPerActiveG, 3)}</p></div>}
          {m.proteinPct != null && <div className="rounded-xl bg-surface-2 p-3"><p className="text-xs text-text-2">Proteína por peso</p><p className="font-semibold">{fmt(m.proteinPct, 1)}%</p></div>}
          {m.costPerProteinG != null && <div className="rounded-xl bg-surface-2 p-3"><p className="text-xs text-text-2">Por grama de proteína</p><p className="font-semibold">R$ {fmt(m.costPerProteinG, 3)}</p></div>}
          <div className="rounded-xl bg-surface-2 p-3"><p className="text-xs text-text-2">Duração (1 porção/dia)</p><p className="font-semibold">{m.packageDays != null ? `${fmt(m.packageDays)} dias` : '—'}</p></div>
          <div className="rounded-xl bg-surface-2 p-3"><p className="text-xs text-text-2">Custo mensal (1 porção/dia)</p><p className="font-semibold">{m.monthlyCost != null ? `R$ ${fmt(m.monthlyCost, 2)}` : '—'}</p></div>
        </div>
        {p.ingredientId === 'creatine' && p.label && creatineDaily > 0 && p.packageSize && (
          <p className="mt-2 text-xs text-text-2">
            Com seu plano de {fmt(creatineDaily, 1)} g/dia, {p.packageSize} g duram ~{fmt(p.packageSize / creatineDaily)} dias{p.priceBRL ? ` (R$ ${fmt((p.priceBRL / p.packageSize) * creatineDaily * 30, 2)}/mês)` : ''}.{' '}
            {p.label.servingSize === creatineDaily ? `A porção do rótulo (${fmt(p.label.servingSize, 1)} g) coincide com seu plano.` : `A porção do rótulo (${fmt(p.label.servingSize, 1)} g) é a sugestão do fabricante; seu plano aprovado continua valendo.`} 3–5 g/dia é a faixa estudada.
          </p>
        )}
      </Card>

      <Card>
        <CardTitle>Ciência do ingrediente · {ing.name}</CardTitle>
        <p className="text-sm text-text-2">{ing.purpose}</p>
        <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
          <div><p className="font-medium">Benefícios esperados</p><ul className="list-disc pl-5 text-text-2">{ing.benefits.map((b) => <li key={b}>{b}</li>)}</ul></div>
          <div><p className="font-medium">Limitações</p><ul className="list-disc pl-5 text-text-2">{ing.limitations.map((b) => <li key={b}>{b}</li>)}</ul></div>
          <div><p className="font-medium">Segurança</p><ul className="list-disc pl-5 text-text-2">{[...ing.safety, ...ing.contraindications.map((x) => `Contraindicação: ${x}`)].map((b) => <li key={b}>{b}</li>)}</ul></div>
          <div><p className="font-medium">Efeitos adversos possíveis</p><ul className="list-disc pl-5 text-text-2">{(ing.adverse.length ? ing.adverse : ['Nenhum comum relatado']).map((b) => <li key={b}>{b}</li>)}</ul></div>
        </div>
        <p className="mt-3 text-sm"><b>Hipertrofia:</b> <span className="text-text-2">{ing.hypertrophy}</span></p>
        <p className="text-sm"><b>Recuperação:</b> <span className="text-text-2">{ing.recovery}</span></p>
        <Note>A evidência citada refere-se ao ingrediente, não a esta formulação comercial específica.</Note>
        <ul className="mt-2 space-y-1 text-xs">{ing.refs.map((r) => REFERENCE_INDEX[r]).filter(Boolean).map((r) => <li key={r.id}><a className="text-accent-ink underline" href={r.url} target="_blank" rel="noopener noreferrer">{r.authors.split(',')[0]} ({r.year}) — {r.title}</a></li>)}</ul>
        <Button className="mt-3" size="sm" variant="ghost" onClick={() => navigate('/suplementos/comparar')}>Comparar com outros produtos</Button>
      </Card>
      {plan && <PlanSheet open onClose={() => setPlan(false)} productId={p.id} ingredientId={p.ingredientId} />}
      <ProductForm open={edit} onClose={() => setEdit(false)} product={p} />
    </Page>
  );
}
