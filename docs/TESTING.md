# Relatório de testes

Executado em 2026-12-01 no ambiente de build (Linux, Node 22, JDK 21, Android SDK 36, Chromium/Playwright). Somente resultados efetivamente executados estão marcados como aprovados.

## Resumo

| Camada | Comando | Resultado |
|---|---|---|
| TypeScript estrito | `npm run typecheck` | ✅ sem erros |
| Unitários + integração | `npm test` | ✅ **107/107** em 9 arquivos |
| E2E (build de produção, Chromium 390×844, fuso America/Fortaleza) | `npm run test:e2e` | ✅ **13/13** verificações |
| Varredura de rotas (32 telas) | Playwright | ✅ todas renderizam; 0 erros de console; 0 rolagem horizontal a 390 px |
| Acessibilidade automatizada (nomes acessíveis de botões, switches, rádios, campos, imagens) | Playwright | ✅ 0 pendências após correção de 23 campos sem rótulo e 3 switches sem nome |
| Build web | `npm run build` | ✅ |
| APK de depuração | `./gradlew assembleDebug` | ✅ `app-debug.apk` gerado (ver seção Android) |
| AAB de release (não assinado) | `./gradlew bundleRelease` | ✅ `app-release.aab` gerado (21,3 MB) |
| Execução em aparelho/emulador Android | — | ⚠️ **não executado** (sem dispositivo/emulador no ambiente) |

## Testes unitários e de integração (`src/domain/__tests__/`)

| Arquivo | Testes | Cobertura principal |
|---|---|---|
| `nutrition.test.ts` | 10 | 125×4+330×4+70×9 = 2.450; inconsistência detectada; escala de porção; **ausentes ≠ zero**; completude ponderada por massa; suplemento somado sem dupla contagem; snapshot preserva histórico; cru × cozido na TACO; “não analisado” = desconhecido; receitas pelo peso final |
| `metabolic.test.ts` | 7 | IMC 21,1; Mifflin 1.606,5 kcal; proteína 102,2–140,6 g; ganho 160–320 g/sem; recálculo com novo peso; `buildPlan` sempre consistente; previsão exige tendência positiva |
| `adaptive.test.ts` | 12 | média móvel (≥ 3 pesagens; média intradiária); tendência exige 6 pontos/10 dias; regressão kg/sem; **uma pesagem nunca muda nada**; estagnação + registros completos → +150 kcal com macros consistentes e proteína mantida; registros incompletos → sem proposta; carência de 14 dias; ganho rápido → redução; dentro da faixa → nada; **68 kg → revisão de objetivo**; uma proposta pendente por vez |
| `training.test.ts` | 20 | volume direto do programa dentro das 11 metas; indireto distinto; exercício multi-músculo conta uma vez por grupo; modo adaptação reduz volume e eleva RIR; biblioteca completa; Epley com RIR; aquecimento e sessões abandonadas ignorados; progressão por RIR; **progressão bloqueada com recuperação reduzida**; recordes |
| `recovery_sleep.test.ts` | 14 | pesos somam 100%; dados insuficientes sem check-in/sono; índice com renormalização (cobertura 85%); **dor incomum sempre alerta**; mapa sem sessões = dados insuficientes; **sono atravessando a meia-noite**; latência e despertares; tempo na cama ≠ sono; cochilos fora do resumo; formulário mapeia horários da véspera; meia-vida da cafeína; cafeína após o limite; análise exige ≥ 5 noites; pausas respiratórias → orientação profissional |
| `supplements.test.ts` | 15 | **creatina 3 g aprovados**; referência **3,195 g**; peso não muda a dose; 300 g = 100 dias, 90 g/mês, custo mensal; custo por g de creatina real; IDs sem duplicata; estoque e adesão; proteína 100 vs 125 g → **faltam ~25 g** com alimentos primeiro; meta atingida → desnecessário; dados insuficientes; condição renal → avaliação profissional; estimulantes baixa prioridade; suplementos de sono nunca recomendados; ferro/vit. D → avaliação; magnésio suplementar > UL → alerta |
| `storage.test.ts` | 6 | linha de base 63,90 kg única (**nunca 56 kg**); rejeição de registros inválidos; persistência e recarga via IndexedDB sem re-seed; backup validado antes de substituir; restaurar backup v2 aplica a migração v3; backup de versão mais nova é recusado |
| `time.test.ts` | 4 | dia local × UTC; relógio ↔ instante em Fortaleza; fuso com horário de verão; aritmética de calendário |
| `integration.test.ts` | 19 | migrações v2/v3 do catálogo (v3 preserva produto editado pelo usuário); todas as 8 marcas da especificação presentes; creatina por porção = peso da porção nos rótulos de creatina pura; custo por g de creatina nos produtos de 3 g; campos não verificados permanecem vazios (Vitafor, Optimum Nutrition); métricas reais do catálogo (R$/g de creatina, 80% proteína) e ausência de métricas sem rótulo; silêncio noturno atravessando meia-noite e lembretes desativados; instalação nova sem dados fabricados; mensagem de proteína com valores reais; ajuste manual do checklist prevalece; relatório semanal lista dados faltantes; integridade de referências e substituições |

## E2E (`scripts/e2e-smoke.cjs`)

1. Onboarding conclui · 2. Recuperação mostra “Dados insuficientes” na primeira execução · 3. Registro de alimento TACO no diário · 4. Energia do dia = 159 kcal (valor TACO do peito de frango grelhado) · 5. Água +500 ml · 6. Check-in salvo e diário de sono aberto · 7. Sono 22:15→06:30 = 8 h 15 de oportunidade e 8 h estimadas · 8. Índice de recuperação calculado após check-in + sono · 9. Série registrada e timer de descanso · 10. Sessão concluída · 11. Creatina registrada · 12. **Dados persistem após recarregar** · 13. Nenhum erro de runtime/console.

## Android

| Verificação | Resultado |
|---|---|
| `cap sync` com 8 plugins (app, haptics, local-notifications, status-bar, splash-screen, filesystem, sqlite, barcode-scanning) | ✅ |
| Compilação Kotlin (`HealthConnectPlugin.kt`, `PermissionsRationaleActivity.kt`) | ✅ (após renomear `requestPermissions` → `requestHealthPermissions`, que colidia com o método da classe base) |
| `assembleDebug` | ✅ `app-debug.apk` (39,9 MB), `com.hypertrophyos.app` 3.0.0 (3000), minSdk 26, targetSdk 36, assinatura de debug válida (`apksigner verify`), classe `HealthConnectPlugin` presente no dex, web app empacotado em `assets/public` |
| `bundleRelease` (AAB não assinado; assinatura via `keystore.properties`) | ✅ |
| Permissões no manifesto final | INTERNET, CAMERA, 7 leituras do Health Connect, VIBRATE, POST_NOTIFICATIONS, SCHEDULE_EXACT_ALARM, RECEIVE_BOOT_COMPLETED, WAKE_LOCK, ACCESS_NETWORK_STATE; USE_BIOMETRIC/USE_FINGERPRINT são mescladas pelo plugin SQLite (não usadas pelo app) |
| Instalação, inicialização, persistência SQLite, notificações, permissões, botão voltar, Health Connect, revogação | ⚠️ **não testados** — sem aparelho/emulador. Use o checklist de `docs/ANDROID.md`. |

Falhas transitórias observadas: downloads do Maven Central retornaram HTTP 429 durante a resolução de dependências; resolvido com novas tentativas (sem alterar código).

## Validação manual de cálculos

- IMC 63,9 / 1,74² = 21,11 ✓ · TMB = 639 + 1.087,5 − 125 + 5 = 1.606,5 ✓ · Proteína 125 / 63,9 = 1,96 g/kg ✓
- Exemplo de dia (TACO, calculado em tempo real): 2.467 kcal · 137 g P · 330 g C · 68 g G · 49 g fibra — exibido com as diferenças para a meta.
- Paleta de gráficos validada (faixa de luminosidade, croma, separação CVD, contraste) nos temas escuro e claro.
