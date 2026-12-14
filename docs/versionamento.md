# Versionamento

**Uma versão para tudo.** Todos os pacotes `@players/*` (incluindo os apps) estão no mesmo grupo `fixed` do Changesets: sobem juntos, sempre para o mesmo número. A versão do player na web, na Samsung, na LG e no Android é a mesma.

## Fluxo

1. Em cada PR com mudança de comportamento: `pnpm changeset` (escolha patch/minor/major e descreva em pt-BR).
2. Para lançar: `pnpm version` — roda `changeset version` (atualiza todos os `package.json` e CHANGELOGs) e `scripts/sync-version.mjs` (propaga para o `package.json` da raiz, `config.xml` do Tizen e `appinfo.json` do webOS; o Android lê da raiz).
3. Commit, tag `vX.Y.Z`, `pnpm build:tv` e publicação em cada loja.

## SemVer para um player

- **major**: quebra de config do cliente, remoção de engine/módulo, mudança de contrato de plugin.
- **minor**: feature nova (novo módulo, novo campo de config com default, nova engine).
- **patch**: correção sem mudança de contrato.

`player.VERSION` (exportado por `@players/player`) informa a versão em runtime, útil para analytics e suporte.
