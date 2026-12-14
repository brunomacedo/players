# Configuração

Duas configs, definidas em `spec/config.schema.json` (fonte) e validadas no SDK web por zod (`packages/config`). Erros de validação lançam `ConfigError` com mensagem legível.

## Config do player (por cliente)

Passada em `createPlayer(container, { config })`. Todos os campos são opcionais.

```ts
{
  engine: 'shaka',              // web: 'shaka' | 'hlsjs' | 'bitmovin' | 'avplay'; Android: 'media3'
  engineOptions: {},            // repassado cru à engine, ex.: { shaka: {...} }, { hlsjs: {...} }
  theme: {
    primaryColor: '#E50914',    // #RRGGBB
    backgroundColor: '#000000',
    textColor: '#FFFFFF',
    logoUrl: undefined,         // URL do logo (canto superior direito)
  },
  modules: { controls: true, ageRating: true, ads: false, analytics: false },
  locale: 'pt-BR',              // textos da UI; fallback pt-BR
  autoplay: true,
  controlsHideAfterSeconds: 5,
  seekStepSeconds: 10,
}
```

## Config de conteúdo (por `player.load()`)

```ts
{
  url: 'https://.../manifest.mpd',     // obrigatório
  format: 'dash',                      // 'hls' | 'dash' | 'mp4'; deduzido pela extensão se omitido
  title: 'Episódio 1',
  live: false,                         // omitido = a engine detecta
  startTime: 0,
  drm: {                               // opcional; informe todos os que o conteúdo tem
    widevine:  { licenseUrl, headers? },
    playready: { licenseUrl, headers? },
    fairplay:  { licenseUrl, certificateUrl, headers? },
    clearkey:  { keys: { '<kid hex>': '<chave hex>' } },  // só para testes
  },                                   // o SDK escolhe UM por aparelho: veja drm.md
  ageRating: {                         // opcional; classificação indicativa
    rating: '14',                      // 'L' | '10' | '12' | '14' | '16' | '18'
    descriptors: ['Violência'],        // texto livre, já no idioma de exibição
    displaySeconds: 10,
  },
  ads: { tagUrl: '...' },              // repassado sem interpretação ao plugin de ads
  metadata: { id: 'ep-1' },            // livre; chega aos plugins (analytics)
}
```

## Mudando o formato

`schemaVersion` existe para o dia em que a config mudar de forma incompatível. Até lá, só adicione campos opcionais ou com default.
