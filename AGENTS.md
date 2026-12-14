# AGENTS.md — guia para agentes de IA (e humanos)

Leia este arquivo inteiro antes de mudar qualquer coisa. Ele é curto de propósito.

## O que é

Player de vídeo produtizado (estilo Bitmovin) para vários clientes, com **SDKs nativos por plataforma** que seguem **uma única spec**:

- **`spec/`** (JSON, sem código) é a fonte da verdade: config, máquina de estados, layout, regras de D-PAD, tema, textos, classificação indicativa, teclas.
- **`spec/conformance/`** são casos de teste que **todo SDK** roda. É o que garante comportamento idêntico entre linguagens.
- **SDK web** (TypeScript, `packages/`): web, Samsung Tizen e LG webOS.
- **SDK Android** (Kotlin, Media3, Compose, `sdks/android`): Android TV / Google TV.

Layout, navegação e regras são iguais em todas as plataformas e saem juntos na mesma versão.

## Fluxo para qualquer mudança de comportamento

1. Mude a `spec/` (veja `spec/README.md` para a linguagem de condições).
2. Adicione/ajuste casos em `spec/conformance/`.
3. Ajuste cada SDK até os casos passarem. Não escreva regra de produto direto num SDK.

## Mapa do repositório

```
spec/              FONTE DA VERDADE (JSON). Leia spec/README.md.
  engine.json      Contrato de engine: comandos, eventos, erros, regras de DRM.
  icons.json       Ícones (paths SVG). assets/fonts: fontes da UI (mesmo arquivo no web e Android).
  conformance/     Casos de teste compartilhados por todos os SDKs.
  fixtures/        Mídias de teste (MP4, HLS, DASH+ClearKey) do contrato de engine.
packages/          SDK web (TypeScript):
  spec/            Interpretador TS da spec: condições, estados, entrada, grade de foco, estado da UI
                   (ui-reducer), view e cena (lista de desenho).
  config/          Espelho zod de spec/config.schema.json (paridade testada).
  core/            Headless: executa a máquina de estados da spec, timers, contrato de engine, plugins.
  navigation/      Teclas do DOM (spec/keys.json -> NavKey). A grade de foco mora em packages/spec.
  renderer-web/    Renderizador WEB (Preact), par do PlayerScreen/PlayerScene do Android. NÃO é UI
                   compartilhada: guarda o estado de reduceUi, executa efeitos e desenha a lista de desenho (Scene.tsx).
                   Sem regra, posição, tamanho ou cor própria.
  engine-shaka/    Adapter Shaka Player (padrão).
  engine-hlsjs/    Adapter hls.js.
  engine-bitmovin/ STUB.
  engine-avplay/   STUB (player nativo do Tizen).
  plugin-analytics/ Analytics agnóstico (o cliente pluga um "sink").
  player/          Ponto de entrada: createPlayer(container, options). Junta tudo.
apps/
  web/             App Vite. Seu dist/ é o MESMO bundle usado pelas TVs.
                   preview.html = preview com mídia local (spec/fixtures), usado pelo e2e (e2e/).
                   contract.html = contrato de engine no navegador (e2e/contract.e2e.mjs).
                   ui.html = galeria de paridade: todos os casos de spec/conformance/ui.json (e2e/ui.e2e.mjs).
  tizen/ webos/    Shells finos: só manifesto + cópia do build web.
sdks/android/      SDK Android (Kotlin, Gradle):
  spec/            Interpretador Kotlin da spec + runner de conformidade (JVM puro).
  player/          Media3Engine, PlayerController (core), PlayerScreen e PlayerScene (Compose, desenha a cena).
  sample/          App de exemplo para Android TV / Google TV.
docs/              Arquitetura, config, D-PAD, plataformas, versionamento, anúncios, premissas.
```

## Regras de dependência (não quebre)

```
spec  <-  config, core, navigation, renderer-web
config  <-  core  <-  engine-*, plugin-*
config, core, navigation  <-  renderer-web
tudo  <-  player  <-  apps/*
```

- `packages/spec` só lê JSON e avalia regras: sem DOM, sem engine.
- `core` e `navigation` **não** importam Preact nem tocam em DOM de UI.
- `renderer-web` e o `PlayerScreen`/`PlayerScene` do Android são renderizadores por plataforma: regra que valha para todos vai na `spec/`, nunca neles.
- Só `engine-*` importam bibliotecas de engine (shaka-player, hls.js...).
- Shells (`apps/tizen|webos`) e o `sample` Android **não têm regra de negócio**. Se você está escrevendo lógica num shell, ela pertence a um pacote.
- Código específico de plataforma fica em `packages/player/src/platform.ts` (detecção, sair do app, registrar teclas) e `packages/navigation/src/keys.ts` (keyCodes).

## Onde mexer para...

| Tarefa                                     | Arquivo(s)                                                                                                                         |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| Novo campo de config                       | `spec/config.schema.json` + `spec/conformance/config.json` + zod em `packages/config` + `docs/config.md`                           |
| Nova regra de reprodução                   | `spec/state-machine.json` + `spec/conformance/reducer.json`                                                                        |
| Nova regra de tecla/D-PAD                  | `spec/input.json` + `spec/conformance/input.json`                                                                                  |
| Novo botão nos controles                   | `spec/layout.json` (rows + controls) + texto em `spec/strings/*` + ícone em `spec/icons.json` + caso em `spec/conformance/ui.json` |
| Mostrar/esconder controles, foco, timer    | `spec/layout.json#controlsVisibility` + `reduceUi` (TS) **e** `UiReducer` (Kotlin) + `spec/conformance/ui-reducer.json`            |
| Tamanho, cor fixa, duração, fonte          | `spec/theme.json`                                                                                                                  |
| Posição/arranjo de um item na tela         | `buildScene` (`packages/spec/src/scene.ts`) **e** `Scenes` (Kotlin) + `spec/conformance/scene.json`                                |
| Texto da UI                                | `spec/strings/*.json` (pt-BR é padrão e fallback)                                                                                  |
| Regra de DRM / evento de engine            | `spec/engine.json` + `spec/conformance/drm.json` ou `engine.json` + `docs/drm.md`                                                  |
| Novo keyCode de TV                         | `spec/keys.json` + `spec/conformance/keys.json`                                                                                    |
| Novo módulo de fornecedor (ads, analytics) | chave em `modules` do schema + plugin com `name` igual                                                                             |
| Nova engine web                            | pacote `engine-x` implementando `EngineAdapter` + `ENGINES` em `player/src/engines.ts` + enum no schema e no zod                   |

## Convenções

- TypeScript estrito. Sem `any`; use `unknown` e valide.
- Arquivos pequenos, uma responsabilidade. Funções puras sempre que possível (reducer, `decideInput`, `focus-grid`, `reduceUi`) — são elas que levam os testes.
- Nenhum valor de regra (estado, tecla, tamanho, texto, cor da classificação) escrito em código de SDK: leia da spec.
- No SDK web, tipos de config vêm do zod (`z.infer`), que espelha `spec/config.schema.json`; a paridade é testada.
- Pacotes internos exportam `src/index.ts` direto (sem build por pacote). Quem compila é o Vite do `apps/web`.
- SDK Android: a spec entra no jar por uma task do Gradle; nunca copie arquivos da spec à mão. Config e conteúdo são JSON no mesmo formato da web.
- Identificadores e código em inglês; documentação, mensagens de erro de config e textos da UI em pt-BR.
- CSS precisa rodar em Chromium 63 (Tizen 5): **sem** flex `gap`, `inset`, `aspect-ratio`, container queries. Sem top-level await no app.
- Toda regra nova vem com caso em `spec/conformance/`. Testes de SDK cobrem só o que é específico da plataforma.
- **Paridade visual**: renderizadores (web `Scene.tsx`, Android `PlayerScene.kt`) só desenham a lista de desenho. Peça nova na UI = caso em `ui.json` (senão a CI falha) e os dois e2e de paridade (`ui.e2e.mjs`, `UiParityTest`) conferem que web e Android desenham igual. Veja `spec/README.md#lista-de-desenho-paridade-visual`.

## Comandos

```bash
pnpm install
pnpm dev          # app web em http://localhost:5173 (?engine=hlsjs&content=vod-hls&debug)
pnpm check        # lint (biome) + typecheck + testes — rode antes de abrir PR
pnpm test         # só testes (vitest)
pnpm format       # corrige formatação
pnpm build        # build web (apps/web/dist)
pnpm build:tv     # build web + copia para os shells de TV
pnpm changeset    # registra a mudança para o próximo release
pnpm android:test # conformidade no SDK Android (só precisa de JDK 17+)
pnpm android:run  # instala e abre o app sample no emulador/TV ligado (veja sdks/android/README.md)
pnpm e2e          # build + teste no navegador real (preview, contrato de engine e paridade de UI)
```

## Definição de pronto

1. `pnpm check`, `pnpm android:test` e `pnpm e2e` passam. A CI roda os três e compila o SDK Android.
2. Mudança de comportamento tem changeset (`pnpm changeset`).
3. Docs em `docs/` atualizadas se mudou config, arquitetura ou navegação.
4. Nenhuma regra nova em shell de plataforma.
