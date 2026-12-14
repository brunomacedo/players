---

"@players/spec": minor
"@players/config": minor
"@players/core": minor
"@players/engine-shaka": minor
"@players/engine-hlsjs": minor
"@players/player": minor
"@players/app-web": minor
---

Contrato de engine na spec (`spec/engine.json`) com cenários de mídia real (`spec/conformance/engine.json`) rodados no navegador (Shaka, hls.js) e no emulador Android (Media3). DRM: escolha automática do sistema por plataforma (`spec/conformance/drm.json`), suporte a ClearKey para testes e erro `DRM` quando nenhum sistema configurado existe no aparelho. Corrige o hls.js travando no `load` quando o manifesto não existe.
