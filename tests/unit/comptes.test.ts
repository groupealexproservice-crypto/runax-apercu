import { describe, expect, it } from 'vitest';
import { lireConfigurationAges } from '@/lib/domain/age';
import {
  changementsDepuis,
  confirmationSuppressionValide,
  courrielValide,
  POLITIQUE_CHANGEMENTS,
  POLITIQUE_VERSION,
  politiqueAAccepter,
  renvoiPagePrivee,
  suiteSure,
  validerBiographie,
  validerConnexion,
  validerInscription,
  validerMotDePasse,
  validerPseudo,
  versAvecSuite,
} from '@/lib/domain/comptes';
import { ANCIENNE_MARQUE, MARQUE } from '@/lib/ecosysteme/marque';

const AGES = lireConfigurationAges({});
const AUJOURDHUI = '2026-12-13';

const inscriptionValide = {
  pseudo: 'coureur_01',
  courriel: 'coureur@example.test',
  motDePasse: 'une-phrase-assez-longue',
  pays: 'CA-QC',
  naissance: '1990-05-20',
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

  it('refuse les pseudos réservés, quels que soient la casse et les tirets', () => {
    for (const pseudo of ['Alexandre', 'COACH', 'ben-amor', 'Ben_Amor', 'alexandre_ben-amor', 'Assistant']) {
      expect(validerPseudo(pseudo).ok, pseudo).toBe(false);
    }
    // Un mot réservé à l'intérieur d'un pseudo reste permis : « coach » ou « alex » y sont courants.
    for (const pseudo of ['coachella', 'alexine', 'test-coureur']) expect(validerPseudo(pseudo).ok, pseudo).toBe(true);
  });

  it('refuse tout pseudo qui contient le nom du site, l’actuel comme le précédent', () => {
    for (const pseudo of [
      MARQUE,
      ANCIENNE_MARQUE.replace(' ', '-'),
      'benex',
      'Benex_Athletic',
      'b-e-n-e-x',
      'benex-support',
      'le-vrai-benex',
      'runax',
      'RUNAX-officiel',
    ]) {
      expect(validerPseudo(pseudo).ok, pseudo).toBe(false);
    }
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
  it('accepte une inscription complète, normalise le courriel et ne rend pas la date de naissance', () => {
    const resultat = validerInscription({ ...inscriptionValide, courriel: ' Coureur@Example.TEST ' }, AGES, AUJOURDHUI);
    expect(resultat.ok).toBe(true);
    if (resultat.ok) {
      expect(resultat.valeur).toEqual({
        pseudo: 'coureur_01',
        courriel: 'coureur@example.test',
        motDePasse: 'une-phrase-assez-longue',
        pays: 'CA-QC',
        ageMinimum: 14,
      });
      expect(JSON.stringify(resultat.valeur)).not.toContain('1990');
    }
  });

  it("refuse sans pays, sans date de naissance valable ni l'acceptation de la politique", () => {
    const resultat = validerInscription(
      { ...inscriptionValide, pays: '', naissance: '2026-02-30', politiqueAcceptee: false },
      AGES,
      AUJOURDHUI,
    );
    expect(resultat.ok).toBe(false);
    if (!resultat.ok) {
      expect(resultat.erreurs.map((e) => e.champ)).toEqual(['pays', 'naissance', 'politique']);
    }
  });

  it('refuse une personne plus jeune que l’âge de son pays, et accepte le jour de son anniversaire', () => {
    // France : 15 ans. Née le 13 décembre 2011 : 15 ans le 13 décembre 2026.
    const veille = validerInscription({ ...inscriptionValide, pays: 'FR', naissance: '2011-12-14' }, AGES, AUJOURDHUI);
    expect(veille.ok).toBe(false);
    if (!veille.ok) {
      expect(veille.erreurs).toEqual([
        {
          champ: 'naissance',
          message: 'RUNAX est ouvert à partir de 15 ans pour France. Vous ne pouvez pas encore créer de compte.',
        },
      ]);
    }
    const jour = validerInscription({ ...inscriptionValide, pays: 'FR', naissance: '2011-12-13' }, AGES, AUJOURDHUI);
    expect(jour.ok && jour.valeur.ageMinimum).toBe(15);
    // Le même âge suffit au Québec (14 ans) mais pas pour un pays hors liste (16 ans par défaut).
    const quebec = validerInscription({ ...inscriptionValide, naissance: '2012-06-01' }, AGES, AUJOURDHUI);
    expect(quebec.ok).toBe(true);
    const autre = validerInscription(
      { ...inscriptionValide, pays: 'AUTRE', naissance: '2011-06-01' },
      AGES,
      AUJOURDHUI,
    );
    expect(autre.ok).toBe(false);
  });

  it('applique les âges configurés par pays', () => {
    const ages = lireConfigurationAges({ RUNAX_AGE_MINIMUM_PAR_PAYS: 'CA-QC=16' });
    const resultat = validerInscription({ ...inscriptionValide, naissance: '2011-06-01' }, ages, AUJOURDHUI);
    expect(resultat.ok).toBe(false);
    const adulte = validerInscription(inscriptionValide, ages, AUJOURDHUI);
    expect(adulte.ok && adulte.valeur.ageMinimum).toBe(16);
  });

  it('signale chaque champ fautif à la fois', () => {
    const resultat = validerInscription(
      {
        pseudo: '',
        courriel: 'x',
        motDePasse: 'court',
        pays: 'CA-QC',
        naissance: '1990-05-20',
        politiqueAcceptee: true,
      },
      AGES,
      AUJOURDHUI,
    );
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
    expect(confirmationSuppressionValide(' SUPPRIMER ', 'fr')).toBe(true);
    expect(confirmationSuppressionValide('supprimer', 'fr')).toBe(false);
    expect(confirmationSuppressionValide('', 'fr')).toBe(false);
    // Le mot suit la langue de la page : celui de l'autre langue ne vaut pas.
    expect(confirmationSuppressionValide(' DELETE ', 'en')).toBe(true);
    expect(confirmationSuppressionValide('delete', 'en')).toBe(false);
    expect(confirmationSuppressionValide('SUPPRIMER', 'en')).toBe(false);
    expect(confirmationSuppressionValide('DELETE', 'fr')).toBe(false);
  });
});

describe('suite après connexion', () => {
  it('garde un chemin interne et refuse tout lien externe', () => {
    expect(suiteSure('/communaute?page=2')).toBe('/communaute?page=2');
    expect(suiteSure('https://exemple.test/')).toBe('/mon-espace');
    expect(suiteSure('//exemple.test')).toBe('/mon-espace');
    expect(suiteSure('/\\exemple.test')).toBe('/mon-espace');
    expect(suiteSure('/%2f%2fexemple.test')).toBe('/mon-espace');
    expect(suiteSure('')).toBe('/mon-espace');
  });

  it('la connexion et l’inscription se renvoient l’une à l’autre sans perdre la page à rouvrir', () => {
    expect(versAvecSuite('/compte/inscription', '/challenges/hiver')).toBe(
      '/compte/inscription?suite=%2Fchallenges%2Fhiver',
    );
    expect(versAvecSuite('/compte/connexion', suiteSure(''))).toBe('/compte/connexion');
  });
});

describe('nouvel accord à la politique', () => {
  it('la version en vigueur est une date, avec au moins un changement décrit, dans chaque langue', () => {
    expect(POLITIQUE_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Number.isNaN(Date.parse(`${POLITIQUE_VERSION}T00:00:00Z`))).toBe(false);
    // De la plus récente à la plus ancienne, et la première est celle en vigueur.
    const versions = POLITIQUE_CHANGEMENTS.map(({ version }) => version);
    expect(versions[0]).toBe(POLITIQUE_VERSION);
    expect(versions).toEqual([...new Set(versions)].sort().reverse());
    for (const { version, points } of POLITIQUE_CHANGEMENTS) {
      expect(points.fr.length, version).toBeGreaterThan(0);
      // Même liste dans chaque langue : un changement décrit en français l'est aussi en anglais.
      expect(points.en, version).toHaveLength(points.fr.length);
      for (const changement of [...points.fr, ...points.en]) expect(changement.trim(), version).not.toBe('');
    }
  });

  it('ne montre que ce qui a changé depuis la version acceptée, et tout quand elle est inconnue', () => {
    const nombre = (versionAcceptee: string) => changementsDepuis(versionAcceptee, 'fr').length;
    const [actuelle, precedente] = POLITIQUE_CHANGEMENTS;
    expect(nombre(POLITIQUE_VERSION)).toBe(0);
    expect(changementsDepuis(precedente?.version ?? '', 'fr')).toEqual(actuelle?.points.fr);
    expect(changementsDepuis(precedente?.version ?? '', 'en')).toEqual(actuelle?.points.en);
    const tout = POLITIQUE_CHANGEMENTS.flatMap(({ points }) => points.fr);
    for (const inconnue of ['2026-12-12', '2099-01-01', '', 'illisible']) {
      expect(changementsDepuis(inconnue, 'fr'), inconnue).toEqual(tout);
    }
    // Le changement de nom est annoncé, sans dire l'ancien : aucune page ne le montre plus.
    expect(changementsDepuis('2026-12-24', 'fr')[0]).toContain(`s’appelle maintenant ${MARQUE}`);
    expect(changementsDepuis('2026-12-24', 'en')[0]).toContain(`is now called ${MARQUE}`);
    expect(JSON.stringify(POLITIQUE_CHANGEMENTS)).not.toMatch(/benex/i);
  });

  it('demande un nouvel accord pour toute autre version que celle en vigueur', () => {
    expect(politiqueAAccepter(POLITIQUE_VERSION)).toBe(false);
    expect(politiqueAAccepter('2026-12-12')).toBe(true);
    expect(politiqueAAccepter('2099-01-01')).toBe(true);
    expect(politiqueAAccepter('')).toBe(true);
  });

  it('renvoie une page privée à la connexion, puis au nouvel accord, sauf pour les pages ouvertes sans lui', () => {
    const suite = '/mon-espace/sorties?page=2';
    expect(renvoiPagePrivee(null, suite)).toBe('/compte/connexion?suite=%2Fmon-espace%2Fsorties%3Fpage%3D2');
    expect(renvoiPagePrivee(null, suite, true)).toBe('/compte/connexion?suite=%2Fmon-espace%2Fsorties%3Fpage%3D2');
    expect(renvoiPagePrivee({ politiqueAJour: false }, suite)).toBe(
      '/compte/politique?suite=%2Fmon-espace%2Fsorties%3Fpage%3D2',
    );
    expect(renvoiPagePrivee({ politiqueAJour: false }, suite, true)).toBeNull();
    expect(renvoiPagePrivee({ politiqueAJour: true }, suite)).toBeNull();
  });
});
