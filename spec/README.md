# Spec: a fonte da verdade do player

Esta pasta descreve **o que o player faz**, só com dados (JSON). Cada SDK (web/TypeScript, Android/Kotlin, futuros iOS/tvOS) **interpreta** estes arquivos e passa nos mesmos testes de `conformance/`. Assim o comportamento é idêntico em todas as plataformas, mesmo com linguagens diferentes.

Regra de ouro: **mudou comportamento? Mude aqui primeiro**, adicione um caso em `conformance/` e só então ajuste os SDKs até o caso passar.

| Arquivo              | O que define                                                                                                         |
| -------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `config.schema.json` | JSON Schema da config do player e do conteúdo, com defaults                                                          |
| `state-machine.json` | Estados, snapshot inicial, valores derivados e o que cada evento faz                                                 |
| `input.json`         | Tabela de decisão do D-PAD: tecla + estado → comandos                                                                |
| `layout.json`        | Grade de foco, controles (rótulo, ícone, quando aparece/habilita, ação do OK), visibilidade dos controles e overlays |
| `theme.json`         | Tamanhos (em pixels de uma tela 1920x1080), durações, opacidades, cores fixas e fontes                               |
| `icons.json`         | Ícones dos controles como paths SVG (todo SDK desenha estes paths)                                                   |
| `assets/fonts/`      | Fontes da UI (Roboto, OFL). Web: `@font-face`. Android: assets do AAR. Mesmo arquivo nos dois                        |
| `age-ratings.json`   | Tabela da classificação indicativa (cor, rótulo, idade)                                                              |
| `keys.json`          | Tecla física → tecla lógica, por plataforma                                                                          |
| `strings/*.json`     | Textos da UI por idioma (fallback: pt-BR)                                                                            |
| `conformance/*.json` | Casos de teste que todo SDK precisa passar                                                                           |

## Linguagem de condições

Usada em `when`, `visible`, `enabled`, `hiddenWhen`... Uma condição é um objeto:

| Forma                             | Significa                                               |
| --------------------------------- | ------------------------------------------------------- |
| `true` / `false`                  | sempre / nunca                                          |
| `{ "all": [c, ...] }`             | todas verdadeiras                                       |
| `{ "any": [c, ...] }`             | alguma verdadeira                                       |
| `{ "not": c }`                    | negação                                                 |
| `{ "campo": valor }`              | `campo == valor` (valor JSON literal, inclusive `null`) |
| `{ "campo": { "in": [v, ...] } }` | `campo` é um dos valores                                |
| `{ "campo": { "gt": n } }` / `lt` | maior / menor que `n`                                   |
| `{ "campo": { "exists": true } }` | campo presente e não nulo                               |

Objeto com várias chaves = todas precisam valer. `campo` é um caminho com pontos no **contexto**:

- campos do snapshot (`state`, `adActive`, ...) e valores derivados (`canSeek`, `activelyPlaying`), no nível raiz;
- `config.*`: config do player já com defaults (ex.: `config.modules.ageRating`);
- `event.*`: dados do evento (só na máquina de estados);
- `key`, `controlsVisible`, `focused`: só nas regras de entrada.

## Valores

Uma string que começa com `$` é uma referência ao contexto: `"$event.duration"`, `"$config.seekStepSeconds"`, `"$key"`. Qualquer outro valor é literal.

Valor escolhido por condição: `[{ "when": c, "value": v }, { "value": padrão }]` (vale o primeiro que casar).

## Máquina de estados

`events.<tipo>` é uma lista de passos, aplicados em ordem. Cada passo pode ter:

- `when`: só aplica se a condição valer (avaliada sobre o snapshot **atualizado pelos passos anteriores**);
- `reset: { keep: [campos] }`: volta ao `initial`, mantendo os campos listados;
- `set`: atribui literais;
- `assign`: atribui referências (`$event.x`, `$campo`);
- `effects`: pede ao SDK algo fora do estado. Hoje: `startTimer { timer, seconds }` e `cancelTimer { timer }`. Quando um timer vence, o SDK dispara o evento `timer.<nome>`.

Os valores derivados são recalculados a cada avaliação. Quem chama envia, no evento `load`, `contentLive` (`content.live` ou `null`), `hasAgeRating` e `ageRatingSeconds`.

## Regras de entrada

`input.json#rules` é avaliada de cima para baixo; vale **a primeira** regra cujo `when` casa (sem `when` = sempre). Comandos:

`showControls`, `hideControls`, `togglePlay`, `play`, `pause`, `exit`, `seekBy { steps }` (segundos = `steps * config.seekStepSeconds`), `moveFocus { direction }` e `activateFocused`, que o interpretador troca pelo `activate` do controle focado em `layout.json` (nada se não houver foco).

## Grade de foco

`layout.json#rows`, de cima para baixo. Controles com `enabled` falso são pulados.

- Esquerda/direita: próximo item habilitado da linha; na borda, não move.
- Cima/baixo: próxima linha com itens habilitados; a coluna é `round(proporção * (n - 1))`, com proporção `col / (len - 1)` da linha atual, ou `0.5` se a linha atual tem 1 item.
- Foco atual inválido: vai para o primeiro item habilitado, linha a linha.

## Estado da UI

Controles e foco são uma função pura igual em todos os SDKs: `initUi` e `reduceUi` no web (`packages/spec/src/ui-reducer.ts`), `UiReducer` no Android. Casos em `conformance/ui-reducer.json`. O renderizador só guarda o estado `{ controlsVisible, focused, forceVisible }`, executa os efeitos e desenha.

- Eventos: `key { key }` (passa por `input.json`), `activate { id }` (OK/clique num controle), `focus { id }` (ponteiro sobre um controle), `reveal` (mouse/toque na área livre), `seekTo { fraction }` (clique no seekbar), `timer { timer }` e `sync` (o snapshot do player mudou).
- Efeitos: `startTimer`/`cancelTimer` do timer `hideControls` e comandos do player já em segundos: `togglePlay`, `play`, `pause`, `seekBy { seconds }`, `seek { seconds }`, `exit`.
- `showControls` mostra e agenda o timer (`layout.json#controlsVisibility.autoHideAfterSeconds`), a não ser que `forceVisibleWhen` seja verdadeiro. Quando o timer dispara, esconde só se `forceVisibleWhen` continuar falso. `hideControls` esconde e cancela o timer.
- Depois de todo evento: o foco vai para um controle habilitado (grade de foco) e, se `forceVisibleWhen` passou a valer, os controles aparecem e o timer é cancelado; se deixou de valer, o timer é agendado.
- Controle desabilitado não recebe foco nem executa `activate` (o clique só mostra os controles).

## Tamanhos

`theme.json#sizes` está em pixels de uma tela de 1080 de altura. Cada SDK multiplica por `alturaDoPlayer / 1080`, então o player tem a mesma proporção em qualquer tela.

## Lista de desenho (paridade visual)

A UI de todo SDK é desenhada em três passos, os dois primeiros iguais em todas as linguagens:

1. **View** (`buildView` / `Views`): _o que_ aparece, de `layout.json`, `strings/` e `age-ratings.json`. Casos: `conformance/ui.json`.
2. **Cena** (`buildScene` / `Scenes`): _onde e como_. Uma lista de itens (`gradient`, `image`, `rect`, `text`, `button`, `spinner`) com posição, tamanho, cor, fonte e ícone já resolvidos de `theme.json`, em pixels de referência (altura 1080). Casos: `conformance/scene.json`.
3. **Renderizador** (Preact no web, Compose no Android): multiplica por `alturaDoPlayer / 1080` e desenha os itens. Não decide nenhuma posição, tamanho ou cor.

Regras fixas da cena: controles em linhas de baixo para cima a partir de `edgeY` (linha vazia não ocupa espaço, `seekbarGap` entre linhas), botões centralizados com `buttonGap` dos dois lados, barra de progresso ocupando a largura que sobra entre os dois tempos (`timeWidth`), foco do botão é escala `focusScale` a partir do centro, rótulos (publicidade, AO VIVO) com a largura do texto + `labelPaddingX`.

**Gate de paridade** (CI): cada SDK desenha de verdade todos os casos de `ui.json` (web: `apps/web/e2e/ui.e2e.mjs`; Android: `UiParityTest` no emulador) e confere a posição e o tamanho de cada item contra a cena, com tolerância de 1,5 px num quadro de 960x540. Um teste falha se algum overlay, controle, variante ou ícone de `layout.json` não tiver caso em `ui.json`, ou se algum tipo de item não aparecer em `scene.json`. Ou seja: peça nova na spec só passa quando existe em todos os players. A CI também junta os prints dos dois lado a lado (artefato `parity-sheet`). Para ver os casos do web: `ui.html` no preview.
