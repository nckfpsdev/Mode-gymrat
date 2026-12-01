/**
 * Supplement INGREDIENT library (evidence lives at the ingredient level; a
 * specific commercial formulation is not automatically supported by the
 * ingredient's evidence).
 *
 * Evidence grades (for the stated indication only):
 *   strong       — consistent meta-analyses / position stands
 *   moderate     — supportive but smaller or mixed body of evidence
 *   limited      — preliminary, small or inconsistent studies
 *   insufficient — no reliable support for the marketed indication
 */

export type EvidenceGrade = 'strong' | 'moderate' | 'limited' | 'insufficient';
export const GRADE_LABEL: Record<EvidenceGrade, string> = {
  strong: 'Evidência forte',
  moderate: 'Evidência moderada',
  limited: 'Evidência limitada',
  insufficient: 'Evidência insuficiente',
};

export type IngredientCategory = 'hypertrophy' | 'macro' | 'micro' | 'recovery' | 'performance' | 'low_priority' | 'sleep';
export const CATEGORY_LABEL: Record<IngredientCategory, string> = {
  hypertrophy: 'Hipertrofia e força',
  macro: 'Suporte de macronutrientes',
  micro: 'Suporte de micronutrientes',
  recovery: 'Recuperação e suporte nutricional',
  performance: 'Desempenho',
  low_priority: 'Baixa prioridade / evidência limitada',
  sleep: 'Sono (biblioteca educativa)',
};

export interface Ingredient {
  id: string;
  name: string;
  category: IngredientCategory;
  indication: string;
  grade: EvidenceGrade;
  purpose: string;
  benefits: string[];
  limitations: string[];
  safety: string[];
  contraindications: string[];
  adverse: string[];
  studiedDose?: string;
  hypertrophy: string;
  recovery: string;
  /** Nutrient key this ingredient contributes to (for UL tracking). */
  nutrientKey?: string;
  stimulant?: boolean;
  sleepRelevant?: boolean;
  whyNotRoutine?: string;
  refs: string[];
}

export const INGREDIENTS: Ingredient[] = [
  {
    id: 'creatine', name: 'Creatina monohidratada', category: 'hypertrophy', indication: 'Força, desempenho em esforços intensos e ganho de massa magra com treino', grade: 'strong',
    purpose: 'Aumenta os estoques musculares de fosfocreatina, sustentando esforços curtos e intensos.',
    benefits: ['Maior capacidade de repetições/carga em séries intensas', 'Ganhos adicionais de força e massa magra quando combinada ao treino de força'],
    limitations: ['Resposta individual variável (alguns têm estoques basais altos)', 'Aumento de peso de ~0,5–2 kg por água intramuscular nas primeiras semanas — não é gordura', 'Não substitui treino, alimentação ou sono'],
    safety: ['Amplamente estudada em adultos saudáveis em doses de 3–5 g/dia', 'Pode elevar a creatinina sérica sem indicar dano renal — informe o uso ao fazer exames'],
    contraindications: ['Doença renal ou uso de medicamentos nefrotóxicos: somente com orientação profissional'],
    adverse: ['Desconforto gastrointestinal com doses altas de uma vez'],
    studiedDose: '3–5 g/dia (manutenção); fase de saturação é opcional',
    hypertrophy: 'Um dos poucos suplementos com efeito consistente sobre força e massa magra.', recovery: 'Evidência sugestiva, não conclusiva, de menor queda de desempenho entre sessões.',
    nutrientKey: 'creatine_g', refs: ['kreider2017', 'maughan2018', 'ais_framework', 'ods_exercise'],
  },
  {
    id: 'whey_concentrate', name: 'Whey protein concentrado', category: 'hypertrophy', indication: 'Atingir a meta diária de proteína', grade: 'strong',
    purpose: 'Fonte prática de proteína de alto valor biológico e rica em leucina.',
    benefits: ['Conveniência para completar a meta diária de proteína'],
    limitations: ['Não tem vantagem sobre proteína de alimentos quando a meta diária já é atingida', 'Contém lactose (variável)'],
    safety: ['Alérgicos à proteína do leite não devem usar'], contraindications: ['Alergia à proteína do leite'], adverse: ['Desconforto em intolerantes à lactose'],
    studiedDose: 'Conforme a lacuna proteica do dia (porções típicas de 20–40 g de proteína)',
    hypertrophy: 'Ajuda apenas se a ingestão total de proteína estiver abaixo de ~1,6 g/kg/dia.', recovery: 'Contribui para a síntese proteica pós-treino como qualquer proteína de qualidade.',
    nutrientKey: 'protein_g', refs: ['jager2017', 'morton2018'],
  },
  {
    id: 'whey_isolate', name: 'Whey protein isolado', category: 'hypertrophy', indication: 'Atingir a meta diária de proteína com menos lactose e gordura', grade: 'strong',
    purpose: 'Maior concentração de proteína por grama e menos lactose que o concentrado.',
    benefits: ['Melhor tolerado por quem tem intolerância à lactose leve'], limitations: ['Geralmente mais caro por grama de proteína'],
    safety: ['Alérgicos à proteína do leite não devem usar'], contraindications: ['Alergia à proteína do leite'], adverse: [],
    hypertrophy: 'Mesmo papel do concentrado: completar a meta de proteína.', recovery: 'Idem.', nutrientKey: 'protein_g', refs: ['jager2017', 'morton2018'],
  },
  {
    id: 'whey_hydrolysate', name: 'Whey protein hidrolisado', category: 'hypertrophy', indication: 'Atingir a meta diária de proteína', grade: 'moderate',
    purpose: 'Proteína pré-digerida, de absorção mais rápida.',
    benefits: ['Pode ser útil em tolerância digestiva específica'], limitations: ['Absorção mais rápida não se traduz em mais hipertrofia quando a ingestão diária é adequada', 'Custo mais alto e sabor amargo'],
    safety: ['Alérgicos à proteína do leite não devem usar'], contraindications: ['Alergia à proteína do leite'], adverse: [],
    hypertrophy: 'Sem vantagem demonstrada sobre concentrado/isolado para hipertrofia.', recovery: 'Idem.', nutrientKey: 'protein_g', refs: ['jager2017'],
  },
  {
    id: 'casein', name: 'Caseína', category: 'hypertrophy', indication: 'Atingir a meta diária de proteína', grade: 'moderate',
    purpose: 'Proteína de digestão lenta.',
    benefits: ['Opção conveniente de proteína em qualquer horário'], limitations: ['Consumo noturno NÃO é obrigatório — a ingestão diária total é o fator principal'],
    safety: ['Alérgicos à proteína do leite não devem usar'], contraindications: ['Alergia à proteína do leite'], adverse: [],
    hypertrophy: 'Útil apenas para completar a meta diária.', recovery: 'Idem.', nutrientKey: 'protein_g', refs: ['jager2017', 'kerksick2017'],
  },
  {
    id: 'plant_protein', name: 'Proteína vegetal (ervilha, arroz, soja, blends)', category: 'hypertrophy', indication: 'Atingir a meta de proteína sem laticínios', grade: 'moderate',
    purpose: 'Alternativa sem leite; blends combinam aminoácidos complementares.',
    benefits: ['Opção para alérgicos/intolerantes ao leite ou veganos'], limitations: ['Menor teor de leucina por grama em algumas fontes — porções um pouco maiores compensam'],
    safety: ['Verifique alergênicos (soja)'], contraindications: [], adverse: [], hypertrophy: 'Equivalente quando a ingestão total de proteína é adequada.', recovery: 'Idem.',
    nutrientKey: 'protein_g', refs: ['jager2017'],
  },
  {
    id: 'mass_gainer', name: 'Hipercalórico (mass gainer)', category: 'macro', indication: 'Atingir a meta de energia quando há dificuldade persistente', grade: 'limited',
    purpose: 'Fornece muitas calorias (carboidratos + proteína) em uma porção líquida.',
    benefits: ['Prático para quem não consegue comer o suficiente'], limitations: ['Muitas vezes caro e rico em açúcar; alternativas caseiras (leite + aveia + banana + pasta de amendoim) costumam ser mais baratas'],
    safety: ['Verifique açúcares adicionados'], contraindications: [], adverse: ['Desconforto gastrointestinal em porções grandes'],
    hypertrophy: 'Útil apenas se faltar energia de forma recorrente.', recovery: 'Contribui com carboidratos para repor glicogênio.', refs: ['aragon2017', 'iraki2019'],
  },
  {
    id: 'protein_bar', name: 'Barra de proteína', category: 'macro', indication: 'Lanche prático com proteína', grade: 'limited',
    purpose: 'Conveniência.', benefits: ['Portátil'], limitations: ['Custo por grama de proteína alto; teor de proteína e açúcar varia muito'],
    safety: ['Verifique polióis (podem causar desconforto)'], contraindications: [], adverse: [], hypertrophy: 'Equivale a qualquer fonte de proteína.', recovery: '—', nutrientKey: 'protein_g', refs: ['jager2017'],
  },
  {
    id: 'carb_supplement', name: 'Carboidrato em pó (maltodextrina, dextrose)', category: 'macro', indication: 'Energia em treinos longos ou dificuldade de atingir a meta de carboidratos', grade: 'moderate',
    purpose: 'Carboidrato de fácil digestão.', benefits: ['Útil em sessões longas (>60–90 min) ou para completar carboidratos'],
    limitations: ['Para sessões de musculação de ~60 min, alimentos comuns resolvem'], safety: [], contraindications: ['Diabetes: orientação profissional'], adverse: [],
    hypertrophy: 'Indireto — garante energia para treinar e repor glicogênio.', recovery: 'Reposição de glicogênio.', refs: ['kerksick2017'],
  },
  {
    id: 'fiber_supplement', name: 'Fibra alimentar (psyllium etc.)', category: 'macro', indication: 'Atingir a meta de fibras', grade: 'moderate',
    purpose: 'Completar fibras quando a dieta é pobre em vegetais, frutas e grãos integrais.', benefits: ['Regularidade intestinal'],
    limitations: ['Alimentos ricos em fibra trazem também micronutrientes'], safety: ['Tome com bastante água'], contraindications: ['Disfagia ou obstrução intestinal'], adverse: ['Gases no início'],
    hypertrophy: 'Sem efeito direto.', recovery: '—', nutrientKey: 'fiber_g', refs: [],
  },
  {
    id: 'multivitamin', name: 'Multivitamínico', category: 'micro', indication: 'Seguro nutricional quando há lacunas múltiplas na dieta', grade: 'limited',
    purpose: 'Fornece várias vitaminas e minerais em doses próximas às de referência.', benefits: ['Pode cobrir lacunas em dietas restritas'],
    limitations: ['Sem benefício demonstrado para desempenho ou hipertrofia em quem tem dieta adequada', 'Sobreposição com outros suplementos pode exceder limites superiores'],
    safety: ['Some todos os suplementos para não ultrapassar limites (ferro, zinco, vitamina A, selênio)'], contraindications: [], adverse: [],
    hypertrophy: 'Nenhum efeito direto.', recovery: 'Indireto, apenas se corrigir lacunas.', refs: ['maughan2018', 'ods_home'],
  },
  {
    id: 'vitamin_d3', name: 'Vitamina D3', category: 'micro', indication: 'Corrigir insuficiência/deficiência confirmada', grade: 'moderate',
    purpose: 'Repor vitamina D quando o status sanguíneo está baixo.', benefits: ['Correção de deficiência melhora saúde óssea e pode melhorar função muscular'],
    limitations: ['Ingestão alimentar não reflete o status — só o exame 25(OH)D', 'Sem deficiência, não há ganho demonstrado de força'],
    safety: ['UL de 100 mcg (4.000 UI)/dia para adultos', 'Doses altas sem acompanhamento podem causar hipercalcemia'], contraindications: ['Hipercalcemia, sarcoidose, alguns medicamentos'], adverse: [],
    hypertrophy: 'Somente se houver deficiência.', recovery: 'Somente se houver deficiência.', nutrientKey: 'vitamin_d_mcg', refs: ['demay2024', 'ods_home', 'maughan2018'],
  },
  {
    id: 'magnesium', name: 'Magnésio', category: 'micro', indication: 'Completar ingestão baixa de magnésio', grade: 'limited',
    purpose: 'Repor magnésio quando a dieta é pobre em oleaginosas, leguminosas e grãos integrais.', benefits: ['Corrige ingestão insuficiente'],
    limitations: ['Sem deficiência, efeitos sobre desempenho, sono e câimbras são pouco consistentes', 'Verifique o teor de magnésio ELEMENTAR (não o peso do composto)'],
    safety: ['UL de 350 mg/dia de magnésio suplementar'], contraindications: ['Doença renal'], adverse: ['Diarreia (especialmente óxido e citrato em doses altas)'],
    hypertrophy: 'Nenhum efeito direto demonstrado.', recovery: 'Envolvido na função neuromuscular.', nutrientKey: 'magnesium_mg', sleepRelevant: true, refs: ['abbasi2012', 'ods_home'],
  },
  {
    id: 'vitamin_b12', name: 'Vitamina B12', category: 'micro', indication: 'Dietas veganas/vegetarianas ou deficiência confirmada', grade: 'strong',
    purpose: 'Prevenir/corrigir deficiência de B12.', benefits: ['Essencial para quem não consome alimentos de origem animal'],
    limitations: ['Sem deficiência, não aumenta energia ou desempenho'], safety: ['Sem UL estabelecido'], contraindications: [], adverse: [],
    hypertrophy: 'Nenhum efeito direto.', recovery: '—', nutrientKey: 'vitamin_b12_mcg', refs: ['ods_home'],
  },
  {
    id: 'calcium', name: 'Cálcio', category: 'micro', indication: 'Completar ingestão baixa de cálcio', grade: 'moderate',
    purpose: 'Repor cálcio quando há baixo consumo de laticínios e fontes vegetais de cálcio.', benefits: ['Saúde óssea'],
    limitations: ['Prefira alimentos; verifique cálcio elementar (carbonato ~40%, citrato ~21%)'], safety: ['UL de 2.500 mg/dia (19–50 anos)'], contraindications: ['Histórico de cálculo renal: orientação profissional'], adverse: ['Constipação'],
    hypertrophy: 'Nenhum efeito direto.', recovery: 'Saúde óssea.', nutrientKey: 'calcium_mg', refs: ['ods_home'],
  },
  {
    id: 'zinc', name: 'Zinco', category: 'micro', indication: 'Completar ingestão baixa de zinco', grade: 'limited',
    purpose: 'Repor zinco quando a dieta é pobre em carnes, leguminosas e oleaginosas.', benefits: ['Corrige ingestão insuficiente'],
    limitations: ['Não aumenta testosterona nem massa muscular em quem não é deficiente'], safety: ['UL de 40 mg/dia; excesso reduz absorção de cobre'], contraindications: [], adverse: ['Náusea em jejum'],
    hypertrophy: 'Nenhum efeito sem deficiência.', recovery: 'Imunidade e cicatrização.', nutrientKey: 'zinc_mg', refs: ['ods_home'],
  },
  {
    id: 'iron', name: 'Ferro', category: 'micro', indication: 'Deficiência de ferro confirmada por exame', grade: 'strong',
    purpose: 'Corrigir deficiência diagnosticada.', benefits: ['Melhora capacidade aeróbia e fadiga quando há deficiência'],
    limitations: ['Homens adultos raramente precisam; o excesso se acumula e é prejudicial'], safety: ['NUNCA suplementar sem exame (ferritina) e orientação', 'UL de 45 mg/dia'],
    contraindications: ['Hemocromatose', 'Ausência de deficiência confirmada'], adverse: ['Constipação, náusea'],
    hypertrophy: 'Nenhum efeito sem deficiência.', recovery: '—', nutrientKey: 'iron_mg', refs: ['ods_home'],
  },
  {
    id: 'vitamin_c', name: 'Vitamina C', category: 'micro', indication: 'Completar ingestão baixa', grade: 'limited',
    purpose: 'Repor vitamina C — raramente necessário com frutas na dieta.', benefits: [],
    limitations: ['Doses altas e crônicas de antioxidantes podem atenuar adaptações ao treino'], safety: ['UL de 2.000 mg/dia'], contraindications: ['Histórico de cálculo renal (doses altas)'], adverse: ['Desconforto gastrointestinal'],
    hypertrophy: 'Sem benefício; possível atenuação em doses altas.', recovery: 'Síntese de colágeno.', nutrientKey: 'vitamin_c_mg', refs: ['ods_home'],
  },
  {
    id: 'omega3', name: 'Ômega-3 (EPA + DHA)', category: 'recovery', indication: 'Baixo consumo de peixes', grade: 'limited',
    purpose: 'Fornecer EPA e DHA quando peixes gordurosos são raros na dieta.', benefits: ['Contribuição para saúde cardiovascular em quem consome pouco peixe'],
    limitations: ['Efeitos sobre hipertrofia e dor muscular são pequenos e inconsistentes', 'Compare EPA+DHA por porção, não o total de "óleo de peixe"'],
    safety: ['Doses altas podem aumentar sangramento; atenção com anticoagulantes'], contraindications: ['Uso de anticoagulantes: orientação profissional'], adverse: ['Refluxo com gosto de peixe'],
    hypertrophy: 'Evidência limitada.', recovery: 'Evidência limitada para dor muscular tardia.', nutrientKey: 'epa_dha_mg', refs: ['maughan2018', 'ods_exercise'],
  },
  {
    id: 'electrolytes', name: 'Eletrólitos', category: 'recovery', indication: 'Sudorese intensa e prolongada', grade: 'moderate',
    purpose: 'Repor sódio e potássio após grandes perdas pelo suor.', benefits: ['Útil em treinos longos no calor'],
    limitations: ['Para musculação de ~1 h, água e refeições normais costumam bastar'], safety: ['Atenção ao sódio total se houver hipertensão'], contraindications: ['Hipertensão / doença renal: orientação'], adverse: [],
    hypertrophy: 'Sem efeito direto.', recovery: 'Reidratação após grandes perdas.', refs: ['acsm2007'],
  },
  {
    id: 'caffeine', name: 'Cafeína / pré-treinos com estimulantes', category: 'performance', indication: 'Desempenho agudo', grade: 'strong',
    purpose: 'Reduz percepção de esforço e melhora desempenho agudo.', benefits: ['Melhora desempenho em vários tipos de exercício (3–6 mg/kg)'],
    limitations: ['Pode prejudicar o sono — prioridade deste perfil', 'Tolerância com uso diário'],
    safety: ['Evite somar fontes (café + pré-treino + energético)', 'Respeite o horário limite de cafeína'], contraindications: ['Arritmias, hipertensão não controlada, ansiedade, gestação'], adverse: ['Insônia, ansiedade, taquicardia'],
    hypertrophy: 'Sem efeito direto sobre hipertrofia; pode permitir mais repetições.', recovery: 'Pode piorar recuperação ao reduzir o sono.', stimulant: true, nutrientKey: 'caffeine_mg', sleepRelevant: true,
    whyNotRoutine: 'Com queixa de sono pouco reparador, o benefício de desempenho não compensa o risco ao sono. Se usar, apenas cedo e longe do horário limite.',
    refs: ['guest2021', 'drake2013', 'maughan2018'],
  },
  {
    id: 'beta_alanine', name: 'Beta-alanina', category: 'performance', indication: 'Esforços intensos de 1–4 min', grade: 'moderate',
    purpose: 'Aumenta carnosina muscular (tamponamento de ácido).', benefits: ['Esforços contínuos de 1–4 min'],
    limitations: ['Pouco relevante para séries típicas de hipertrofia'], safety: [], contraindications: [], adverse: ['Formigamento (parestesia)'],
    hypertrophy: 'Efeito direto não estabelecido.', recovery: '—',
    whyNotRoutine: 'O benefício é em esforços de 1–4 min; para hipertrofia em séries de 8–15 repetições o ganho esperado é pequeno.', refs: ['trexler2015', 'maughan2018'],
  },
  {
    id: 'bcaa', name: 'BCAA', category: 'low_priority', indication: 'Hipertrofia (alegação comercial)', grade: 'insufficient',
    purpose: 'Aminoácidos de cadeia ramificada isolados.', benefits: [], limitations: ['Com ingestão adequada de proteína, não acrescentam ganho de massa muscular'],
    safety: [], contraindications: [], adverse: [], hypertrophy: 'Sem benefício adicional com proteína suficiente.', recovery: 'Efeitos pequenos e inconsistentes.',
    whyNotRoutine: 'Proteínas completas (alimentos ou whey) já fornecem BCAA junto com os demais aminoácidos essenciais necessários para construir músculo.', refs: ['jager2017'],
  },
  {
    id: 'glutamine', name: 'Glutamina (para hipertrofia)', category: 'low_priority', indication: 'Hipertrofia (alegação comercial)', grade: 'insufficient',
    purpose: 'Aminoácido não essencial.', benefits: [], limitations: ['Não demonstrou ganho de massa ou força em adultos saudáveis'], safety: [], contraindications: [], adverse: [],
    hypertrophy: 'Sem benefício demonstrado.', recovery: 'Evidência fraca.', whyNotRoutine: 'O corpo produz glutamina e a dieta com proteína já fornece; não há ganho muscular comprovado.', refs: ['maughan2018'],
  },
  {
    id: 'test_booster', name: '"Boosters" de testosterona', category: 'low_priority', indication: 'Aumento de testosterona/massa (alegação)', grade: 'insufficient',
    purpose: 'Misturas de ervas e minerais.', benefits: [], limitations: ['Não aumentam massa muscular de forma relevante em homens saudáveis', 'Risco de contaminação com substâncias proibidas'],
    safety: ['Produtos com alegações anabólicas podem conter substâncias não declaradas'], contraindications: [], adverse: [], hypertrophy: 'Sem benefício confiável.', recovery: '—',
    whyNotRoutine: 'Alegações exageradas sem respaldo; risco real de contaminação. Não recomendado.', refs: ['maughan2018', 'anvisa_supl'],
  },
  {
    id: 'proprietary_blend', name: 'Blends proprietários não verificados', category: 'low_priority', indication: '—', grade: 'insufficient',
    purpose: 'Fórmulas que não revelam doses individuais.', benefits: [], limitations: ['Impossível avaliar dose efetiva ou segurança'], safety: ['Risco de estimulantes ocultos'], contraindications: [], adverse: [],
    hypertrophy: 'Não avaliável.', recovery: 'Não avaliável.', whyNotRoutine: 'Sem doses declaradas não há como comparar com a evidência.', refs: ['maughan2018'],
  },
  // Sleep — EDUCATIONAL ONLY (never auto-recommended)
  {
    id: 'melatonin', name: 'Melatonina', category: 'sleep', indication: 'Ajuste de ritmo (jet lag, atraso de fase) — não é solução universal', grade: 'limited',
    purpose: 'Hormônio sinalizador de escuridão.', benefits: ['Efeito médio pequeno sobre latência e duração do sono em pessoas com distúrbios do sono'],
    limitations: ['Não trata a causa de sono não reparador', 'Efeito pequeno (minutos) em meta-análise'], safety: ['No Brasil, a dose em suplementos alimentares é limitada pela ANVISA; doses maiores exigem prescrição'],
    contraindications: ['Uso de anticoagulantes, imunossupressores, epilepsia: orientação profissional'], adverse: ['Sonolência diurna, cefaleia'],
    hypertrophy: '—', recovery: 'Indireto, via sono.', sleepRelevant: true, whyNotRoutine: 'Não substitui investigar por que o sono não está reparador.', refs: ['ferraciolioda2013', 'walsh2021'],
  },
  {
    id: 'glycine', name: 'Glicina', category: 'sleep', indication: 'Qualidade subjetiva do sono', grade: 'limited',
    purpose: 'Aminoácido estudado para qualidade de sono.', benefits: ['Estudos pequenos sugerem melhora subjetiva'], limitations: ['Evidência preliminar'], safety: [], contraindications: [], adverse: [],
    hypertrophy: '—', recovery: 'Indireto.', sleepRelevant: true, refs: ['walsh2021'],
  },
  {
    id: 'l_theanine', name: 'L-teanina', category: 'sleep', indication: 'Estresse e qualidade subjetiva do sono', grade: 'limited',
    purpose: 'Aminoácido do chá verde.', benefits: ['Melhoras subjetivas em estudos pequenos'], limitations: ['Evidência preliminar'], safety: [], contraindications: [], adverse: [],
    hypertrophy: '—', recovery: 'Indireto.', sleepRelevant: true, refs: ['hidese2019'],
  },
  {
    id: 'magnesium_sleep', name: 'Magnésio (para sono)', category: 'sleep', indication: 'Sono', grade: 'limited',
    purpose: 'Investigado para insônia, sobretudo em idosos.', benefits: ['Melhora modesta em idosos com insônia'], limitations: ['Pouca evidência em adultos jovens sem deficiência'],
    safety: ['UL de 350 mg/dia de magnésio suplementar'], contraindications: ['Doença renal'], adverse: ['Diarreia'], hypertrophy: '—', recovery: '—', sleepRelevant: true, refs: ['abbasi2012'],
  },
];

export const INGREDIENT_INDEX: Record<string, Ingredient> = Object.fromEntries(INGREDIENTS.map((i) => [i.id, i]));
