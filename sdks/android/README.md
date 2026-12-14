# SDK Android

Kotlin + Media3 + Compose. Mesmas regras do SDK web: tudo vem de `spec/` (veja o `AGENTS.md` da raiz).

| Módulo    | O que é                                                                   |
| --------- | ------------------------------------------------------------------------- |
| `spec`    | Interpretador Kotlin da spec + conformidade (JVM puro, roda sem Android). |
| `player`  | `Media3Engine`, `PlayerController` e `PlayerScreen` (Compose).            |
| `sample`  | App de exemplo para Android TV / Google TV.                                |

## Rodar o app de exemplo no emulador Android TV

Pré-requisitos: **JDK 17** (ou o Android Studio, que traz um) e o **Android SDK** com um emulador
Android TV criado no Device Manager do Android Studio. Na raiz do repositório:

```bash
pnpm android:run
```

O script (`scripts/android-run.sh`) resolve sozinho:

- acha o Android SDK (`ANDROID_SDK_ROOT`, `ANDROID_HOME`, `~/Library/Android/sdk` ou `~/Android/Sdk`)
  e cria `sdks/android/local.properties` se faltar;
- escolhe um JDK compatível (17 a 24) se o `java` do PATH não servir;
- usa o `adb` do SDK (não precisa estar no PATH);
- se nenhum aparelho estiver ligado, sobe um emulador (prefere um AVD de TV) e espera o boot;
- compila, instala e abre o app.

O app também aparece na tela inicial da TV como **Players**. Use o D-PAD do emulador
(setas, OK e Voltar). O vídeo de exemplo vem da internet (Angel One, DASH).

Para escolher: `AVD=Nome_do_AVD pnpm android:run` ou, com vários aparelhos ligados,
`ANDROID_SERIAL=emulator-5554 pnpm android:run`.

Sem o script (manual): `cd sdks/android && ./gradlew :sample:installDebug` e
`adb shell am start -n com.players.sample/.MainActivity`.

Pelo Android Studio: **Open** > pasta `sdks/android`, escolha a configuração `sample` e clique em Run.

## Testes

```bash
pnpm android:test                                  # conformidade (JVM, sem emulador)
cd sdks/android && ./gradlew :player:connectedDebugAndroidTest   # contrato de engine, emulador ligado
```
