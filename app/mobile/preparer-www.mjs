// Copie l'application web (web/ et shared/) dans mobile/www pour Capacitor.
// Avec « server.url » dans capacitor.config.json, l'application chargée est celle du serveur HTTPS :
// www/ ne sert alors que de page de secours hors ligne au tout premier lancement.
import { cpSync, rmSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ici = path.dirname(fileURLToPath(import.meta.url));
const www = path.join(ici, 'www');
rmSync(www, { recursive: true, force: true });
mkdirSync(www);
cpSync(path.join(ici, '..', 'web'), www, { recursive: true });
cpSync(path.join(ici, '..', 'shared'), path.join(www, 'shared'), { recursive: true });
console.log('Application copiée dans', www);
