# Arquitetura

## Visão geral

```
            ┌──────────────── apps (shells finos) ────────────────┐
            │  web (Vite)   tizen   webos   androidtv (WebView)   │
            └──────────────────────────┬──────────────────────────┘
                                       │ createPlayer(container, options)
                              ┌────────▼────────┐
                              │ @players/player │  junta tudo, detecta plataforma
                              └─┬──────┬──────┬─┘
                 ┌──────────────┘      │      └───────────────┐
         ┌───────▼──────┐     ┌────────▼───────┐     ┌────────▼────────┐
         │ @players/ui  │     │ @players/core  │     │ engine-* (lazy) │
         │ Preact, CSS, │────▶│ reducer, state │◀────│ Shaka, hls.js,  │
         │ input-rules  │     │ plugins        │     │ Bitmovin, AVPlay│
         └──────┬───────┘     └────────┬───────┘     └─────────────────┘
                │                      │
      ┌─────────▼──────────┐  ┌────────▼─────────┐
      │ @players/navigation│  │ @players/config  │  schemas zod = tipos
      └────────────────────┘  └──────────────────┘
```

## Fluxo de dados (unidirecional)

1. A **engine** emite `EngineEvent` (`ready`, `playing`, `time`, `error`...).
2. O **core** passa cada evento pelo `reduce(snapshot, action)` (função pura em `core/src/state.ts`) e gera um novo `PlayerSnapshot`.
3. A **UI** se inscreve no snapshot e só desenha. Ela nunca guarda estado de reprodução.
4. Teclas viram `NavKey` (`navigation/keys.ts`), que passam por `decideInput()` (`ui/input-rules.ts`) e viram comandos (`togglePlay`, `seekBy`, `moveFocus`, `exit`...).
5. **Plugins** observam `player.on('action' | 'statechange')` e podem disparar ações próprias (`adBreakStart`, `ageRatingShow`...).

Como estado e regras são funções puras, quase tudo é testável sem navegador.

## Por que assim

- **TypeScript em tudo**: as quatro plataformas iniciais rodam um navegador (Tizen e webOS são web apps; Android TV usa WebView). Um bundle só garante que layout, navegação e regras sejam idênticos e saiam juntos.
- **Core headless + adapters**: trocar Shaka por hls.js ou Bitmovin é mudar `engine` na config. Nenhum código fora de `engine-*` conhece a biblioteca.
- **Preact**: ~4 kB, API conhecida (React), roda bem em TVs fracas.
- **Layout fixo**: o cliente muda só cores e logo. Isso mantém a navegação D-PAD previsível (uma grade fixa) e igual em todo lugar.
- **zod**: o schema é ao mesmo tempo validação em runtime (config vem do cliente) e fonte dos tipos.
- **Sem build por pacote**: pacotes exportam `src/index.ts`; só o app compila. Menos configuração, menos lugares para errar.

## Módulos (plugins)

Um plugin é `{ name, setup(ctx) => cleanup }`. Se `name` é chave de `config.modules` e está `false`, ele não é registrado.

| Módulo      | Padrão    | Implementação                                       |
| ----------- | --------- | --------------------------------------------------- |
| `controls`  | ligado    | UI (`PlayerView`)                                   |
| `ageRating` | ligado    | `core/src/plugins/age-rating.ts`                    |
| `ads`       | desligado | plugin do fornecedor escolhido (veja `anuncios.md`) |
| `analytics` | desligado | `@players/plugin-analytics` + sink do cliente       |

## Erros

Toda engine converte erros nativos para `PlayerError` com `code` normalizado (`NETWORK`, `DRM`, `DECODE`, `FORMAT_NOT_SUPPORTED`, `ENGINE_NOT_IMPLEMENTED`, `UNKNOWN`). A UI mostra uma mensagem única e o código.
