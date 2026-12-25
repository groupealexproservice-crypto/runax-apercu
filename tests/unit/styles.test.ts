/**
 * Feuilles de style : un même nom de classe défini dans deux feuilles s'applique partout, sans que rien ne le dise. Une
 * marque du Performance Lab, nommée comme le logo, a ainsi cassé l'en-tête de tout le site.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const DOSSIER = 'app/styles';
/** Partagées exprès : la seconde feuille complète la première. */
const PARTAGEES = ['espace', 'espace__menu', 'num'];

/** Classes définies seules (« .nom { »), hors des feuilles d'impression, qui masquent des classes venues d'ailleurs. */
function classesDefinies(css: string): Set<string> {
  const ecran = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media print \{[\s\S]*?\n\}/g, '');
  return new Set(
    [...ecran.matchAll(/(?:^|[{}])\s*([^{}@;]+)\{/g)].flatMap(([, selecteur = '']) =>
      selecteur.split(',').flatMap((partie) => /^\s*\.([\w-]+)\s*$/.exec(partie)?.[1] ?? []),
    ),
  );
}

describe('feuilles de style', () => {
  it('chaque classe est définie dans une seule feuille, sauf celles qu’on partage exprès', () => {
    const feuilles = readdirSync(DOSSIER).filter((fichier) => fichier.endsWith('.css'));
    expect(feuilles.length).toBeGreaterThanOrEqual(12);
    const lieux = new Map<string, string[]>();
    for (const feuille of feuilles) {
      for (const classe of classesDefinies(readFileSync(path.join(DOSSIER, feuille), 'utf8'))) {
        lieux.set(classe, [...(lieux.get(classe) ?? []), feuille]);
      }
    }
    expect(lieux.size).toBeGreaterThan(300);
    const doubles = [...lieux].filter(([classe, ou]) => ou.length > 1 && !PARTAGEES.includes(classe));
    expect(doubles.map(([classe, ou]) => `${classe} : ${ou.join(', ')}`)).toEqual([]);
  });
});
