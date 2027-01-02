/**
 * Inventaire des actions serveur, lu dans le code. Utilisé par la carte et par le parcours HTTP des formulaires.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const RACINE = path.resolve(import.meta.dirname, '../..');
const DOSSIER = path.join(RACINE, 'lib/actions');

/** Actions serveur du dépôt, « fichier.export », d'après le code seulement. */
export function actionsDuCode(): string[] {
  return readdirSync(DOSSIER)
    .filter((nom) => nom.endsWith('.ts'))
    .flatMap((nom) => {
      const texte = readFileSync(path.join(DOSSIER, nom), 'utf8');
      if (!/^['"]use server['"]/m.test(texte)) return [];
      const fichier = nom.replace(/\.ts$/, '');
      return [...texte.matchAll(/^export async function ([A-Za-z0-9_]+)/gm)].map((m) => `${fichier}.${m[1]}`);
    })
    .sort();
}
