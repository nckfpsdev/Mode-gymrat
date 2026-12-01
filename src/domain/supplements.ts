import type { FoodLog, NutritionPlanVersion, SupplementIntake, SupplementInventory, SupplementLabel, SupplementPlan, SupplementProduct, UserProfile } from './schemas';
import { INGREDIENTS, INGREDIENT_INDEX, type Ingredient } from '@/data/ingredients';
import { NUTRIENT_INDEX } from './nutrients';
import { aggregate, logsToItems } from './nutrition';
import { addDays, daysBetween, lastNDays } from './time';

// ───────────────────────────── Creatine ─────────────────────────────

export const CREATINE_REF_G_PER_KG = 0.05;

export interface CreatineReference {
  mathematicalRefG: number;
  maintenanceRange: [number, number];
  approvedG: number;
  productServingG?: number;
  note: string;
}

/**
 * Educational reference only. 0.05 g/kg is NOT a superior or required formula,
 * and weight changes never change the approved dose automatically.
 */
export function creatineReference(weightKg: number, approvedG: number, productServingG?: number): CreatineReference {
  return {
    mathematicalRefG: weightKg * CREATINE_REF_G_PER_KG,
    maintenanceRange: [3, 5],
    approvedG,
    productServingG,
    note: 'Referência matemática educativa (peso × 0,05 g/kg). A dose aprovada só muda por decisão sua.',
  };
}

export function packageDurationDays(packageAmount: number, dailyAmount: number): number {
  return dailyAmount > 0 ? packageAmount / dailyAmount : Infinity;
}

export function monthlyConsumption(dailyAmount: number, days = 30): number {
  return dailyAmount * days;
}

export function monthlyCost(priceBRL: number, packageAmount: number, dailyAmount: number, days = 30): number {
  return (priceBRL / packageAmount) * dailyAmount * days;
}

/** Cost per gram of the ACTIVE ingredient (e.g. creatine), not per scoop. */
export function costPerActiveGram(priceBRL: number, packageAmount: number, activePerServing: number, servingSize: number): number {
  const activeFraction = activePerServing / servingSize;
  return priceBRL / (packageAmount * activeFraction);
}

export interface InventoryStatus {
  consumed: number;
  remaining: number;
  daysLeft: number;
  servingsLeft: number;
  reorder: boolean;
}

export function inventoryStatus(inv: SupplementInventory, intakes: SupplementIntake[], plan: SupplementPlan): InventoryStatus {
  const consumed = intakes.filter((i) => i.planId === plan.id && i.date >= inv.openedOn).reduce((a, i) => a + i.dose, 0);
  const remaining = Math.max(0, inv.packageAmount - consumed);
  const daily = plan.dose * plan.servingsPerDay;
  const daysLeft = daily > 0 ? remaining / daily : Infinity;
  return { consumed, remaining, daysLeft, servingsLeft: plan.dose > 0 ? Math.floor(remaining / plan.dose) : 0, reorder: daysLeft <= 10 };
}

export function intakeId(planId: string, date: string, slot: number): string {
  return `${planId}:${date}:${slot}`;
}

export interface Adherence {
  days: number;
  taken: number;
  ratio: number;
  streak: number;
}

export function adherence(plan: SupplementPlan, intakes: SupplementIntake[], today: string, days = 30): Adherence {
  const start = plan.startedOn > addDays(today, -(days - 1)) ? plan.startedOn : addDays(today, -(days - 1));
  const window = lastNDays(today, daysBetween(start, today) + 1);
  const takenDays = new Set(intakes.filter((i) => i.planId === plan.id).map((i) => i.date));
  const taken = window.filter((d) => takenDays.has(d)).length;
  let streak = 0;
  for (let d = takenDays.has(today) ? today : addDays(today, -1); takenDays.has(d); d = addDays(d, -1)) streak++;
  return { days: window.length, taken, ratio: window.length ? taken / window.length : 0, streak };
}

/** Nutrients contributed by one intake, from the product label (amount per serving × servings). */
export function intakeNutrients(label: SupplementLabel | undefined, dose: number, doseUnit: string, ingredientId: string): Record<string, number> {
  const out: Record<string, number> = {};
  if (label && label.servingSize > 0) {
    const servings = doseUnit === label.servingUnit ? dose / label.servingSize : dose;
    for (const l of label.lines) {
      const info = NUTRIENT_INDEX[l.key];
      if (!info) continue;
      out[l.key] = (out[l.key] ?? 0) + convertUnit(l.amount, l.unit, info.unit) * servings;
    }
    return out;
  }
  // Plain ingredient plan without a product (e.g. creatine 3 g): record the active amount.
  const ing = INGREDIENT_INDEX[ingredientId];
  if (ing?.nutrientKey) {
    const info = NUTRIENT_INDEX[ing.nutrientKey];
    if (info) out[ing.nutrientKey] = convertUnit(dose, doseUnit, info.unit);
  }
  return out;
}

export function convertUnit(v: number, from: string, to: string): number {
  const f: Record<string, number> = { g: 1e6, mg: 1e3, mcg: 1, µg: 1 };
  if (from === to || !(from in f) || !(to in f)) return v;
  return (v * f[from]) / f[to];
}

// ───────────────────────────── Product metrics ─────────────────────────────

export interface ProductMetrics {
  costPerServing?: number;
  proteinPct?: number;
  costPerProteinG?: number;
  costPerActiveG?: number;
  epaDhaPerServingMg?: number;
  packageDays?: number;
  monthlyCost?: number;
}

export function productMetrics(p: SupplementProduct, dailyServings = 1): ProductMetrics {
  const m: ProductMetrics = {};
  const label = p.label;
  if (p.priceBRL && p.servings) m.costPerServing = p.priceBRL / p.servings;
  if (label && label.servingSize > 0) {
    const protein = label.lines.find((l) => l.key === 'protein_g');
    if (protein && label.servingUnit === 'g') {
      m.proteinPct = (protein.amount / label.servingSize) * 100;
      if (p.priceBRL && p.packageSize) m.costPerProteinG = p.priceBRL / (p.packageSize * (protein.amount / label.servingSize));
    }
    const ing = INGREDIENT_INDEX[p.ingredientId];
    const active = ing?.nutrientKey ? label.lines.find((l) => l.key === ing.nutrientKey) : undefined;
    if (active && p.priceBRL && p.packageSize && label.servingUnit === 'g' && ing?.nutrientKey === 'creatine_g') {
      m.costPerActiveG = costPerActiveGram(p.priceBRL, p.packageSize, convertUnit(active.amount, active.unit, 'g'), label.servingSize);
    }
    const epa = label.lines.find((l) => l.key === 'epa_dha_mg');
    if (epa) m.epaDhaPerServingMg = convertUnit(epa.amount, epa.unit, 'mg');
  }
  if (p.servings) m.packageDays = p.servings / dailyServings;
  if (p.priceBRL && p.servings) m.monthlyCost = (p.priceBRL / p.servings) * dailyServings * 30;
  return m;
}

// ───────────────────────────── Recommendation engine ─────────────────────────────

export type RecState = 'relevant' | 'conditional' | 'professional' | 'unnecessary' | 'insufficient_data' | 'excess_risk';

export const REC_STATE_LABEL: Record<RecState, string> = {
  relevant: 'Relevante para meu objetivo',
  conditional: 'Pode ser útil conforme necessidade',
  professional: 'Avaliação profissional recomendada',
  unnecessary: 'Desnecessário no momento',
  insufficient_data: 'Dados insuficientes',
  excess_risk: 'Atenção a possíveis excessos',
};

export interface SupplementRecommendation {
  ingredient: Ingredient;
  state: RecState;
  headline: string;
  why: string[];
  foodFirst: string[];
  whenUnnecessary: string;
  confidence: 'baixa' | 'moderada' | 'alta';
  data: string[];
}

export interface EngineInput {
  profile: UserProfile;
  plan?: NutritionPlanVersion;
  foodLogs: FoodLog[];
  intakes: SupplementIntake[];
  plans: SupplementPlan[];
  products: SupplementProduct[];
  today: string;
  weightKg: number;
}

interface DietWindow {
  days: number;
  avg: Record<string, number>;
  completeness: Record<string, number>;
  fishMeals: number;
}

/** Averages over logged days of the last 7 days (days without logs are excluded, never counted as zero). */
export function dietWindow(foodLogs: FoodLog[], today: string, days = 7): DietWindow {
  const window = lastNDays(addDays(today, -1), days); // completed days only
  const sums: Record<string, number> = {};
  const comp: Record<string, number[]> = {};
  let logged = 0;
  for (const d of window) {
    const ls = foodLogs.filter((l) => l.date === d);
    if (!ls.length) continue;
    logged++;
    const a = aggregate(logsToItems(ls));
    for (const [k, v] of Object.entries(a.values)) sums[k] = (sums[k] ?? 0) + v;
    for (const [k, c] of Object.entries(a.completeness)) (comp[k] ??= []).push(c);
  }
  const avg: Record<string, number> = {};
  for (const [k, v] of Object.entries(sums)) avg[k] = logged ? v / logged : 0;
  const completeness: Record<string, number> = {};
  for (const [k, cs] of Object.entries(comp)) completeness[k] = cs.reduce((a, b) => a + b, 0) / cs.length;
  const fishMeals = foodLogs.filter((l) => l.date >= addDays(today, -14) && /pescados/i.test(l.snapshot.category ?? '')).length;
  return { days: logged, avg, completeness, fishMeals };
}

const n0 = (v: number) => Math.round(v).toLocaleString('pt-BR');

export function hasKidneyCondition(p: UserProfile): boolean {
  return /rim|renal|kidney|nefro/i.test(`${p.conditions} ${p.professionalRestrictions}`);
}

export function recommend(input: EngineInput): SupplementRecommendation[] {
  const diet = dietWindow(input.foodLogs, input.today);
  const plan = input.plan;
  const combined = combinedIntake(input);
  const out: SupplementRecommendation[] = [];
  const enough = diet.days >= 3;
  const dataLine = enough ? `Média de ${diet.days} dia(s) registrados nos últimos 7.` : `Apenas ${diet.days} dia(s) com registro nos últimos 7 (mínimo 3).`;

  for (const ing of INGREDIENTS) {
    if (ing.category === 'sleep') continue; // educational library only — never recommended
    const r: SupplementRecommendation = { ingredient: ing, state: 'unnecessary', headline: '', why: [], foodFirst: [], whenUnnecessary: '', confidence: 'moderada', data: [dataLine] };
    switch (ing.id) {
      case 'creatine': {
        if (hasKidneyCondition(input.profile)) {
          r.state = 'professional';
          r.headline = 'Condição renal informada: converse com um profissional antes de usar.';
        } else {
          r.state = 'relevant';
          r.headline = 'Evidência forte para força e massa magra com treino de força — alinhado ao seu objetivo de hipertrofia.';
        }
        r.why = ['Objetivo principal: hipertrofia', `Treino de força ${input.profile.trainingDaysPerWeek}×/semana`, 'Dose de manutenção estudada: 3–5 g/dia; não requer ciclagem nem saturação'];
        r.foodFirst = ['Carnes e peixes contêm creatina, mas em quantidades pequenas (~1–2 g/500 g de carne crua) — difícil atingir 3–5 g/dia só com alimentos.'];
        r.whenUnnecessary = 'Se você tiver restrição médica, não treinar com regularidade ou preferir não usar suplementos — o treino e a alimentação continuam sendo o principal.';
        r.confidence = 'alta';
        r.data = [`Peso atual: ${input.weightKg.toFixed(1)} kg`];
        break;
      }
      case 'whey_concentrate':
      case 'whey_isolate':
      case 'casein':
      case 'plant_protein': {
        if (!plan) break;
        const p = diet.avg.protein_g;
        if (!enough || p == null) {
          r.state = 'insufficient_data';
          r.headline = 'Registre a alimentação por pelo menos 3 dias para avaliar sua ingestão de proteína.';
          break;
        }
        const gap = plan.proteinG - p;
        r.data.push(`Proteína média: ${n0(p)} g/dia · meta: ${plan.proteinG} g (${(plan.proteinG / input.weightKg).toFixed(2)} g/kg)`);
        if (gap <= plan.proteinG * 0.05) {
          r.state = 'unnecessary';
          r.headline = `Sua alimentação já atinge a meta de proteína (média de ${n0(p)} g).`;
        } else {
          r.state = 'conditional';
          r.headline = `Faltam em média ~${n0(gap)} g de proteína por dia. Priorize alimentos; ${ing.name.toLowerCase()} é uma alternativa prática.`;
          r.foodFirst = proteinFoodSuggestions(gap);
        }
        if (ing.id === 'casein') r.why.push('Consumo noturno de caseína não é obrigatório.');
        if (/leite|lact/i.test(input.profile.allergies) && ing.id !== 'plant_protein') {
          r.state = 'professional';
          r.headline = 'Você informou alergia/intolerância relacionada ao leite — prefira proteína vegetal ou converse com um profissional.';
        }
        r.whenUnnecessary = 'Quando a média de proteína dos alimentos já atinge a meta, um suplemento proteico não acrescenta ganho muscular.';
        break;
      }
      case 'mass_gainer':
      case 'carb_supplement': {
        if (!plan) break;
        const e = diet.avg.energy_kcal;
        if (!enough || e == null) {
          r.state = 'insufficient_data';
          r.headline = 'Registre a alimentação por pelo menos 3 dias para avaliar sua ingestão de energia.';
          break;
        }
        r.data.push(`Energia média: ${n0(e)} kcal/dia · meta: ${n0(plan.kcal)} kcal`);
        if (e >= plan.kcal * 0.9) {
          r.state = 'unnecessary';
          r.headline = 'Sua ingestão de energia está próxima da meta.';
        } else {
          r.state = 'conditional';
          r.headline = `Energia média ~${n0(plan.kcal - e)} kcal abaixo da meta. Antes de um ${ing.id === 'mass_gainer' ? 'hipercalórico' : 'carboidrato em pó'}, tente alternativas caseiras.`;
          r.foodFirst = ['Vitamina: 300 ml de leite + 1 banana + 40 g de aveia + 1 colher de pasta de amendoim', 'Aumentar porções de arroz, feijão, macarrão ou batata', 'Lanches com pão, queijo, ovos e frutas'];
        }
        r.whenUnnecessary = 'Se você atinge a meta de energia com comida, não há vantagem.';
        break;
      }
      case 'fiber_supplement': {
        if (!plan) break;
        const f = diet.avg.fiber_g;
        const c = diet.completeness.fiber_g ?? 0;
        if (!enough || f == null || c < 0.8) {
          r.state = 'insufficient_data';
          r.headline = 'Dados de fibra insuficientes ou incompletos.';
          break;
        }
        r.data.push(`Fibras: ${n0(f)} g/dia · meta: ${plan.fiberMinG}–${plan.fiberMaxG} g`);
        if (f >= plan.fiberMinG * 0.9) {
          r.state = 'unnecessary';
          r.headline = 'Fibras alimentares adequadas.';
        } else {
          r.state = 'conditional';
          r.headline = 'Fibras abaixo da meta. Prefira feijão, aveia, frutas, verduras e integrais antes de suplementar.';
          r.foodFirst = ['Feijão em duas refeições', 'Aveia no café da manhã', 'Frutas com casca e verduras no almoço e jantar'];
        }
        break;
      }
      case 'magnesium':
      case 'zinc':
      case 'calcium':
      case 'vitamin_c': {
        const key = ing.nutrientKey!;
        const info = NUTRIENT_INDEX[key];
        const v = diet.avg[key];
        const c = diet.completeness[key] ?? 0;
        r.foodFirst = (info.sources ?? []).slice(0, 4);
        r.whenUnnecessary = 'Quando a ingestão alimentar média atinge a referência.';
        if (!enough || v == null || c < 0.8) {
          r.state = 'insufficient_data';
          r.headline = `Registros insuficientes ou incompletos para ${info.label.toLowerCase()} (${Math.round(c * 100)}% dos dados disponíveis).`;
          break;
        }
        const pct = v / info.ref!.value;
        r.data.push(`${info.label}: ${n0(v)} ${info.unit}/dia (${Math.round(pct * 100)}% da referência ${info.ref!.type})`);
        if (pct >= 1) {
          r.state = 'unnecessary';
          r.headline = `Ingestão alimentar de ${info.label.toLowerCase()} atinge a referência.`;
        } else if (pct >= 0.7) {
          r.state = 'unnecessary';
          r.headline = `${info.label}: ${Math.round(pct * 100)}% da referência — ajustes alimentares devem bastar.`;
        } else {
          r.state = 'conditional';
          r.headline = `${info.label} registrado abaixo de 70% da referência de forma recorrente. Comece pelos alimentos; suplementar só se não for possível — isto não é diagnóstico de deficiência.`;
        }
        break;
      }
      case 'vitamin_d3':
        r.state = 'professional';
        r.headline = 'O status de vitamina D só pode ser avaliado por exame de sangue (25(OH)D). Converse com um profissional antes de suplementar.';
        r.foodFirst = ['Exposição solar moderada da pele (sem olhar para o sol)', 'Peixes gordurosos (sardinha, salmão)', 'Gema de ovo'];
        r.whenUnnecessary = 'Sem deficiência confirmada, diretrizes recentes não recomendam doses acima da ingestão de referência para adultos saudáveis.';
        break;
      case 'iron':
        r.state = 'professional';
        r.headline = 'Ferro só deve ser suplementado com deficiência confirmada por exame. Homens adultos raramente precisam.';
        r.foodFirst = ['Carne vermelha magra', 'Feijão e lentilha com fonte de vitamina C na mesma refeição'];
        r.whenUnnecessary = 'Sem exame mostrando deficiência — o excesso de ferro é prejudicial.';
        break;
      case 'vitamin_b12':
        r.state = /vegan|vegetarian/i.test(`${input.profile.conditions} ${input.profile.professionalRestrictions}`) ? 'conditional' : 'unnecessary';
        r.headline = r.state === 'conditional' ? 'Dietas sem produtos animais precisam de fonte de B12 (fortificados ou suplemento).' : 'Com consumo regular de carnes, ovos ou laticínios, B12 costuma ser suficiente. A TACO não contém B12, então o app não estima sua ingestão.';
        r.foodFirst = ['Carnes', 'Ovos', 'Leite e derivados', 'Peixes'];
        r.whenUnnecessary = 'Quando há consumo regular de alimentos de origem animal.';
        break;
      case 'multivitamin': {
        const low = ['magnesium_mg', 'zinc_mg', 'calcium_mg', 'vitamin_c_mg', 'potassium_mg', 'iron_mg', 'thiamin_mg', 'riboflavin_mg', 'vitamin_b6_mg'].filter((k) => {
          const v = diet.avg[k];
          return enough && v != null && (diet.completeness[k] ?? 0) >= 0.8 && v / NUTRIENT_INDEX[k].ref!.value < 0.7;
        });
        if (!enough) {
          r.state = 'insufficient_data';
          r.headline = 'Registre a alimentação por mais dias.';
        } else if (low.length >= 3) {
          r.state = 'conditional';
          r.headline = `${low.length} micronutrientes registrados abaixo de 70% da referência. Diversificar a dieta é a primeira medida; um multivitamínico pode ser considerado.`;
          r.data.push(`Abaixo de 70%: ${low.map((k) => NUTRIENT_INDEX[k].label).join(', ')}`);
        } else {
          r.state = 'unnecessary';
          r.headline = 'Sem lacunas múltiplas registradas que justifiquem um multivitamínico.';
        }
        r.whenUnnecessary = 'Com dieta variada, multivitamínicos não melhoram desempenho nem hipertrofia.';
        break;
      }
      case 'omega3':
        r.state = diet.fishMeals >= 4 ? 'unnecessary' : 'conditional';
        r.headline = diet.fishMeals >= 4 ? 'Você registrou peixes com frequência nas últimas 2 semanas.' : 'Poucas refeições com peixe registradas. Tente peixes (sardinha é acessível) 2×/semana; ômega-3 é uma alternativa com evidência limitada para hipertrofia.';
        r.data = [`Refeições com pescados nos últimos 14 dias: ${diet.fishMeals}`];
        r.foodFirst = ['Sardinha', 'Atum', 'Salmão', 'Tilápia (menor teor)'];
        r.whenUnnecessary = 'Se você consome peixes gordurosos ~2×/semana.';
        break;
      case 'electrolytes':
        r.state = 'unnecessary';
        r.headline = 'Para musculação de ~1 h, água e refeições normais costumam bastar. Útil apenas em treinos longos com muito suor.';
        r.foodFirst = ['Água', 'Refeições com sal moderado', 'Frutas (banana, laranja)', 'Água de coco'];
        break;
      case 'caffeine':
        r.state = 'unnecessary';
        r.headline = 'Baixa prioridade para você: sono e recuperação são prioridades, e estimulantes podem piorá-los.';
        r.why = [ing.whyNotRoutine!];
        break;
      default:
        r.state = 'unnecessary';
        r.headline = ing.whyNotRoutine ?? 'Baixa prioridade para o seu objetivo atual.';
    }
    // Safety overlay: combined intake above UL
    const exc = ing.nutrientKey ? combined.excesses.find((e) => e.key === ing.nutrientKey) : undefined;
    if (exc) {
      r.state = 'excess_risk';
      r.headline = exc.message;
    }
    if (!r.headline) continue;
    out.push(r);
  }
  const order: RecState[] = ['excess_risk', 'relevant', 'conditional', 'professional', 'insufficient_data', 'unnecessary'];
  return out.sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state));
}

function proteinFoodSuggestions(gap: number): string[] {
  const s = [
    `${Math.ceil(gap / 6.5)} ovo(s) cozido(s) (~6,5 g de proteína cada, TACO: 13,3 g/100 g)`,
    `${Math.round((gap / 32) * 100)} g de peito de frango grelhado (TACO: 32 g/100 g)`,
    `${Math.round((gap / 4.8) * 100)} g de feijão carioca cozido (TACO: 4,8 g/100 g) — também traz fibras`,
  ];
  return gap <= 30 ? s : s.slice(0, 2);
}

// ───────────────────────────── Combined intake & safety ─────────────────────────────

export interface CombinedIntake {
  fromSupplementsDaily: Record<string, number>;
  excesses: { key: string; message: string }[];
  duplicates: string[];
  stimulantPlans: SupplementPlan[];
}

/**
 * Projects active plans' daily nutrients and compares with ULs respecting scope:
 * supplemental-only ULs (Mg, niacin, folic acid, vitamin E) compare supplements only;
 * total ULs add the food 7-day average. Does not claim to detect drug interactions.
 */
export function combinedIntake(input: Pick<EngineInput, 'plans' | 'products' | 'foodLogs' | 'today'>): CombinedIntake {
  const active = input.plans.filter((p) => p.active);
  const daily: Record<string, number> = {};
  for (const p of active) {
    const prod = input.products.find((x) => x.id === p.productId);
    const n = intakeNutrients(prod?.label, p.dose, p.doseUnit, p.ingredientId);
    for (const [k, v] of Object.entries(n)) daily[k] = (daily[k] ?? 0) + v * p.servingsPerDay;
  }
  const diet = dietWindow(input.foodLogs, input.today);
  const excesses: { key: string; message: string }[] = [];
  for (const [k, v] of Object.entries(daily)) {
    const info = NUTRIENT_INDEX[k];
    if (!info?.ul) continue;
    const total = info.ul.scope === 'supplemental' ? v : v + (diet.avg[k] ?? 0);
    if (total > info.ul.value) {
      excesses.push({
        key: k,
        message: `${info.label}: ${Math.round(total)} ${info.unit}/dia ${info.ul.scope === 'supplemental' ? 'de suplementos' : '(suplementos + média alimentar)'} acima do limite superior tolerável (${info.ul.value} ${info.unit}). Revise as doses com um profissional.`,
      });
    }
  }
  const counts = new Map<string, number>();
  for (const p of active) counts.set(p.ingredientId, (counts.get(p.ingredientId) ?? 0) + 1);
  const duplicates = [...counts.entries()].filter(([, c]) => c > 1).map(([id]) => INGREDIENT_INDEX[id]?.name ?? id);
  const hasMulti = active.some((p) => p.ingredientId === 'multivitamin');
  if (hasMulti) {
    for (const p of active) if (['zinc', 'magnesium', 'vitamin_d3', 'iron', 'calcium', 'vitamin_c', 'vitamin_b12'].includes(p.ingredientId)) duplicates.push(`${p.name} + multivitamínico (verifique sobreposição)`);
  }
  const stimulantPlans = active.filter((p) => INGREDIENT_INDEX[p.ingredientId]?.stimulant || (daily.caffeine_mg ?? 0) > 0);
  return { fromSupplementsDaily: daily, excesses, duplicates, stimulantPlans };
}

/** Personalised "why does this make sense for me?" text for a product. */
export function whyForMe(product: SupplementProduct, recs: SupplementRecommendation[], input: EngineInput): { verdict: RecState; lines: string[]; unnecessaryWhen: string } {
  const rec = recs.find((r) => r.ingredient.id === product.ingredientId);
  const ing = INGREDIENT_INDEX[product.ingredientId];
  const lines: string[] = [];
  lines.push(`Objetivo: ${input.profile.primaryGoal.toLowerCase()} · peso atual ${input.weightKg.toFixed(1)} kg.`);
  if (rec) lines.push(rec.headline, ...rec.data);
  if (ing?.stimulant || product.label?.lines.some((l) => l.key === 'caffeine_mg')) {
    lines.push('Contém estimulante: considerando sua queixa de sono pouco reparador, use apenas cedo e respeite o horário limite de cafeína — ou evite.');
  }
  const already = input.plans.filter((p) => p.active && p.ingredientId === product.ingredientId);
  if (already.length) lines.push(`Você já tem ${already.length} plano(s) ativo(s) com este ingrediente.`);
  return { verdict: rec?.state ?? 'insufficient_data', lines, unnecessaryWhen: rec?.whenUnnecessary || ing?.whyNotRoutine || 'Quando suas necessidades já são atendidas pela alimentação.' };
}
