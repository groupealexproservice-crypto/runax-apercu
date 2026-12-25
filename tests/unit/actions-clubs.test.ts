import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locale } from '@/lib/i18n/locales';

/**
 * Formulaires des clubs, de leurs sorties et des avis : où ils mènent, ce qu'ils répondent, dans quelle langue, et sous
 * quel champ un refus se lit. Le compte, la limite et le serveur sont simulés ; ses règles sont dans
 * tests/partages/clubs-serveur.ts.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  usager: null as { id: string } | null,
  autorise: true,
  limites: [] as string[],
  apresDepart: 'ouverte',
  erreur: null as Error | null,
  appels: [] as [string, ...unknown[]][],
}));

/** Redirection simulée ; son message est l'adresse. */
class Redirection extends Error {}

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }));
vi.mock('next/navigation', () => ({
  redirect: (adresse: string) => {
    throw new Redirection(adresse);
  },
}));
vi.mock('@/lib/i18n/serveur', async () => {
  const { cibleDuLien } = await import('@/lib/i18n/pages');
  return {
    langueDeLaRequete: async () => etat.langue,
    adresseDansLaLangue: async (href: string) => cibleDuLien(etat.langue, href).href,
  };
});
vi.mock('@/lib/serveur/vue', () => ({ usagerCourant: async () => etat.usager }));
vi.mock('@/lib/serveur/limitation', () => ({
  autoriser: async (cle: string) => {
    etat.limites.push(cle);
    return etat.autorise;
  },
}));

const simuler = vi.hoisted(() => (nom: string, valeur: () => unknown) => async (...parametres: unknown[]) => {
  etat.appels.push([nom, ...parametres]);
  if (etat.erreur) throw etat.erreur;
  return valeur();
});
vi.mock('@/lib/serveur/clubs', () => ({
  creerClub: simuler('creerClub', () => ({ id: 'c1', slug: 'club-de-test' })),
  modifierClub: simuler('modifierClub', () => undefined),
  supprimerClubCree: simuler('supprimerClubCree', () => undefined),
  rejoindreClub: simuler('rejoindreClub', () => undefined),
  quitterClub: simuler('quitterClub', () => etat.apresDepart),
  ecouterClub: simuler('ecouterClub', () => undefined),
  changerRole: simuler('changerRole', () => undefined),
  retirerMembreDuClub: simuler('retirerMembreDuClub', () => undefined),
  leverExclusion: simuler('leverExclusion', () => undefined),
  creerInvitation: simuler('creerInvitation', () => ({ id: 'i1', jeton: 'JETON' })),
  retirerInvitation: simuler('retirerInvitation', () => undefined),
  accepterInvitation: simuler('accepterInvitation', () => 'club-de-test'),
  publier: simuler('publier', () => 'p1'),
  supprimerPublication: simuler('supprimerPublication', () => undefined),
}));
vi.mock('@/lib/serveur/sorties-club', () => ({
  proposerSortie: simuler('proposerSortie', () => 's1'),
  modifierSortieClub: simuler('modifierSortieClub', () => undefined),
  annulerSortie: simuler('annulerSortie', () => undefined),
  supprimerSortieClub: simuler('supprimerSortieClub', () => 'club-de-test'),
  repondreSortie: simuler('repondreSortie', () => undefined),
}));
vi.mock('@/lib/serveur/avis', () => ({
  marquerAvisLus: simuler('marquerAvisLus', () => undefined),
  enregistrerReglages: simuler('enregistrerReglages', () => undefined),
}));

const clubs = await import('@/lib/actions/clubs');
const sorties = await import('@/lib/actions/sorties-club');
const avis = await import('@/lib/actions/avis');
const { config } = await import('@/lib/config');
const { ErreurMetier } = await import('@/lib/serveur/erreurs');
type Action = typeof clubs.actionClub;

function formulaire(champs: Record<string, string>): FormData {
  const donnees = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) donnees.set(nom, valeur);
  return donnees;
}

const envoyer = (action: Action, champs: Record<string, string>) => action({}, formulaire(champs));

/** Adresse où l'action envoie la personne ; null si elle reste sur la page. */
async function destination(action: Action, champs: Record<string, string>): Promise<string | null> {
  try {
    await envoyer(action, champs);
    return null;
  } catch (erreur) {
    if (erreur instanceof Redirection) return erreur.message;
    throw erreur;
  }
}

const REGLAGES = {
  nom: 'Club de test',
  description: 'Une présentation.',
  acces: 'public',
  publication: 'equipe',
  fuseau: 'America/Montreal',
};
const SORTIE = {
  titre: 'Footing du dimanche',
  lieu: 'Parc du quartier',
  debutLe: '2026-12-27',
  heure: '09:00',
  description: '',
};
const DU_CLUB = { clubId: 'c1', slug: 'club-de-test' };

beforeEach(() => {
  etat.langue = 'fr';
  etat.usager = { id: 'compte-test' };
  etat.autorise = true;
  etat.limites = [];
  etat.apresDepart = 'ouverte';
  etat.erreur = null;
  etat.appels = [];
});

describe('où mène un formulaire de club', () => {
  it('un club créé s’ouvre à son adresse, dans la langue de la personne', async () => {
    expect(await destination(clubs.actionCreerClub, REGLAGES)).toBe('/clubs/club-de-test');
    expect(etat.appels).toEqual([['creerClub', 'compte-test', REGLAGES]]);
    etat.langue = 'en';
    expect(await destination(clubs.actionCreerClub, REGLAGES)).toBe('/en/clubs/club-de-test');
  });

  it('une sortie proposée s’ouvre sur sa page ; supprimée, elle ramène au club, qui le confirme', async () => {
    expect(await destination(sorties.actionProposerSortie, { ...DU_CLUB, ...SORTIE })).toBe(
      '/communaute/evenements/s1',
    );
    expect(etat.appels).toEqual([['proposerSortie', 'compte-test', 'c1', SORTIE]]);
    expect(await destination(sorties.actionSupprimerSortie, { evenementId: 's1' })).toBe(
      '/clubs/club-de-test?avis=supprime',
    );
  });

  it('un départ ramène au club s’il reste ouvert, sinon au catalogue : la page dit ce qui s’est passé', async () => {
    const quitter = { ...DU_CLUB, geste: 'quitter' };
    expect(await destination(clubs.actionClub, quitter)).toBe('/clubs/club-de-test?avis=club-quitte');
    etat.apresDepart = 'fermee';
    expect(await destination(clubs.actionClub, quitter)).toBe('/clubs?avis=club-quitte');
    etat.apresDepart = 'supprimee';
    etat.langue = 'en';
    expect(await destination(clubs.actionClub, quitter)).toBe('/en/clubs?avis=club-supprime');
    etat.langue = 'fr';
    expect(await destination(clubs.actionSupprimerClub, DU_CLUB)).toBe('/clubs?avis=supprime');
  });

  it('une invitation acceptée ouvre le club, qui souhaite la bienvenue', async () => {
    expect(await destination(clubs.actionAccepterInvitation, { jeton: 'JETON' })).toBe(
      '/clubs/club-de-test?avis=bienvenue',
    );
    expect(etat.appels).toEqual([['accepterInvitation', 'compte-test', 'JETON']]);
  });

  it('sans connexion, la personne se connecte puis revient où elle était ; une adresse forgée ne mène nulle part', async () => {
    etat.usager = null;
    expect(await destination(clubs.actionClub, { ...DU_CLUB, geste: 'rejoindre' })).toBe(
      '/compte/connexion?suite=%2Fclubs%2Fclub-de-test',
    );
    const jeton = 'abcDEF_-0123456789abcDEF_-0123456789abcDEF_';
    expect(await destination(clubs.actionAccepterInvitation, { jeton })).toBe(
      `/compte/connexion?suite=${encodeURIComponent(`/clubs/invitation/${jeton}`)}`,
    );
    expect(await destination(clubs.actionAccepterInvitation, { jeton: '../../compte' })).toBe(
      '/compte/connexion?suite=%2Fclubs',
    );
    expect(await destination(clubs.actionClub, { clubId: 'c1', slug: '//ailleurs.test', geste: 'rejoindre' })).toBe(
      '/compte/connexion?suite=%2Fclubs',
    );
    expect(etat.appels).toEqual([]);
  });
});

describe('ce que répond un formulaire de club', () => {
  it('le lien d’invitation n’existe que dans la réponse, complet et dans la langue de la personne', async () => {
    const reponse = await clubs.actionCreerInvitation({}, formulaire({ ...DU_CLUB, jours: '7', places: '10' }));
    expect(reponse).toMatchObject({
      reussi: true,
      lien: { adresse: `${config.siteUrl}/clubs/invitation/JETON`, invitationId: 'i1' },
    });
    expect(etat.appels).toEqual([['creerInvitation', 'compte-test', 'c1', { jours: '7', places: '10' }]]);
    etat.langue = 'en';
    const enAnglais = await clubs.actionCreerInvitation({}, formulaire({ ...DU_CLUB, jours: '7', places: '1' }));
    expect(enAnglais.lien?.adresse).toBe(`${config.siteUrl}/en/clubs/invitation/JETON`);
    etat.erreur = ErreurMetier.traduite('clubs.invitationPlaces', { max: 100 });
    const refus = await clubs.actionCreerInvitation({}, formulaire({ ...DU_CLUB, jours: '7', places: '0' }));
    expect(refus).toEqual({
      message: 'Correct the fields shown.',
      erreurs: { places: 'Enter from 1 to 100 people.' },
      valeurs: { jours: '7', places: '0' },
    });
  });

  it('un refus se lit sous son champ, avec le texte écrit', async () => {
    etat.erreur = ErreurMetier.traduite('social.nameLength', { max: 80 });
    expect(await envoyer(clubs.actionModifierClub, { ...DU_CLUB, ...REGLAGES, nom: 'ab' })).toEqual({
      message: 'Corrigez les champs indiqués.',
      erreurs: { nom: 'Indiquez un nom de 3 à 80 caractères.' },
      valeurs: { ...REGLAGES, nom: 'ab' },
    });
    etat.erreur = ErreurMetier.traduite('clubs.runPast');
    expect(await envoyer(sorties.actionModifierSortie, { evenementId: 's1', ...SORTIE })).toMatchObject({
      erreurs: { debutLe: 'Le départ doit être à venir.' },
      valeurs: SORTIE,
    });
    etat.erreur = ErreurMetier.traduite('clubs.postLength', { max: 1000 });
    expect(await envoyer(clubs.actionPublier, { ...DU_CLUB, texte: ' ' })).toMatchObject({
      erreurs: { texte: 'Écrivez de 1 à 1000 caractères.' },
    });
  });

  it('chaque geste réussi le dit, avec ses propres mots', async () => {
    const membre = { ...DU_CLUB, usagerId: 'ana' };
    const reponses: [Action, Record<string, string>, string][] = [
      [clubs.actionClub, { ...DU_CLUB, geste: 'rejoindre' }, 'Bienvenue : vous êtes membre du club.'],
      [clubs.actionModifierClub, { ...DU_CLUB, ...REGLAGES }, 'Réglages du club enregistrés.'],
      [clubs.actionChangerRole, { ...membre, role: 'animateur' }, 'Rôle enregistré.'],
      [clubs.actionRetirerMembre, membre, 'Cette personne n’est plus membre du club.'],
      [clubs.actionLeverExclusion, membre, 'Retrait levé : cette personne peut de nouveau rejoindre le club.'],
      [
        clubs.actionRetirerInvitation,
        { id: 'i1', slug: 'club-de-test' },
        'Invitation retirée : le lien ne fonctionne plus.',
      ],
      [clubs.actionPublier, { ...DU_CLUB, texte: 'Bonjour.' }, 'Publié dans le club.'],
      [clubs.actionSupprimerPublication, { id: 'p1', slug: 'club-de-test' }, 'Nouvelle retirée.'],
      [
        clubs.actionEcouterClub,
        { ...DU_CLUB, avis: 'non' },
        'Ce club ne vous envoie plus de notifications, sauf pour une sortie où vous avez répondu.',
      ],
      [clubs.actionEcouterClub, { ...DU_CLUB, avis: 'oui' }, 'Vous recevez les notifications de ce club.'],
      [sorties.actionModifierSortie, { evenementId: 's1', ...SORTIE }, 'Sortie enregistrée.'],
      [sorties.actionAnnulerSortie, { evenementId: 's1' }, 'Sortie annulée. Les personnes attendues sont prévenues.'],
      [sorties.actionRepondreSortie, { evenementId: 's1', reponse: 'peut-etre' }, 'Réponse enregistrée.'],
      [avis.actionMarquerAvisLus, {}, 'Tout est lu.'],
      [avis.actionReglagesAvis, { rappelsChallenge: 'on' }, 'Réglages enregistrés.'],
    ];
    for (const [action, champs, message] of reponses) {
      const reponse = await envoyer(action, champs);
      expect(reponse.reussi, message).toBe(true);
      expect((reponse.message ?? '').replaceAll('\u00a0', ' ')).toBe(message);
    }
    expect(etat.appels.find(([nom]) => nom === 'repondreSortie')).toEqual([
      'repondreSortie',
      'compte-test',
      's1',
      'peut-etre',
    ]);
    expect(etat.appels.filter(([nom]) => nom === 'ecouterClub').map(([, , , ouvert]) => ouvert)).toEqual([false, true]);
    // Une case absente du formulaire est une case décochée.
    expect(etat.appels.find(([nom]) => nom === 'enregistrerReglages')?.[2]).toEqual({
      nouvellesSorties: false,
      changements: false,
      rappels: false,
      publications: false,
      challenges: false,
      rappelsChallenge: true,
      courriel: false,
    });
  });

  it('au-delà de la limite, rien n’est fait ; créer un club et créer un challenge comptent ensemble', async () => {
    etat.autorise = false;
    expect(await envoyer(clubs.actionCreerClub, REGLAGES)).toMatchObject({
      message: 'Vous avez créé beaucoup de contenus en peu de temps. Réessayez dans une heure.',
      valeurs: REGLAGES,
    });
    for (const [action, champs] of [
      [clubs.actionClub, { ...DU_CLUB, geste: 'rejoindre' }],
      [clubs.actionAccepterInvitation, { jeton: 'JETON' }],
      [clubs.actionPublier, { ...DU_CLUB, texte: 'Bonjour.' }],
      [clubs.actionCreerInvitation, { ...DU_CLUB, jours: '1', places: '1' }],
      [clubs.actionChangerRole, { ...DU_CLUB, usagerId: 'ana', role: 'membre' }],
      [sorties.actionProposerSortie, { ...DU_CLUB, ...SORTIE }],
      [sorties.actionRepondreSortie, { evenementId: 's1', reponse: 'oui' }],
    ] as [Action, Record<string, string>][]) {
      const reponse = await envoyer(action, champs);
      expect(reponse.reussi).toBeUndefined();
      expect(reponse.message).toMatch(/Réessayez dans une heure\.$/);
    }
    expect(etat.appels).toEqual([]);
    expect(etat.limites[0]).toBe('social-creation:compte-test');
    expect(new Set(etat.limites)).toEqual(
      new Set(['social-creation', 'social-adhesion', 'club-nouvelle', 'club-geste'].map((cle) => `${cle}:compte-test`)),
    );
  });

  it('un geste inconnu ne fait rien', async () => {
    expect((await envoyer(clubs.actionClub, { ...DU_CLUB, geste: 'dissoudre' })).reussi).toBeUndefined();
    expect(etat.appels).toEqual([]);
  });
});
