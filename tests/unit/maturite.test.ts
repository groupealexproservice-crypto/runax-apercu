import { existsSync, readFileSync } from 'node:fs';
import { format, resolveConfig } from 'prettier';
import { describe, expect, it } from 'vitest';
import { pageTraduite } from '@/lib/i18n/pages';
import { DOMAINES, MOTEURS, rendreMaturite } from '../maturite';

/** Forme attendue du fichier cité, par critère. */
const GENRES: Record<string, RegExp> = {
  regles: /^tests\/unit\/.*\.test\.ts$/,
  tests: /^tests\/unit\/.*\.test\.ts$/,
  abstention: /^tests\/unit\/.*\.test\.ts$/,
  page: /^app\/.*\/page\.tsx$/,
  langues: /^app\/.*\/page\.tsx$/,
  affichage: /^app\/.*\/page\.tsx$/,
  donnees: /^tests\/postgres\/.*\.test\.ts$/,
  serveur: /^tests\/postgres\/.*\.test\.ts$/,
  parcours: /^tests\/e2e\/.*\.spec\.ts$/,
  // Toutes les fonctions de la feuille de route sont là : un parcours les traverse, de la première à la dernière.
  fonctions: /^tests\/e2e\/.*\.spec\.ts$/,
  accessibilite: /^tests\/e2e\/.*\.spec\.ts$/,
  acces: /^tests\//,
  effacement: /^tests\//,
  code: /^lib\/.*\.ts$/,
  formules: /^docs\/.*\.md$/,
};
const lire = (chemin: string) => readFileSync(chemin, 'utf8');

describe('tableau de maturité', () => {
  it('douze domaines et huit moteurs', () => {
    expect([DOMAINES.length, MOTEURS.length]).toEqual([12, 8]);
  });

  it('chaque critère rempli cite un fichier du bon genre, qui existe et couvre le sujet', () => {
    for (const fiche of [...DOMAINES, ...MOTEURS]) {
      for (const [cle, etat] of Object.entries(fiche.criteres)) {
        if (!('preuve' in etat)) continue;
        const ou = `${fiche.nom}, ${cle} : ${etat.preuve}`;
        // Mise en service, relecture et terrain n'ont pas de preuve possible dans le dépôt sans acte humain consigné.
        expect(GENRES[cle], ou).toBeDefined();
        expect(etat.preuve, ou).toMatch(GENRES[cle]!);
        expect(existsSync(etat.preuve), ou).toBe(true);
        // « sante.test.ts » vérifie la santé du serveur, pas celle d'une personne.
        expect(etat.preuve, ou).not.toMatch(/\/sante\.(test\.)?ts$/);
        if (cle === 'accessibilite') expect(lire(etat.preuve), ou).toContain('verifierAccessibilite(');
        if (cle === 'effacement') expect(lire(etat.preuve), ou).toMatch(/supprimerCompte|exporterDonnees/);
        if (cle === 'langues' || cle === 'affichage') {
          expect(pageTraduite('en', etat.preuve.replace(/^app|\/page\.tsx$/g, '')), ou).toBe(true);
        }
      }
    }
  });

  it('docs/maturite.md est à jour (npx vitest run maturite -u pour le refaire)', async () => {
    const options = await resolveConfig('docs/maturite.md');
    const attendu = await format(rendreMaturite(), { ...options, parser: 'markdown' });
    await expect(attendu).toMatchFileSnapshot('../../docs/maturite.md');
  });
});
