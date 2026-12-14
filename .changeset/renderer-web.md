---

"@players/renderer-web": minor
"@players/player": patch
---

O pacote `@players/ui` passa a se chamar `@players/renderer-web`. Ele é o renderizador web (Preact), par do `PlayerScreen`/`PlayerScene` do Android, e não uma UI compartilhada entre plataformas. Quem importava `@players/ui/styles.css` deve importar `@players/renderer-web/styles.css`.
