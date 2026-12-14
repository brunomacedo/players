---

"@players/spec": minor
"@players/navigation": patch
"@players/renderer-web": patch
---

Estado da UI (mostrar/esconder controles, timer de auto-esconder e foco) sai dos renderizadores e vira uma função pura da spec: `initUi`/`reduceUi` no web e `UiReducer` no Android, testados pelos mesmos casos em `spec/conformance/ui-reducer.json`. A grade de foco passa a morar em `@players/spec` (`@players/navigation` reexporta). Correções de paridade: o tempo de auto-esconder usa a mesma regra (`choose`) nos dois SDKs, e clicar num controle desabilitado só mostra os controles, sem executar a ação.
