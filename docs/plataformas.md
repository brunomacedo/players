# Plataformas

Web, Tizen e webOS usam o **mesmo** `apps/web/dist` (SDK web). Android usa o SDK nativo Kotlin. Todos seguem a mesma spec.

```bash
pnpm build:tv   # build web + copia para apps/tizen/dist e apps/webos/dist
```

## Navegadores mínimos

`apps/web/vite.config.ts` compila para `chrome63`, `safari14`, `firefox90`. Isso cobre Tizen 5+ (2019+) e webOS 5+ (2020+). TVs mais antigas exigem `@vitejs/plugin-legacy` e testes extras.

## Web

`pnpm dev` / `pnpm build`. O `dist/` pode ser hospedado em qualquer CDN. Na web, `onExit` não faz nada por padrão: o site do cliente decide.

## Samsung Tizen

- Manifesto: `apps/tizen/config.xml` (troque `id`/`package` pelos do Samsung Seller Office).
- Empacotar: `tizen package -t wgt -s <perfil-de-certificado> -- apps/tizen/dist` (Tizen Studio / Tizen CLI).
- Instalar na TV em modo desenvolvedor: `tizen install -n Players.wgt -t <tv>`.
- Engine padrão: Shaka (MSE/EME). `avplay` está reservado para TVs/DRMs que precisarem do player nativo.

## LG webOS

- Manifesto: `apps/webos/appinfo.json` (`disableBackHistoryAPI: true` é necessário para receber a tecla Voltar 461).
- Empacotar: `ares-package apps/webos/dist` → `.ipk`. Instalar: `ares-install -d <tv> <arquivo>.ipk`.

## Android TV / Google TV (SDK nativo)

Não usa o build web. O SDK Kotlin em `sdks/android` interpreta a mesma spec:

- `:spec` (JVM puro): interpretador + runner de `spec/conformance`. `pnpm android:test` roda sem Android SDK.
- `:player`: `Media3Engine` (ExoPlayer, Widevine/PlayReady), `PlayerController` (máquina de estados + timers) e `PlayerScreen` (Compose).
- `:sample`: app de exemplo (Leanback launcher).
- Compilar o APK: abra `sdks/android` no Android Studio, ou `./gradlew :sample:assembleDebug` com o Android SDK instalado.
- `versionName`/`versionCode` vêm do `package.json` da raiz.

## Mobile

Fora do primeiro lançamento. O caminho previsto é o mesmo bundle web (PWA ou WebView em app nativo), com toque já funcionando nos controles.
