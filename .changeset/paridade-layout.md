---

"@players/spec": minor
"@players/renderer-web": minor
"@players/player": minor
"@players/app-web": minor
---

Layout idêntico entre SDKs: a spec agora define _onde e como_ cada item aparece. `buildView` (o que aparece) e `buildScene` (lista de desenho com posição, tamanho, cor, fonte e ícone) são funções puras iguais em TS e Kotlin, testadas por `spec/conformance/ui.json` e `scene.json`. Fontes (Roboto) e ícones (SVG) saem da spec e são os mesmos no web e no Android. Gate de paridade na CI: web (Chromium) e Android (emulador) desenham todos os casos e conferem cada item; peça de `layout.json` sem caso faz a CI falhar. Nova galeria `ui.html` com todos os estados da UI.
