# Limitações conhecidas e integrações pendentes

Lista honesta do que **não** está completo ou não foi verificado nesta versão (3.0.0).

## Não testado em aparelho real

- **Health Connect**: a ponte Kotlin compila e segue a documentação oficial, mas não foi executada em um dispositivo (o ambiente de build não tem emulador nem aparelho). Fluxos de permissão, leitura de sono/peso e revogação precisam de validação em um Samsung com Health Connect.
- **Notificações, SQLite nativo, vibração, botão voltar, leitura de código de barras e edge-to-edge**: implementados e compilados no APK, mas validados apenas no build — não em aparelho. Use o checklist em `docs/ANDROID.md`.

## Dados

- **Alimentos:** apenas TACO 4ª ed. (597 itens) + cadastros do usuário. TACO não contém vitaminas D, E, K, B5, B7, B12, folato, colina, selênio e iodo — esses nutrientes aparecem como “dados insuficientes” salvo alimentos cadastrados com rótulo. **TBCA** e **USDA FoodData Central** não estão integradas (licença/chave de API pendentes).
- **Medidas caseiras:** não há conversões padrão (para não inventar pesos); o usuário cadastra as próprias.
- **Niacina:** TACO informa niacina pré-formada, não equivalentes de niacina (NE) — o total real tende a ser maior.
- **Sal de preparo** não é contabilizado pela TACO.
- **Código de barras:** procura somente nos alimentos cadastrados pelo usuário; nenhuma base externa (ex.: Open Food Facts) foi integrada.
- **Catálogo de suplementos:** 10 produtos, um ou mais de cada marca citada na especificação, verificados nas páginas oficiais dos fabricantes em 01/12/2026:
  - Rótulo completo (7): Growth (creatina 250 g, Creapure 250 g, whey concentrado 1 kg sabor Natural), DUX (creatina 300 g), Integralmédica (creatina 100% pura 300 g), Nutrify (100% Creatine 300 g, porção de 3 g), Essential Nutrition (Crealift 300 g, Creapure, porção de 3 g).
  - Rótulo **incompleto** (3): Max Titanium (creatina 300 g) e Vitafor (CREATINE 300 g) — a tabela nutricional não está no texto da página, provavelmente apenas em imagem; Optimum Nutrition (Gold Standard 100% Whey 909 g) — a página brasileira informa 24 g de proteína por porção, mas não o tamanho da porção nem a tabela, e o preço aparece como “$450.00” com moeda declarada USD, por isso **nenhum preço foi registrado**.
  - Preços mudam (vários estavam em promoção de Black Friday); a data de verificação é sempre exibida. Para outros produtos, use o formulário de cadastro.
- **Fotos de produtos** não são incluídas (direitos autorais); o usuário pode fotografar a própria embalagem.
- **ANVISA:** nenhum número de regularização foi verificado; o app orienta a consulta em consultas.anvisa.gov.br.
- **Referências institucionais** (NIH ODS, AIS, ANVISA, TACO, TBCA, USDA, Android) não foram reverificadas nesta versão; artigos do PubMed tiveram metadados verificados.
- **Valores de cafeína** das opções rápidas são estimativas típicas e marcadas como tal.

## Funcionalidades

- **Demonstrações de exercícios:** somente instruções em texto; vídeos/animações exigem fonte autorizada.
- **Ilustração anatômica:** estilizada (SVG próprio), não anatômica-detalhada.
- **Bloqueio do app** (biometria/PIN próprio): não implementado — use o bloqueio do Android/Pasta Segura.
- **Sincronização em nuvem:** não implementada por design (local-first). A camada `StorageAdapter` permite adicionar um backend (ex.: Supabase) sem alterar o domínio.
- **Interações medicamentosas:** o app não possui base validada e não afirma detectá-las.
- **Leitura automática de rótulos (OCR):** não implementada; a foto do rótulo serve como referência para digitação.
- **Lembretes na versão web:** ficam salvos mas não disparam (apenas Android).
- **Índice de recuperação, pesos e limites:** suposições ilustrativas do produto, não validadas clinicamente.

## Build

- O plugin `@capacitor-community/sqlite` adiciona `USE_BIOMETRIC`/`USE_FINGERPRINT` ao manifesto final, embora o app não use biometria.

- APK de **release assinado** depende da sua chave (instruções em `docs/ANDROID.md`); este repositório gera o APK de depuração.
- O bundle JavaScript principal (~500 kB) e o de gráficos (~490 kB) poderiam ser divididos ainda mais.
