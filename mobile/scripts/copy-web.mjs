// Copies the website (repo root) into mobile/www, the folder Capacitor bundles into the app.
import { cpSync, rmSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const mobile = join(dirname(fileURLToPath(import.meta.url)), '..');
const root = join(mobile, '..');
const www = join(mobile, 'www');
const files = ['index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'css', 'js'];

rmSync(www, { recursive: true, force: true });
mkdirSync(www);
for (const f of files) cpSync(join(root, f), join(www, f), { recursive: true });
console.log('Copied the website into mobile/www');
