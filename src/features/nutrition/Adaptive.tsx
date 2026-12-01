import { useMemo, useState } from 'react';
import { Check, History, Sparkles, X, Calculator, Scale as ScaleIcon, Target } from 'lucide-react';
import { useCtx, actions } from '@/state/actions';
import { adjustment, currentWeight } from '@/domain/insights';
import { estimate, buildPlan, goalEta, bmiCategory, ACTIVITY_FACTORS, KCAL_PER_KG_GAIN } from '@/domain/metabolic';
import { checkMacroConsistency } from '@/domain/nutrition';
import { dailyWeights, rollingAverage } from '@/domain/adaptive';
import type { NutritionPlanVersion } from '@/domain/schemas';
import { fmtDay } from '@/domain/time';
import { Badge, Button, Card, CardTitle, Disclosure, Field, Note, NumberInput, Page, ProvenanceBadge, Sheet, Stat, fmt, toast } from '@/ui/kit';
import { TimeChart, ChartEmpty } from '@/ui/charts';

const SOURCE: Record<NutritionPlanVersion['source'], string> = { initial: 'Inicial', adaptive: 'Adaptativo', manual: 'Manual', goal_review: 'Revisão de objetivo' };
const STATUS: Record<NutritionPlanVersion['status'], { label: string; tone: 'good' | 'neutral' | 'warn' | 'crit' }> = {
  active: { label: 'Ativo', tone: 'good' },
  superseded: { label: 'Substituído', tone: 'neutral' },
  proposed: { label: 'Proposto', tone: 'warn' },
  rejected: { label: 'Rejeitado', tone: 'crit' },
};

export default function Adaptive() {
  const c = useCtx();
  const plan = c.plan;
  const w = currentWeight(c);
  const est = estimate(c.profile, w.kg);
  const adj = useMemo(() => adjustment(c), [c]);
  const [sim, setSim] = useState(false);
  const proposal = c.s.nutritionPlans.find((p) => p.status === 'proposed');
  const roll = rollingAverage(dailyWeights(c.s.measurements));
  const eta = adj.trend && adj.avg7 ? goalEta(adj.avg7, c.profile.goalWeightKg, adj.trend.kgPerWeek, c.today) : null;
  const history = [...c.s.nutritionPlans].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const implied = plan ? plan.kcal - est.tdee : 0;

  return (
    <Page title="Nutrição Adaptativa" subtitle="Metas que acompanham sua evolução — sempre com sua aprovação" back="/nutricao" actions={<Button icon={Calculator} onClick={() => setSim(true)}>Simular</Button>}>
      {proposal && <ProposalCard proposal={proposal} current={plan} />}

      <Card tone={adj.status === 'below_range' || adj.status === 'above_range' ? 'warn' : 'default'}>
        <CardTitle icon={Sparkles} color="var(--accent-ink)" action={<Badge>Confiança {adj.confidence}</Badge>}>{adj.title}</CardTitle>
        <p className="text-sm text-text-2">{adj.explanation}</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-text-2">{adj.evidence.map((e) => <li key={e}>{e}</li>)}</ul>
        {adj.proposal && !proposal && (
          <Button className="mt-4" variant="primary" onClick={async () => { await actions.proposePlan(adj.proposal!); toast('Proposta criada — revise abaixo'); }}>
            Ver proposta de ajuste
          </Button>
        )}
        <Disclosure summary="Limitações">
          <ul className="list-disc space-y-1 pl-4">{adj.limitations.map((l) => <li key={l}>{l}</li>)}</ul>
        </Disclosure>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardTitle icon={ScaleIcon} color="var(--protein)">Estimativas metabólicas</CardTitle>
          <div className="grid grid-cols-2 gap-4">
            <Stat label="Peso de referência" value={fmt(w.kg, 2)} unit="kg" prov="measured" sub={w.source === 'avg7' ? 'Média de 7 dias' : w.source === 'latest' ? `Pesagem de ${fmtDay(w.date!)}` : 'Linha de base'} />
            <Stat label="IMC" value={fmt(est.bmi, 1)} prov="estimated" sub={bmiCategory(est.bmi)} />
            <Stat label="Gasto em repouso (TMB)" value={fmt(est.bmr)} unit="kcal" prov="estimated" sub="Mifflin-St Jeor" />
            <Stat label="Gasto total (GET)" value={fmt(est.tdee)} unit="kcal" prov="estimated" sub={`${fmt(est.tdeeRange[0])}–${fmt(est.tdeeRange[1])} (±10%) · fator ${est.activityFactor}`} />
            <Stat label="Faixa de proteína" value={`${fmt(est.proteinRangeG[0])}–${fmt(est.proteinRangeG[1])}`} unit="g" prov="estimated" sub="1,6–2,2 g/kg" />
            <Stat label="Ganho semanal escolhido" value={`${fmt(est.weeklyGainRangeKg[0] * 1000)}–${fmt(est.weeklyGainRangeKg[1] * 1000)}`} unit="g" sub={`${c.profile.goalRateMinPct}–${c.profile.goalRateMaxPct}% do peso/semana`} />
          </div>
          {plan && (
            <Note>
              Pela estimativa ({ACTIVITY_FACTORS[c.profile.activityLevel].label.toLowerCase()}, fator {est.activityFactor}), a meta atual de {fmt(plan.kcal)} kcal fica {implied >= 0 ? `~${fmt(implied)} kcal acima` : `~${fmt(-implied)} kcal abaixo`} do gasto total estimado. Para o ganho escolhido seria necessário um superávit de ~{fmt(est.surplusRangeKcal[0])}–{fmt(est.surplusRangeKcal[1])} kcal/dia (supondo {KCAL_PER_KG_GAIN.toLocaleString('pt-BR')} kcal/kg). Como a equação pode errar 10% ou mais, a tendência real de peso das próximas semanas decide os ajustes.
            </Note>
          )}
        </Card>
        <Card>
          <CardTitle icon={Target} color="var(--accent-ink)">Plano ativo</CardTitle>
          {plan ? <PlanSummary p={plan} /> : <p className="text-sm text-text-2">Nenhum plano ativo.</p>}
          <div className="mt-4 rounded-xl bg-surface-2 p-3 text-sm">
            <p className="text-text-2">Meta de peso: <b className="text-text">{fmt(c.profile.goalWeightKg, 1)} kg</b></p>
            <p className="mt-1 text-text-2">Previsão: {eta ? <b className="text-text">~{fmt(eta.weeks, 0)} semanas ({fmtDay(eta.date, { year: true })})</b> : 'dados insuficientes ou tendência sem ganho'}</p>
            <p className="mt-1 text-xs text-text-3">Calculada apenas a partir da tendência observada. Alcançar a meta dispara uma revisão de objetivo, nunca um ganho indefinido.</p>
          </div>
        </Card>
      </div>

      <Card>
        <CardTitle hint="Pesagens diárias e média móvel de 7 dias">Tendência de peso</CardTitle>
        {roll.length >= 2 ? (
          <TimeChart
            title="Peso corporal"
            description="Pesagens registradas e média móvel de 7 dias"
            data={roll.map((r) => ({ date: r.date, kg: r.kg, avg7: r.avg7 }))}
            x="date"
            series={[{ key: 'kg', label: 'Pesagem', color: 'var(--text-3)', dot: true }, { key: 'avg7', label: 'Média 7 dias', color: 'var(--protein)' }]}
            unit="kg"
            fmtX={(v) => fmtDay(String(v))}
            refLines={[{ y: c.profile.goalWeightKg, label: `Meta ${c.profile.goalWeightKg} kg`, color: 'var(--accent-ink)' }]}
          />
        ) : (
          <ChartEmpty>Registre pelo menos duas pesagens em Evolução Corporal.</ChartEmpty>
        )}
      </Card>

      <Card>
        <CardTitle icon={History} hint="Histórico completo de planos — nada é apagado">Versões do plano</CardTitle>
        <ol className="space-y-2">
          {history.map((p) => {
            const prev = c.s.nutritionPlans.find((x) => x.id === p.previousId);
            return (
              <li key={p.id} className="rounded-xl border border-line p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</Badge>
                  <Badge>{SOURCE[p.source]}</Badge>
                  <span className="text-xs text-text-3">{fmtDay(p.createdAt.slice(0, 10), { year: true })}{p.decidedAt ? ` · decidido ${fmtDay(p.decidedAt.slice(0, 10))}` : ''}</span>
                </div>
                <p className="tabular mt-1.5 text-sm">{fmt(p.kcal)} kcal · {p.proteinG} g P · {p.carbsG} g C · {p.fatG} g G{prev ? <span className="text-text-2"> ({p.kcal - prev.kcal >= 0 ? '+' : ''}{p.kcal - prev.kcal} kcal)</span> : null}</p>
                <p className="mt-1 text-xs text-text-2">{p.reason}</p>
              </li>
            );
          })}
        </ol>
      </Card>
      <SimulateSheet open={sim} onClose={() => setSim(false)} />
    </Page>
  );
}

function PlanSummary({ p }: { p: NutritionPlanVersion }) {
  const chk = checkMacroConsistency(p.kcal, p.proteinG, p.carbsG, p.fatG);
  return (
    <div>
      <p className="tabular text-3xl font-semibold tracking-[-0.02em]">{fmt(p.kcal)} <span className="text-base font-normal text-text-2">kcal</span></p>
      <div className="tabular mt-3 grid grid-cols-4 gap-2 text-center text-sm">
        <div className="rounded-xl bg-surface-2 p-2"><p className="font-semibold text-protein">{p.proteinG} g</p><p className="text-[11px] text-text-2">Proteína</p></div>
        <div className="rounded-xl bg-surface-2 p-2"><p className="font-semibold text-carbs">{p.carbsG} g</p><p className="text-[11px] text-text-2">Carbo</p></div>
        <div className="rounded-xl bg-surface-2 p-2"><p className="font-semibold text-fat">{p.fatG} g</p><p className="text-[11px] text-text-2">Gordura</p></div>
        <div className="rounded-xl bg-surface-2 p-2"><p className="font-semibold">{p.fiberMinG}–{p.fiberMaxG}</p><p className="text-[11px] text-text-2">Fibra (g)</p></div>
      </div>
      <p className="mt-2 text-xs text-text-3">{p.proteinG}×4 + {p.carbsG}×4 + {p.fatG}×9 = {fmt(chk.kcalFromMacros)} kcal {chk.consistent ? '✓ consistente' : `(diferença ${chk.difference})`}</p>
    </div>
  );
}

function ProposalCard({ proposal, current }: { proposal: NutritionPlanVersion; current?: NutritionPlanVersion }) {
  const d = (a: number, b?: number) => (b == null ? '' : `${a - b >= 0 ? '+' : ''}${a - b}`);
  return (
    <Card tone="accent">
      <CardTitle icon={Sparkles} color="var(--accent-ink)" hint={`Criada em ${fmtDay(proposal.createdAt.slice(0, 10), { year: true })} · ${SOURCE[proposal.source]}`}>Proposta aguardando sua decisão</CardTitle>
      <p className="text-sm text-text-2">{proposal.reason}</p>
      <div className="tabular mt-3 overflow-hidden rounded-xl border border-line text-sm">
        <table className="w-full">
          <thead className="bg-surface-2 text-xs text-text-2"><tr><th className="px-3 py-2 text-left font-medium">Meta</th><th className="px-3 py-2 text-right font-medium">Atual</th><th className="px-3 py-2 text-right font-medium">Proposta</th><th className="px-3 py-2 text-right font-medium">Diferença</th></tr></thead>
          <tbody>
            {([['Energia (kcal)', 'kcal'], ['Proteína (g)', 'proteinG'], ['Carboidratos (g)', 'carbsG'], ['Gorduras (g)', 'fatG']] as const).map(([l, k]) => (
              <tr key={k} className="border-t border-line"><td className="px-3 py-2">{l}</td><td className="px-3 py-2 text-right">{current?.[k] ?? '—'}</td><td className="px-3 py-2 text-right font-semibold">{proposal[k]}</td><td className="px-3 py-2 text-right">{d(proposal[k], current?.[k])}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      {proposal.evidence.length > 0 && <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-text-2">{proposal.evidence.map((e) => <li key={e}>{e}</li>)}</ul>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="primary" icon={Check} onClick={async () => { await actions.approvePlan(proposal.id); toast('Plano aprovado e ativo a partir de hoje'); }}>Aprovar</Button>
        <Button icon={X} onClick={async () => { await actions.rejectPlan(proposal.id); toast('Proposta rejeitada — plano atual mantido', 'info'); }}>Rejeitar</Button>
      </div>
      <p className="mt-2 text-xs text-text-3">Para ajustar os números antes de aprovar, use “Simular”.</p>
    </Card>
  );
}

function SimulateSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const c = useCtx();
  const plan = c.plan;
  const w = currentWeight(c).kg;
  const [kcal, setKcal] = useState<number | ''>(plan?.kcal ?? 2450);
  const [pgkg, setPgkg] = useState<number | ''>(plan ? Math.round((plan.proteinG / w) * 100) / 100 : 1.9);
  const [fat, setFat] = useState<number | ''>(plan?.fatG ?? 70);
  const [reason, setReason] = useState('');
  const valid = typeof kcal === 'number' && typeof pgkg === 'number' && typeof fat === 'number';
  const sim = valid ? buildPlan(kcal as number, (pgkg as number) * w, fat as number) : null;
  const pOut = typeof pgkg === 'number' && (pgkg < 1.6 || pgkg > 2.2);
  const fatLow = typeof fat === 'number' && sim && (fat * 9) / sim.kcal < 0.2;
  return (
    <Sheet open={open} onClose={onClose} title="Simular / ajustar plano">
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <Field label="Energia"><NumberInput value={kcal} onChange={setKcal} unit="kcal" /></Field>
          <Field label="Proteína"><NumberInput value={pgkg} onChange={setPgkg} unit="g/kg" /></Field>
          <Field label="Gordura"><NumberInput value={fat} onChange={setFat} unit="g" /></Field>
        </div>
        {sim && (
          <div className="rounded-xl bg-surface-2 p-3">
            <p className="text-xs text-text-2">Resultado (carboidratos = energia restante)</p>
            <p className="tabular mt-1 text-lg font-semibold">{fmt(sim.kcal)} kcal · {sim.proteinG} P · {sim.carbsG} C · {sim.fatG} G</p>
            <p className="text-xs text-text-3">Proteína com base no peso de referência de {fmt(w, 1)} kg. Energia recalculada pelos macros arredondados para manter consistência exata.</p>
          </div>
        )}
        {pOut && <Note tone="warn">Proteína fora da faixa de 1,6–2,2 g/kg usada como referência para hipertrofia.</Note>}
        {fatLow && <Note tone="warn">Gordura abaixo de ~20% da energia: considere manter uma ingestão adequada de gorduras.</Note>}
        <Field label="Motivo (opcional)"><input className="h-11 w-full rounded-xl border border-line bg-bg-2 px-3" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: ajuste manual após revisão" /></Field>
        <Button variant="primary" full disabled={!sim} onClick={async () => {
          if (!sim || !plan) return;
          const v = await actions.proposePlan({ source: 'manual', ...sim, fiberMinG: plan.fiberMinG, fiberMaxG: plan.fiberMaxG, reason: reason || 'Ajuste manual simulado pelo usuário.', evidence: [`Proteína ${pgkg} g/kg × ${fmt(w, 1)} kg`], basis: { weightKg: w }, previousId: plan.id });
          await actions.approvePlan(v.id);
          toast('Novo plano aprovado');
          onClose();
        }}>Aprovar como novo plano</Button>
        <p className="text-xs text-text-3">O plano anterior é preservado no histórico.</p>
        <ProvenanceBadge kind="estimated" />
      </div>
    </Sheet>
  );
}
