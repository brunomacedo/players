---

"@players/spec": minor
"@players/config": minor
"@players/core": minor
"@players/navigation": minor
"@players/renderer-web": minor
"@players/player": minor
---

Regras, layout, navegação D-PAD, tema, textos, classificação indicativa e teclas passam a vir da spec em JSON (`spec/`), com testes de conformidade compartilhados por todos os SDKs. A config aceita a engine `media3` (SDK Android). O plugin `ageRatingPlugin` foi removido: a regra agora faz parte da máquina de estados.
