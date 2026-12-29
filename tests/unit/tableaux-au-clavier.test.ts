import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Sur un petit écran, un tableau large défile dans son cadre (.table-wrap). Sans souris ni écran tactile, ce cadre se fait
 * défiler seulement si la touche Tab l'atteint, et une aide à la lecture l'annonce seulement s'il porte un nom.
 */
const SOURCES = ['app', 'components'].flatMap((dossier) =>
  readdirSync(dossier, { recursive: true, encoding: 'utf8' })
    .filter((fichier) => fichier.endsWith('.tsx'))
    .map((fichier) => path.join(dossier, fichier)),
);
/** Fichier réservé à un autre travail (registre nº 46, DATAHUB-IMPORT-REFUS-TAILLE) : à compléter avec lui. */
const RESERVE = path.join('components', 'outils', 'ImportSortie.tsx');

describe('tableaux qui défilent', () => {
  it('chaque cadre s’atteint au clavier et porte un nom', () => {
    const cadres = SOURCES.flatMap((fichier) =>
      [...readFileSync(fichier, 'utf8').matchAll(/<div\s[^>]*className="table-wrap"[^>]*>/g)].map(([balise]) => ({
        fichier,
        balise,
      })),
    );
    expect(cadres.length).toBeGreaterThan(15);
    const muets = cadres.filter(
      ({ balise }) =>
        !balise.includes('tabIndex={0}') || !balise.includes('role="region"') || !/aria-label(?:ledby)?=/.test(balise),
    );
    expect([...new Set(muets.map(({ fichier }) => fichier))]).toEqual([RESERVE]);
  });
});
