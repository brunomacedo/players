# AGENTS.md — guia para agentes de IA (e humanos)

Leia este arquivo inteiro antes de mudar qualquer coisa. Ele é curto de propósito.

## O que é

Player de vídeo produtizado (estilo Bitmovin) para vários clientes. **Um único código TypeScript** roda em web, Samsung Tizen, LG webOS e Android TV. Layout, navegação D-PAD e regras de negócio são iguais em todas as plataformas e saem juntos na mesma versão.

## Mapa do repositório

```
packages/
  config/          Schemas zod da config do player e do conteúdo. Fonte da verdade dos tipos.
  core/            Headless: reducer de estado, contrato de engine, plugins, regra da classificação indicativa.
  navigation/      D-PAD headless: teclas por plataforma (keys.ts) e grade de foco (focus-grid.ts).
  ui/              Preact. Layout fixo (layout.ts), regras de entrada (input-rules.ts), componentes, CSS.
  engine-shaka/    Adapter Shaka Player (padrão).
  engine-hlsjs/    Adapter hls.js.
  engine-bitmovin/ STUB.
  engine-avplay/   STUB (player nativo do Tizen).
  plugin-analytics/ Analytics agnóstico (o cliente pluga um "sink").
  player/          Ponto de entrada: createPlayer(container, options). Junta tudo.
apps/
  web/             App Vite. Seu dist/ é o MESMO bundle usado pelas TVs.
  tizen/ webos/ androidtv/   Shells finos: só manifesto + cópia do build web.
docs/              Arquitetura, config, D-PAD, plataformas, versionamento, anúncios, premissas.
```

## Regras de dependência (não quebre)

```
config  <-  core  <-  engine-*, plugin-*
config, core, navigation  <-  ui
tudo  <-  player  <-  apps/*
```

- `core` e `navigation` **não** importam Preact nem tocam em DOM de UI.
- Só `engine-*` importam bibliotecas de engine (shaka-player, hls.js...).
- Shells (`apps/tizen|webos|androidtv`) **não têm regra de negócio**. Se você está escrevendo lógica num shell, ela pertence a um pacote.
- Código específico de plataforma fica em `packages/player/src/platform.ts` (detecção, sair do app, registrar teclas) e `packages/navigation/src/keys.ts` (keyCodes).

## Onde mexer para...

| Tarefa                    | Arquivo(s)                                                                                                       |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Novo campo de config      | `packages/config/src/*-config.ts` + teste em `config.test.ts` + `docs/config.md`                                 |
| Nova regra de reprodução  | `packages/core/src/state.ts` (reducer puro) ou um plugin                                                         |
| Novo módulo liga/desliga  | chave em `ModulesSchema` + plugin com `name` igual                                                               |
| Nova regra de tecla/D-PAD | `packages/ui/src/input-rules.ts` (função pura) + teste                                                           |
| Novo botão nos controles  | `ControlId`, `CONTROL_LAYOUT`, `isControlEnabled` em `layout.ts`; `activate` em `input-rules.ts`; `Controls.tsx` |
| Nova engine               | pacote `engine-x` implementando `EngineAdapter` + `ENGINES` em `player/src/engines.ts` + `EngineNameSchema`      |
| Novo keyCode de TV        | `packages/navigation/src/keys.ts` + teste                                                                        |
| Texto da UI               | `packages/ui/src/strings.ts` (pt-BR é padrão e fallback)                                                         |

## Convenções

- TypeScript estrito. Sem `any`; use `unknown` e valide.
- Arquivos pequenos, uma responsabilidade. Funções puras sempre que possível (reducer, `decideInput`, `focus-grid`) — são elas que levam os testes.
- Tipos vêm do schema: `z.infer` em `packages/config`. Não duplique tipos à mão.
- Pacotes internos exportam `src/index.ts` direto (sem build por pacote). Quem compila é o Vite do `apps/web`.
- Identificadores e código em inglês; documentação, mensagens de erro de config e textos da UI em pt-BR.
- CSS precisa rodar em Chromium 63 (Tizen 5): **sem** flex `gap`, `inset`, `aspect-ratio`, container queries. Sem top-level await no app.
- Toda feature nova vem com teste. Teste a regra (função pura), não o detalhe de render.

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
```

## Definição de pronto

1. `pnpm check` passa.
2. Mudança de comportamento tem changeset (`pnpm changeset`).
3. Docs em `docs/` atualizadas se mudou config, arquitetura ou navegação.
4. Nenhuma regra nova em shell de plataforma.
