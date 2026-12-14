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
9. **Android TV nativo** (decidido em 2026-12-14): SDK Kotlin com Media3 + Compose for TV seguindo a mesma spec. O antigo shell WebView foi removido.
10. **Ferramentas:** pnpm, Vite, Vitest, Biome (lint + format num só), Changesets. Node 22+.
11. **Formato da spec:** JSON com uma linguagem de condições mínima (`spec/README.md`). Regras que não couberem nela devem virar um novo operador documentado, nunca código específico de um SDK.
12. **`seekBy` em passos:** a spec fala em passos; cada SDK multiplica por `config.seekStepSeconds`.
13. **SDK Android, primeira versão:** logo do cliente ainda não é desenhado (precisa de um carregador de imagens); spinner é um círculo simples; só Widevine/PlayReady (FairPlay não existe no Android). Versões de AGP/Media3/Compose escolhidas sem poder compilar aqui; a CI do GitHub compila.
