import { Atom, Calendar, Package } from 'lucide-react';
import { useCtx } from '@/state/actions';
import { currentWeight } from '@/domain/insights';
import { adherence, creatineReference, inventoryStatus, monthlyConsumption, packageDurationDays, monthlyCost } from '@/domain/supplements';
import { lastNDays, fmtDay } from '@/domain/time';
import { navigate } from '@/app/router';
import { Button, Card, CardTitle, Empty, Note, Page, ProvenanceBadge, Stat, cx, fmt } from '@/ui/kit';
import { SupplementToday } from './SupplementToday';

export default function Creatine() {
  const c = useCtx();
  const plan = c.s.supplementPlans.find((p) => p.ingredientId === 'creatine');
  const w = currentWeight(c).kg;
  if (!plan) return <Page title="Creatina" back="/suplementos"><Empty icon={Atom} title="Sem plano de creatina" action={<Button onClick={() => navigate('/suplementos')}>Supplement Lab</Button>} /></Page>;
  const prod = c.s.supplementProducts.find((p) => p.id === plan.productId);
  const ref = creatineReference(w, plan.dose, prod?.label?.servingSize);
  const daily = plan.dose * plan.servingsPerDay;
  const inv = c.s.supplementInventory.find((i) => i.planId === plan.id && i.active);
  const st = inv ? inventoryStatus(inv, c.s.supplementIntakes, plan) : null;
  const a30 = adherence(plan, c.s.supplementIntakes, c.today, 30);
  const days = lastNDays(c.today, 28);
  const taken = new Set(c.s.supplementIntakes.filter((i) => i.planId === plan.id).map((i) => i.date));
  const price = inv?.priceBRL ?? prod?.priceBRL;
  const pkg = inv?.packageAmount ?? prod?.packageSize;

  return (
    <Page title="Gestão de creatina" subtitle="Creatina monohidratada · todos os dias, inclusive descanso" back="/suplementos">
      <Card><SupplementToday /></Card>
      <Card>
        <CardTitle icon={Atom} color="var(--fat)">Dose</CardTitle>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat label="Dose aprovada por você" value={fmt(ref.approvedG, 1)} unit="g/dia" />
          <Stat label="Faixa de manutenção estudada" value="3–5" unit="g/dia" />
          <Stat label="Referência matemática" value={fmt(ref.mathematicalRefG, 3)} unit="g" prov="estimated" sub={`${fmt(w, 2)} kg × 0,05 g/kg`} />
          <Stat label="Porção do produto" value={ref.productServingG ? fmt(ref.productServingG, 1) : '—'} unit="g" sub={prod ? prod.name : 'nenhum produto selecionado'} />
        </div>
        <Note>A referência de 0,05 g/kg é apenas educativa — não é uma fórmula superior nem obrigatória. Sua dose aprovada ({plan.dose} g) <b>não muda automaticamente</b> com o peso, nem ao atingir 68 kg. Saturação desativada; ciclagem não é necessária.</Note>
        <Button size="sm" className="mt-3" onClick={() => navigate('/suplementos')}>Alterar dose ou produto no plano</Button>
      </Card>
      <Card>
        <CardTitle icon={Calendar} hint={`Adesão (30 dias): ${Math.round(a30.ratio * 100)}% · sequência ${a30.streak} dia(s)`}>Últimas 4 semanas</CardTitle>
        <div className="grid grid-cols-7 gap-1.5" role="img" aria-label={`Creatina tomada em ${days.filter((d) => taken.has(d)).length} dos últimos 28 dias`}>
          {days.map((d) => <div key={d} title={fmtDay(d)} className={cx('aspect-square rounded-md', taken.has(d) ? 'bg-accent' : d < plan.startedOn ? 'bg-bg-2' : 'bg-surface-3')} />)}
        </div>
        <p className="mt-2 text-xs text-text-3">Dose esquecida: apenas continue no dia seguinte. Nunca dobre a próxima dose. Registros duplicados no mesmo dia são bloqueados.</p>
      </Card>
      <Card>
        <CardTitle icon={Package}>Estoque e custos</CardTitle>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat label="Consumo mensal" value={fmt(monthlyConsumption(daily))} unit="g / 30 dias" />
          <Stat label="Duração da embalagem" value={pkg ? fmt(packageDurationDays(pkg, daily)) : '—'} unit="dias" sub={pkg ? `${pkg} g a ${daily} g/dia` : 'Registre uma embalagem'} />
          <Stat label="Restante" value={st ? fmt(st.remaining) : '—'} unit="g" sub={st ? `~${fmt(st.daysLeft)} dias · ${st.servingsLeft} doses` : undefined} />
          <Stat label="Gasto mensal" value={price && pkg ? `R$ ${fmt(monthlyCost(price, pkg, daily), 2)}` : '—'} />
        </div>
        {st?.reorder && <Note tone="warn">Estoque para menos de 10 dias — hora de repor.</Note>}
        {!inv && <p className="mt-2 text-sm text-text-2">Registre a embalagem aberta em “Meu plano → Abrir embalagem” para acompanhar estoque.</p>}
      </Card>
      <Card>
        <CardTitle>Precauções</CardTitle>
        <ul className="list-disc space-y-1 pl-5 text-sm text-text-2">
          <li>Doença renal, uso de medicamentos nefrotóxicos ou restrição médica: use apenas com orientação profissional.</li>
          <li>A creatina pode elevar a creatinina sérica sem indicar dano renal — informe o uso ao fazer exames.</li>
          <li>Ganho inicial de ~0,5–2 kg pode ser água intramuscular; o motor adaptativo considera essa flutuação.</li>
          <li>Hidrate-se normalmente; não é necessário excesso de água.</li>
        </ul>
        <div className="mt-3"><ProvenanceBadge kind="estimated" /> <span className="text-xs text-text-3">Valores de estoque e custo calculados pelos seus registros.</span></div>
      </Card>
    </Page>
  );
}
