# Navegação D-PAD

Toda a navegação é centralizada em três arquivos, iguais para todas as plataformas:

| Arquivo                           | Papel                                                                      |
| --------------------------------- | -------------------------------------------------------------------------- |
| `packages/navigation/src/keys.ts` | `KeyboardEvent` → tecla lógica (`NavKey`). Único lugar com keyCodes de TV. |
| `packages/ui/src/layout.ts`       | Grade fixa de foco e quando cada controle está habilitado.                 |
| `packages/ui/src/input-rules.ts`  | `decideInput()`: tecla + estado → comandos. Função pura, testada.          |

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

| Ação         | Web                            | Tizen     | webOS     | Android TV                  |
| ------------ | ------------------------------ | --------- | --------- | --------------------------- |
| Voltar       | Esc / Backspace                | 10009     | 461       | Back → `GoBack` (via shell) |
| Play/Pause   | Espaço / MediaPlayPause        | 10252     | —         | MediaPlayPause              |
| Play / Pause | MediaPlay / MediaPause         | 415 / 19  | 415 / 19  | MediaPlay / MediaPause      |
| FF / RW      | MediaFastForward / MediaRewind | 417 / 412 | 417 / 412 | idem web                    |

No Tizen as teclas de mídia só chegam se registradas: `setupRemoteKeys()` em `player/src/platform.ts` faz isso.
