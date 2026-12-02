# Hypertrophy OS 3.0

Sistema operacional pessoal de ciência esportiva para **hipertrofia, nutrição, suplementação, sono e recuperação** — app Android (Capacitor) com versão web responsiva. Local-first, offline, sem conta, sem IA paga.

> Ferramenta pessoal de bem-estar e treino. **Não** diagnostica condições médicas, deficiências nutricionais ou distúrbios do sono.

## O que o app responde todo dia

1. Estou comendo o suficiente para meu objetivo? → **Nutrição**, **Nutrição Adaptativa**
2. Estou consumindo macro e micronutrientes adequados? → **Micronutrientes / Mapa nutricional**
3. Quais suplementos realmente podem me ajudar? → **Supplement Lab**
4. Estou descansado e recuperado para treinar hoje? → **Minha recuperação hoje**, **Recovery Lab**, **Sleep Lab**
5. O que priorizar hoje? → **Recomendações diárias** e **Checklist**

## Módulos

| Módulo | Destaques |
|---|---|
| Visão Geral | “Minha recuperação hoje” com selos de procedência (medido · autorrelato · estimativa · dispositivo · sem dados), nutrição, peso, treino, água, suplementos, micronutrientes, checklist e recomendações |
| Treinamento | Upper/Lower 4×/semana, execução com timer de descanso, RIR, aquecimento, substituições, recordes, 1RM estimado, progressão conservadora, volume direto × indireto, modo adaptação |
| Especialização de braços | Bíceps, braquial, tríceps, antebraços: volume, frequência, força, circunferências E/D |
| Nutrição | Diário com 597 alimentos TACO, busca sem acento, código de barras (Android), cadastro por rótulo, receitas pelo peso final, refeições salvas, cópia de refeições, cru × cozido, fotos, planejamento e exemplo de dia **calculado** |
| Micronutrientes | 24 micronutrientes + sódio, RDA/AI/UL com escopo, médias 7/30 dias, completude dos dados, alimentos × suplementos, Mapa nutricional |
| Nutrição Adaptativa | Mifflin-St Jeor, GET com incerteza, média móvel, tendência de 14 dias, propostas explicáveis com aprovação, simulação, histórico de versões, revisão de objetivo aos 68 kg |
| Supplement Lab | Motor determinístico com 6 estados, alimentos primeiro, catálogo verificado, comparação (R$/g de creatina real, % proteína, R$/g proteína), “Por que faz sentido para mim?”, planos, estoque, custos, efeitos adversos, ingestão combinada × UL |
| Creatina | 3 g/dia aprovados, referência 0,05 g/kg (3,195 g) separada, adesão, sem duplicatas, estoque, custo mensal |
| Recovery Lab | Índice heurístico transparente (opcional), mapa anatômico acessível, check-in < 1 min, fadiga, protocolos com evidência, planejador de dias de recuperação |
| Sleep Lab | Diário (atravessa meia-noite), tempo na cama × sono, regularidade, 7/30/90 dias, rotina noturna com timers e respiração guiada, modo noturno, cafeína com curva educativa, “Por que não estou acordando descansado?” |
| Hidratação · Evolução Corporal · Relatórios · Biblioteca · Configurações | Metas por dia de treino; peso/medidas/fotos privadas antes-depois; relatório semanal de hipertrofia e recuperação, CSV e impressão; 40 referências; backup/restauração/exclusão, lembretes, Health Connect |

## Início rápido

```bash
npm ci
npm run dev        # web
npm test           # 110 testes
npm run android:apk  # APK de depuração (requer JDK 21 + Android SDK)
```

## Documentação

- [Ambiente de desenvolvimento](docs/SETUP.md)
- [Android: build, instalação, release assinado, AAB, Health Connect](docs/ANDROID.md)
- [Esquema de dados](docs/DATABASE.md)
- [Metodologia de cálculos e recomendações](docs/METHODOLOGY.md)
- [Referências científicas](docs/REFERENCES.md)
- [Relatório de testes](docs/TESTING.md)
- [Backup e restauração](docs/BACKUP.md)
- [Limitações conhecidas e integrações pendentes](docs/LIMITATIONS.md)

## Princípios aplicados

Evidência antes de suposições · comida antes de suplementos · recuperação antes de volume · nada muda nas metas, no treino ou na suplementação sem aprovação · dados ausentes nunca viram zero · nenhum histórico fabricado (o único peso inicial é 63,90 kg na data da instalação) · privacidade local por padrão.

## Fontes de dados

- **TACO** 4ª ed. revisada e ampliada (NEPA/UNICAMP, 2011), via transcrição MIT de [raulfdm/taco-api](https://github.com/raulfdm/taco-api), convertida preservando traços, “não aplicável” e “não analisado”.
- **DRI** NASEM (homens 19–30 anos).
- Catálogo de 10 suplementos (8 marcas: Growth, DUX, Integralmédica, Max Titanium, Vitafor, Essential Nutrition, Nutrify, Optimum Nutrition) verificado nas páginas oficiais dos fabricantes em 01/12/2026; rótulos que não estavam nas páginas ficam marcados como incompletos.
- Referências PubMed com metadados conferidos via NCBI E-utilities.
