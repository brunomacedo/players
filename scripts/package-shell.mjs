// Copia o build web (apps/web/dist) para dentro de um shell de plataforma.
// Uso: node scripts/package-shell.mjs <tizen|webos|androidtv>
// O empacotamento final (.wgt, .ipk, .apk) é feito pelos CLIs oficiais; veja docs/plataformas.md.
import { cpSync, existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const webDist = join(root, 'apps/web/dist');

/** Para cada shell: pasta de destino e arquivos de manifesto copiados junto. */
const SHELLS = {
  tizen: { out: 'apps/tizen/dist', manifests: ['apps/tizen/config.xml', 'apps/tizen/icon.png'] },
  webos: { out: 'apps/webos/dist', manifests: ['apps/webos/appinfo.json', 'apps/webos/icon.png'] },
  androidtv: { out: 'apps/androidtv/app/src/main/assets/www', manifests: [] },
};

const name = process.argv[2];
const shell = SHELLS[name];
if (!shell) {
  console.error(`Shell desconhecido: "${name}". Use: ${Object.keys(SHELLS).join(', ')}`);
  process.exit(1);
}
if (!existsSync(webDist)) {
  console.error('apps/web/dist não existe. Rode `pnpm build` antes.');
  process.exit(1);
}

const out = join(root, shell.out);
rmSync(out, { recursive: true, force: true });
cpSync(webDist, out, { recursive: true });
for (const file of shell.manifests) {
  const src = join(root, file);
  if (existsSync(src)) cpSync(src, join(out, file.split('/').pop()));
  else console.warn(`Aviso: ${file} não encontrado (ex.: ícone ainda não criado).`);
}
console.log(`${name}: build copiado para ${shell.out}`);
