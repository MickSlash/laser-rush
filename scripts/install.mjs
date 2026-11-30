// Fallback for installations with Node.js but without npm (such as the bundled runtime).
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const version = '8.21.3';
try {
  const installed = JSON.parse(await readFile(new URL('../node_modules/ws/package.json', import.meta.url)));
  if (installed.version === version) process.exit(0);
} catch {}
console.log('Installazione ws dal registro ufficiale npm…');
const response = await fetch(`https://registry.npmjs.org/ws/-/ws-${version}.tgz`);
if (!response.ok) throw Error('Download non riuscito: ' + response.status);
const bytes = Buffer.from(await response.arrayBuffer());
if (createHash('sha1').update(bytes).digest('hex') !== '660b4faddb6a3e575c86e078126919961f4de4fc')
  throw Error('Archivio non valido');
await mkdir(new URL('../.setup/', import.meta.url), { recursive: true });
await mkdir(new URL('../node_modules/ws/', import.meta.url), { recursive: true });
await writeFile(new URL('../.setup/ws.tgz', import.meta.url), bytes);
execFileSync('tar', ['-xzf', '.setup/ws.tgz', '-C', 'node_modules/ws', '--strip-components=1'], {
  cwd: root,
  windowsHide: true,
});
console.log('Dipendenza installata.');
