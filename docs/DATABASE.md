# Esquema de dados

**Fonte única:** `src/domain/schemas.ts` (Zod). Tipos TypeScript são inferidos; toda escrita é validada (`Store.upsert`) e todo backup é validado por completo antes de substituir dados (`Store.validateBackup`).

## Armazenamento

| Plataforma | Backend | Arquivo |
|---|---|---|
| Android | SQLite nativo (`@capacitor-community/sqlite`), diretório privado do app | `src/storage/sqlite.ts` |
| Web | IndexedDB (`idb`) | `src/storage/indexeddb.ts` |
| Testes | Memória | `src/storage/memory.ts` |

Interface comum `StorageAdapter` (`src/storage/adapter.ts`): documentos JSON por coleção, chaveados por `id`.

```sql
-- SQLite (v1)
CREATE TABLE records (
  collection TEXT NOT NULL,
  id         TEXT NOT NULL,
  data       TEXT NOT NULL,      -- JSON validado pelo schema Zod da coleção
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (collection, id)
);
CREATE INDEX idx_records_collection ON records(collection);
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);   -- schemaVersion
```

IndexedDB: object store `records` com chave `[collection, id]` + índice `by_collection`; store `meta`.

## Migrações (`src/storage/migrations.ts`)

`meta.schemaVersion` controla migrações idempotentes:

| Versão | Conteúdo |
|---|---|
| 1 | Dados iniciais: perfil (63,90 kg / 174 cm / 25 a), preferências, plano nutricional inicial, **uma** pesagem de linha de base (data de instalação — sem histórico fabricado), 4 treinos, plano de creatina 3 g/dia, lembretes desativados |
| 2 | Catálogo verificado de suplementos (não sobrescreve produtos editados) |
| 4 | Horário de sono 23:30–07:30 (cafeína até 15:30, rotina a partir de 22:00, silêncio 23:30–07:30, café da manhã 08:00). Só altera valores ainda iguais ao padrão anterior |
| 3 | Demais marcas do catálogo (DUX, Integralmédica, Nutrify, Essential Nutrition, Vitafor, Optimum Nutrition) — mesma regra: só insere ids ausentes |

## Coleções

| Coleção | Entidade | Observações |
|---|---|---|
| `profile` | UserProfile | id fixo `me`; alergias, condições, medicamentos e restrições opcionais |
| `preferences` | UserPreferences | metas de sono, hidratação, silêncio, refeições, rotinas, metas de volume, tema |
| `nutritionPlans` | NutritionPlanVersion | `active · superseded · proposed · rejected`; origem; motivo; evidências; `previousId` — histórico completo |
| `foods` | Food | alimentos do usuário e receitas (TACO fica em `src/data/foods/taco.json`, somente leitura); `unknown`, `traces`, `notApplicable`, `verification`, `barcode`, `portions` |
| `foodLogs` | FoodLog | `snapshot` do alimento no momento do registro; foto opcional |
| `savedMeals` | SavedMeal | |
| `mealPlan` | MealPlanEntry | planejamento futuro |
| `measurements` | BodyMeasurement | peso, 13 circunferências, % gordura (com método), condições, origem (`manual · baseline · health_connect`) |
| `photos` | ProgressPhoto | JPEG redimensionado, armazenado localmente |
| `hydration` | HydrationLog | |
| `templates` | WorkoutTemplate (Workout) | exercícios planejados: séries, faixa de reps, RIR, descanso |
| `sessions` | WorkoutSession | `sets[]` (WorkoutSet: aquecimento/trabalho, carga, reps, RIR), substituições, esforço |
| `customExercises` | Exercise personalizado | biblioteca padrão em `src/domain/training.ts` |
| `checkins` | RecoveryCheckIn | matinal/noturno, dor por músculo (MuscleFatigueLog), dor incomum |
| `sleep` | SleepLog | noite/cochilo; instantes ISO; fatores; campos de dispositivo (`deviceAsleepMin`, `deviceStages`, `deviceOrigin`) |
| `caffeine` | CaffeineLog | `verified` distingue rótulo de estimativa |
| `routineLogs` | SleepRoutine (execução) | `id = data:tipo` |
| `supplementProducts` | SupplementProduct + SupplementNutritionLabel + SupplementPrice | rótulo por porção, fonte, data de verificação, ANVISA, `labelHistory` |
| `supplementPlans` | SupplementPlan | dose, horários, lembretes |
| `supplementIntakes` | SupplementIntake | `id = plano:data:horário` (sem duplicatas); snapshot do rótulo; nutrientes da ingestão |
| `supplementInventory` | SupplementInventory | embalagem aberta, preço pago |
| `adverseEffects` | | |
| `reminders` | Reminder | |
| `checklist` | ajustes manuais do checklist | `id = data:tarefa` |
| `healthRecords` | ImportedHealthRecord | `id = hc_<tipo>_<uid>` — prevenção de duplicatas |
| `syncState` | HealthDataSource | última sincronização, erros, permissões |
| `recDecisions` | DailyRecommendation (decisões) | recomendações dispensadas por dia |

Entidades derivadas (calculadas, não persistidas): `RecoveryEstimate`, `DailyRecommendation`, `GoalMilestone`, `MicronutrientReference` (`src/domain/nutrients.ts`), `SupplementIngredient`/`SupplementEvidence` (`src/data/ingredients.ts`), `ScientificReference` (`src/data/references.ts`), `MuscleGroup` (`src/domain/training.ts`).

## Convenções

- Identificadores estáveis (`crypto.randomUUID`, com prefixo por tipo).
- Instantes em ISO-8601 UTC; dias como `YYYY-MM-DD` no fuso do perfil (America/Fortaleza por padrão).
- Nenhuma coleção mistura dados de domínio com UI.
