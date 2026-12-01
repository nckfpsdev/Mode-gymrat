# Ambiente de desenvolvimento

## Pré-requisitos

- Node.js 22 e npm 10
- (Android) JDK 21, Android SDK (platform 36, build-tools 36.0.0)
- (Testes E2E) Playwright com Chromium disponível

Nenhuma chave de API, conta ou variável de ambiente é necessária: o app funciona 100% offline.

## Comandos

```bash
npm ci                 # dependências (use --legacy-peer-deps se o npm reclamar de peer deps)
npm run dev            # servidor de desenvolvimento (http://localhost:5173)
npm run typecheck      # TypeScript estrito
npm test               # testes unitários/integração (Vitest)
npm run build          # build de produção em dist/
npm run test:e2e       # smoke test E2E no build de produção (Playwright)
npm run android:sync   # build + cap sync
npm run android:apk    # APK de depuração
node scripts/gen-references.mjs                 # regenera docs/REFERENCES.md
python3 -I scripts/build-taco.py <taco-api/references> src/data/foods/taco.json  # regenera a base TACO
```

## Estrutura

```
src/
  domain/        lógica pura (sem React): schemas, nutrição, metabolismo, adaptativo,
                 treino, recuperação, sono, suplementos, insights (+ __tests__)
  data/          dados de referência: TACO, ingredientes, catálogo, referências,
                 protocolos, exemplo de dia alimentar
  storage/       adaptadores (IndexedDB, SQLite, memória), seed, migrações
  state/         store reativo + ações (única porta de escrita)
  native/        Capacitor: plataforma, haptics, notificações, código de barras, Health Connect
  ui/            design system (kit.tsx) e gráficos (charts.tsx)
  features/      telas por módulo
  app/           shell, roteador (hash), navegação
android/         projeto nativo (Capacitor 8 + Kotlin)
docs/            documentação
scripts/         geração de dados, E2E
```

## Versões principais

React 19 · Vite 7 · TypeScript 5.9 · Tailwind CSS 4 · Motion 12 · Recharts 3 · Zod 4 · idb 8 · Capacitor 8 · Vitest 4. Versões mais novas (ex.: Capacitor 9, TypeScript 7) existiam na data do build, mas tinham sido publicadas horas antes — foram evitadas por estabilidade.

Os componentes de UI foram escritos no estilo shadcn/ui (primitivas próprias sobre Tailwind), sem adicionar Radix, para reduzir dependências; diálogos usam `<dialog>` nativo (foco e Esc acessíveis).
