/**
 * Nutrient catalogue and Dietary Reference Intakes.
 *
 * Reference values: National Academies of Sciences, Engineering, and Medicine
 * (NASEM) Dietary Reference Intakes, life-stage group "males 19–30 y"
 * (the default profile). Sodium and potassium follow the 2019 NASEM update
 * (AI and Chronic Disease Risk Reduction intake). Values are population
 * reference intakes for healthy people — not individual prescriptions and not
 * diagnostic thresholds. Micronutrient targets are NOT scaled to body weight.
 *
 * `ulScope`:
 *   total       → UL applies to food + supplements
 *   supplemental→ UL applies only to supplements/fortificants (e.g. magnesium,
 *                 niacin, folic acid, vitamin E); food intake is not compared.
 *   preformed   → vitamin A UL refers to preformed retinol, not carotenoids.
 */

export type RefType = 'RDA' | 'AI' | 'CDRR';
export type UlScope = 'total' | 'supplemental' | 'preformed';

export interface NutrientInfo {
  key: string;
  label: string;
  short?: string;
  unit: 'g' | 'mg' | 'mcg' | 'kcal';
  group: 'energy' | 'macro' | 'vitamin' | 'mineral' | 'other';
  ref?: { value: number; type: RefType; note?: string };
  ul?: { value: number; scope: UlScope };
  /** Values above which sodium-like "limits" apply (lower is better). */
  limit?: { value: number; label: string };
  functions?: string;
  muscle?: string;
  recovery?: string;
  sources?: string[];
  dataNote?: string;
}

const DRI_SRC = 'NASEM Dietary Reference Intakes — homens 19–30 anos';

export const NUTRIENTS: NutrientInfo[] = [
  { key: 'energy_kcal', label: 'Energia', unit: 'kcal', group: 'energy' },
  { key: 'protein_g', label: 'Proteína', unit: 'g', group: 'macro' },
  { key: 'carbs_g', label: 'Carboidratos', unit: 'g', group: 'macro' },
  { key: 'fat_g', label: 'Gorduras', unit: 'g', group: 'macro' },
  { key: 'fiber_g', label: 'Fibras', unit: 'g', group: 'macro' },
  { key: 'cholesterol_mg', label: 'Colesterol', unit: 'mg', group: 'other' },
  { key: 'sugars_g', label: 'Açúcares totais', unit: 'g', group: 'other' },
  { key: 'added_sugars_g', label: 'Açúcares adicionados', unit: 'g', group: 'other' },
  { key: 'saturated_fat_g', label: 'Gordura saturada', unit: 'g', group: 'other' },

  // ── Vitamins
  {
    key: 'vitamin_a_mcg', label: 'Vitamina A', short: 'Vit. A', unit: 'mcg', group: 'vitamin',
    ref: { value: 900, type: 'RDA', note: 'mcg RAE' }, ul: { value: 3000, scope: 'preformed' },
    functions: 'Visão, função imune, diferenciação celular e integridade de epitélios.',
    muscle: 'Sem efeito direto conhecido sobre hipertrofia; adequação suporta saúde geral.',
    recovery: 'Participa da função imune e do reparo de tecidos epiteliais.',
    sources: ['Fígado bovino', 'Cenoura', 'Abóbora', 'Batata-doce', 'Ovo', 'Couve'],
    dataNote: 'A TACO não analisou RAE para muitos alimentos; o total costuma ficar incompleto.',
  },
  {
    key: 'vitamin_c_mg', label: 'Vitamina C', short: 'Vit. C', unit: 'mg', group: 'vitamin',
    ref: { value: 90, type: 'RDA' }, ul: { value: 2000, scope: 'total' },
    functions: 'Antioxidante; síntese de colágeno; melhora a absorção de ferro não-heme.',
    muscle: 'Doses altas de antioxidantes em suplemento podem atenuar algumas adaptações ao treino; via alimentar é preferível.',
    recovery: 'Necessária para síntese de colágeno em tendões e tecido conjuntivo.',
    sources: ['Acerola', 'Goiaba', 'Caju', 'Laranja', 'Mamão', 'Pimentão', 'Brócolis'],
  },
  {
    key: 'vitamin_d_mcg', label: 'Vitamina D', short: 'Vit. D', unit: 'mcg', group: 'vitamin',
    ref: { value: 15, type: 'RDA', note: '15 mcg = 600 UI' }, ul: { value: 100, scope: 'total' },
    functions: 'Absorção de cálcio e fósforo, saúde óssea, função muscular e imune.',
    muscle: 'Deficiência está associada a pior função muscular; suplementar sem deficiência não demonstra ganho consistente de força.',
    recovery: 'Status adequado apoia saúde óssea e imune.',
    sources: ['Exposição solar da pele', 'Sardinha', 'Salmão', 'Gema de ovo', 'Alimentos fortificados'],
    dataNote: 'A TACO não inclui vitamina D. Ingestão alimentar não reflete o status corporal — apenas exame de sangue (25(OH)D) o avalia.',
  },
  {
    key: 'vitamin_e_mg', label: 'Vitamina E', short: 'Vit. E', unit: 'mg', group: 'vitamin',
    ref: { value: 15, type: 'RDA', note: 'alfa-tocoferol' }, ul: { value: 1000, scope: 'supplemental' },
    functions: 'Antioxidante lipossolúvel que protege membranas celulares.',
    muscle: 'Suplementação em altas doses pode atenuar adaptações ao treino em alguns estudos.',
    recovery: 'Proteção antioxidante de membranas.',
    sources: ['Sementes de girassol', 'Amêndoas', 'Amendoim', 'Óleos vegetais', 'Abacate'],
    dataNote: 'A TACO não inclui vitamina E.',
  },
  {
    key: 'vitamin_k_mcg', label: 'Vitamina K', short: 'Vit. K', unit: 'mcg', group: 'vitamin',
    ref: { value: 120, type: 'AI' },
    functions: 'Coagulação sanguínea e metabolismo ósseo.',
    muscle: 'Sem relação direta estabelecida com hipertrofia.',
    recovery: 'Participa da saúde óssea.',
    sources: ['Couve', 'Espinafre', 'Brócolis', 'Alface', 'Repolho'],
    dataNote: 'A TACO não inclui vitamina K. Interage com anticoagulantes — informe-se com um profissional se usar.',
  },
  {
    key: 'thiamin_mg', label: 'Vitamina B1 (tiamina)', short: 'B1', unit: 'mg', group: 'vitamin',
    ref: { value: 1.2, type: 'RDA' },
    functions: 'Metabolismo de carboidratos e função nervosa.',
    muscle: 'Cofator no metabolismo energético de carboidratos usados no treino.',
    recovery: 'Necessária para o metabolismo energético.',
    sources: ['Carne suína', 'Feijão', 'Aveia', 'Arroz integral', 'Sementes de girassol'],
  },
  {
    key: 'riboflavin_mg', label: 'Vitamina B2 (riboflavina)', short: 'B2', unit: 'mg', group: 'vitamin',
    ref: { value: 1.3, type: 'RDA' },
    functions: 'Componente de FAD/FMN no metabolismo energético.',
    muscle: 'Cofator de vias oxidativas de produção de energia.',
    recovery: 'Metabolismo energético e antioxidante (glutationa redutase).',
    sources: ['Leite', 'Iogurte', 'Ovo', 'Fígado', 'Queijo'],
  },
  {
    key: 'niacin_mg', label: 'Vitamina B3 (niacina)', short: 'B3', unit: 'mg', group: 'vitamin',
    ref: { value: 16, type: 'RDA', note: 'mg NE (equivalentes de niacina)' }, ul: { value: 35, scope: 'supplemental' },
    functions: 'Componente de NAD/NADP; metabolismo energético.',
    muscle: 'Cofator no metabolismo energético.',
    recovery: 'Metabolismo energético e reparo de DNA.',
    sources: ['Frango', 'Atum', 'Amendoim', 'Carne bovina', 'Cogumelos'],
    dataNote: 'A TACO informa niacina pré-formada; o triptofano da dieta também contribui (NE), então o total real tende a ser maior que o exibido.',
  },
  {
    key: 'pantothenic_mg', label: 'Vitamina B5 (ácido pantotênico)', short: 'B5', unit: 'mg', group: 'vitamin',
    ref: { value: 5, type: 'AI' },
    functions: 'Componente da coenzima A; metabolismo de gorduras, carboidratos e proteínas.',
    muscle: 'Cofator geral do metabolismo.', recovery: 'Metabolismo energético.',
    sources: ['Fígado', 'Cogumelos', 'Ovo', 'Abacate', 'Frango'],
    dataNote: 'A TACO não inclui B5.',
  },
  {
    key: 'vitamin_b6_mg', label: 'Vitamina B6', short: 'B6', unit: 'mg', group: 'vitamin',
    ref: { value: 1.3, type: 'RDA' }, ul: { value: 100, scope: 'total' },
    functions: 'Metabolismo de aminoácidos e glicogênio; síntese de neurotransmissores.',
    muscle: 'Necessária para o metabolismo de aminoácidos — demanda acompanha a ingestão proteica.',
    recovery: 'Metabolismo de aminoácidos.',
    sources: ['Banana', 'Batata', 'Frango', 'Peixes', 'Grão-de-bico'],
  },
  {
    key: 'biotin_mcg', label: 'Vitamina B7 (biotina)', short: 'B7', unit: 'mcg', group: 'vitamin',
    ref: { value: 30, type: 'AI' },
    functions: 'Cofator de carboxilases (gliconeogênese, síntese de ácidos graxos).',
    muscle: 'Sem relação direta com hipertrofia.', recovery: 'Metabolismo energético.',
    sources: ['Ovo cozido', 'Amendoim', 'Fígado', 'Sementes'],
    dataNote: 'A TACO não inclui biotina. Doses altas podem interferir em exames laboratoriais.',
  },
  {
    key: 'folate_mcg', label: 'Folato', short: 'Folato', unit: 'mcg', group: 'vitamin',
    ref: { value: 400, type: 'RDA', note: 'mcg DFE' }, ul: { value: 1000, scope: 'supplemental' },
    functions: 'Síntese de DNA e divisão celular; metabolismo de aminoácidos.',
    muscle: 'Necessário para renovação celular.', recovery: 'Síntese de DNA em tecidos em reparo.',
    sources: ['Feijão', 'Lentilha', 'Espinafre', 'Brócolis', 'Fígado'],
    dataNote: 'A TACO não inclui folato. O UL refere-se ao ácido fólico sintético.',
  },
  {
    key: 'vitamin_b12_mcg', label: 'Vitamina B12', short: 'B12', unit: 'mcg', group: 'vitamin',
    ref: { value: 2.4, type: 'RDA' },
    functions: 'Formação de hemácias e função neurológica.',
    muscle: 'Deficiência causa anemia e fadiga; não há benefício de doses extras sem deficiência.',
    recovery: 'Formação de células sanguíneas.',
    sources: ['Carne bovina', 'Fígado', 'Peixes', 'Ovo', 'Leite'],
    dataNote: 'A TACO não inclui B12. Dietas veganas exigem fonte fortificada ou suplemento.',
  },
  {
    key: 'choline_mg', label: 'Colina', short: 'Colina', unit: 'mg', group: 'vitamin',
    ref: { value: 550, type: 'AI' }, ul: { value: 3500, scope: 'total' },
    functions: 'Membranas celulares, acetilcolina (transmissão neuromuscular), metabolismo hepático.',
    muscle: 'Precursora da acetilcolina, envolvida na contração muscular.',
    recovery: 'Integridade de membranas.',
    sources: ['Ovo', 'Fígado', 'Carne bovina', 'Frango', 'Soja'],
    dataNote: 'A TACO não inclui colina.',
  },

  // ── Minerals
  {
    key: 'calcium_mg', label: 'Cálcio', unit: 'mg', group: 'mineral',
    ref: { value: 1000, type: 'RDA' }, ul: { value: 2500, scope: 'total' },
    functions: 'Estrutura óssea, contração muscular, sinalização nervosa.',
    muscle: 'Essencial para a contração muscular (reservas ósseas mantêm o nível sanguíneo).',
    recovery: 'Saúde óssea sob carga de treino.',
    sources: ['Leite', 'Iogurte', 'Queijo', 'Sardinha com espinha', 'Couve', 'Tofu'],
  },
  {
    key: 'magnesium_mg', label: 'Magnésio', unit: 'mg', group: 'mineral',
    ref: { value: 400, type: 'RDA' }, ul: { value: 350, scope: 'supplemental' },
    functions: 'Cofator em mais de 300 reações; síntese de ATP e proteínas; função neuromuscular.',
    muscle: 'Participa do metabolismo energético e do relaxamento muscular.',
    recovery: 'Envolvido na função neuromuscular; o papel no sono é investigado com evidência limitada.',
    sources: ['Semente de abóbora', 'Castanha-do-pará', 'Feijão', 'Aveia', 'Banana', 'Espinafre'],
    dataNote: 'O UL de 350 mg vale apenas para magnésio de suplementos (pode causar diarreia).',
  },
  {
    key: 'iron_mg', label: 'Ferro', unit: 'mg', group: 'mineral',
    ref: { value: 8, type: 'RDA' }, ul: { value: 45, scope: 'total' },
    functions: 'Transporte de oxigênio (hemoglobina, mioglobina).',
    muscle: 'Deficiência reduz a capacidade aeróbia e aumenta a fadiga.',
    recovery: 'Transporte de oxigênio aos tecidos.',
    sources: ['Carne bovina', 'Fígado', 'Feijão', 'Lentilha', 'Espinafre (absorção menor)'],
    dataNote: 'Nunca suplemente ferro sem exame e orientação: excesso de ferro é prejudicial.',
  },
  {
    key: 'zinc_mg', label: 'Zinco', unit: 'mg', group: 'mineral',
    ref: { value: 11, type: 'RDA' }, ul: { value: 40, scope: 'total' },
    functions: 'Função imune, síntese proteica, cicatrização.',
    muscle: 'Participa da síntese proteica; suplementar sem deficiência não aumenta testosterona ou massa muscular.',
    recovery: 'Cicatrização e imunidade.',
    sources: ['Carne bovina', 'Frango (coxa)', 'Feijão', 'Castanhas', 'Ovo'],
    dataNote: 'Zinco em excesso prejudica a absorção de cobre.',
  },
  {
    key: 'potassium_mg', label: 'Potássio', unit: 'mg', group: 'mineral',
    ref: { value: 3400, type: 'AI' },
    functions: 'Equilíbrio de fluidos, potencial de membrana, contração muscular.',
    muscle: 'Essencial para excitabilidade e contração muscular.',
    recovery: 'Reposição de eletrólitos.',
    sources: ['Feijão', 'Batata', 'Banana', 'Abacate', 'Leite', 'Água de coco'],
  },
  {
    key: 'selenium_mcg', label: 'Selênio', unit: 'mcg', group: 'mineral',
    ref: { value: 55, type: 'RDA' }, ul: { value: 400, scope: 'total' },
    functions: 'Enzimas antioxidantes (glutationa peroxidase); função tireoidiana.',
    muscle: 'Sem relação direta com hipertrofia.', recovery: 'Defesa antioxidante.',
    sources: ['Castanha-do-pará (muito rica — 1 a 2 unidades já são muito)', 'Peixes', 'Ovo', 'Frango'],
    dataNote: 'A TACO não inclui selênio. Castanha-do-pará em excesso pode ultrapassar o UL.',
  },
  {
    key: 'copper_mcg', label: 'Cobre', unit: 'mcg', group: 'mineral',
    ref: { value: 900, type: 'RDA' }, ul: { value: 10000, scope: 'total' },
    functions: 'Metabolismo do ferro, tecido conjuntivo, enzimas antioxidantes.',
    muscle: 'Formação de colágeno e elastina.', recovery: 'Tecido conjuntivo.',
    sources: ['Fígado', 'Castanhas', 'Cacau', 'Feijão', 'Sementes'],
  },
  {
    key: 'iodine_mcg', label: 'Iodo', unit: 'mcg', group: 'mineral',
    ref: { value: 150, type: 'RDA' }, ul: { value: 1100, scope: 'total' },
    functions: 'Hormônios tireoidianos (metabolismo).',
    muscle: 'Hormônios tireoidianos regulam o gasto energético.', recovery: 'Regulação metabólica.',
    sources: ['Sal iodado', 'Peixes marinhos', 'Leite', 'Ovo'],
    dataNote: 'A TACO não inclui iodo. No Brasil o sal é iodado por lei.',
  },
  {
    key: 'phosphorus_mg', label: 'Fósforo', unit: 'mg', group: 'mineral',
    ref: { value: 700, type: 'RDA' }, ul: { value: 4000, scope: 'total' },
    functions: 'Estrutura óssea, ATP, fosfocreatina.',
    muscle: 'Componente do ATP e da fosfocreatina, base da energia em esforços intensos.',
    recovery: 'Ressíntese de ATP.',
    sources: ['Carnes', 'Leite', 'Feijão', 'Ovo', 'Aveia'],
  },
  {
    key: 'manganese_mg', label: 'Manganês', unit: 'mg', group: 'mineral',
    ref: { value: 2.3, type: 'AI' }, ul: { value: 11, scope: 'total' },
    functions: 'Enzimas antioxidantes (SOD mitocondrial), metabolismo ósseo e de carboidratos.',
    muscle: 'Sem relação direta com hipertrofia.', recovery: 'Defesa antioxidante mitocondrial.',
    sources: ['Aveia', 'Arroz integral', 'Castanhas', 'Feijão', 'Abacaxi'],
  },
  {
    key: 'sodium_mg', label: 'Sódio', unit: 'mg', group: 'mineral',
    ref: { value: 1500, type: 'AI' },
    limit: { value: 2300, label: 'Redução de risco crônico (CDRR): reduzir ingestões acima de 2.300 mg' },
    functions: 'Equilíbrio de fluidos, transmissão nervosa, contração muscular.',
    muscle: 'Perdas pelo suor aumentam em treinos longos e no calor.',
    recovery: 'Reposição após sudorese intensa.',
    sources: ['Sal de cozinha', 'Alimentos ultraprocessados', 'Embutidos', 'Queijos'],
    dataNote: 'A TACO não contabiliza o sal adicionado no preparo caseiro; o total real tende a ser maior.',
  },

  // ── Other tracked compounds
  { key: 'caffeine_mg', label: 'Cafeína', unit: 'mg', group: 'other' },
  { key: 'creatine_g', label: 'Creatina', unit: 'g', group: 'other' },
  { key: 'epa_dha_mg', label: 'EPA + DHA', unit: 'mg', group: 'other' },
];

export const NUTRIENT_INDEX: Record<string, NutrientInfo> = Object.fromEntries(NUTRIENTS.map((n) => [n.key, n]));
export const MICRONUTRIENTS = NUTRIENTS.filter((n) => n.group === 'vitamin' || n.group === 'mineral');
export const MACRO_KEYS = ['energy_kcal', 'protein_g', 'carbs_g', 'fat_g', 'fiber_g'] as const;
export const DRI_SOURCE = DRI_SRC;

/** Nutrients the TACO table does not report at all (always incomplete from TACO foods). */
export const NOT_IN_TACO = [
  'vitamin_d_mcg',
  'vitamin_e_mg',
  'vitamin_k_mcg',
  'pantothenic_mg',
  'biotin_mcg',
  'folate_mcg',
  'vitamin_b12_mcg',
  'choline_mg',
  'selenium_mcg',
  'iodine_mcg',
];

export function fmtAmount(value: number | null | undefined, unit: string, digits?: number): string {
  if (value == null || !Number.isFinite(value)) return '—';
  const d = digits ?? (Math.abs(value) >= 100 ? 0 : Math.abs(value) >= 10 ? 1 : 2);
  const s = value.toLocaleString('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: 0 });
  return `${s} ${unit}`;
}
