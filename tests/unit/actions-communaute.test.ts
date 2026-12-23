import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locale } from '@/lib/i18n/locales';
import type { MessageKey } from '@/lib/i18n/messages';
import { typographier } from '@/lib/i18n/typographie';

/**
 * Actions entre membres (page d'une sortie partagée et profil) : bravo, commentaire, signalement, blocage. Chaque réponse
 * et chaque retour suivent la langue de la page d'où vient le formulaire ; ce que la personne écrit part tel quel, et ce
 * qu'elle a saisi ou choisi reste après un refus. La langue de la requête, le compte connecté, la limite des envois et le
 * serveur sont simulés ; les adresses suivent la vraie liste des pages traduites. Les règles du serveur sont dans
 * tests/partages/communaute-serveur.ts, les parcours navigateur dans tests/e2e/langues.spec.ts et comptes.spec.ts.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  usager: null as { id: string; estAdmin: boolean } | null,
  /** Appels reçus par le serveur : nom de la fonction, puis ses arguments. */
  appels: [] as unknown[][],
  erreur: null as Error | null,
  /** Réponse du serveur à un signalement. */
  signalement: 'envoye' as 'envoye' | 'deja',
  /** Réponse de la limite des envois, et les demandes qu'elle a reçues. */
  autorise: true,
  limites: [] as unknown[][],
  rafraichies: [] as string[],
}));

/** Fonction du serveur : échoue si une erreur est prévue, sinon note son appel et rend la donnée prévue. */
const serveur = vi.hoisted(() => (nom: string, donnee: () => unknown = () => undefined) => {
  return async (...parametres: unknown[]) => {
    if (etat.erreur) throw etat.erreur;
    etat.appels.push([nom, ...parametres]);
    return donnee();
  };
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
vi.mock('@/lib/serveur/communaute', () => ({
  basculerBravo: serveur('bravo'),
  commenter: serveur('commenter'),
  signaler: serveur('signaler', () => etat.signalement),
  supprimerCommentaire: serveur('supprimer'),
}));
vi.mock('@/lib/serveur/comptes', () => ({ bloquer: serveur('bloquer'), debloquer: serveur('debloquer') }));
vi.mock('next/cache', () => ({ revalidatePath: (chemin: string) => void etat.rafraichies.push(chemin) }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  redirect: (adresse: string) => {
    throw new Error(`redirection vers ${adresse}`);
  },
}));

const { basculerBravo, bloquerMembre, commenterSortie, debloquerMembre, signalerContenu, supprimerCommentaire } =
  await import('@/lib/actions/communaute');
const { ErreurMetier } = await import('@/lib/serveur/erreurs');

const LANGUES = ['fr', 'en'] as const;
const UNE_HEURE = 60 * 60 * 1000;
const VUE = { usagerId: 'compte-test', estAdmin: false };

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
  etat.signalement = 'envoye';
  etat.autorise = true;
  etat.limites.length = 0;
  etat.rafraichies.length = 0;
});

describe('bravo et suppression d’un commentaire : retour à la page de la sortie, dans la langue de la page', () => {
  const bravo = () => basculerBravo(formulaire({ sortieId: 'sortie-test' }));
  const suppression = () =>
    supprimerCommentaire(formulaire({ sortieId: 'sortie-test', commentaireId: 'commentaire-test' }));

  it('la page de la sortie se rouvre dans la langue, après l’action comme après un refus', async () => {
    for (const [langue, page] of [
      ['fr', '/communaute/sorties/sortie-test'],
      ['en', '/en/communaute/sorties/sortie-test'],
    ] as const) {
      etat.langue = langue;
      etat.erreur = null;
      expect(await retour(bravo()), langue).toBe(page);
      expect(await retour(suppression()), langue).toBe(page);
      // Sortie retirée du fil entre-temps, ou commentaire d'une autre personne : rien ne change, sans message.
      etat.erreur = new ErreurMetier('refus de test');
      expect(await retour(bravo()), langue).toBe(page);
      expect(await retour(suppression()), langue).toBe(page);
    }
    expect(etat.appels).toEqual([
      ['bravo', VUE, 'sortie-test'],
      ['supprimer', VUE, 'sortie-test', 'commentaire-test'],
      ['bravo', VUE, 'sortie-test'],
      ['supprimer', VUE, 'sortie-test', 'commentaire-test'],
    ]);
    expect(new Set(etat.rafraichies)).toEqual(new Set(['/communaute/sorties/sortie-test']));
    etat.erreur = new Error('panne imprévue');
    await expect(bravo()).rejects.toThrow(/^panne imprévue$/);
    await expect(suppression()).rejects.toThrow(/^panne imprévue$/);
  });

  it('sans session ou au-delà de la limite, rien n’est enregistré', async () => {
    etat.usager = null;
    expect(await retour(bravo())).toBe('/communaute/sorties/sortie-test');
    expect(await retour(suppression())).toBe('/communaute/sorties/sortie-test');
    etat.usager = { id: 'compte-test', estAdmin: false };
    etat.autorise = false;
    expect(await retour(bravo())).toBe('/communaute/sorties/sortie-test');
    expect(etat.appels).toEqual([]);
    expect(etat.limites).toEqual([['bravo:compte-test', 300, UNE_HEURE]]);
  });
});

describe('commenter une sortie dans la langue de la page', () => {
  const TEXTE = '  Texte de test : belle sortie !  ';
  const commentaire = (texte: string) => formulaire({ sortieId: 'sortie-test', texte });

  it('session fermée ou texte refusé : la réponse suit la langue, la saisie reste, et rien n’est envoyé', async () => {
    for (const [langue, connexion, corriger, vide, long] of [
      [
        'fr',
        'Connectez-vous pour commenter.',
        'Corrigez les champs indiqués.',
        'Écrivez un commentaire avant de l’envoyer.',
        'Le commentaire ne doit pas dépasser 500 caractères.',
      ],
      [
        'en',
        'Sign in to comment.',
        'Correct the fields shown.',
        'Write a comment before sending it.',
        'The comment must not exceed 500 characters.',
      ],
    ] as const) {
      etat.langue = langue;
      etat.usager = null;
      expect(await commenterSortie({}, commentaire(TEXTE)), langue).toEqual({
        message: connexion,
        valeurs: { texte: TEXTE },
      });
      etat.usager = { id: 'compte-test', estAdmin: false };
      for (const [texte, erreur] of [
        ['   ', vide],
        ['x'.repeat(501), long],
      ] as const) {
        expect(await commenterSortie({}, commentaire(texte)), langue).toEqual({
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

  it('le commentaire part tel qu’écrit, puis la page le confirme dans sa langue et le champ se vide', async () => {
    for (const [langue, publie] of [
      ['fr', 'Commentaire publié.'],
      ['en', 'Comment posted.'],
    ] as const) {
      etat.langue = langue;
      expect(await commenterSortie({}, commentaire(TEXTE)), langue).toEqual({ reussi: true, message: publie });
    }
    expect(etat.appels).toEqual([
      ['commenter', VUE, 'sortie-test', TEXTE],
      ['commenter', VUE, 'sortie-test', TEXTE],
    ]);
    expect(etat.limites[0]).toEqual(['commentaire:compte-test', 60, UNE_HEURE]);
    expect(etat.rafraichies).toEqual(['/communaute/sorties/sortie-test', '/communaute/sorties/sortie-test']);
  });

  it('trop d’envois ou refus du serveur : la réponse suit la langue et la saisie reste ; une panne n’est pas maquillée', async () => {
    const refus: [MessageKey, string, string][] = [
      ['community.comment.notAllowed', 'Vous ne pouvez pas commenter cette sortie.', 'You cannot comment on this run.'],
      [
        'account.errors.confirmAddressFirst',
        'Confirmez d’abord votre adresse courriel : ouvrez le lien reçu à l’inscription, ou demandez-en un nouveau depuis Mon espace.',
        'First confirm your email address: open the link received when you signed up, or request a new one from My space.',
      ],
    ];
    for (const [langue, limite] of [
      ['fr', 'Vous avez publié beaucoup de commentaires en peu de temps. Réessayez plus tard.'],
      ['en', 'You have posted many comments in a short time. Try again later.'],
    ] as const) {
      etat.langue = langue;
      etat.erreur = null;
      etat.autorise = false;
      expect(await commenterSortie({}, commentaire(TEXTE)), langue).toEqual({
        message: limite,
        valeurs: { texte: TEXTE },
      });
      etat.autorise = true;
      for (const [cle, francais, anglais] of refus) {
        etat.erreur = ErreurMetier.traduite(cle);
        // Le refus ne vient pas du texte : il s'affiche en haut, sans accuser le champ.
        expect(await commenterSortie({}, commentaire(TEXTE)), langue).toEqual({
          message: langue === 'fr' ? typographier(francais) : anglais,
          valeurs: { texte: TEXTE },
        });
      }
    }
    expect(etat.appels).toEqual([]);
    expect(etat.rafraichies).toEqual([]);
    etat.erreur = new Error('panne imprévue');
    await expect(commenterSortie({}, commentaire(TEXTE))).rejects.toThrow(/^panne imprévue$/);
  });
});

describe('signaler un contenu dans la langue de la page', () => {
  const signalement = (champs: Record<string, string> = {}) =>
    formulaire({ cibleType: 'sortie', cibleId: 'sortie-test', motif: 'spam', precision: '', ...champs });

  it('« Autre raison » sans précision : l’erreur est sous les précisions, et la raison choisie reste', async () => {
    for (const [langue, corriger, precision] of [
      ['fr', 'Corrigez les champs indiqués.', 'Précisez la raison du signalement, en quelques mots.'],
      ['en', 'Correct the fields shown.', 'Explain the reason for the report, in a few words.'],
    ] as const) {
      etat.langue = langue;
      const reponse = await signalerContenu({}, signalement({ motif: 'autre' }));
      expect(reponse, langue).toEqual({
        message: corriger,
        erreurs: { precision },
        valeurs: { motif: 'autre', precision: '' },
      });
    }
    expect(etat.appels).toEqual([]);
    expect(etat.limites).toEqual([]);
  });

  it('raison absente ou précisions trop longues : chaque erreur est sous son champ, dans la langue', async () => {
    const LONG = 'x'.repeat(501);
    for (const [langue, raison, long] of [
      ['fr', 'Choisissez la raison du signalement.', 'Le détail ne doit pas dépasser 500 caractères.'],
      ['en', 'Choose the reason for the report.', 'The details must not exceed 500 characters.'],
    ] as const) {
      etat.langue = langue;
      expect(await signalerContenu({}, signalement({ motif: '' })), langue).toMatchObject({
        erreurs: { motif: raison },
        valeurs: { motif: '', precision: '' },
      });
      expect(await signalerContenu({}, signalement({ motif: '', precision: LONG })), langue).toMatchObject({
        erreurs: { motif: raison, precision: long },
        valeurs: { motif: '', precision: LONG },
      });
      expect((await signalerContenu({}, signalement({ precision: LONG }))).erreurs, langue).toEqual({
        precision: long,
      });
    }
    expect(etat.appels).toEqual([]);
  });

  it('le signalement part avec la raison et les précisions telles qu’écrites, puis la page le confirme dans sa langue', async () => {
    for (const [langue, envoye, deja] of [
      [
        'fr',
        'Merci. Le signalement a été envoyé à l’équipe BENEX ATHLETIC.',
        'Vous avez déjà signalé ce contenu. L’équipe BENEX ATHLETIC l’examinera.',
      ],
      [
        'en',
        'Thank you. The report has been sent to the BENEX ATHLETIC team.',
        'You have already reported this content. The BENEX ATHLETIC team will review it.',
      ],
    ] as const) {
      etat.langue = langue;
      etat.signalement = 'envoye';
      expect(await signalerContenu({}, signalement()), langue).toEqual({ reussi: true, message: envoye });
      etat.signalement = 'deja';
      expect(await signalerContenu({}, signalement()), langue).toEqual({ reussi: true, message: deja });
    }
    etat.appels.length = 0;
    const precision = '  Texte de test : propos répétés.  ';
    await signalerContenu(
      {},
      signalement({
        cibleType: 'commentaire',
        cibleId: 'commentaire-test',
        sortieId: 'sortie-test',
        motif: 'autre',
        precision,
      }),
    );
    await signalerContenu({}, signalement({ cibleType: 'membre', cibleId: 'membre-test', motif: 'harcelement' }));
    expect(etat.appels).toEqual([
      ['signaler', VUE, { type: 'commentaire', id: 'commentaire-test', sortieId: 'sortie-test' }, 'autre', precision],
      ['signaler', VUE, { type: 'membre', id: 'membre-test', sortieId: null }, 'harcelement', ''],
    ]);
    expect(etat.limites[0]).toEqual(['signalement:compte-test', 30, UNE_HEURE]);
  });

  it('session fermée, contenu inconnu, trop d’envois ou refus du serveur : la réponse suit la langue et la saisie reste', async () => {
    const saisie = { motif: 'autre', precision: 'Texte de test.' };
    const refus: [MessageKey, string, string][] = [
      ['community.report.notFound', 'Ce contenu est introuvable.', 'This content cannot be found.'],
      [
        'community.report.ownContent',
        'Vous ne pouvez pas signaler votre propre contenu.',
        'You cannot report your own content.',
      ],
    ];
    for (const [langue, connexion, inconnu, limite] of [
      [
        'fr',
        'Connectez-vous pour signaler un contenu.',
        'Ce contenu ne peut pas être signalé.',
        'Vous avez envoyé beaucoup de signalements. Réessayez plus tard.',
      ],
      [
        'en',
        'Sign in to report content.',
        'This content cannot be reported.',
        'You have sent many reports. Try again later.',
      ],
    ] as const) {
      etat.langue = langue;
      etat.erreur = null;
      etat.usager = null;
      expect(await signalerContenu({}, signalement(saisie)), langue).toEqual({ message: connexion, valeurs: saisie });
      etat.usager = { id: 'compte-test', estAdmin: false };
      expect(await signalerContenu({}, signalement({ ...saisie, cibleType: 'message' })), langue).toEqual({
        message: inconnu,
        valeurs: saisie,
      });
      etat.autorise = false;
      expect(await signalerContenu({}, signalement(saisie)), langue).toEqual({ message: limite, valeurs: saisie });
      etat.autorise = true;
      for (const [cle, francais, anglais] of refus) {
        etat.erreur = ErreurMetier.traduite(cle);
        // Le refus ne vient pas de la raison : il s'affiche en haut, sans accuser le champ.
        expect(await signalerContenu({}, signalement(saisie)), langue).toEqual({
          message: langue === 'fr' ? typographier(francais) : anglais,
          valeurs: saisie,
        });
      }
    }
    expect(etat.appels).toEqual([]);
    etat.erreur = new Error('panne imprévue');
    await expect(signalerContenu({}, signalement(saisie))).rejects.toThrow(/^panne imprévue$/);
  });
});

describe('bloquer un membre, puis le débloquer', () => {
  it('la personne revient au fil, dans la langue, avec un avis seulement si le blocage a eu lieu', async () => {
    // Un ancien champ « retour » mènerait à la page du membre bloqué, fermée par le blocage : il est ignoré.
    const blocage = () =>
      bloquerMembre(formulaire({ cibleId: 'membre-test', retour: '/communaute/membres/test-membre' }));
    for (const [langue, page] of [
      ['fr', '/communaute'],
      ['en', '/en/communaute'],
    ] as const) {
      etat.langue = langue;
      etat.erreur = null;
      etat.usager = { id: 'compte-test', estAdmin: false };
      expect(await retour(blocage()), langue).toBe(`${page}?avis=membre-bloque`);
      etat.erreur = new ErreurMetier('Ce membre est introuvable.');
      expect(await retour(blocage()), langue).toBe(page);
      etat.erreur = null;
      etat.usager = null;
      expect(await retour(blocage()), langue).toBe(page);
    }
    expect(etat.appels).toEqual([
      ['bloquer', 'compte-test', 'membre-test'],
      ['bloquer', 'compte-test', 'membre-test'],
    ]);
    expect(new Set(etat.rafraichies)).toEqual(new Set(['/communaute']));
    etat.usager = { id: 'compte-test', estAdmin: false };
    etat.erreur = new Error('panne imprévue');
    await expect(blocage()).rejects.toThrow(/^panne imprévue$/);
  });

  it('débloquer depuis Mon profil y revient, dans la langue ; un retour hors du site est ignoré', async () => {
    for (const langue of LANGUES) {
      etat.langue = langue;
      const debut = langue === 'fr' ? '' : '/en';
      const demande = (page: string) => debloquerMembre(formulaire({ cibleId: 'membre-test', retour: page }));
      expect(await retour(demande('/mon-espace/profil')), langue).toBe(`${debut}/mon-espace/profil`);
      expect(await retour(demande('https://example.test/')), langue).toBe(`${debut}/mon-espace/profil`);
    }
    expect(etat.appels[0]).toEqual(['debloquer', 'compte-test', 'membre-test']);
  });
});
