# Arquitetura

## Ideia central: spec + SDKs nativos + conformidade

```
                    ┌──────────────────────────────┐
                    │  spec/  (JSON, sem código)   │  fonte da verdade
                    │  config · estados · layout   │
                    │  D-PAD · tema · textos ·     │
                    │  classificação · teclas      │
                    └───────┬──────────────┬───────┘
                            │              │
        spec/conformance/   │  mesmos      │  casos de teste
        (casos JSON)        │  arquivos    │
                ┌───────────▼───┐      ┌───▼─────────────────┐
                │  SDK web (TS) │      │ SDK Android (Kotlin)│
                │  Preact UI    │      │ Compose for TV UI   │
                │  Shaka/hls.js │      │ Media3 / ExoPlayer  │
                └───┬───────────┘      └───┬─────────────────┘
                    │                      │
          web · Samsung Tizen · LG webOS   Android TV / Google TV
```

- **Spec** diz _o que_ acontece: qual estado depois de cada evento, o que cada tecla faz, quais controles existem e quando aparecem, tamanhos, cores da classificação, textos.
- **SDK** diz _como_ em cada plataforma: decodificar e desenhar com a tecnologia nativa (MSE/EME no navegador, ExoPlayer no Android).
- **Conformidade**: cada SDK tem um runner que executa `spec/conformance/*.json`. Se a spec muda, os SDKs que ainda não acompanharam ficam vermelhos na CI.

Por que não um core compilado único (Rust/C para todos)? Exigiria toolchains nativas por plataforma e WebAssembly em TVs antigas, que é instável. Dados + interpretador pequeno por SDK é mais leve, mais rápido nas TVs e mais simples para IAs manterem.

## SDK web (packages/)

```
apps/web · tizen · webos (shells finos)
          │ createPlayer(container, options)
   @players/player ── detecta plataforma, junta tudo
     ├── @players/renderer-web  desenha a lista de desenho (buildScene) com Preact
     ├── @players/core ───── executa spec/state-machine.json, timers, plugins
     ├── engine-* (lazy) ─── Shaka, hls.js, Bitmovin, AVPlay
     ├── @players/navigation  spec/keys.json (teclas do DOM)
     ├── @players/config ─── zod espelhando spec/config.schema.json
     └── @players/spec ───── interpretador: condições, estados, entrada, foco, estado da UI, view e cena
```

Fluxo (unidirecional):

1. A **engine** emite eventos (`ready`, `playing`, `time`, `error`...).
2. O **core** aplica o evento pela spec (`applyEvent`) e recebe o novo snapshot + efeitos (timers).
3. A **UI** se inscreve no snapshot, calcula `buildView` e `buildScene` (spec) e só desenha os itens.
4. Teclas viram teclas lógicas (`spec/keys.json`), passam por `decideInput` (`spec/input.json`) e viram comandos.
5. **Plugins** de fornecedor (ads, analytics) observam eventos e podem disparar `adBreakStart`/`adBreakEnd`.

## SDK Android (sdks/android)

Kotlin, Gradle:

- `:spec` (JVM puro): o mesmo interpretador em Kotlin, inclusive a validação de config lendo `spec/config.schema.json` direto, + runner de conformidade (roda na CI sem emulador).
- `:player`: `Media3Engine` (ExoPlayer: decodificação nativa, Widevine L1), `PlayerController` (máquina de estados + timers) e `PlayerScreen` + `PlayerScene` (Compose, desenhando a mesma lista de desenho do web, com as mesmas fontes e ícones da spec).
- `:sample`: app de exemplo para Android TV / Google TV.
- A spec entra no jar como recurso na hora do build.

## Paridade visual entre SDKs

Layout não é reimplementado por SDK: `View` (o que aparece) e `Scene` (onde e como, em pixels de referência) são funções puras da spec, iguais em TS e Kotlin e testadas pelos mesmos casos (`spec/conformance/ui.json` e `scene.json`). Os renderizadores só desenham primitivas. A CI desenha todos os casos no Chromium e no emulador Android e confere cada item; peça de `layout.json` sem caso faz a CI falhar. Detalhes em `spec/README.md#lista-de-desenho-paridade-visual`.

## Módulos

| Módulo      | Padrão    | Onde                                                  |
| ----------- | --------- | ----------------------------------------------------- |
| `controls`  | ligado    | regra em `spec/layout.json` (`hiddenWhen`)            |
| `ageRating` | ligado    | regra em `spec/state-machine.json` (evento `playing`) |
| `ads`       | desligado | plugin do fornecedor escolhido (veja `anuncios.md`)   |
| `analytics` | desligado | plugin + sink do cliente                              |

## Contrato de engine

`spec/engine.json` define o que toda engine faz, em qualquer SDK: comandos (`load`, `play`, `pause`,
`seek`, `setVolume`, `setMuted`, `destroy`), eventos que ela emite (os mesmos da máquina de estados),
códigos de erro e as regras de DRM. Cada engine declara suas **capacidades** (formatos e DRMs).

`spec/conformance/engine.json` são cenários com mídia de verdade (`spec/fixtures`: MP4, HLS, DASH com
ClearKey, URLs inexistentes, DRM indisponível). Cada SDK roda cada cenário em toda engine que declara
o formato e o DRM do conteúdo:

| SDK     | Onde roda                                                 | Engines       |
| ------- | --------------------------------------------------------- | ------------- |
| web     | Chromium via Playwright (`apps/web/e2e/contract.e2e.mjs`) | Shaka, hls.js |
| Android | emulador na CI (`sdks/android/player/src/androidTest`)    | Media3        |

Engine nova (ex.: Bitmovin quando houver licença) = implementar o contrato, declarar capacidades e
rodar os mesmos cenários. Se não passar, não entra.

## Erros

Toda engine converte erros nativos para um `code` normalizado (`spec/engine.json#errorCodes`:
`NETWORK`, `DRM`, `DECODE`, `FORMAT_NOT_SUPPORTED`, `ENGINE_NOT_IMPLEMENTED`, `UNKNOWN`), que vai para
`snapshot.errorCode`.
