/** Coffre : ce qui est chiffré avant d'atteindre la base, et ce qui empêche de lire une valeur fausse. */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  chiffrer,
  clesInconnues,
  dechiffrer,
  ErreurCoffre,
  estJeton,
  identifiantDeCle,
  lireClesDonnees,
} from '@/lib/serveur/coffre';
import { TABLES_DECRITES } from '@/lib/serveur/depots/decrites';
import { COLONNES_CHIFFREES, REQUETE_CLES_ECRITES } from '@/lib/serveur/rechiffrement';

const CLE_A = Buffer.alloc(32, 1).toString('base64');
const CLE_B = Buffer.alloc(32, 2).toString('base64');
const cles = (courante: string, anciennes = '') =>
  lireClesDonnees({ RUNAX_CLE_DONNEES: courante, RUNAX_CLE_DONNEES_ANCIENNES: anciennes });

describe('coffre', () => {
  it('rend le texte écrit, sans le laisser voir', () => {
    const jeton = chiffrer('{"valeur":172}', 'mesures:m1', cles(CLE_A));
    expect(jeton).not.toContain('172');
    expect(estJeton(jeton)).toBe(true);
    expect(dechiffrer(jeton, 'mesures:m1', cles(CLE_A))).toBe('{"valeur":172}');
  });

  it('chiffre aussi un texte vide : on ne voit pas qu’il l’est', () => {
    const jeton = chiffrer('', 'comparaisons:c1', cles(CLE_A));
    expect(estJeton(jeton)).toBe(true);
    expect(estJeton(jeton, jeton.length - 1)).toBe(false);
    expect(dechiffrer(jeton, 'comparaisons:c1', cles(CLE_A))).toBe('');
  });

  it('écrit deux fois la même valeur sous deux formes : on ne devine pas qu’elles sont égales', () => {
    expect(chiffrer('48', 'mesures:m1', cles(CLE_A))).not.toBe(chiffrer('48', 'mesures:m1', cles(CLE_A)));
  });

  it('refuse un jeton copié sur une autre ligne, altéré ou écrit en clair', () => {
    const jeton = chiffrer('172', 'mesures:m1', cles(CLE_A));
    expect(() => dechiffrer(jeton, 'mesures:m2', cles(CLE_A))).toThrow(ErreurCoffre);
    const morceaux = jeton.split('.');
    for (let rang = 2; rang < morceaux.length; rang += 1) {
      const altere = morceaux.map((m, i) => (i === rang ? (m.startsWith('A') ? 'B' : 'A') + m.slice(1) : m)).join('.');
      expect(() => dechiffrer(altere, 'mesures:m1', cles(CLE_A))).toThrow(ErreurCoffre);
    }
    expect(() => dechiffrer('172', 'mesures:m1', cles(CLE_A))).toThrow(ErreurCoffre);
    expect(estJeton('172')).toBe(false);
  });

  it('lit encore ce qu’une ancienne clé a écrit, et écrit avec la nouvelle', () => {
    const ancien = chiffrer('172', 'mesures:m1', cles(CLE_A));
    const pendant = cles(CLE_B, CLE_A);
    expect(dechiffrer(ancien, 'mesures:m1', pendant)).toBe('172');
    expect(chiffrer('173', 'mesures:m1', pendant)).toContain(`.${identifiantDeCle(CLE_B)}.`);
    expect(() => dechiffrer(ancien, 'mesures:m1', cles(CLE_B))).toThrow(/clé/);
    expect(clesInconnues([identifiantDeCle(CLE_A), identifiantDeCle(CLE_B)], cles(CLE_B))).toEqual([
      identifiantDeCle(CLE_A),
    ]);
  });

  it('demande une vraie clé en production et sur un site ouvert à l’indexation', () => {
    expect(() => lireClesDonnees({ RUNAX_ENVIRONNEMENT: 'production' })).toThrow(/RUNAX_CLE_DONNEES/);
    expect(() => lireClesDonnees({ NEXT_PUBLIC_INDEXABLE: 'true' })).toThrow(/RUNAX_CLE_DONNEES/);
    expect(lireClesDonnees({}).developpement).toBe(true);
    expect(cles(CLE_A).developpement).toBe(false);
  });

  it('refuse une clé trop courte ou mal écrite, sans la montrer', () => {
    for (const fausse of ['secret-bien-court', Buffer.alloc(16, 1).toString('base64'), `${CLE_A}!!`]) {
      const refus = (() => {
        try {
          lireClesDonnees({ RUNAX_CLE_DONNEES: fausse });
          return null;
        } catch (erreur) {
          return erreur as Error;
        }
      })();
      expect(refus).toBeInstanceOf(ErreurCoffre);
      expect(refus?.message).not.toContain(fausse);
    }
    expect(() => cles(CLE_A, 'trop-courte')).toThrow(ErreurCoffre);
  });

  it('un nonce choisi ne sert qu’aux données fictives : l’application le tire toujours au hasard', () => {
    const fichiers = ['app', 'components', 'lib', 'scripts'].flatMap((dossier) =>
      readdirSync(dossier, { recursive: true, encoding: 'utf8' })
        .filter((nom) => /\.(ts|tsx|mjs)$/.test(nom))
        .map((nom) => `${dossier}/${nom}`),
    );
    expect(fichiers.length).toBeGreaterThan(300);
    const quiChoisissent = fichiers.filter((nom) => readFileSync(nom, 'utf8').includes('chiffrerAvec('));
    expect(quiChoisissent.sort()).toEqual(['lib/serveur/coffre.ts', 'scripts/donnees-fictives.ts']);
  });

  it('chaque colonne chiffrée est connue du changement de clé et du contrôle au démarrage', () => {
    const chiffrees = Object.entries(TABLES_DECRITES)
      .filter(([, { controles = [] }]) => controles.some(({ nom }) => nom.endsWith('_chiffre_check')))
      .map(([nom]) => nom);
    expect(chiffrees.length).toBeGreaterThan(0);
    expect(Object.keys(COLONNES_CHIFFREES).sort()).toEqual(chiffrees.sort());
    for (const nom of chiffrees) expect(REQUETE_CLES_ECRITES).toContain(`FROM ${nom}`);
    expect(REQUETE_CLES_ECRITES).toContain('FROM usagers');
  });
});
