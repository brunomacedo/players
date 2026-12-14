# Plataformas

Todas usam o **mesmo** `apps/web/dist`. Os shells só adicionam manifesto e empacotamento.

```bash
pnpm build:tv   # build web + copia para apps/tizen/dist, apps/webos/dist e assets do Android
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

## Android TV / Google TV

- Projeto Gradle em `apps/androidtv` (abra no Android Studio; o wrapper do Gradle é gerado por ele).
- `MainActivity.kt` serve `assets/www` por `WebViewAssetLoader` (https, necessário para EME/módulos), libera Widevine e converte o Back em tecla `GoBack`.
- `versionName`/`versionCode` são lidos do `package.json` da raiz.
- Não é compilado na CI ainda.

## Mobile

Fora do primeiro lançamento. O caminho previsto é o mesmo bundle web (PWA ou WebView em app nativo), com toque já funcionando nos controles.
