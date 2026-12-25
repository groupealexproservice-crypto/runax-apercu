import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locale } from '@/lib/i18n/locales';

/**
 * Formulaires des challenges et événements entre membres : après une création, un départ ou une suppression, la personne arrive
 * sur une page qui existe pour elle, dans sa langue, avec un avis ; un refus se lit sous son champ et rend le texte écrit.
 * Le compte, la langue, la limite et le serveur sont simulés ; ses règles sont dans tests/partages/protection-donnees.ts.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  usager: null as { id: string } | null,
  autorise: true,
  apresDepart: 'ouverte',
  erreur: null as Error | null,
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
vi.mock('@/lib/serveur/limitation', () => ({ autoriser: async () => etat.autorise }));
vi.mock('@/lib/serveur/social', () => {
  const repondre = (valeur: () => unknown) => async () => {
    if (etat.erreur) throw etat.erreur;
    return valeur();
  };
  const rien = repondre(() => undefined);
  const cree = repondre(() => 'contenu-test');
  const parti = repondre(() => etat.apresDepart);
  return {
    creerChallenge: cree,
    creerEvenement: cree,
    rejoindreChallenge: rien,
    rejoindreEvenement: rien,
    quitterChallenge: parti,
    quitterEvenement: parti,
    modifierChallenge: rien,
    modifierEvenement: rien,
    supprimerChallengeCree: rien,
    supprimerEvenementCree: rien,
  };
});

const actions = await import('@/lib/actions/social');
const { ErreurMetier } = await import('@/lib/serveur/erreurs');
type Action = typeof actions.actionChallenge;

function formulaire(champs: Record<string, string>): FormData {
  const donnees = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) donnees.set(nom, valeur);
  return donnees;
}

/** Adresse où l'action envoie la personne ; null si elle reste sur la page. */
async function destination(action: Action, champs: Record<string, string>): Promise<string | null> {
  try {
    await action({}, formulaire(champs));
    return null;
  } catch (erreur) {
    if (erreur instanceof Redirection) return erreur.message;
    throw erreur;
  }
}

const CHALLENGE = {
  titre: 'Challenge test',
  description: 'Détail.',
  debut: '2026-12-20',
  fin: '2026-12-31',
  clubId: '',
};
const EVENEMENT = { titre: 'Sortie ouverte', lieu: 'Parc du quartier', debutLe: '2026-12-28', description: 'Détail.' };

beforeEach(() => {
  etat.langue = 'fr';
  etat.usager = { id: 'compte-test' };
  etat.autorise = true;
  etat.apresDepart = 'ouverte';
  etat.erreur = null;
});

describe('où mène un formulaire de la communauté', () => {
  it('une création ouvre la page créée, dans la langue de la personne', async () => {
    expect(await destination(actions.actionCreerChallenge, CHALLENGE)).toBe('/communaute/challenges/contenu-test');
    etat.langue = 'en';
    expect(await destination(actions.actionCreerChallenge, CHALLENGE)).toBe('/en/communaute/challenges/contenu-test');
    expect(await destination(actions.actionCreerEvenement, EVENEMENT)).toBe('/en/communaute/evenements/contenu-test');
  });

  it('une suppression ramène à la liste, qui le confirme', async () => {
    expect(await destination(actions.actionSupprimerChallenge, { challengeId: 'h1' })).toBe(
      '/communaute/challenges?avis=supprime',
    );
    etat.langue = 'en';
    expect(await destination(actions.actionSupprimerChallenge, { challengeId: 'h1' })).toBe(
      '/en/communaute/challenges?avis=supprime',
    );
    expect(await destination(actions.actionSupprimerEvenement, { evenementId: 'e1' })).toBe(
      '/en/communaute/evenements?avis=supprime',
    );
  });

  it('un départ laisse sur la page si elle reste ouverte ; sinon la liste dit ce qui s’est passé', async () => {
    const quitter = { challengeId: 'h1', geste: 'quitter' };
    expect(await actions.actionChallenge({}, formulaire(quitter))).toEqual({
      reussi: true,
      message: 'C’est fait, vous n’êtes plus inscrit.',
    });
    etat.apresDepart = 'fermee';
    expect(await destination(actions.actionChallenge, quitter)).toBe('/communaute/challenges?avis=parti');
    etat.langue = 'en';
    expect(await destination(actions.actionEvenement, { evenementId: 'e1', geste: 'quitter' })).toBe(
      '/en/communaute/evenements?avis=parti',
    );
  });

  it('sans compte, la connexion ramène à la page d’où vient le formulaire', async () => {
    etat.usager = null;
    expect(await destination(actions.actionCreerEvenement, EVENEMENT)).toBe(
      '/compte/connexion?suite=%2Fcommunaute%2Fevenements',
    );
    etat.langue = 'en';
    expect(await destination(actions.actionChallenge, { challengeId: 'h1', geste: 'rejoindre' })).toBe(
      '/en/compte/connexion?suite=%2Fcommunaute%2Fchallenges',
    );
  });
});

describe('refus d’une création ou d’une modification', () => {
  it('le refus se lit sous son champ, et tout ce qui était écrit revient', async () => {
    etat.erreur = ErreurMetier.traduite('social.nameReserved');
    expect(await actions.actionCreerChallenge({}, formulaire(CHALLENGE))).toEqual({
      message: 'Corrigez les champs indiqués.',
      erreurs: { titre: 'Ce nom reprend le nom du site, qui lui est réservé. Choisissez-en un autre.' },
      valeurs: CHALLENGE,
    });
    etat.langue = 'en';
    etat.erreur = ErreurMetier.traduite('social.periodInvalid');
    const refus = await actions.actionModifierChallenge({}, formulaire({ ...CHALLENGE, challengeId: 'h1' }));
    expect(refus.erreurs).toEqual({ fin: etat.erreur instanceof ErreurMetier ? etat.erreur.dans('en') : '' });
    expect(refus.valeurs).toEqual(CHALLENGE);
    etat.erreur = ErreurMetier.traduite('social.placeLength', { max: 80 });
    const lieu = await actions.actionCreerEvenement({}, formulaire(EVENEMENT));
    expect(Object.keys(lieu.erreurs ?? {})).toEqual(['lieu']);
    expect(lieu.valeurs).toEqual(EVENEMENT);
  });

  it('un refus qui ne tient pas à un champ garde le texte aussi, comme la limite de créations', async () => {
    etat.erreur = ErreurMetier.traduite('social.emailUnconfirmed');
    expect(await actions.actionCreerEvenement({}, formulaire(EVENEMENT))).toEqual({
      message: 'Confirmez votre adresse courriel avant de créer un club, un challenge ou un événement.',
      valeurs: EVENEMENT,
    });
    etat.erreur = null;
    etat.autorise = false;
    expect(await actions.actionCreerEvenement({}, formulaire(EVENEMENT))).toEqual({
      message: 'Vous avez créé beaucoup de contenus en peu de temps. Réessayez dans une heure.',
      valeurs: EVENEMENT,
    });
  });

  it('une erreur inattendue n’est pas cachée', async () => {
    etat.erreur = new Error('panne simulée');
    await expect(actions.actionCreerEvenement({}, formulaire(EVENEMENT))).rejects.toThrow('panne simulée');
  });
});
