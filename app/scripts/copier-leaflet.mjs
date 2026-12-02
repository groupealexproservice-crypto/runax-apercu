// Copie Leaflet (BSD-2) depuis node_modules vers web/vendor/leaflet : l'application ne dépend d'aucun CDN.
import { cpSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(racine, 'node_modules', 'leaflet');
const dst = path.join(racine, 'web', 'vendor', 'leaflet');
mkdirSync(dst, { recursive: true });
for (const f of ['dist/leaflet.js', 'dist/leaflet.css', 'LICENSE']) cpSync(path.join(src, f), path.join(dst, path.basename(f)));
console.log('Leaflet copié dans', dst);
