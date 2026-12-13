# Changesets

Toda mudança que afeta o comportamento do player precisa de um changeset:

```bash
pnpm changeset
```

Todos os pacotes `@players/*` estão no mesmo grupo `fixed`, então **sempre sobem juntos para a mesma versão** (versionamento lockstep). Veja `docs/versionamento.md`.
