import { describe, expect, it } from 'vitest';
import {
  confirmationSuppressionValide,
  courrielValide,
  suiteSure,
  validerBiographie,
  validerConnexion,
  validerInscription,
  validerMotDePasse,
  validerPseudo,
} from '@/lib/domain/comptes';

const inscriptionValide = {
  pseudo: 'coureur_01',
  courriel: 'coureur@example.test',
  motDePasse: 'une-phrase-assez-longue',
  ageConfirme: true,
  politiqueAcceptee: true,
};

describe('courriel', () => {
  it('accepte une adresse ordinaire, sans tenir compte de la casse ni des espaces', () => {
    expect(courrielValide('a@b.co')).toBe(true);
    expect(courrielValide('  Test@Example.TEST  ')).toBe(true);
  });

  it('refuse un texte sans arobase, sans domaine ou trop court', () => {
    expect(courrielValide('pas-un-courriel')).toBe(false);
    expect(courrielValide('a@b')).toBe(false);
    expect(courrielValide('a b@example.test')).toBe(false);
  });
});

describe('pseudo', () => {
  it('accepte de 3 à 24 caractères autorisés', () => {
    expect(validerPseudo('coureur_01').ok).toBe(true);
    expect(validerPseudo('a'.repeat(24)).ok).toBe(true);
  });

  it('refuse les pseudos trop courts, trop longs, accentués ou commençant par un symbole', () => {
    expect(validerPseudo('ab').ok).toBe(false);
    expect(validerPseudo('a'.repeat(25)).ok).toBe(false);
    expect(validerPseudo('é-coureur').ok).toBe(false);
    expect(validerPseudo('_abc').ok).toBe(false);
  });

  it('refuse les pseudos réservés, quelle que soit la casse', () => {
    expect(validerPseudo('runax').ok).toBe(false);
    expect(validerPseudo('Alexandre').ok).toBe(false);
    expect(validerPseudo('COACH').ok).toBe(false);
  });
});

describe('mot de passe', () => {
  it('exige au moins 12 caractères', () => {
    expect(validerMotDePasse('court').ok).toBe(false);
    expect(validerMotDePasse('a'.repeat(12)).ok).toBe(true);
  });

  it('plafonne la longueur à 200 caractères', () => {
    expect(validerMotDePasse('a'.repeat(200)).ok).toBe(true);
    expect(validerMotDePasse('a'.repeat(201)).ok).toBe(false);
  });
});

describe('inscription', () => {
  it('accepte une inscription complète et normalise le courriel', () => {
    const resultat = validerInscription({ ...inscriptionValide, courriel: ' Coureur@Example.TEST ' });
    expect(resultat.ok).toBe(true);
    if (resultat.ok) expect(resultat.valeur.courriel).toBe('coureur@example.test');
  });

  it("refuse sans la confirmation d'âge ni l'acceptation de la politique", () => {
    const resultat = validerInscription({ ...inscriptionValide, ageConfirme: false, politiqueAcceptee: false });
    expect(resultat.ok).toBe(false);
    if (!resultat.ok) {
      expect(resultat.erreurs.map((e) => e.champ)).toEqual(['age', 'politique']);
    }
  });

  it('signale chaque champ fautif à la fois', () => {
    const resultat = validerInscription({
      pseudo: '',
      courriel: 'x',
      motDePasse: 'court',
      ageConfirme: true,
      politiqueAcceptee: true,
    });
    expect(resultat.ok).toBe(false);
    if (!resultat.ok) {
      expect(new Set(resultat.erreurs.map((e) => e.champ))).toEqual(new Set(['pseudo', 'courriel', 'motDePasse']));
    }
  });
});

describe('connexion', () => {
  it('exige un courriel valide et un mot de passe saisi', () => {
    expect(validerConnexion({ courriel: 'coureur@example.test', motDePasse: 'x' }).ok).toBe(true);
    expect(validerConnexion({ courriel: 'n-importe-quoi', motDePasse: '' }).ok).toBe(false);
  });
});

describe('présentation', () => {
  it('retire les caractères de contrôle et refuse un texte trop long', () => {
    const propre = validerBiographie('Bonjour\u0007 à tous\n\nMerci');
    expect(propre.ok).toBe(true);
    if (propre.ok) expect(propre.valeur).toBe('Bonjour à tous\n\nMerci');
    expect(validerBiographie('a'.repeat(301)).ok).toBe(false);
  });
});

describe('suppression de compte', () => {
  it('exige le mot exact, sans tenir compte des espaces autour', () => {
    expect(confirmationSuppressionValide(' SUPPRIMER ')).toBe(true);
    expect(confirmationSuppressionValide('supprimer')).toBe(false);
    expect(confirmationSuppressionValide('')).toBe(false);
  });
});

describe('suite après connexion', () => {
  it('garde un chemin interne et refuse tout lien externe', () => {
    expect(suiteSure('/communaute?page=2')).toBe('/communaute?page=2');
    expect(suiteSure('https://exemple.test/')).toBe('/mon-espace');
    expect(suiteSure('//exemple.test')).toBe('/mon-espace');
    expect(suiteSure('/\\exemple.test')).toBe('/mon-espace');
    expect(suiteSure('')).toBe('/mon-espace');
  });
});
