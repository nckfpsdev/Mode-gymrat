import { useMemo, useState } from 'react';
import { ChevronDown, AlertTriangle, FlaskConical, GitCompare, Package, Pill as PillIcon, Plus, ShieldAlert, Sparkles, Atom, CalendarClock } from 'lucide-react';
import { useCtx } from '@/state/actions';
import { currentWeight } from '@/domain/insights';
import { recommend, combinedIntake, REC_STATE_LABEL, adherence, inventoryStatus, productMetrics, type RecState } from '@/domain/supplements';
import { INGREDIENTS, CATEGORY_LABEL, GRADE_LABEL, INGREDIENT_INDEX, type IngredientCategory } from '@/data/ingredients';
import { navigate } from '@/app/router';
import { Badge, Button, Card, CardTitle, Empty, LinkRow, Page, Segmented, fmt } from '@/ui/kit';
import { SupplementToday } from './SupplementToday';
import { PlanSheet, InventorySheet, AdverseSheet } from './PlanSheets';
import { ProductForm } from './ProductForm';

export const STATE_TONE: Record<RecState, 'accent' | 'info' | 'warn' | 'neutral' | 'crit'> = {
  relevant: 'accent',
  conditional: 'info',
  professional: 'warn',
  unnecessary: 'neutral',
  insufficient_data: 'neutral',
  excess_risk: 'crit',
};

export default function Supplements() {
  const c = useCtx();
  const [tab, setTab] = useState<'recs' | 'plan' | 'catalog' | 'library'>('recs');
  const [planFor, setPlanFor] = useState<{ ingredientId?: string; productId?: string; planId?: string } | null>(null);
  const [inv, setInv] = useState<string | null>(null);
  const [adverse, setAdverse] = useState(false);
  const [newProduct, setNewProduct] = useState(false);
  const [openGroups, setOpenGroups] = useState<RecState[]>([]);
  const [openRec, setOpenRec] = useState<string | null>(null);
  const w = currentWeight(c).kg;
  const input = { profile: c.profile, plan: c.plan, foodLogs: c.s.foodLogs, intakes: c.s.supplementIntakes, plans: c.s.supplementPlans, products: c.s.supplementProducts, today: c.today, weightKg: w };
  const recs = useMemo(() => recommend(input), [c]); // eslint-disable-line react-hooks/exhaustive-deps
  const comb = useMemo(() => combinedIntake(input), [c]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Page title="Supplement Lab" back="/mais">
      <Segmented label="Seção" value={tab} onChange={setTab} options={[{ value: 'recs', label: 'Para mim' }, { value: 'plan', label: 'Meu plano' }, { value: 'catalog', label: 'Produtos' }, { value: 'library', label: 'Ingredientes' }]} />

      {(comb.excesses.length > 0 || comb.duplicates.length > 0) && (
        <Card tone="crit">
          <CardTitle icon={ShieldAlert} color="var(--crit)">Atenção à ingestão combinada</CardTitle>
          <ul className="list-disc space-y-1 pl-5 text-sm">{[...comb.excesses.map((e) => e.message), ...comb.duplicates.map((d) => `Duplicidade: ${d}`)].map((m) => <li key={m}>{m}</li>)}</ul>
        </Card>
      )}

      {tab === 'recs' && (
        <>
          {(['excess_risk', 'relevant', 'conditional', 'professional', 'insufficient_data', 'unnecessary'] as RecState[]).map((st) => {
            const list = recs.filter((r) => r.state === st);
            if (!list.length) return null;
            const collapsed = (st === 'unnecessary' || st === 'insufficient_data') && !openGroups.includes(st);
            return (
              <Card key={st} className="!p-0">
                <button onClick={() => setOpenGroups((g) => (g.includes(st) ? g.filter((x) => x !== st) : [...g, st]))} className="flex w-full items-center gap-2 px-3 py-2.5 text-left" aria-expanded={!collapsed}>
                  <Badge tone={STATE_TONE[st]}>{REC_STATE_LABEL[st]}</Badge>
                  <span className="tabular text-xs text-text-3">{list.length}</span>
                  <ChevronDown className={`ml-auto size-4 text-text-3 transition ${collapsed ? '-rotate-90' : ''}`} aria-hidden />
                </button>
                {!collapsed && (
                  <ul className="divide-y divide-line border-t border-line">
                    {list.map((r) => {
                      const open = openRec === r.ingredient.id;
                      const canPlan = st !== 'unnecessary' && st !== 'insufficient_data' && !c.s.supplementPlans.some((p) => p.active && p.ingredientId === r.ingredient.id);
                      return (
                        <li key={r.ingredient.id}>
                          <button onClick={() => setOpenRec(open ? null : r.ingredient.id)} className="flex w-full items-center gap-2 px-3 py-2 text-left" aria-expanded={open}>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[14px] font-medium">{r.ingredient.name}</span>
                              {!open && <span className="block truncate text-xs text-text-2">{r.headline}</span>}
                            </span>
                            <ChevronDown className={`size-4 shrink-0 text-text-3 transition ${open ? 'rotate-180' : ''}`} aria-hidden />
                          </button>
                          {open && (
                            <div className="space-y-1.5 px-3 pb-3 text-[13px]">
                              <p>{r.headline}</p>
                              {r.foodFirst.length > 0 && <p className="text-text-2">Alimentos: {r.foodFirst.join(' · ')}</p>}
                              {r.data.length > 0 && <p className="text-xs text-text-3">{r.data.join(' · ')}</p>}
                              <div className="flex gap-2 pt-1">
                                {canPlan && <Button size="sm" variant="primary" icon={Plus} onClick={() => setPlanFor({ ingredientId: r.ingredient.id })}>Plano</Button>}
                                <Button size="sm" variant="ghost" onClick={() => navigate(`/suplementos/ingrediente/${r.ingredient.id}`)}>Evidência</Button>
                              </div>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>
            );
          })}
        </>
      )}

      {tab === 'plan' && (
        <>
          <Card>
            <CardTitle icon={CalendarClock} color="var(--fat)">Hoje</CardTitle>
            <SupplementToday />
          </Card>
          <Card className="!p-0">
            <div className="flex items-center justify-between px-4 pt-4 pb-2">
              <h2 className="text-[15px] font-semibold">Planos</h2>
              <Button size="sm" icon={Plus} onClick={() => setPlanFor({})}>Novo plano</Button>
            </div>
            {c.s.supplementPlans.length === 0 ? <Empty icon={PillIcon} title="Nenhum plano" /> : (
              <ul className="divide-y divide-line">
                {c.s.supplementPlans.map((p) => {
                  const a = adherence(p, c.s.supplementIntakes, c.today, 30);
                  const invs = c.s.supplementInventory.filter((i) => i.planId === p.id && i.active);
                  const prod = c.s.supplementProducts.find((x) => x.id === p.productId);
                  const m = prod ? productMetrics(prod, p.servingsPerDay * (prod.label ? p.dose / prod.label.servingSize : 1)) : undefined;
                  return (
                    <li key={p.id} className="px-4 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium">{p.name} {!p.active && <Badge>Inativo</Badge>}</p>
                          <p className="text-xs text-text-2">{p.dose} {p.doseUnit} × {p.servingsPerDay}/dia · {p.times.join(', ')}{p.everyDay ? ' · todos os dias' : ''}{prod ? ` · ${prod.manufacturer}` : ' · produto não selecionado'}</p>
                        </div>
                        <Button size="sm" variant="ghost" onClick={() => setPlanFor({ planId: p.id })}>Editar</Button>
                      </div>
                      <p className="tabular mt-1 text-xs text-text-2">Adesão {Math.round(a.ratio * 100)}% ({a.taken}/{a.days}) · sequência {a.streak} · {m?.monthlyCost != null ? `R$ ${fmt(m.monthlyCost, 2)}/mês` : invs[0]?.priceBRL ? `R$ ${fmt((invs[0].priceBRL / invs[0].packageAmount) * p.dose * p.servingsPerDay * 30, 2)}/mês` : 'custo —'}</p>
                      {invs.map((iv) => {
                        const st = inventoryStatus(iv, c.s.supplementIntakes, p);
                        return (
                          <p key={iv.id} className={`mt-2 flex items-center gap-1.5 text-xs ${st.reorder ? 'text-warn' : 'text-text-2'}`}>
                            <Package className="size-3.5" /> Estoque: {fmt(st.remaining)} {iv.unit} de {iv.packageAmount} · ~{Number.isFinite(st.daysLeft) ? fmt(st.daysLeft) : '∞'} dias{st.reorder ? ' · hora de repor' : ''}
                          </p>
                        );
                      })}
                      <div className="mt-2 flex gap-2">
                        <Button size="sm" variant="ghost" icon={Package} onClick={() => setInv(p.id)}>Abrir embalagem</Button>
                        {p.ingredientId === 'creatine' && <Button size="sm" variant="ghost" icon={Atom} onClick={() => navigate('/suplementos/creatina')}>Gestão de creatina</Button>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
          <Card>
            <CardTitle icon={AlertTriangle} color="var(--warn)" action={<Button size="sm" onClick={() => setAdverse(true)}>Registrar</Button>}>Efeitos adversos</CardTitle>
            {c.s.adverseEffects.length === 0 ? <p className="text-sm text-text-2">Nenhum efeito registrado.</p> : (
              <ul className="space-y-1 text-sm">{[...c.s.adverseEffects].sort((a, b) => b.date.localeCompare(a.date)).map((e) => <li key={e.id}><b>{e.date.split('-').reverse().join('/')}</b> · {c.s.supplementPlans.find((p) => p.id === e.planId)?.name ?? 'Geral'} · {e.description} <Badge tone={e.severity === 'severe' ? 'crit' : 'warn'}>{e.severity === 'mild' ? 'leve' : e.severity === 'moderate' ? 'moderado' : 'grave'}</Badge></li>)}</ul>
            )}
            <p className="mt-2 text-xs text-text-3">Efeitos graves: interrompa o uso e procure atendimento.</p>
          </Card>
        </>
      )}

      {tab === 'catalog' && (
        <>
          <div className="flex gap-2">
            <Button icon={GitCompare} onClick={() => navigate('/suplementos/comparar')}>Comparar produtos</Button>
            <Button icon={Plus} onClick={() => setNewProduct(true)}>Cadastrar produto</Button>
          </div>
          <Card className="!p-2">
            <ul className="divide-y divide-line">
              {[...c.s.supplementProducts].sort((a, b) => a.category.localeCompare(b.category, 'pt-BR') || a.manufacturer.localeCompare(b.manufacturer, 'pt-BR')).map((p) => {
                const m = productMetrics(p);
                return (
                  <li key={p.id}>
                    <button className="flex w-full items-center gap-3 px-2 py-3 text-left hover:bg-surface-2" onClick={() => navigate(`/suplementos/produto/${p.id}`)}>
                      {p.imageDataUrl ? <img src={p.imageDataUrl} alt="" className="size-12 rounded-xl object-cover" /> : <span className="flex size-12 items-center justify-center rounded-xl bg-surface-2 text-text-3"><FlaskConical className="size-5" /></span>}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-medium">{p.name}</span>
                        <span className="block text-xs text-text-2">{p.manufacturer} · {INGREDIENT_INDEX[p.ingredientId]?.name}</span>
                        <span className="tabular block text-xs text-text-3">{p.priceBRL ? `R$ ${fmt(p.priceBRL, 2)} em ${p.priceVerifiedAt?.split('-').reverse().join('/')}` : 'Preço não verificado'}{m.costPerActiveG ? ` · R$ ${fmt(m.costPerActiveG, 3)}/g de creatina` : m.costPerProteinG ? ` · R$ ${fmt(m.costPerProteinG, 3)}/g de proteína` : ''}</span>
                      </span>
                      <Badge tone={p.verification === 'unverified' ? 'warn' : p.label ? 'good' : 'warn'}>{p.verification === 'unverified' ? 'Não verificado' : p.label ? 'Rótulo verificado' : 'Rótulo incompleto'}</Badge>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>
        </>
      )}

      {tab === 'library' && (
        <>
          {(Object.keys(CATEGORY_LABEL) as IngredientCategory[]).map((cat) => (
            <Card key={cat} className="!p-2">
              <h2 className="px-2 pt-2 pb-1 text-sm font-semibold">{CATEGORY_LABEL[cat]}</h2>
              {INGREDIENTS.filter((i) => i.category === cat).map((i) => (
                <LinkRow key={i.id} title={i.name} subtitle={`${GRADE_LABEL[i.grade]} · ${i.indication}`} to={`/suplementos/ingrediente/${i.id}`} />
              ))}
            </Card>
          ))}
          <Card className="!p-2"><LinkRow icon={Sparkles} color="var(--sleep)" title="Suplementos e sono (educativo)" to="/sono/suplementos" /></Card>
        </>
      )}

      {planFor && <PlanSheet open onClose={() => setPlanFor(null)} {...planFor} />}
      {inv && <InventorySheet planId={inv} onClose={() => setInv(null)} />}
      <AdverseSheet open={adverse} onClose={() => setAdverse(false)} />
      <ProductForm open={newProduct} onClose={() => setNewProduct(false)} />
    </Page>
  );
}
