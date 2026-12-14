// Run with the Rust toolchain on PATH and the pinned Ayatsuri2D checkout next to the repo.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const cwd = fileURLToPath(new URL('.', import.meta.url));
const target = 'wasm32-unknown-unknown';
const metadata = JSON.parse(execFileSync('cargo', [
  'metadata', '--format-version', '1', '--locked', '--filter-platform', target,
], { cwd, encoding: 'utf8', maxBuffer: 8 << 20 }));
const notices = new Map();
for (const dep of metadata.packages) {
  if (dep.name === 'siyeon') continue;
  const path = dirname(dep.manifest_path);
  const license = ['LICENSE-MIT', 'LICENSE-MIT.md', 'LICENSE'].find(n => existsSync(join(path, n)));
  if (!license) throw Error('Missing license for ' + dep.name);
  const files = [license];
  if (dep.name === 'unicode-ident') files.push('LICENSE-UNICODE');
  if (dep.name === 'openmoc3') files.push('NOTICE');
  for (const file of files) {
    const text = readFileSync(join(path, file), 'utf8').replaceAll('\r\n', '\n').trim();
    if (!notices.has(text)) notices.set(text, []);
    notices.get(text).push(dep.name + ' ' + dep.version);
  }
}
const attribution = Array.from(notices, ([text, names]) => names.join(', ') + '\n\n' + text);
writeFileSync(join(cwd, 'NOTICES.txt'), attribution.join('\n\n———\n\n') + '\n');
execFileSync('cargo', ['build', '--release', '--locked', '--target', target], { cwd, stdio: 'inherit' });
const dest = join(cwd, '../../public/characters/rigs/vector');
mkdirSync(dest, { recursive: true });
copyFileSync(join(metadata.target_directory, target, 'release/siyeon.wasm'), join(dest, 'siyeon.wasm'));
