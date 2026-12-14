# SDK Android

Kotlin + Media3 + Compose. Mesmas regras do SDK web: tudo vem de `spec/` (veja o `AGENTS.md` da raiz).

| Módulo    | O que é                                                                   |
| --------- | ------------------------------------------------------------------------- |
| `spec`    | Interpretador Kotlin da spec + conformidade (JVM puro, roda sem Android). |
| `player`  | `Media3Engine`, `PlayerController` e `PlayerScreen` (Compose).            |
| `sample`  | App de exemplo para Android TV / Google TV.                                |

## Rodar o app de exemplo no emulador Android TV

Pré-requisitos (uma vez só):

1. **JDK 17 ou mais novo** (o do Android Studio serve).
2. **Android SDK**: com o Android Studio instalado, ele já existe. O Gradle acha o SDK pela variável
   `ANDROID_HOME`, ou por um arquivo `sdks/android/local.properties` com `sdk.dir=/caminho/do/sdk`
   (no Mac costuma ser `~/Library/Android/sdk`). O Android Studio cria esse arquivo ao abrir a pasta.
3. `adb` no PATH (`$ANDROID_HOME/platform-tools`).

Com o emulador Android TV ligado (Android Studio > Device Manager > ▶), na raiz do repositório:

```bash
pnpm android:run
```

Isso compila, instala e abre o app. É o mesmo que:

```bash
cd sdks/android
./gradlew :sample:installDebug                         # Windows: gradlew.bat :sample:installDebug
adb shell am start -n com.players.sample/.MainActivity
```

O app também aparece na tela inicial da TV como **Players**. Use o D-PAD do emulador
(setas, OK e Voltar). O vídeo de exemplo vem da internet (Angel One, DASH).

Com mais de um aparelho/emulador conectado, escolha um: `adb devices` e depois
`ANDROID_SERIAL=emulator-5554 pnpm android:run`.

Pelo Android Studio: **Open** > pasta `sdks/android`, escolha a configuração `sample` e clique em Run.

## Testes

```bash
pnpm android:test                                  # conformidade (JVM, sem emulador)
cd sdks/android && ./gradlew :player:connectedDebugAndroidTest   # contrato de engine, emulador ligado
```
