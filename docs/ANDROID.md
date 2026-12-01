# Android — build, instalação e integrações

## Requisitos

| Ferramenta | Versão usada neste repositório |
|---|---|
| Node.js | 22.x |
| JDK | 21 |
| Android SDK | platform 36, build-tools 36.0.0, platform-tools |
| Gradle | wrapper 8.14.3 (baixado automaticamente) |
| Android Gradle Plugin | 8.13.0 · Kotlin 2.2.20 |
| Capacitor | 8.x |
| App | `minSdk 26` (Android 8.0) · `targetSdk 36` · `applicationId com.hypertrophyos.app` |

```bash
export ANDROID_HOME=/caminho/para/android-sdk
echo "sdk.dir=$ANDROID_HOME" > android/local.properties
```

## APK de depuração (instalação direta, sem Google Play)

```bash
npm ci
npm run android:apk          # = build web + cap sync + ./gradlew assembleDebug
# saída: android/app/build/outputs/apk/debug/app-debug.apk
```

Instalação no Samsung (ou qualquer Android 8+):

1. Copie `app-debug.apk` para o celular (cabo USB, Google Drive, etc.) **ou** use `adb install -r app-debug.apk` com a depuração USB ativada.
2. No celular, abra o arquivo e permita “Instalar apps desconhecidos” para o app usado (Arquivos/Meus Arquivos/Chrome).
3. Abra **Hypertrophy OS**. No primeiro uso, confirme o perfil inicial.

> O APK de depuração é assinado com a chave de debug local. Para atualizar sem perder dados, instale sempre APKs assinados com a **mesma chave**.

## APK / AAB de release assinado

1. Gere uma chave (uma única vez — guarde-a com segurança; perder a chave impede atualizações):
   ```bash
   keytool -genkeypair -v -keystore hypertrophy-os.jks -alias hos -keyalg RSA -keysize 4096 -validity 10000
   ```
2. Crie `android/keystore.properties` (ignorado pelo git):
   ```properties
   storeFile=/caminho/absoluto/hypertrophy-os.jks
   storePassword=********
   keyAlias=hos
   keyPassword=********
   ```
3. Gere:
   ```bash
   npm run build && npx cap sync android
   cd android
   ./gradlew assembleRelease   # APK: app/build/outputs/apk/release/app-release.apk
   ./gradlew bundleRelease     # AAB: app/build/outputs/bundle/release/app-release.aab
   ```
   `app/build.gradle` aplica a assinatura automaticamente quando `keystore.properties` existe.

O AAB serve para distribuição via Google Play (não necessária para uso pessoal). Para instalar um AAB localmente use `bundletool build-apks --connected-device`.

## Integrações nativas

| Recurso | Implementação | Estado |
|---|---|---|
| Banco local | SQLite (`@capacitor-community/sqlite`) no diretório privado | implementado; fallback para IndexedDB do WebView se o plugin falhar |
| Notificações | `@capacitor/local-notifications`: semanais por dia da semana, conversão de fuso, período de silêncio, “Adiar 15 min” e “Feito” (registra suplemento sem duplicar), reagendamento ao voltar ao app | implementado |
| Alarmes exatos | solicita `SCHEDULE_EXACT_ALARM` (Android 12+) ao ativar lembretes | implementado |
| Botão voltar | fecha diálogos → volta no histórico → minimiza na tela inicial | implementado |
| Edge-to-edge | `SystemBars` do Capacitor 8 injeta `--safe-area-inset-*`, consumidos no CSS | implementado |
| Vibração | `@capacitor/haptics` (desativável) | implementado |
| Splash / ícone | API de splash do Android 12+, ícone adaptativo e ícone de notificação monocromático | implementado |
| Código de barras | ML Kit (módulo Google Code Scanner, sem permissão de câmera dedicada) contra alimentos cadastrados | implementado; sem base externa |
| Fotos | captura via câmera/galeria, JPEG redimensionado, armazenamento privado | implementado |
| Backup Android | `allowBackup=false` + `data_extraction_rules` excluem dados de saúde do backup em nuvem; use a exportação do app | implementado |
| Health Connect | plugin Kotlin próprio (`HealthConnectPlugin.kt`), somente leitura | **implementado, não testado em aparelho** |

### Health Connect

- Tipos lidos: sono (com estágios), peso, passos, FC de repouso, VFC (RMSSD), exercício, energia ativa. Dados do **Samsung Health** aparecem quando o Samsung Health está configurado para compartilhar com o Health Connect.
- Permissões granulares declaradas no manifesto; tela de justificativa (`PermissionsRationaleActivity`) para Android 13 e `activity-alias` `VIEW_PERMISSION_USAGE` para Android 14+.
- Fluxo: Configurações → Integrações → consentimento → “Escolher permissões” → “Sincronizar 30 dias”.
- Duplicatas evitadas por `hc_<tipo>_<uid do registro>`; registros manuais nunca são sobrescritos.
- Permissão revogada → leitura falha com `SecurityException`, exibida como “permissão revogada ou ausente”; o restante do app segue funcionando.
- Disponibilidade: `available · not_installed · update_required · unsupported`.

**Limitação honesta:** o código compila e segue a documentação oficial (`androidx.health.connect:connect-client:1.1.0`), mas ainda não foi executado em um aparelho com Health Connect. Teste recomendado: Configurações → Integrações em um Samsung com Health Connect e Samsung Health sincronizando sono.

## Checklist de validação manual no aparelho

- [ ] Instalação do APK e primeira abertura (onboarding)
- [ ] Persistência após fechar o app e reiniciar o celular
- [ ] Modo avião: registrar alimento, água, treino, sono
- [ ] Permitir notificações → “Enviar teste” → receber em ~3 s
- [ ] Lembrete de creatina → ação “Feito” → dose registrada uma única vez
- [ ] Botão voltar fecha diálogos e navega corretamente
- [ ] Barras do sistema não sobrepõem o conteúdo (topo e navegação)
- [ ] Health Connect: disponibilidade, permissões, sincronização, revogação
- [ ] Exportar backup → arquivo em Documentos/HypertrophyOS
