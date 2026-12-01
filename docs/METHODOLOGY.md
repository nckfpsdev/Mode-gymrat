# Metodologia de cálculos e recomendações

Todo o núcleo é **determinístico** (sem serviços de IA pagos), roda offline e vive em `src/domain/` — separado da interface. Cada número exibido carrega sua procedência:

| Selo na UI | Significado |
|---|---|
| **Medido** | Medição objetiva que você registrou (balança, fita) |
| **Autorrelato** | Percepção subjetiva (energia, dor, qualidade do sono) |
| **Estimativa** | Calculado pelo app — não é medição |
| **Dispositivo** | Importado via Health Connect — estimativa do aparelho, não clínica |
| **Sem dados** | Não registrado (nunca tratado como zero) |

---

## 1. Nutrição (`nutrition.ts`)

- **Escala de porção:** `valor = valor_por_referência × quantidade / referência` (g ou ml).
- **Atwater 4/4/9:** `kcal = 4·P + 4·C + 9·G`. Planos são sempre construídos para que essa igualdade seja **exata** (`buildPlan` arredonda macros e recalcula kcal). Plano inicial: 125×4 + 330×4 + 70×9 = **2.450 kcal**.
- **Dados ausentes:** um nutriente desconhecido para um alimento não entra na soma e reduz a **completude** daquele nutriente. A completude é ponderada pela massa: `g registrados com valor conhecido / g registrados`. Micronutrientes com completude < 80% são exibidos como “dados insuficientes”.
- **TACO — semântica de células** (`scripts/build-taco.py`): número → valor; `Tr` (traço) → 0 e listado em `traces`; `NA` (não aplicável, ex.: fibra em carne, colesterol em vegetais) → 0 estrutural; célula em branco (não analisado) → **desconhecido**.
- **Histórico:** cada registro alimentar guarda um *snapshot* do alimento; editar/excluir o alimento não altera o passado. Rótulos de suplementos mantêm `labelHistory` e cada ingestão guarda o rótulo da época.
- **Cru × cozido:** cada alimento TACO tem `state` (raw/cooked/as_sold) derivado do nome; a UI avisa em que estado pesar.
- **Receitas:** soma dos ingredientes ÷ **peso final pronto** × 100. Nutriente desconhecido em qualquer ingrediente → desconhecido na receita.
- **Médias de 7/30 dias:** somente dias com registro (dias sem registro não viram zero).

## 2. Micronutrientes (`nutrients.ts`)

Referências NASEM (DRI) para homens 19–30 anos; tipo (RDA/AI) explícito. **Não são escaladas por peso corporal.** Limites superiores (UL) com escopo:

- `total`: alimentos + suplementos (ex.: cálcio, ferro, zinco, selênio, vit. D, B6, C).
- `supplemental`: apenas suplementos/fortificantes (magnésio 350 mg, niacina 35 mg, ácido fólico 1.000 mcg, vit. E 1.000 mg).
- `preformed`: vit. A — UL refere-se a retinol pré-formado.

Sódio: AI 1.500 mg e CDRR 2.300 mg (limite de redução de risco).
**Mapa nutricional:** possível lacuna = nutriente com completude ≥ 80% abaixo de 70% da referência em ≥ 60% dos dias avaliados (mín. 3 dias). Nunca é apresentado como deficiência.

## 3. Motor metabólico adaptativo (`metabolic.ts`, `adaptive.ts`)

- **TMB:** Mifflin-St Jeor — `10·kg + 6,25·cm − 5·idade + 5` (♂) / `−161` (♀). Para 63,9 kg/174 cm/25 a: **1.606,5 kcal**.
- **GET:** TMB × fator (1,2 / 1,375 / **1,55 padrão** / 1,725 / 1,9); exibido com faixa ±10%.
- **IMC:** `kg / m²` → 63,9 kg / 1,74² = **21,1**.
- **Proteína:** faixa 1,6–2,2 g/kg (125 g = 1,96 g/kg).
- **Ganho semanal escolhido:** 0,25–0,5%/sem → 160–320 g/sem a 63,9 kg. Superávit correspondente estimado com **7.000 kcal/kg** (suposição declarada).
- **Peso de referência:** média de 7 dias (≥ 3 pesagens); senão última pesagem; senão linha de base.
- **Tendência:** médias diárias → regressão linear de mínimos quadrados em 14 dias; exige ≥ 6 dias com pesagem cobrindo ≥ 10 dias.
- **Completude dos registros:** dias com energia registrada ≥ 60% da meta.

**Regras de proposta (nunca aplicadas sem aprovação):**

| Condição | Resultado |
|---|---|
| Média de 7 dias ≥ meta de peso | **Revisão de objetivo** (mesmos valores; nunca “continuar ganhando”) |
| Tendência indisponível | Dados insuficientes |
| Proposta pendente | Aguarda decisão |
| Dentro da faixa | Nenhum ajuste |
| < 14 dias desde a última mudança | Período de espera |
| Registros < 70% dos dias | “Melhore os registros antes” |
| Abaixo da faixa | +150 kcal (se tendência ≤ 0) ou +100 kcal |
| Acima da faixa | −100 kcal (ou −150 se > 1,5× o limite) |

Na proposta, proteína mantém o g/kg do plano (limitada a 1,6–2,2), gordura é mantida (mín. 0,6 g/kg) e carboidratos recebem o restante. Todas as versões (ativa, substituída, proposta, rejeitada) ficam no histórico.

## 4. Treinamento (`training.ts`)

- **Volume:** séries de trabalho **diretas** (músculo primário) comparadas às metas; **indiretas** (sinergistas) exibidas à parte; “fracionado” = direto + 0,5 × indireto, apenas como contexto. Um exercício que trabalha dois músculos do mesmo grupo (ex.: remada → dorsais) conta uma vez para o grupo.
- **Programa padrão** (pós-adaptação), séries diretas/semana: peito 8 · costas 11 · ombros 8 · bíceps 9 · tríceps 8 · antebraços 7 · quadríceps 10 · posteriores 10 · glúteos 8 · panturrilhas 8 · abdômen 5 — todos dentro das metas (verificado em teste).
- **Modo adaptação:** ~60% das séries (máx. 3 multiarticulares / 2 isolados), RIR ≥ 3.
- **1RM estimado:** Epley com `reps + RIR` como repetições até a falha; só calculado para ≤ 12 repetições efetivas.
- **Progressão (dupla, por RIR):** todas as séries no topo da faixa com RIR ≥ alvo → +menor incremento; séries mais perto da falha que o alvo → manter; caso contrário +1 repetição. **Recuperação reduzida → sempre “manter”.** Volume nunca aumenta automaticamente.

## 5. Recuperação (`recovery.ts`)

Índice heurístico **opcional** 0–100 — pesos ilustrativos, não validados clinicamente, **não** é % de recuperação muscular.

| Componente | Peso | Normalização |
|---|---|---|
| Sono | 35% | 60% duração/meta mínima + 40% qualidade (1–5) |
| Dor e fadiga | 20% | média de (dor geral invertida 0–4, energia física 1–5) |
| Carga e descanso | 20% | < 24 h desde o treino: 50 · 24–48 h: 75 · > 48 h: 95; −10 se > 20 séries e < 48 h |
| Energia/prontidão | 10% | média de energia mental, motivação, estresse invertido |
| Nutrição (ontem) | 10% | média de min(1, kcal/meta) e min(1, proteína/meta) |
| Hidratação (ontem) | 5% | água / meta mínima |

Requisitos: check-in matinal **e** sono da noite. Componentes ausentes são removidos e os pesos renormalizados; cobertura < 65% → “Dados insuficientes”. Faixas: 80–100 favoráveis · 60–79 moderados · 40–59 reduzidos · < 40 baixos. **Dor incomum sempre gera alerta**, independentemente do índice.

**Mapa muscular:** dor relatada ≥ 1 → “dor relatada”; treinado < 48 h com ≥ 3 séries diretas → “possível fadiga residual”; 48 h–7 d → “favorável”; > 7 d → “sem treino recente”; sem nenhuma sessão → “dados insuficientes”. Sem contagens regressivas ou percentuais inventados.

**Fadiga (10 dias):** sinais = dor alta em ≥ 3 manhãs, ≥ 3 noites > 1 h abaixo da meta, motivação/energia baixas ≥ 3×, estresse alto ≥ 3×, ≥ 3 sessões com esforço ≥ 9/10, queda ≥ 5% no 1RM estimado em ≥ 2 exercícios, ≥ 4 dias < 80% da energia. ≥ 2 sinais → sugerir reduzir intensidade; ≥ 3 → considerar deload. Não diagnostica overtraining.

## 6. Sono (`sleep.ts`)

- Tempo na cama = saiu da cama − deitou · oportunidade = despertar final − tentou dormir · **sono estimado = oportunidade − latência − tempo acordado** · eficiência = sono / tempo na cama. Instantes absolutos → atravessa meia-noite corretamente; horários do formulário anteriores ao despertar pertencem ao dia anterior.
- Diário manual nunca infere estágios; estágios aparecem só quando importados (rotulados como estimativa do dispositivo).
- **Regularidade:** desvio-padrão do ponto médio do sono (≥ 3 noites): ≤ 30 min regular, ≤ 60 variável, > 60 irregular.
- **Cafeína (educativo):** `restante = dose × 0,5^(t / meia-vida)`, meia-vida ajustável 3–7 h (padrão 5 h), absorção ignorada; não é concentração sanguínea. Alerta para consumo após o horário limite, ≥ 50 mg estimados na hora de dormir ou > 400 mg/dia.
- **Sono não reparador (14 dias, ≥ 5 noites):** fatores = oportunidade < meta, irregularidade > 60 min, ≥ 2 despertares/noite, latência > 30 min, cafeína tardia em ≥ 25% das noites, treino < 3 h antes de deitar em ≥ 30%, estresse alto ≥ 3×, ambiente desfavorável ≥ 30%, telas ≥ 40%, álcool. **Sinais de alerta** (→ orientação de avaliação profissional): ≥ 4 noites não reparadoras com duração adequada, sonolência alta ≥ 5×, ronco alto, pausas respiratórias testemunhadas, cefaleia matinal ≥ 3×. Nenhum diagnóstico.
- **Associações:** compara noites com/sem cada fator, apenas com ≥ 3 noites em cada grupo; rotulado como associação.

## 7. Suplementos (`supplements.ts`)

Estados: *Relevante para meu objetivo · Pode ser útil conforme necessidade · Avaliação profissional recomendada · Desnecessário no momento · Dados insuficientes · Atenção a possíveis excessos.*

- Creatina → relevante (condição renal informada → avaliação profissional).
- Proteínas → média de proteína (≥ 3 dias registrados nos últimos 7). Lacuna ≤ 5% → desnecessário; senão condicional com alimentos primeiro e a lacuna em gramas (ex.: 100 g vs 125 g → “faltam ~25 g”).
- Hipercalórico/carboidrato → energia média < 90% da meta.
- Mg, Zn, Ca, vit. C → só com completude ≥ 80%; < 70% da referência → condicional (nunca “deficiência”).
- Vit. D e ferro → sempre avaliação profissional (status só por exame).
- Cafeína/pré-treinos → baixa prioridade (prioridade de sono). Beta-alanina, BCAA, glutamina, “boosters” → desnecessários com explicação.
- Sono (melatonina, glicina, L-teanina, magnésio) → apenas biblioteca educativa; nunca recomendados.
- **Ingestão combinada:** projeção diária dos planos ativos vs UL com o escopo correto; duplicidades (mesmo ingrediente, multivitamínico + mineral isolado) sinalizadas. O app **não** afirma detectar interações medicamentosas.
- **Creatina:** dose aprovada (3 g) separada da referência matemática (peso × 0,05 g/kg = 3,195 g a 63,9 kg), da faixa estudada (3–5 g) e da porção do produto (5 g). Peso não altera a dose. 300 g a 3 g/dia = 100 dias; 90 g/30 dias. Custo por grama de **creatina real**: `preço / (embalagem × ativo_por_porção / porção)`. Registro duplicado no mesmo dia/horário é bloqueado (`id = plano:data:horário`); dose esquecida nunca é dobrada.
- **Proteína em pó:** % proteína = proteína/porção; custo por g de proteína = `preço / (embalagem × fração proteica)`.

## 8. Recomendações diárias e checklist (`insights.ts`)

Cada recomendação traz: dados de apoio, explicação, confiança, limitações e ação. Prioridade: dor > sono+fadiga/excesso de UL > check-in > lacuna de proteína > ajuste adaptativo > cafeína > hidratação > estoque. Podem ser dispensadas por dia.

Checklist automático: só marca quando os registros sustentam (`auto = null` quando ainda não há como saber); ajuste manual tem prioridade e pode ser revertido. Energia 95–110%, proteína ≥ 95%, carbo 90–115% e gordura 85–120%, ≥ 2 registros de frutas/verduras, água ≥ meta mínima, treino concluído (dias de recuperação: confirmação manual), todos os suplementos ativos registrados, nenhuma cafeína após o limite (avaliado após o horário), check-in, ≥ 80% da rotina noturna, sono ≥ meta (avaliado na manhã seguinte).

## 9. Visualização

Paleta de séries validada com verificador de cores (faixa de luminosidade, croma, separação para daltonismo, contraste) em cada tema: proteína `#6B94EE`/`#3F6FD8`, carboidrato `#2FA88A`/`#1F8A6E`, gordura `#D08A3A`/`#B26E1E` (escuro/claro). Linhas de 2 px, um único eixo Y, grade discreta, tooltip, legenda para ≥ 2 séries e **visualização em tabela** em todo gráfico. Estados do mapa muscular usam padrão hachurado + legenda textual (nunca apenas cor).
