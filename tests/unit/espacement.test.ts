import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/** Écrans faits de blocs posés l'un sous l'autre : compte, Mon espace, communauté, clubs, challenges, équipe. */
const DOSSIERS = [
  'app/compte',
  'app/mon-espace',
  'app/communaute',
  'app/clubs',
  'app/challenges',
  'app/partenaires',
  'app/administration',
];

describe('rythme vertical des écrans (app/styles/espace.css, « pile »)', () => {
  it('chaque écran le porte : sans lui, ses blocs collent les uns aux autres', () => {
    const pages = DOSSIERS.flatMap((dossier) =>
      readdirSync(dossier, { recursive: true, encoding: 'utf8' })
        .filter((fichier) => path.basename(fichier) === 'page.tsx')
        .map((fichier) => path.join(dossier, fichier)),
    );
    expect(pages.length).toBeGreaterThanOrEqual(35);
    for (const page of pages) {
      const source = readFileSync(page, 'utf8');
      // Les pages du Performance Lab prennent leur cadre d'un composant commun.
      const cadre = source.includes('<PageLab') ? readFileSync('components/lab/PageLab.tsx', 'utf8') : '';
      const conteneurs = `${source}${cadre}`.match(/className="wrap[^"]*"/g) ?? [];
      expect(conteneurs, page).not.toEqual([]);
      expect(
        conteneurs.filter((conteneur) => !/[ "]pile[ "]/.test(conteneur)),
        page,
      ).toEqual([]);
    }
  });
});
