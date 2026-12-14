// Propaga a versão única (lockstep) para tudo que não é package.json:
// package.json da raiz, config.xml (Tizen) e appinfo.json (webOS).
// O SDK Android (sdks/android) lê a versão da raiz direto no Gradle.
// Roda automaticamente em `pnpm version` (depois de `changeset version`).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(root, path), 'utf8');
const write = (path, content) => writeFileSync(join(root, path), content);

const { version } = JSON.parse(read('packages/player/package.json'));

const rootPkg = JSON.parse(read('package.json'));
rootPkg.version = version;
write('package.json', `${JSON.stringify(rootPkg, null, 2)}\n`);

const appinfo = JSON.parse(read('apps/webos/appinfo.json'));
appinfo.version = version;
write('apps/webos/appinfo.json', `${JSON.stringify(appinfo, null, 2)}\n`);

write(
  'apps/tizen/config.xml',
  read('apps/tizen/config.xml').replace(/(<widget[^>]*\sversion=")[^"]*(")/, `$1${version}$2`),
);

console.log(`Versão ${version} sincronizada.`);
