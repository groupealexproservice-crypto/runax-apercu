/**
 * Chargeur des scripts TypeScript lancés par Node (outil de migration, tâches planifiées), sans dépendance ajoutée.
 *
 * Node 22 exécute le TypeScript en retirant les types (vérifié : process.features.typescript vaut « strip »). Il ne
 * connaît ni l'alias « @/ » de tsconfig.json, ni les imports sans extension du code de l'application : ce crochet de
 * résolution les traduit (fichier .ts, ou index.ts d'un dossier). Seuls les imports partant d'un fichier .ts du dépôt
 * sont concernés ; les paquets de node_modules sont résolus normalement.
 *
 * Usage : node --import ./scripts/chargeur-ts.mjs scripts/migrer-donnees.ts …
 */
import { existsSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function fichierTypeScript(chemin) {
  for (const essai of [chemin, `${chemin}.ts`, `${chemin}.tsx`, path.join(chemin, 'index.ts')]) {
    if (existsSync(essai) && statSync(essai).isFile()) return pathToFileURL(essai).href;
  }
  return null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      const url = fichierTypeScript(path.join(RACINE, specifier.slice(2)));
      if (url) return nextResolve(url, context);
    } else if (specifier.startsWith('.') && context.parentURL?.startsWith('file:')) {
      const parent = fileURLToPath(context.parentURL);
      if (/\.tsx?$/.test(parent)) {
        const url = fichierTypeScript(path.resolve(path.dirname(parent), specifier));
        if (url) return nextResolve(url, context);
      }
    }
    return nextResolve(specifier, context);
  },
});
