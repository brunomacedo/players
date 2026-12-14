# Anúncios (agnóstico)

O core não conhece nenhum fornecedor de anúncios. Ele só sabe que **um intervalo de anúncio começou ou terminou**. Cada cliente escolhe o fornecedor, e o plugin daquele fornecedor faz a ponte.

## Os dois jeitos de colocar anúncio num player

|                       | CSAI (client-side)                                                  | SSAI (server-side)                                      |
| --------------------- | ------------------------------------------------------------------- | ------------------------------------------------------- |
| Como funciona         | O player pede o anúncio (VAST/VMAP) e toca ele separado do conteúdo | O servidor costura os anúncios dentro do próprio stream |
| Exemplos              | Google IMA SDK, tags VAST/VMAP de qualquer ad server                | Google DAI, AWS MediaTailor, Yospace                    |
| Bloqueador de anúncio | Afeta                                                               | Praticamente não afeta                                  |
| Ao vivo               | Mais difícil                                                        | Natural                                                 |
| Esforço no player     | SDK + UI do anúncio                                                 | Ler marcadores (SCTE-35/metadados) e avisar início/fim  |

Recomendação para o primeiro plugin: **Google IMA (CSAI, VAST/VMAP)**, porque cobre a maioria dos ad servers. SSAI entra depois como outro plugin, sem mudar o core.

## Contrato

Um plugin de ads tem `name: 'ads'` (liga/desliga por `config.modules.ads`) e:

1. Lê os dados do conteúdo em `player.on('action')` quando `action.type === 'load'` (`content.ads`, ex.: `{ tagUrl }`).
2. Usa `ctx.dom.adContainer` (camada sobre o vídeo) e `ctx.dom.video` se o SDK precisar.
3. Ao começar um intervalo: `player.pause()` (CSAI) e `ctx.dispatch({ type: 'adBreakStart' })`.
4. Ao terminar: `ctx.dispatch({ type: 'adBreakEnd' })` e `player.play()`.

O core e a UI já reagem: rótulo "Publicidade", seek bloqueado, selo de classificação indicativa adiado para depois do pre-roll.
