import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locale } from '@/lib/i18n/locales';
import type { MessageKey } from '@/lib/i18n/messages';

/**
 * Actions de « Modération » et de l'espace coach (Mon espace, cinquième partie) : chaque réponse et chaque retour
 * suivent la langue de la page d'où vient le formulaire ; un texte écrit par la personne (contestation, programme) part
 * tel quel. La langue de la requête, le compte connecté, la limite des envois et le serveur sont simulés ; les adresses
 * suivent la vraie liste des pages traduites. Les règles du serveur sont dans tests/partages (moderation.ts,
 * coaching-serveur.ts) ; les parcours navigateur (tests/e2e/langues.spec.ts, comptes.spec.ts, coaching.spec.ts) font le
 * reste.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  usager: null as { id: string; estAdmin: boolean } | null,
  /** Appels reçus par le serveur : nom de la fonction, puis ses arguments. */
  appels: [] as unknown[][],
  erreur: null as Error | null,
  /** Réponse de la limite des envois, et les demandes qu'elle a reçues. */
  autorise: true,
  limites: [] as unknown[][],
  rafraichies: [] as string[],
}));

/** Fonction du serveur : échoue si une erreur est prévue, sinon note son appel. */
const serveur = vi.hoisted(() => (nom: string) => async (...parametres: unknown[]) => {
  if (etat.erreur) throw etat.erreur;
  etat.appels.push([nom, ...parametres]);
});

vi.mock('server-only', () => ({}));
vi.mock('@/lib/i18n/serveur', async () => {
  const { cibleDuLien } = await vi.importActual<typeof import('@/lib/i18n/pages')>('@/lib/i18n/pages');
  return {
    langueDeLaRequete: async () => etat.langue,
    adresseDansLaLangue: async (href: string) => cibleDuLien(etat.langue, href).href,
  };
});
vi.mock('@/lib/serveur/vue', () => ({
  usagerCourant: async () => etat.usager,
  vueDe: (usager: { id: string; estAdmin: boolean }) => ({ usagerId: usager.id, estAdmin: usager.estAdmin }),
}));
vi.mock('@/lib/serveur/limitation', () => ({
  autoriser: async (...demande: unknown[]) => {
    etat.limites.push(demande);
    return etat.autorise;
  },
}));
vi.mock('@/lib/serveur/moderation', () => ({ contesterDecision: serveur('contester') }));
vi.mock('@/lib/serveur/coaching', () => ({
  accorderRoleCoach: serveur('accorderRole'),
  changerStatutProgramme: serveur('changerStatut'),
  enregistrerProgramme: serveur('enregistrerProgramme'),
  modifierProgramme: serveur('modifierProgramme'),
  proposerAffectation: serveur('proposer'),
  repondreAProposition: serveur('repondre'),
  retirerRoleCoach: serveur('retirerRole'),
  terminerAffectationParEquipe: serveur('terminerAffectation'),
  terminerMonCoaching: serveur('terminer'),
}));
vi.mock('@/lib/serveur/pilotage', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/serveur/pilotage')>()),
  deciderAlerte: async (...parametres: unknown[]) => {
    await serveur('deciderAlerte')(...parametres);
    return { affectationId: 'suivi-test', athleteId: 'athlete-test' };
  },
}));
vi.mock('next/cache', () => ({ revalidatePath: (chemin: string) => void etat.rafraichies.push(chemin) }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  redirect: (adresse: string) => {
    throw new Error(`redirection vers ${adresse}`);
  },
}));

const { contesterUneDecision } = await import('@/lib/actions/moderation');
const { changerStatutProgrammeCoach, enregistrerProgrammeCoach } = await import('@/lib/actions/coaching');
const { deciderAlerteCoach } = await import('@/lib/actions/pilotage');
const { ErreurMetier } = await import('@/lib/serveur/erreurs');

function formulaire(champs: Record<string, string>): FormData {
  const donnees = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) donnees.set(nom, valeur);
  return donnees;
}

/** Adresse où l'action renvoie la personne ; échoue si l'action répond sans rediriger. */
async function retour(action: Promise<unknown>): Promise<string> {
  const erreur = await action.then(
    () => null,
    (e: unknown) => e,
  );
  const adresse = erreur instanceof Error ? /^redirection vers (.+)$/.exec(erreur.message)?.[1] : undefined;
  if (!adresse) throw erreur ?? new Error('Une redirection était attendue.');
  return adresse;
}

beforeEach(() => {
  etat.langue = 'fr';
  etat.usager = { id: 'compte-test', estAdmin: false };
  etat.appels.length = 0;
  etat.erreur = null;
  etat.autorise = true;
  etat.limites.length = 0;
  etat.rafraichies.length = 0;
});

describe('« Modération » : contester une décision dans la langue de la page', () => {
  const TEXTE = 'Texte de test : ce lien mène au site du club.';
  const contestation = (texte: string) => formulaire({ decisionId: 'decision-test', texte });

  it('session fermée ou texte refusé : la réponse suit la langue, la saisie reste, et rien n’est envoyé', async () => {
    for (const [langue, connexion, corriger, vide, court, long] of [
      [
        'fr',
        'Connectez-vous pour contester une décision.',
        'Corrigez les champs indiqués.',
        'Expliquez pourquoi vous contestez cette décision.',
        'Votre explication doit compter au moins 10 caractères.',
        'Ce texte ne doit pas dépasser 2000 caractères.',
      ],
      [
        'en',
        'Sign in to appeal a decision.',
        'Correct the fields shown.',
        'Explain why you are appealing this decision.',
        'Your explanation must contain at least 10 characters.',
        'This text must not exceed 2000 characters.',
      ],
    ] as const) {
      etat.langue = langue;
      etat.usager = null;
      expect(await contesterUneDecision({}, contestation(TEXTE)), langue).toEqual({ message: connexion });
      etat.usager = { id: 'compte-test', estAdmin: false };
      for (const [texte, erreur] of [
        ['   ', vide],
        ['Non.', court],
        ['x'.repeat(2001), long],
      ] as const) {
        expect(await contesterUneDecision({}, contestation(texte)), langue).toEqual({
          message: corriger,
          erreurs: { texte: erreur },
          valeurs: { texte },
        });
      }
    }
    // Un texte refusé ne compte pas dans la limite des envois.
    expect(etat.limites).toEqual([]);
    expect(etat.appels).toEqual([]);
    expect(etat.rafraichies).toEqual([]);
  });

  it('la contestation part telle qu’écrite, puis la page confirme l’envoi dans sa langue', async () => {
    for (const [langue, envoyee] of [
      ['fr', 'Contestation envoyée. L’équipe BENEX ATHLETIC l’examinera et vous répondra sur cette page.'],
      ['en', 'Appeal sent. The BENEX ATHLETIC team will review it and answer you on this page.'],
    ] as const) {
      etat.langue = langue;
      expect(await contesterUneDecision({}, contestation(TEXTE)), langue).toEqual({ reussi: true, message: envoyee });
    }
    expect(etat.appels).toEqual([
      ['contester', 'compte-test', 'decision-test', TEXTE],
      ['contester', 'compte-test', 'decision-test', TEXTE],
    ]);
    expect(etat.limites[0]).toEqual(['contestation:compte-test', 20, 60 * 60 * 1000]);
    expect(etat.rafraichies).toEqual(['/mon-espace/moderation', '/mon-espace/moderation']);
  });

  it('trop d’envois, ou un refus du serveur : la réponse suit la langue et la saisie reste ; une panne n’est pas maquillée', async () => {
    const refus: [MessageKey, string, string][] = [
      ['moderation.errors.notFound', 'Cette décision est introuvable.', 'This decision cannot be found.'],
      [
        'moderation.errors.alreadyAppealed',
        'Vous avez déjà contesté cette décision.',
        'You have already appealed this decision.',
      ],
      [
        'moderation.errors.deadlinePassed',
        'Le délai pour contester cette décision est passé.',
        'The time limit to appeal this decision has passed.',
      ],
    ];
    for (const [langue, limite] of [
      ['fr', 'Vous avez envoyé beaucoup de contestations. Réessayez plus tard.'],
      ['en', 'You have sent many appeals. Try again later.'],
    ] as const) {
      etat.langue = langue;
      etat.erreur = null;
      etat.autorise = false;
      expect(await contesterUneDecision({}, contestation(TEXTE)), langue).toEqual({
        message: limite,
        valeurs: { texte: TEXTE },
      });
      etat.autorise = true;
      for (const [cle, francais, anglais] of refus) {
        etat.erreur = ErreurMetier.traduite(cle);
        expect(await contesterUneDecision({}, contestation(TEXTE)), langue).toEqual({
          message: langue === 'fr' ? francais : anglais,
          valeurs: { texte: TEXTE },
        });
      }
    }
    expect(etat.appels).toEqual([]);
    etat.erreur = new Error('panne imprévue');
    await expect(contesterUneDecision({}, contestation(TEXTE))).rejects.toThrow(/^panne imprévue$/);
  });
});

describe('espace coach : rédiger et publier dans la langue de la page', () => {
  const CHAMPS = { titre: 'Titre de test', contenu: 'Texte de test : trois sorties faciles.' };
  const creation = (champs: Partial<typeof CHAMPS> = {}) =>
    formulaire({ affectationId: 'affectation-test', ...CHAMPS, ...champs });

  it('session fermée ou champs refusés : chaque champ dit ce qui manque dans la langue, la saisie reste, rien n’est écrit', async () => {
    for (const [langue, connexion, corriger, titreCourt, titreLong, texteCourt, texteLong] of [
      [
        'fr',
        'Connectez-vous pour continuer.',
        'Corrigez les champs indiqués.',
        'Le titre compte au moins 3 caractères.',
        'Le titre ne dépasse pas 120 caractères.',
        'Le programme compte au moins 10 caractères.',
        'Le programme ne dépasse pas 4000 caractères.',
      ],
      [
        'en',
        'Sign in to continue.',
        'Correct the fields shown.',
        'The title must contain at least 3 characters.',
        'The title must not exceed 120 characters.',
        'The program must contain at least 10 characters.',
        'The program must not exceed 4000 characters.',
      ],
    ] as const) {
      etat.langue = langue;
      etat.usager = null;
      expect(await enregistrerProgrammeCoach({}, creation()), langue).toEqual({ message: connexion });
      etat.usager = { id: 'compte-test', estAdmin: false };
      const vides = { titre: '', contenu: '' };
      expect(await enregistrerProgrammeCoach({}, creation(vides)), langue).toEqual({
        message: corriger,
        erreurs: { titre: titreCourt, contenu: texteCourt },
        valeurs: vides,
      });
      // Un seul champ refusé : l'autre ne reçoit aucune erreur, et les deux saisies restent.
      const long = 'x'.repeat(121);
      expect(await enregistrerProgrammeCoach({}, creation({ titre: long })), langue).toEqual({
        message: corriger,
        erreurs: { titre: titreLong },
        valeurs: { ...CHAMPS, titre: long },
      });
      const texte = 'x'.repeat(4001);
      expect(await enregistrerProgrammeCoach({}, creation({ contenu: texte })), langue).toEqual({
        message: corriger,
        erreurs: { contenu: texteLong },
        valeurs: { ...CHAMPS, contenu: texte },
      });
    }
    expect(etat.appels).toEqual([]);
    expect(etat.rafraichies).toEqual([]);
  });

  it('créer un brouillon ou modifier un programme : la réponse suit la langue, le texte part tel qu’écrit avec la version lue', async () => {
    const modification = () => {
      const donnees = creation();
      donnees.set('programmeId', 'programme-test');
      donnees.set('versionLue', '2026-05-04T10:00:00.000Z');
      return donnees;
    };
    for (const [langue, cree, modifie] of [
      [
        'fr',
        'Programme enregistré en brouillon. Publiez-le quand il est prêt.',
        'Programme modifié. S’il est publié, l’athlète voit tout de suite la nouvelle version.',
      ],
      [
        'en',
        'Program saved as a draft. Publish it when it is ready.',
        'Program updated. If it is published, the athlete sees the new version right away.',
      ],
    ] as const) {
      etat.langue = langue;
      etat.appels.length = 0;
      etat.rafraichies.length = 0;
      expect(await enregistrerProgrammeCoach({}, creation()), langue).toEqual({ reussi: true, message: cree });
      // Un brouillon ne change rien pour l'athlète : seule la page du coach se rafraîchit.
      expect(etat.rafraichies).toEqual(['/mon-espace/coach/athletes/affectation-test']);
      expect(await enregistrerProgrammeCoach({}, modification()), langue).toEqual({ reussi: true, message: modifie });
      expect(etat.rafraichies.slice(1)).toEqual([
        '/mon-espace/coach/athletes/affectation-test',
        '/mon-espace/coaching',
      ]);
      expect(etat.appels).toEqual([
        ['enregistrerProgramme', 'compte-test', 'affectation-test', CHAMPS],
        ['modifierProgramme', 'compte-test', 'programme-test', { ...CHAMPS, versionLue: '2026-05-04T10:00:00.000Z' }],
      ]);
    }
  });

  const statut = (valeur: string) =>
    formulaire({
      affectationId: 'affectation-test',
      programmeId: 'programme-test',
      statut: valeur,
      versionLue: '2026-05-04T10:00:00.000Z',
    });

  it('publier, archiver ou repasser en brouillon : retour au suivi dans la langue de la page, avec l’avis de la décision', async () => {
    for (const [valeur, avis] of [
      ['publie', 'programme-publie'],
      ['archive', 'programme-archive'],
      ['brouillon', 'programme-brouillon'],
    ] as const) {
      etat.langue = 'en';
      expect(await retour(changerStatutProgrammeCoach({}, statut(valeur)))).toBe(
        `/en/mon-espace/coach/athletes/affectation-test?avis=${avis}`,
      );
      etat.langue = 'fr';
      expect(await retour(changerStatutProgrammeCoach({}, statut(valeur)))).toBe(
        `/mon-espace/coach/athletes/affectation-test?avis=${avis}`,
      );
      const attendu = ['changerStatut', 'compte-test', 'programme-test'];
      const changement = { statut: valeur, versionLue: '2026-05-04T10:00:00.000Z' };
      expect(etat.appels.splice(0)).toEqual([
        [...attendu, changement],
        [...attendu, changement],
      ]);
    }
  });

  it('session fermée, statut inconnu ou refus du serveur : la réponse suit la langue ; une panne n’est pas maquillée', async () => {
    for (const [langue, connexion, inconnu, perime, roleRetire] of [
      [
        'fr',
        'Connectez-vous pour continuer.',
        'Statut de programme inconnu.',
        'Ce programme a été modifié entre-temps, dans un autre onglet ou sur un autre appareil. Rechargez la page pour partir de sa dernière version.',
        'Ce compte n’a pas le rôle coach.',
      ],
      [
        'en',
        'Sign in to continue.',
        'Unknown program status.',
        'This program was edited in the meantime, in another tab or on another device. Reload the page to start from its latest version.',
        'This account does not have the coach role.',
      ],
    ] as const) {
      etat.langue = langue;
      etat.erreur = null;
      etat.usager = null;
      expect(await changerStatutProgrammeCoach({}, statut('publie')), langue).toEqual({ message: connexion });
      etat.usager = { id: 'compte-test', estAdmin: false };
      expect(await changerStatutProgrammeCoach({}, statut('supprime')), langue).toEqual({ message: inconnu });
      expect(etat.appels).toEqual([]);
      etat.erreur = ErreurMetier.traduite('coaching.program.changedMeanwhile');
      expect((await changerStatutProgrammeCoach({}, statut('publie'))).message, langue).toBe(perime);
      expect(await enregistrerProgrammeCoach({}, creation()), langue).toEqual({ message: perime, valeurs: CHAMPS });
      etat.erreur = ErreurMetier.traduite('coaching.notCoach');
      expect(await enregistrerProgrammeCoach({}, creation()), langue).toEqual({ message: roleRetire, valeurs: CHAMPS });
    }
    expect(etat.rafraichies).toEqual([]);
    etat.erreur = new Error('panne imprévue');
    await expect(changerStatutProgrammeCoach({}, statut('publie'))).rejects.toThrow(/^panne imprévue$/);
    await expect(enregistrerProgrammeCoach({}, creation())).rejects.toThrow(/^panne imprévue$/);
  });
});

describe('espace coach : décider d’une alerte dans la langue de la page', () => {
  const decision = (choix: string, note = '') => formulaire({ alerteId: 'alerte-test', decision: choix, note });

  it('session fermée ou décision inconnue : la réponse suit la langue, et rien n’est décidé', async () => {
    for (const [langue, connexion, inconnue] of [
      ['fr', 'Connectez-vous pour continuer.', 'Décision inconnue.'],
      ['en', 'Sign in to continue.', 'Unknown decision.'],
    ] as const) {
      etat.langue = langue;
      etat.usager = null;
      expect(await deciderAlerteCoach({}, decision('validee')), langue).toEqual({ message: connexion });
      etat.usager = { id: 'coach-test', estAdmin: false };
      expect(await deciderAlerteCoach({}, decision('supprimee')), langue).toEqual({ message: inconnue });
    }
    expect(etat.appels).toEqual([]);
  });

  it('valider ou ignorer ramène au suivi, dans la langue, avec l’avis de la décision ; ajuster ouvre le fil', async () => {
    etat.usager = { id: 'coach-test', estAdmin: false };
    for (const [langue, prefixe] of [
      ['fr', ''],
      ['en', '/en'],
    ] as const) {
      etat.langue = langue;
      const suivi = `${prefixe}/mon-espace/coach/athletes/suivi-test`;
      expect(await retour(deciderAlerteCoach({}, decision('validee')))).toBe(`${suivi}?avis=alerte-validee`);
      expect(await retour(deciderAlerteCoach({}, decision('ignoree', 'Hors sujet')))).toBe(
        `${suivi}?avis=alerte-ignoree`,
      );
      expect(await retour(deciderAlerteCoach({}, decision('ajustee')))).toMatch(
        /\/mon-espace\/messages\/athlete-test\?brouillon=1$/,
      );
    }
    expect(etat.appels.slice(0, 3)).toEqual([
      ['deciderAlerte', 'coach-test', 'alerte-test', 'validee', ''],
      ['deciderAlerte', 'coach-test', 'alerte-test', 'ignoree', 'Hors sujet'],
      ['deciderAlerte', 'coach-test', 'alerte-test', 'ajustee', ''],
    ]);
    // Le suivi, la liste des athlètes et le poste de la personne sont relus.
    expect(new Set(etat.rafraichies)).toEqual(
      new Set(['/mon-espace/coach/athletes/suivi-test', '/mon-espace/coach', '/mon-espace/pilotage']),
    );
  });

  it('un refus du serveur est rendu dans la langue de la page ; une panne n’est pas maquillée', async () => {
    etat.usager = { id: 'coach-test', estAdmin: false };
    for (const [langue, refus] of [
      ['fr', 'Cette alerte est déjà décidée. Rechargez la page.'],
      ['en', 'This alert already has a decision. Reload the page.'],
    ] as const) {
      etat.langue = langue;
      etat.erreur = ErreurMetier.traduite('coaching.alert.alreadyDecided');
      expect(await deciderAlerteCoach({}, decision('validee')), langue).toEqual({ message: refus });
    }
    etat.erreur = new Error('panne simulée');
    await expect(deciderAlerteCoach({}, decision('validee'))).rejects.toThrow('panne simulée');
    expect(etat.rafraichies).toEqual([]);
  });
});
