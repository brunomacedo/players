# Premissas para revisar

Decisões tomadas sem confirmação explícita. Cada uma é fácil de mudar; revise e risque as que estiverem certas.

1. **Escopo `@players/*` e pacotes privados.** Nada é publicado no npm ainda. Se for distribuir o SDK para clientes, falta um build de biblioteca (`vite build --lib`) no `@players/player`.
2. **Engine padrão = Shaka** em todas as plataformas (cobre HLS, DASH e os três DRMs). hls.js é alternativa só para HLS.
3. **Bitmovin e AVPlay são stubs** que lançam `ENGINE_NOT_IMPLEMENTED`. Bitmovin precisa de licença; AVPlay precisa de TV Samsung para testar.
4. **TVs mínimas: Tizen 5 (2019) e webOS 5 (2020).** Para mais antigas, adicionar `@vitejs/plugin-legacy`.
5. **Classificação indicativa:** selo no canto superior esquerdo, por 10 s (configurável) ao começar o conteúdo, depois do pre-roll. Não reaparece depois de intervalos comerciais nem ao retomar. Confirmar com o jurídico as regras exatas (tempo, posição, tamanho, reexibição).
6. **Ao vivo sem DVR:** em conteúdo ao vivo não há seekbar nem avançar/voltar.
7. **Controles:** só seekbar, voltar 10 s, play/pause, avançar 10 s. Legendas, áudio e qualidade ficam para depois (cada um vira um botão no layout + módulo).
8. **Textos da UI** em pt-BR e en.
9. **Android TV via WebView**, não ExoPlayer nativo. Se WebView não der conta de algum DRM/aparelho, a ponte para ExoPlayer entra como uma nova engine (`engine-exoplayer`) chamada pelo bridge.
10. **Ferramentas:** pnpm, Vite, Vitest, Biome (lint + format num só), Changesets. Node 22+.
