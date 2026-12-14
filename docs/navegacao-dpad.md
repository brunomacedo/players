# Navegação D-PAD

Toda a navegação está na spec, igual para todas as plataformas:

| Arquivo                                    | Papel                                                                   |
| ------------------------------------------ | ----------------------------------------------------------------------- |
| `spec/keys.json`                           | Tecla física → tecla lógica, por plataforma. Único lugar com keyCodes.  |
| `spec/layout.json`                         | Grade fixa de foco, controles e quando cada um está visível/habilitado. |
| `spec/input.json`                          | Tabela de decisão: tecla + estado → comandos.                           |
| `spec/conformance/{input,focus,keys}.json` | Casos que todo SDK precisa passar.                                      |

O algoritmo da grade está descrito em `spec/README.md`.

## Layout de foco

```
linha 0:            [ seekbar ]
linha 1:  [ rewind ] [ playPause ] [ forward ]
```

- Esquerda/direita andam na linha; cima/baixo trocam de linha mantendo a posição proporcional (do seekbar, desce para o centro).
- Controles desabilitados são pulados: durante anúncio e em ao vivo não há seekbar nem avançar/voltar.
- Foco inicial: `playPause`.

## Regras

1. **Controles escondidos**: a primeira tecla direcional/OK só mostra os controles.
2. **Teclas de mídia** (play/pause, FF, RW, stop) agem direto, mesmo com os controles escondidos.
3. **Seekbar focado**: esquerda/direita buscam `seekStepSeconds` para trás/frente.
4. **OK**: ativa o controle focado (no seekbar, alterna play/pause).
5. **Voltar**: tocando com controles visíveis → esconde os controles. Caso contrário → sai (`onExit`; na TV fecha o app).
6. Controles se escondem após `controlsHideAfterSeconds` sem interação, só enquanto toca.

## Teclas por plataforma

| Ação         | Web                            | Tizen     | webOS     | Android TV             |
| ------------ | ------------------------------ | --------- | --------- | ---------------------- |
| Voltar       | Esc / Backspace                | 10009     | 461       | KEYCODE_BACK           |
| Play/Pause   | Espaço / MediaPlayPause        | 10252     | —         | MediaPlayPause         |
| Play / Pause | MediaPlay / MediaPause         | 415 / 19  | 415 / 19  | MediaPlay / MediaPause |
| FF / RW      | MediaFastForward / MediaRewind | 417 / 412 | 417 / 412 | idem web               |

No Tizen as teclas de mídia só chegam se registradas (`spec/keys.json#tizen.registerKeys`); o SDK web faz isso em `player/src/platform.ts`. No Android a tabela é `spec/keys.json#android`.
