# DRM

DRM é opcional e configurado por conteúdo (`drm` na config de conteúdo, veja `config.md`). O cliente
informa **todos** os sistemas que o conteúdo tem; o SDK escolhe **um** por aparelho.

## Como o sistema é escolhido

Regra única, em `spec/engine.json#drm.preference`, testada em `spec/conformance/drm.json` por todos os SDKs:

> o primeiro da lista de preferência da plataforma que (1) está configurado no conteúdo,
> (2) a engine sabe usar e (3) o aparelho suporta.

| Plataforma | Preferência                             |
| ---------- | --------------------------------------- |
| web        | Widevine, PlayReady, FairPlay, ClearKey |
| Tizen      | PlayReady, Widevine, ClearKey           |
| webOS      | PlayReady, Widevine, ClearKey           |
| Android    | Widevine, PlayReady, ClearKey           |

Sem nenhum possível, o player vai para `error` com `errorCode: "DRM"` **antes** de carregar a mídia.

O suporte do aparelho é consultado na hora: na web via EME (`navigator.requestMediaKeySystemAccess`),
no Android via `MediaDrm.isCryptoSchemeSupported`. A engine recebe `content.drm` com só o escolhido.

## Por engine

| Engine | Formatos       | DRM                                     |
| ------ | -------------- | --------------------------------------- |
| Shaka  | HLS, DASH, MP4 | Widevine, PlayReady, FairPlay, ClearKey |
| hls.js | HLS, MP4       | Widevine, PlayReady, FairPlay           |
| Media3 | HLS, DASH, MP4 | Widevine, PlayReady, ClearKey           |

## O que é testado automaticamente

- Regra de escolha: `spec/conformance/drm.json` (TS e Kotlin, toda PR).
- Decifrar de verdade: DASH com **ClearKey** (`spec/fixtures/clearkey`) no Chromium (Shaka) e no
  emulador Android (Media3). Chave errada faz o teste falhar.
- DRM indisponível vira erro `DRM`: Chromium e Android (FairPlay).

Widevine, PlayReady e FairPlay precisam de CDM licenciado, que não existe na CI. Para testar à mão:

| Sistema   | Stream                                                                                       | Licença                                                                                      |
| --------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Widevine  | `https://storage.googleapis.com/shaka-demo-assets/angel-one-widevine/dash.mpd`               | `https://proxy.uat.widevine.com/proxy`                                                       |
| PlayReady | `https://test.playready.microsoft.com/media/profficialsite/tearsofsteel_4k.ism/manifest.mpd` | `https://test.playready.microsoft.com/service/rightsmanager.asmx?cfg=(persist:false,sl:150)` |
| FairPlay  | não há stream público sem credenciais; use o do seu fornecedor de DRM                        | —                                                                                            |

No preview web (`preview.html`) há botões para os dois primeiros e para o ClearKey local. Widevine toca
no Chrome/Firefox/Android; PlayReady no Edge (Windows), TVs Samsung/LG e Android TV com PlayReady.
