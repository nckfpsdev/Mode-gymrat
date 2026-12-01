/**
 * Scientific library. Every PubMed entry below had its title, first author,
 * journal, year and DOI confirmed against NCBI E-utilities (esummary) on
 * 2026-12-01. "practical" and "limitations" are this app's plain-language
 * summaries — read the source for full context. Institutional pages were not
 * re-fetched and are marked accordingly.
 */

export type EvidenceClass =
  | 'position_stand'
  | 'consensus'
  | 'meta_analysis'
  | 'systematic_review'
  | 'rct'
  | 'narrative_review'
  | 'guideline'
  | 'reference_standard'
  | 'regulatory'
  | 'database'
  | 'original_study';

export const EVIDENCE_CLASS_LABEL: Record<EvidenceClass, string> = {
  position_stand: 'Posicionamento oficial',
  consensus: 'Consenso de especialistas',
  meta_analysis: 'Meta-análise',
  systematic_review: 'Revisão sistemática',
  rct: 'Ensaio clínico randomizado',
  narrative_review: 'Revisão narrativa',
  guideline: 'Diretriz clínica',
  reference_standard: 'Padrão de referência',
  regulatory: 'Informação regulatória',
  database: 'Base de dados',
  original_study: 'Estudo original',
};

export interface ScientificReference {
  id: string;
  title: string;
  authors: string;
  year: number;
  journal: string;
  doi?: string;
  pmid?: string;
  url: string;
  evidence: EvidenceClass;
  topics: string[];
  population: string;
  practical: string;
  limitations: string;
  verifiedAt: string;
  verification: 'pubmed_esummary' | 'institutional_link_not_refetched';
}

const V = '2026-12-01';
const pm = (pmid: string) => `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`;

export const REFERENCES: ScientificReference[] = [
  {
    id: 'jager2017', pmid: '28642676', doi: '10.1186/s12970-017-0177-8', url: pm('28642676'),
    title: 'International Society of Sports Nutrition Position Stand: protein and exercise', authors: 'Jäger R, Kerksick CM, Campbell BI, et al.', year: 2017, journal: 'J Int Soc Sports Nutr',
    evidence: 'position_stand', topics: ['protein', 'hypertrophy', 'supplements'], population: 'Adultos fisicamente ativos e atletas',
    practical: 'Ingestão diária de ~1,4–2,0 g/kg é suficiente para a maioria das pessoas que treinam; distribuir em refeições com ~0,25 g/kg (20–40 g) a cada 3–4 h. Suplementos são uma forma conveniente, não obrigatória.',
    limitations: 'Posicionamento de sociedade; parte das recomendações vem de estudos de curto prazo.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'kreider2017', pmid: '28615996', doi: '10.1186/s12970-017-0173-z', url: pm('28615996'),
    title: 'International Society of Sports Nutrition position stand: safety and efficacy of creatine supplementation in exercise, sport, and medicine', authors: 'Kreider RB, Kalman DS, Antonio J, et al.', year: 2017, journal: 'J Int Soc Sports Nutr',
    evidence: 'position_stand', topics: ['creatine', 'supplements', 'strength'], population: 'Adultos saudáveis, atletas e populações clínicas',
    practical: 'Creatina monohidratada é o suplemento ergogênico mais estudado; 3–5 g/dia saturam os estoques em ~3–4 semanas sem necessidade de fase de saturação. Pode aumentar força e massa magra quando combinada ao treino.',
    limitations: 'Resposta individual variável; pode haver ganho de peso por retenção de água intramuscular. Pessoas com doença renal devem consultar profissional.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'maughan2018', pmid: '29540367', doi: '10.1136/bjsports-2018-099027', url: pm('29540367'),
    title: 'IOC consensus statement: dietary supplements and the high-performance athlete', authors: 'Maughan RJ, Burke LM, Dvorak J, et al.', year: 2018, journal: 'Br J Sports Med',
    evidence: 'consensus', topics: ['supplements', 'creatine', 'caffeine', 'beta_alanine', 'safety'], population: 'Atletas de alto rendimento',
    practical: 'Poucos suplementos têm boa evidência (cafeína, creatina, nitrato, beta-alanina, bicarbonato). Correção de deficiências deve ser guiada por avaliação. Risco de contaminação de produtos é real.',
    limitations: 'Foco em atletas de elite; transferência para praticantes recreativos é indireta.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'guest2021', pmid: '33388079', doi: '10.1186/s12970-020-00383-4', url: pm('33388079'),
    title: 'International society of sports nutrition position stand: caffeine and exercise performance', authors: 'Guest NS, VanDusseldorp TA, Nelson MT, et al.', year: 2021, journal: 'J Int Soc Sports Nutr',
    evidence: 'position_stand', topics: ['caffeine', 'supplements', 'sleep'], population: 'Adultos treinados e atletas',
    practical: 'Doses de 3–6 mg/kg melhoram desempenho em vários tipos de exercício, mas a cafeína pode prejudicar o sono, especialmente quando consumida mais tarde no dia.',
    limitations: 'Grande variabilidade individual (genética CYP1A2, hábito).', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'trexler2015', pmid: '26175657', doi: '10.1186/s12970-015-0090-y', url: pm('26175657'),
    title: 'International society of sports nutrition position stand: Beta-Alanine', authors: 'Trexler ET, Smith-Ryan AE, Stout JR, et al.', year: 2015, journal: 'J Int Soc Sports Nutr',
    evidence: 'position_stand', topics: ['beta_alanine', 'supplements'], population: 'Adultos treinados',
    practical: 'Beneficia principalmente esforços de alta intensidade de ~1–4 min. Efeito direto sobre hipertrofia não é estabelecido. Parestesia (formigamento) é efeito comum.',
    limitations: 'Benefícios menores em esforços curtos (<1 min) típicos de séries de musculação.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'morton2018', pmid: '28698222', doi: '10.1136/bjsports-2017-097608', url: pm('28698222'),
    title: 'A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength in healthy adults', authors: 'Morton RW, Murphy KT, McKellar SR, et al.', year: 2018, journal: 'Br J Sports Med',
    evidence: 'meta_analysis', topics: ['protein', 'hypertrophy'], population: '49 ensaios, 1.863 adultos saudáveis em treino de força',
    practical: 'Ganhos de massa magra deixam de aumentar em média por volta de 1,6 g/kg/dia (IC até ~2,2 g/kg). Proteína suplementar só ajuda se a ingestão total estiver abaixo disso.',
    limitations: 'Efeito médio modesto; heterogeneidade entre estudos.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'schoenfeld2017', pmid: '27433992', doi: '10.1080/02640414.2016.1210197', url: pm('27433992'),
    title: 'Dose-response relationship between weekly resistance training volume and increases in muscle mass: A systematic review and meta-analysis', authors: 'Schoenfeld BJ, Ogborn D, Krieger JW', year: 2017, journal: 'J Sports Sci',
    evidence: 'meta_analysis', topics: ['hypertrophy', 'training_volume', 'periodization'], population: 'Adultos em treino de força',
    practical: 'Mais séries semanais tendem a produzir mais hipertrofia, com ≥10 séries/semana por músculo associadas a maiores ganhos que volumes baixos.',
    limitations: 'Poucos estudos nos volumes mais altos; resposta depende da capacidade de recuperação.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'schoenfeld2019', pmid: '30153194', doi: '10.1249/MSS.0000000000001764', url: pm('30153194'),
    title: 'Resistance Training Volume Enhances Muscle Hypertrophy but Not Strength in Trained Men', authors: 'Schoenfeld BJ, Contreras B, Krieger J, et al.', year: 2019, journal: 'Med Sci Sports Exerc',
    evidence: 'rct', topics: ['hypertrophy', 'training_volume'], population: '34 homens treinados, 8 semanas',
    practical: 'Volumes maiores aumentaram hipertrofia, mas não força. Volume deve ser aumentado gradualmente conforme tolerância.',
    limitations: 'Amostra pequena e curta duração; sujeitos já treinados.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'aragon2017', pmid: '28630601', doi: '10.1186/s12970-017-0174-y', url: pm('28630601'),
    title: 'International society of sports nutrition position stand: diets and body composition', authors: 'Aragon AA, Schoenfeld BJ, Wildman R, et al.', year: 2017, journal: 'J Int Soc Sports Nutr',
    evidence: 'position_stand', topics: ['nutrition', 'body_composition', 'hypertrophy'], population: 'Adultos saudáveis e atletas',
    practical: 'Superávit calórico modesto favorece ganho de massa magra com menor ganho de gordura; proteína elevada ajuda a preservar/ganhar massa magra.',
    limitations: 'Recomendações gerais; individualização necessária.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'kerksick2017', pmid: '28919842', doi: '10.1186/s12970-017-0189-4', url: pm('28919842'),
    title: 'International society of sports nutrition position stand: nutrient timing', authors: 'Kerksick CM, Arent S, Schoenfeld BJ, et al.', year: 2017, journal: 'J Int Soc Sports Nutr',
    evidence: 'position_stand', topics: ['nutrition', 'protein', 'carbohydrates', 'recovery'], population: 'Adultos treinados',
    practical: 'Ingestão total diária importa mais que o horário; distribuir proteína e consumir carboidratos ao redor do treino ajuda desempenho e recuperação.',
    limitations: 'Efeitos de timing são pequenos quando a ingestão diária é adequada.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'schoenfeld2018', pmid: '29497353', doi: '10.1186/s12970-018-0215-1', url: pm('29497353'),
    title: 'How much protein can the body use in a single meal for muscle-building? Implications for daily protein distribution', authors: 'Schoenfeld BJ, Aragon AA', year: 2018, journal: 'J Int Soc Sports Nutr',
    evidence: 'narrative_review', topics: ['protein', 'nutrition'], population: 'Adultos em treino de força',
    practical: 'Sugere ~0,4 g/kg por refeição em pelo menos 4 refeições para atingir ~1,6–2,2 g/kg/dia.',
    limitations: 'Revisão narrativa; recomendações extrapoladas de estudos agudos.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'phillips2006', pmid: '17213878', doi: '10.1139/h06-035', url: pm('17213878'),
    title: 'Dietary protein for athletes: from requirements to metabolic advantage', authors: 'Phillips SM', year: 2006, journal: 'Appl Physiol Nutr Metab',
    evidence: 'narrative_review', topics: ['protein'], population: 'Atletas',
    practical: 'Discute necessidades proteicas de atletas e a qualidade das fontes proteicas.',
    limitations: 'Revisão antiga; complementar com evidências mais recentes (Morton 2018).', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'iraki2019', pmid: '31247944', doi: '10.3390/sports7070154', url: pm('31247944'),
    title: 'Nutrition Recommendations for Bodybuilders in the Off-Season: A Narrative Review', authors: 'Iraki J, Fitschen P, Espinar S, Helms E', year: 2019, journal: 'Sports (Basel)',
    evidence: 'narrative_review', topics: ['nutrition', 'hypertrophy', 'body_composition'], population: 'Fisiculturistas na fase de ganho',
    practical: 'Recomenda superávit modesto e ganho de ~0,25–0,5% do peso corporal por semana para iniciantes/intermediários, com proteína de 1,6–2,2 g/kg e gordura de 0,5–1,5 g/kg.',
    limitations: 'Revisão narrativa; dados de fisiculturistas podem não se aplicar a todos.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'mifflin1990', pmid: '2305711', doi: '10.1093/ajcn/51.2.241', url: pm('2305711'),
    title: 'A new predictive equation for resting energy expenditure in healthy individuals', authors: 'Mifflin MD, St Jeor ST, Hill LA, et al.', year: 1990, journal: 'Am J Clin Nutr',
    evidence: 'original_study', topics: ['metabolism'], population: '498 adultos saudáveis',
    practical: 'Origem da equação de Mifflin-St Jeor usada aqui para estimar o gasto em repouso.',
    limitations: 'Equação populacional; erro individual relevante.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'frankenfield2005', pmid: '15883556', doi: '10.1016/j.jada.2005.02.005', url: pm('15883556'),
    title: 'Comparison of predictive equations for resting metabolic rate in healthy nonobese and obese adults: a systematic review', authors: 'Frankenfield D, Roth-Yousey L, Compher C', year: 2005, journal: 'J Am Diet Assoc',
    evidence: 'systematic_review', topics: ['metabolism'], population: 'Adultos não obesos e obesos',
    practical: 'Mifflin-St Jeor foi a equação mais precisa entre as avaliadas, mas ainda erra mais de 10% em parte das pessoas.',
    limitations: 'Populações predominantemente não atléticas.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'walsh2021', pmid: '33144349', doi: '10.1136/bjsports-2020-102025', url: 'https://bjsm.bmj.com/content/55/7/356',
    title: 'Sleep and the athlete: narrative review and 2021 expert consensus recommendations', authors: 'Walsh NP, Halson SL, Sargent C, et al.', year: 2021, journal: 'Br J Sports Med',
    evidence: 'consensus', topics: ['sleep', 'recovery'], population: 'Atletas',
    practical: 'Recomenda avaliar sono regularmente, priorizar duração e regularidade, educação em higiene do sono e encaminhamento para avaliação quando há sinais de distúrbio.',
    limitations: 'Revisão narrativa com consenso; baseada em evidências de qualidade variável.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'watson2015', pmid: '25979105', doi: '10.5664/jcsm.4758', url: pm('25979105'),
    title: 'Recommended Amount of Sleep for a Healthy Adult: A Joint Consensus Statement of the American Academy of Sleep Medicine and Sleep Research Society', authors: 'Consensus Conference Panel (Watson NF et al.)', year: 2015, journal: 'J Clin Sleep Med',
    evidence: 'consensus', topics: ['sleep'], population: 'Adultos de 18 a 60 anos',
    practical: 'Adultos devem dormir 7 h ou mais por noite regularmente; dormir mais pode ser apropriado para quem se recupera de déficit de sono ou de alta carga física.',
    limitations: 'Consenso de especialistas baseado em evidência observacional.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'drake2013', pmid: '24235903', doi: '10.5664/jcsm.3170', url: pm('24235903'),
    title: 'Caffeine effects on sleep taken 0, 3, or 6 hours before going to bed', authors: 'Drake C, Roehrs T, Shambroom J, Roth T', year: 2013, journal: 'J Clin Sleep Med',
    evidence: 'rct', topics: ['caffeine', 'sleep'], population: '12 adultos saudáveis, 400 mg de cafeína',
    practical: '400 mg de cafeína mesmo 6 h antes de dormir reduziram o sono total em mais de 1 h — base para o horário limite de cafeína.',
    limitations: 'Amostra pequena; dose alta.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'stutz2019', pmid: '30374942', doi: '10.1007/s40279-018-1015-0', url: pm('30374942'),
    title: 'Effects of Evening Exercise on Sleep in Healthy Participants: A Systematic Review and Meta-Analysis', authors: 'Stutz J, Eiholzer R, Spengler CM', year: 2019, journal: 'Sports Med',
    evidence: 'meta_analysis', topics: ['sleep', 'training'], population: 'Adultos saudáveis',
    practical: 'Exercício noturno em geral não prejudica o sono; exceção: exercício vigoroso terminado menos de 1 h antes de deitar.',
    limitations: 'Estudos pequenos e heterogêneos.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'phillips2017', pmid: '28607474', doi: '10.1038/s41598-017-03171-4', url: pm('28607474'),
    title: 'Irregular sleep/wake patterns are associated with poorer academic performance and delayed circadian and sleep/wake timing', authors: 'Phillips AJK, Clerx WM, O’Brien CS, et al.', year: 2017, journal: 'Sci Rep',
    evidence: 'original_study', topics: ['sleep'], population: 'Universitários',
    practical: 'Irregularidade de horários se associa a atraso circadiano e pior desempenho — base para monitorar regularidade, não só duração.',
    limitations: 'Observacional; não estabelece causalidade.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'mah2011', pmid: '21731144', doi: '10.5665/SLEEP.1132', url: pm('21731144'),
    title: 'The effects of sleep extension on the athletic performance of collegiate basketball players', authors: 'Mah CD, Mah KE, Kezirian EJ, Dement WC', year: 2011, journal: 'Sleep',
    evidence: 'original_study', topics: ['sleep', 'recovery'], population: '11 jogadores universitários de basquete',
    practical: 'Estender a oportunidade de sono (meta de 10 h na cama) melhorou desempenho e humor.',
    limitations: 'Amostra muito pequena, sem grupo controle independente.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'ferraciolioda2013', pmid: '23691095', doi: '10.1371/journal.pone.0063773', url: pm('23691095'),
    title: 'Meta-analysis: melatonin for the treatment of primary sleep disorders', authors: 'Ferracioli-Oda E, Qawasmi A, Bloch MH', year: 2013, journal: 'PLoS One',
    evidence: 'meta_analysis', topics: ['sleep', 'sleep_supplements'], population: 'Adultos e crianças com distúrbios primários do sono',
    practical: 'Melatonina reduziu a latência do sono em ~7 min e aumentou o tempo total em ~8 min em média — efeito pequeno.',
    limitations: 'População com distúrbios do sono; não se aplica diretamente a quem não tem diagnóstico.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'abbasi2012', pmid: '23853635', url: pm('23853635'),
    title: 'The effect of magnesium supplementation on primary insomnia in elderly: A double-blind placebo-controlled clinical trial', authors: 'Abbasi B, Kimiagar M, Sadeghniiat K, et al.', year: 2012, journal: 'J Res Med Sci',
    evidence: 'rct', topics: ['sleep_supplements', 'magnesium'], population: '46 idosos com insônia',
    practical: 'Melhoras modestas em medidas de sono em idosos; evidência não se transfere diretamente para adultos jovens.',
    limitations: 'Amostra pequena, população idosa, possível deficiência prévia.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'hidese2019', pmid: '31623400', doi: '10.3390/nu11102362', url: pm('31623400'),
    title: 'Effects of L-Theanine Administration on Stress-Related Symptoms and Cognitive Functions in Healthy Adults: A Randomized Controlled Trial', authors: 'Hidese S, Ogawa S, Ota M, et al.', year: 2019, journal: 'Nutrients',
    evidence: 'rct', topics: ['sleep_supplements'], population: '30 adultos saudáveis, 4 semanas',
    practical: 'Alguns desfechos subjetivos de estresse e sono melhoraram; evidência preliminar.',
    limitations: 'Amostra pequena; desfechos autorrelatados.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'roberts2015', pmid: '26174323', doi: '10.1113/JP270570', url: pm('26174323'),
    title: 'Post-exercise cold water immersion attenuates acute anabolic signalling and long-term adaptations in muscle to strength training', authors: 'Roberts LA, Raastad T, Markworth JF, et al.', year: 2015, journal: 'J Physiol',
    evidence: 'rct', topics: ['recovery', 'hypertrophy'], population: 'Homens ativos, 12 semanas',
    practical: 'Imersão em água fria logo após o treino, de forma regular, atenuou ganhos de massa e força. Se hipertrofia é prioridade, evite o hábito após treinos de força.',
    limitations: 'Amostra pequena; protocolo específico (10 °C, 10 min).', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'wiewelhove2019', pmid: '31024339', doi: '10.3389/fphys.2019.00376', url: pm('31024339'),
    title: 'A Meta-Analysis of the Effects of Foam Rolling on Performance and Recovery', authors: 'Wiewelhove T, Döweling A, Schneider C, et al.', year: 2019, journal: 'Front Physiol',
    evidence: 'meta_analysis', topics: ['recovery'], population: 'Adultos ativos',
    practical: 'Rolo de espuma pode reduzir levemente a percepção de dor muscular; efeitos sobre desempenho são pequenos.',
    limitations: 'Efeitos pequenos; qualidade dos estudos variável.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'dupuy2018', pmid: '29755363', doi: '10.3389/fphys.2018.00403', url: pm('29755363'),
    title: 'An Evidence-Based Approach for Choosing Post-exercise Recovery Techniques to Reduce Markers of Muscle Damage, Soreness, Fatigue, and Inflammation: A Systematic Review With Meta-Analysis', authors: 'Dupuy O, Douzi W, Theurot D, et al.', year: 2018, journal: 'Front Physiol',
    evidence: 'meta_analysis', topics: ['recovery'], population: 'Adultos ativos e atletas',
    practical: 'Massagem foi a técnica mais eficaz para reduzir dor muscular e fadiga percebida; efeitos são sobre sintomas, não sobre "acelerar o reparo".',
    limitations: 'Desfechos majoritariamente subjetivos.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'acsm2007', pmid: '17277604', doi: '10.1249/mss.0b013e31802ca597', url: pm('17277604'),
    title: 'American College of Sports Medicine position stand. Exercise and fluid replacement', authors: 'American College of Sports Medicine (Sawka MN et al.)', year: 2007, journal: 'Med Sci Sports Exerc',
    evidence: 'position_stand', topics: ['hydration'], population: 'Adultos fisicamente ativos',
    practical: 'Necessidade hídrica varia com clima, sudorese e duração do exercício; evitar tanto desidratação excessiva (>2% do peso) quanto ingestão exagerada de água.',
    limitations: 'Foco em exercício prolongado; menos aplicável a sessões curtas de musculação.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'demay2024', pmid: '38828931', doi: '10.1210/clinem/dgae290', url: pm('38828931'),
    title: 'Vitamin D for the Prevention of Disease: An Endocrine Society Clinical Practice Guideline', authors: 'Demay MB, Pittas AG, Bikle DD, et al.', year: 2024, journal: 'J Clin Endocrinol Metab',
    evidence: 'guideline', topics: ['vitamin_d', 'supplements'], population: 'População geral',
    practical: 'Para adultos saudáveis de 19–74 anos, a diretriz sugere não suplementar acima da ingestão recomendada nem fazer dosagem rotineira de 25(OH)D sem indicação.',
    limitations: 'Diretriz de prevenção de doenças; não aborda desempenho esportivo.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  {
    id: 'wackerhage2019', pmid: '30335577', doi: '10.1152/japplphysiol.00685.2018', url: pm('30335577'),
    title: 'Stimuli and sensors that initiate skeletal muscle hypertrophy following resistance exercise', authors: 'Wackerhage H, Schoenfeld BJ, Hamilton DL, et al.', year: 2019, journal: 'J Appl Physiol',
    evidence: 'narrative_review', topics: ['hypertrophy'], population: 'Revisão mecanística',
    practical: 'Tensão mecânica é o principal estímulo para hipertrofia; séries próximas da falha recrutam e tensionam mais fibras.',
    limitations: 'Revisão mecanística; tradução prática é inferida.', verifiedAt: V, verification: 'pubmed_esummary',
  },
  // Institutional / reference sources (links provided by the specification; not re-fetched in this build)
  {
    id: 'ods_exercise', url: 'https://ods.od.nih.gov/factsheets/ExerciseAndAthleticPerformance-HealthProfessional/', title: 'Dietary Supplements for Exercise and Athletic Performance — Fact Sheet for Health Professionals',
    authors: 'NIH Office of Dietary Supplements', year: 2025, journal: 'NIH ODS', evidence: 'reference_standard', topics: ['supplements', 'safety'], population: 'Adultos',
    practical: 'Resumo por ingrediente da evidência, segurança e doses estudadas de suplementos para exercício.', limitations: 'Atualizado periodicamente — consulte a data na página.',
    verifiedAt: V, verification: 'institutional_link_not_refetched',
  },
  {
    id: 'ods_home', url: 'https://ods.od.nih.gov/', title: 'NIH Office of Dietary Supplements — Fact sheets', authors: 'NIH ODS', year: 2025, journal: 'NIH ODS',
    evidence: 'reference_standard', topics: ['micronutrients', 'supplements'], population: 'População geral',
    practical: 'Fichas de cada vitamina e mineral com RDA/AI/UL, fontes e riscos.', limitations: 'Valores de referência dos EUA (NASEM).', verifiedAt: V, verification: 'institutional_link_not_refetched',
  },
  {
    id: 'nasem_dri', url: 'https://www.ncbi.nlm.nih.gov/books/NBK545442/', title: 'Dietary Reference Intakes — Summary tables (RDA, AI, UL)',
    authors: 'National Academies of Sciences, Engineering, and Medicine', year: 2019, journal: 'National Academies Press', evidence: 'reference_standard', topics: ['micronutrients'],
    population: 'População dos EUA e Canadá por faixa etária e sexo', practical: 'Fonte das metas de micronutrientes do app (homens 19–30 anos).',
    limitations: 'Referências populacionais para pessoas saudáveis; não são prescrições individuais.', verifiedAt: V, verification: 'institutional_link_not_refetched',
  },
  {
    id: 'ais_framework', url: 'https://www.ausport.gov.au/ais/nutrition/supplements', title: 'AIS Sports Supplement Framework', authors: 'Australian Institute of Sport', year: 2021, journal: 'AIS',
    evidence: 'consensus', topics: ['supplements'], population: 'Atletas', practical: 'Classifica suplementos em grupos A (forte evidência), B, C e D (proibidos/alto risco).',
    limitations: 'Contexto de esporte de alto rendimento.', verifiedAt: V, verification: 'institutional_link_not_refetched',
  },
  {
    id: 'anvisa_supl', url: 'https://www.gov.br/anvisa/pt-br/assuntos/alimentos/suplementos-alimentares/', title: 'Suplementos alimentares — ANVISA', authors: 'Agência Nacional de Vigilância Sanitária', year: 2025, journal: 'ANVISA',
    evidence: 'regulatory', topics: ['supplements', 'safety'], population: 'Brasil', practical: 'Regras brasileiras de composição, rotulagem e alegações de suplementos alimentares.',
    limitations: 'Regulação muda — confira a versão vigente.', verifiedAt: V, verification: 'institutional_link_not_refetched',
  },
  {
    id: 'anvisa_consultas', url: 'https://consultas.anvisa.gov.br/', title: 'Consultas ANVISA — situação de produtos', authors: 'ANVISA', year: 2025, journal: 'ANVISA',
    evidence: 'regulatory', topics: ['supplements'], population: 'Brasil', practical: 'Consulta da regularização de produtos.', limitations: 'Suplementos dispensados de registro podem não aparecer.',
    verifiedAt: V, verification: 'institutional_link_not_refetched',
  },
  {
    id: 'taco2011', url: 'https://www.nepa.unicamp.br/taco/', title: 'Tabela Brasileira de Composição de Alimentos (TACO) — 4ª edição revisada e ampliada', authors: 'NEPA/UNICAMP', year: 2011, journal: 'NEPA/UNICAMP',
    evidence: 'database', topics: ['nutrition', 'micronutrients'], population: 'Alimentos consumidos no Brasil', practical: 'Base dos 597 alimentos pré-carregados no app.',
    limitations: 'Não inclui vitaminas D, E, K, B5, B7, B12, folato, colina, selênio e iodo; algumas células não foram analisadas.', verifiedAt: V, verification: 'institutional_link_not_refetched',
  },
  {
    id: 'tbca', url: 'https://www.tbca.net.br/', title: 'Tabela Brasileira de Composição de Alimentos (TBCA)', authors: 'USP / FoRC', year: 2023, journal: 'TBCA', evidence: 'database', topics: ['nutrition', 'micronutrients'],
    population: 'Alimentos consumidos no Brasil', practical: 'Base mais completa em micronutrientes; ainda não integrada (sem API pública de download sob licença clara).',
    limitations: 'Integração pendente.', verifiedAt: V, verification: 'institutional_link_not_refetched',
  },
  {
    id: 'usda_fdc', url: 'https://fdc.nal.usda.gov/', title: 'USDA FoodData Central', authors: 'U.S. Department of Agriculture', year: 2025, journal: 'USDA', evidence: 'database', topics: ['nutrition', 'micronutrients'],
    population: 'Alimentos dos EUA', practical: 'Base de referência para alimentos não presentes na TACO; integração opcional futura (requer chave de API).',
    limitations: 'Integração pendente.', verifiedAt: V, verification: 'institutional_link_not_refetched',
  },
  {
    id: 'hc_docs', url: 'https://developer.android.com/health-and-fitness/health-connect', title: 'Health Connect — Android Developers', authors: 'Google', year: 2025, journal: 'Android Developers',
    evidence: 'reference_standard', topics: ['devices'], population: '—', practical: 'Documentação da integração com Health Connect.', limitations: '—', verifiedAt: V, verification: 'institutional_link_not_refetched',
  },
];

export const REFERENCE_INDEX: Record<string, ScientificReference> = Object.fromEntries(REFERENCES.map((r) => [r.id, r]));

export const LIBRARY_TOPICS: Record<string, string> = {
  hypertrophy: 'Hipertrofia',
  training_volume: 'Volume de treino',
  periodization: 'Periodização',
  nutrition: 'Nutrição esportiva',
  protein: 'Proteína',
  carbohydrates: 'Carboidratos',
  micronutrients: 'Micronutrientes',
  creatine: 'Creatina',
  supplements: 'Suplementos',
  caffeine: 'Cafeína',
  beta_alanine: 'Beta-alanina',
  vitamin_d: 'Vitamina D',
  magnesium: 'Magnésio',
  recovery: 'Recuperação muscular',
  sleep: 'Sono',
  sleep_supplements: 'Suplementos e sono',
  hydration: 'Hidratação',
  metabolism: 'Metabolismo',
  body_composition: 'Composição corporal',
  safety: 'Segurança',
  devices: 'Dispositivos',
  strength: 'Força',
  training: 'Treinamento',
};
