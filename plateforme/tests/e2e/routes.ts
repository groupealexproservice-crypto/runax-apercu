import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/** Toutes les routes HTML du site construit, déduites de dist/ : aucune page n'est oubliée. */
function lister(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return lister(chemin);
    return chemin.endsWith('.html') ? [chemin] : [];
  });
}

export const routes = lister('dist')
  .map((f) => '/' + relative('dist', f).replace(/\.html$/, ''))
  .map((r) => (r === '/index' ? '/' : r))
  .filter((r) => r !== '/404' && r !== '/')
  .sort();

export const largeursMobiles = [320, 360, 375, 390, 414, 430] as const;
