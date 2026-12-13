# Players

Player de vídeo multiplataforma e produtizado: **um código TypeScript** para web, Samsung Tizen, LG webOS e Android TV / Google TV, com o mesmo layout, a mesma navegação D-PAD e as mesmas regras em todas as plataformas.

- VOD e ao vivo, HLS e DASH
- DRM opcional: Widevine, PlayReady, FairPlay
- Engines trocáveis por config: Shaka (padrão), hls.js, Bitmovin e AVPlay (stubs)
- Módulos liga/desliga: controles, classificação indicativa, anúncios, analytics
- Personalização do cliente: cores e logo
- Classificação indicativa brasileira + descritores de conteúdo por conteúdo
- Versão única (lockstep) para todos os pacotes e plataformas

## Começando

```bash
corepack enable      # usa o pnpm fixado no package.json
pnpm install
pnpm dev             # http://localhost:5173
pnpm check           # lint + typecheck + testes
```

Parâmetros do app de demonstração: `?engine=shaka|hlsjs`, `?content=vod-dash|vod-hls|live-hls`, `?src=<url>`, `?debug` (liga analytics no console).

## Uso

```ts
import '@players/ui/styles.css';
import { createPlayer } from '@players/player';

const { player } = await createPlayer(document.getElementById('player')!, {
  config: {
    engine: 'shaka',
    theme: { primaryColor: '#0055FF', logoUrl: 'https://cliente.com/logo.png' },
    modules: { ads: false, analytics: true },
  },
});

await player.load({
  url: 'https://cdn.cliente.com/filme/manifest.mpd',
  drm: { widevine: { licenseUrl: 'https://drm.cliente.com/widevine' } },
  ageRating: { rating: '14', descriptors: ['Violência', 'Drogas lícitas'] },
});
```

## Documentação

- [AGENTS.md](AGENTS.md) — mapa do repo, regras e convenções (comece por aqui)
- [docs/arquitetura.md](docs/arquitetura.md)
- [docs/config.md](docs/config.md)
- [docs/navegacao-dpad.md](docs/navegacao-dpad.md)
- [docs/plataformas.md](docs/plataformas.md)
- [docs/versionamento.md](docs/versionamento.md)
- [docs/anuncios.md](docs/anuncios.md)
- [docs/premissas.md](docs/premissas.md) — decisões tomadas sem confirmação, para revisar
