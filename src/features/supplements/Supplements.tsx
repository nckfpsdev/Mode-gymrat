import { useMemo, useState } from 'react';
import { AlertTriangle, FlaskConical, GitCompare, Package, Pill as PillIcon, Plus, ShieldAlert, Sparkles, Atom, CalendarClock } from 'lucide-react';
import { useCtx } from '@/state/actions';
import { currentWeight } from '@/domain/insights';
import { recommend, combinedIntake, REC_STATE_LABEL, adherence, inventoryStatus, productMetrics, type RecState } from '@/domain/supplements';
import { INGREDIENTS, CATEGORY_LABEL, GRADE_LABEL, INGREDIENT_INDEX, type IngredientCategory } from '@/data/ingredients';
import { navigate } from '@/app/router';
import { Badge, Button, Card, CardTitle, Disclosure, Empty, LinkRow, Note, Page, Segmented, fmt } from '@/ui/kit';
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
  const w = currentWeight(c).kg;
  const input = { profile: c.profile, plan: c.plan, foodLogs: c.s.foodLogs, intakes: c.s.supplementIntakes, plans: c.s.supplementPlans, products: c.s.supplementProducts, today: c.today, weightKg: w };
  const recs = useMemo(() => recommend(input), [c]); // eslint-disable-line react-hooks/exhaustive-deps
  const comb = useMemo(() => combinedIntake(input), [c]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Page title="Supplement Lab" subtitle="Alimentos primeiro. Suplementos só quando fazem sentido para você." back="/mais">
      <Segmented label="Seção" value={tab} onChange={setTab} options={[{ value: 'recs', label: 'Para mim' }, { value: 'plan', label: 'Meu plano' }, { value: 'catalog', label: 'Produtos' }, { value: 'library', label: 'Ingredientes' }]} />

      {(comb.excesses.length > 0 || comb.duplicates.length > 0) && (
        <Card tone="crit">
          <CardTitle icon={ShieldAlert} color="var(--crit)">Atenção à ingestão combinada</CardTitle>
          <ul className="list-disc space-y-1 pl-5 text-sm">{[...comb.excesses.map((e) => e.message), ...comb.duplicates.map((d) => `Duplicidade: ${d}`)].map((m) => <li key={m}>{m}</li>)}</ul>
          <p className="mt-2 text-xs text-text-3">O app não possui base validada de interações medicamentosas — informe seus medicamentos a um profissional.</p>
        </Card>
      )}

      {tab === 'recs' && (
        <>
          <Note>Classificação determinística, baseada nos seus registros e na evidência por ingrediente. Nada é prescrito automaticamente; nenhum suplemento é necessário para progredir.</Note>
          {(['relevant', 'conditional', 'professional', 'excess_risk', 'insufficient_data', 'unnecessary'] as RecState[]).map((st) => {
            const list = recs.filter((r) => r.state === st);
            if (!list.length) return null;
            return (
              <section key={st}>
                <h2 className="mt-2 mb-2 flex items-center gap-2 px-1 text-sm font-semibold"><Badge tone={STATE_TONE[st]}>{REC_STATE_LABEL[st]}</Badge><span className="text-text-3">{list.length}</span></h2>
                <div className="space-y-2.5">
                  {list.map((r) => (
                    <Card key={r.ingredient.id} className="!p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <button className="text-left text-[15px] font-semibold hover:underline" onClick={() => navigate(`/suplementos/ingrediente/${r.ingredient.id}`)}>{r.ingredient.name}</button>
                          <p className="text-xs text-text-2">{GRADE_LABEL[r.ingredient.grade]} para: {r.ingredient.indication.toLowerCase()}</p>
                        </div>
                        {st !== 'unnecessary' && st !== 'insufficient_data' && !c.s.supplementPlans.some((p) => p.active && p.ingredientId === r.ingredient.id) && (
                          <Button size="sm" icon={Plus} onClick={() => setPlanFor({ ingredientId: r.ingredient.id })}>Plano</Button>
                        )}
                      </div>
                      <p className="mt-2 text-sm">{r.headline}</p>
                      {r.foodFirst.length > 0 && <p className="mt-2 text-sm text-text-2"><b className="text-text">Alimentos primeiro:</b> {r.foodFirst.join(' · ')}</p>}
                      {(r.data.length > 0 || r.whenUnnecessary) && (
                        <div className="mt-2">
                          <Disclosure summary={<span className="text-xs text-text-2">Dados usados · confiança {r.confidence}</span>}>
                            <ul className="list-disc space-y-1 pl-4 text-xs">{[...r.data, ...r.why].map((d) => <li key={d}>{d}</li>)}</ul>
                            {r.whenUnnecessary && <p className="mt-2 text-xs"><b>Quando é desnecessário:</b> {r.whenUnnecessary}</p>}
                          </Disclosure>
                        </div>
                      )}
                    </Card>
                  ))}
                </div>
              </section>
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
                      <div className="tabular mt-2 grid grid-cols-3 gap-2 text-xs">
                        <div className="rounded-lg bg-surface-2 p-2"><p className="text-text-2">Adesão (30d)</p><p className="font-semibold">{Math.round(a.ratio * 100)}% · {a.taken}/{a.days}</p></div>
                        <div className="rounded-lg bg-surface-2 p-2"><p className="text-text-2">Sequência</p><p className="font-semibold">{a.streak} dia(s)</p></div>
                        <div className="rounded-lg bg-surface-2 p-2"><p className="text-text-2">Custo mensal</p><p className="font-semibold">{m?.monthlyCost != null ? `R$ ${fmt(m.monthlyCost, 2)}` : invs[0]?.priceBRL ? `R$ ${fmt((invs[0].priceBRL / invs[0].packageAmount) * p.dose * p.servingsPerDay * 30, 2)}` : '—'}</p></div>
                      </div>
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
          <Note>Catálogo verificado nas páginas oficiais dos fabricantes em 01/12/2026 (8 marcas). Rótulos que não estavam disponíveis nas páginas aparecem como “Rótulo incompleto” — complete-os a partir da embalagem. A presença de uma marca não indica superioridade ou endosso. Fotos de produtos não são incluídas por direitos autorais — você pode fotografar sua embalagem.</Note>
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
          <Card className="!p-2"><LinkRow icon={Sparkles} color="var(--sleep)" title="Suplementos e sono (educativo)" subtitle="Magnésio, melatonina, glicina, L-teanina" to="/sono/suplementos" /></Card>
          <Note tone="warn">Não são abordados nem recomendados: esteroides anabolizantes, SARMs, pró-hormônios, combinações de estimulantes ou produtos hormonais não regulamentados.</Note>
        </>
      )}

      {planFor && <PlanSheet open onClose={() => setPlanFor(null)} {...planFor} />}
      {inv && <InventorySheet planId={inv} onClose={() => setInv(null)} />}
      <AdverseSheet open={adverse} onClose={() => setAdverse(false)} />
      <ProductForm open={newProduct} onClose={() => setNewProduct(false)} />
    </Page>
  );
}
