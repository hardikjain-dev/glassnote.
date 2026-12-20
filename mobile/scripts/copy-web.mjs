// Copies the website (repo root) into mobile/www, the folder Capacitor bundles into the app.
import { cpSync, rmSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const mobile = join(dirname(fileURLToPath(import.meta.url)), '..');
const root = join(mobile, '..');
const www = join(mobile, 'www');
// index.html, the css and js folders, and every icon and manifest in the root
const files = ['index.html', 'css', 'js', ...readdirSync(root).filter(f => /\.(png|webmanifest)$/.test(f))];

rmSync(www, { recursive: true, force: true });
mkdirSync(www);
for (const f of files) cpSync(join(root, f), join(www, f), { recursive: true });
console.log('Copied the website into mobile/www');
