import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locale } from '@/lib/i18n/locales';
import { typographier } from '@/lib/i18n/typographie';

/**
 * Actions de Mon profil et de la page Confidentialité et données (Mon espace, deuxième et troisième parties) : chaque
 * réponse est dans la langue de la page d'où vient le formulaire, l'accord enregistre la langue du texte lu, et le mot
 * qui confirme la suppression est celui de cette langue. La langue de la requête, le compte connecté, le profil, le
 * registre des accords et la suppression sont simulés ; les parcours navigateur (tests/e2e/langues.spec.ts,
 * tests/e2e/conformite.spec.ts) font le reste.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  usager: null as { id: string; politiqueAJour: boolean } | null,
  accords: [] as [string, string, Locale][],
  retraits: [] as [string, string][],
  suppressions: [] as string[],
  profils: [] as [string, object][],
  rafraichies: [] as string[],
  cookiesRetires: [] as string[],
  erreurProfil: null as Error | null,
  erreurAccord: null as Error | null,
  erreurRetrait: null as Error | null,
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/i18n/serveur', () => ({
  langueDeLaRequete: async () => etat.langue,
  adresseDansLaLangue: async (href: string) => (etat.langue === 'en' ? `/en${href === '/' ? '' : href}` : href),
}));
vi.mock('@/lib/serveur/vue', () => ({
  usagerConnecte: async () => etat.usager,
  usagerCourant: async () => etat.usager,
}));
vi.mock('@/lib/serveur/consentements', () => ({
  accorderConsentement: async (usagerId: string, type: string, langue: Locale) => {
    if (etat.erreurAccord) throw etat.erreurAccord;
    etat.accords.push([usagerId, type, langue]);
  },
  retirerConsentement: async (usagerId: string, type: string) => {
    if (etat.erreurRetrait) throw etat.erreurRetrait;
    etat.retraits.push([usagerId, type]);
  },
}));
vi.mock('@/lib/serveur/comptes', () => ({
  modifierProfil: async (usagerId: string, champs: object) => {
    if (etat.erreurProfil) throw etat.erreurProfil;
    etat.profils.push([usagerId, champs]);
  },
  supprimerCompte: async (usagerId: string) => {
    etat.suppressions.push(usagerId);
  },
}));
vi.mock('next/headers', () => ({
  cookies: async () => ({ delete: (nom: string) => etat.cookiesRetires.push(nom) }),
  headers: async () => ({ get: () => null }),
}));
vi.mock('next/cache', () => ({ revalidatePath: (chemin: string) => void etat.rafraichies.push(chemin) }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  redirect: (adresse: string) => {
    throw new Error(`redirection vers ${adresse}`);
  },
}));

const { donnerAccordSante, retirerAccordSante } = await import('@/lib/actions/consentements');
const { sauverProfil, supprimerMonCompte } = await import('@/lib/actions/compte');
const { ErreurMetier } = await import('@/lib/serveur/erreurs');

function formulaire(champs: Record<string, string>): FormData {
  const donnees = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) donnees.set(nom, valeur);
  return donnees;
}

beforeEach(() => {
  etat.langue = 'fr';
  etat.usager = { id: 'compte-test', politiqueAJour: true };
  etat.accords.length = 0;
  etat.retraits.length = 0;
  etat.suppressions.length = 0;
  etat.profils.length = 0;
  etat.rafraichies.length = 0;
  etat.cookiesRetires.length = 0;
  etat.erreurProfil = null;
  etat.erreurAccord = null;
  etat.erreurRetrait = null;
});

describe('Mon profil : réponses dans la langue de la page, page recalculée après l’enregistrement', () => {
  const SAISIE = { prenom: 'Camille', pseudo: 'test-coureur', biographie: 'Présentation de test.', profilPublic: 'on' };

  it('le profil enregistré, la page se recalcule : son lien vers la page publique suit le nouveau pseudo', async () => {
    for (const [langue, enregistre] of [
      ['fr', 'Profil enregistré.'],
      ['en', 'Profile saved.'],
    ] as const) {
      etat.langue = langue;
      expect(await sauverProfil({}, formulaire(SAISIE)), langue).toEqual({
        reussi: true,
        message: enregistre,
        valeurs: SAISIE,
      });
    }
    expect(etat.profils[0]).toEqual([
      'compte-test',
      { prenom: 'Camille', pseudo: 'test-coureur', biographie: 'Présentation de test.', profilPublic: true },
    ]);
    expect(etat.rafraichies).toEqual(['/mon-espace/profil', '/mon-espace/profil']);
  });

  it('un refus laisse la saisie et ne recalcule rien', async () => {
    const pris = { ...SAISIE, pseudo: 'test-pris' };
    for (const [langue, corriger, indisponible] of [
      ['fr', 'Corrigez les champs indiqués.', typographier('Ce pseudo n’est pas disponible : choisissez-en un autre.')],
      ['en', 'Correct the fields shown.', 'This username is not available: choose another one.'],
    ] as const) {
      etat.langue = langue;
      etat.erreurProfil = null;
      const court = await sauverProfil({}, formulaire({ ...SAISIE, pseudo: 'x' }));
      expect(court, langue).toMatchObject({ message: corriger, valeurs: { ...SAISIE, pseudo: 'x' } });
      expect(Object.keys(court.erreurs ?? {})).toEqual(['pseudo']);
      etat.erreurProfil = ErreurMetier.traduite('account.errors.usernameUnavailable');
      expect(await sauverProfil({}, formulaire(pris)), langue).toEqual({
        message: indisponible,
        erreurs: { pseudo: indisponible },
        valeurs: pris,
      });
    }
    expect(etat.profils).toEqual([]);
    expect(etat.rafraichies).toEqual([]);
  });
});

describe('accord « sante » : réponses dans la langue de la page, langue du texte lu enregistrée', () => {
  it('en anglais : la case est obligatoire, puis l’accord est enregistré avec la langue anglaise', async () => {
    etat.langue = 'en';
    expect(await donnerAccordSante({}, formulaire({}))).toEqual({
      erreurs: { accord: 'Tick the box to give your consent. Without it, nothing is kept.' },
      message: 'Tick the box to give your consent. Without it, nothing is kept.',
    });
    expect(etat.accords).toEqual([]);
    expect(await donnerAccordSante({}, formulaire({ accord: 'on' }))).toEqual({
      reussi: true,
      message: 'Consent recorded. The heart rate of your next imports will be kept, visible only to you.',
    });
    expect(etat.accords).toEqual([['compte-test', 'sante', 'en']]);
  });

  it('en français : les réponses d’avant la traduction, et l’accord enregistré avec la langue française', async () => {
    expect(await donnerAccordSante({}, formulaire({}))).toEqual({
      erreurs: { accord: 'Cochez la case pour donner votre accord. Sans elle, rien n’est gardé.' },
      message: 'Cochez la case pour donner votre accord. Sans elle, rien n’est gardé.',
    });
    expect(await donnerAccordSante({}, formulaire({ accord: 'on' }))).toEqual({
      reussi: true,
      message:
        'Accord enregistré. La fréquence cardiaque de vos prochains imports sera gardée, visible uniquement par vous.',
    });
    expect(etat.accords).toEqual([['compte-test', 'sante', 'fr']]);
  });

  it('sans connexion, ou sans accord à la politique en vigueur : rien n’est enregistré, et la réponse suit la langue', async () => {
    for (const [langue, connexion, politique] of [
      ['en', 'Sign in to manage your consents.', 'First accept the current version of the privacy policy.'],
      ['fr', 'Connectez-vous pour gérer vos accords.', 'Acceptez d’abord la version en vigueur de la politique'],
    ] as const) {
      etat.langue = langue;
      etat.usager = null;
      expect(await donnerAccordSante({}, formulaire({ accord: 'on' })), langue).toEqual({ message: connexion });
      expect(await retirerAccordSante({}, formulaire({})), langue).toEqual({ message: connexion });
      etat.usager = { id: 'compte-test', politiqueAJour: false };
      expect((await donnerAccordSante({}, formulaire({ accord: 'on' }))).message, langue).toContain(politique);
    }
    expect(etat.accords).toEqual([]);
    expect(etat.retraits).toEqual([]);
  });

  it('une erreur du registre est rendue dans la langue de la page, à l’accord comme au retrait', async () => {
    etat.erreurAccord = ErreurMetier.traduite('account.errors.accountNotFound');
    etat.erreurRetrait = ErreurMetier.traduite('account.errors.accountNotFound');
    etat.langue = 'en';
    expect(await donnerAccordSante({}, formulaire({ accord: 'on' }))).toEqual({ message: 'Account not found.' });
    expect(await retirerAccordSante({}, formulaire({}))).toEqual({ message: 'Account not found.' });
    etat.langue = 'fr';
    expect(await donnerAccordSante({}, formulaire({ accord: 'on' }))).toEqual({ message: 'Compte introuvable.' });
    expect(await retirerAccordSante({}, formulaire({}))).toEqual({ message: 'Compte introuvable.' });
    // Une erreur imprévue n'est pas maquillée en message.
    etat.erreurAccord = new Error('panne imprévue');
    etat.erreurRetrait = new Error('panne imprévue au retrait');
    await expect(donnerAccordSante({}, formulaire({ accord: 'on' }))).rejects.toThrow('panne imprévue');
    await expect(retirerAccordSante({}, formulaire({}))).rejects.toThrow('panne imprévue au retrait');
    expect(etat.accords).toEqual([]);
    expect(etat.retraits).toEqual([]);
  });

  it('le retrait répond dans la langue de la page, même sans accord à la politique en vigueur', async () => {
    etat.usager = { id: 'compte-test', politiqueAJour: false };
    etat.langue = 'en';
    expect(await retirerAccordSante({}, formulaire({}))).toEqual({
      reussi: true,
      message: 'Consent withdrawn. The stored heart rate values have been erased.',
    });
    etat.langue = 'fr';
    expect(await retirerAccordSante({}, formulaire({}))).toEqual({
      reussi: true,
      message: 'Accord retiré. Les fréquences cardiaques gardées ont été effacées.',
    });
    expect(etat.retraits).toEqual([
      ['compte-test', 'sante'],
      ['compte-test', 'sante'],
    ]);
  });
});

describe('suppression du compte : le mot de la langue de la page', () => {
  it('en anglais : DELETE confirme ; SUPPRIMER est refusé, avec un message en anglais', async () => {
    etat.langue = 'en';
    for (const mot of ['SUPPRIMER', 'delete', '']) {
      expect(await supprimerMonCompte({}, formulaire({ confirmation: mot })), mot).toEqual({
        erreurs: { confirmation: 'Type DELETE to confirm the deletion.' },
        message: 'Correct the fields shown.',
      });
    }
    expect(etat.suppressions).toEqual([]);
    await expect(supprimerMonCompte({}, formulaire({ confirmation: ' DELETE ' }))).rejects.toThrow(
      /^redirection vers \/en$/,
    );
    expect(etat.suppressions).toEqual(['compte-test']);
    expect(etat.cookiesRetires).toHaveLength(1);
  });

  it('en français : SUPPRIMER confirme, comme avant la traduction ; DELETE est refusé', async () => {
    expect(await supprimerMonCompte({}, formulaire({ confirmation: 'DELETE' }))).toEqual({
      erreurs: { confirmation: 'Écrivez SUPPRIMER pour confirmer la suppression.' },
      message: 'Corrigez les champs indiqués.',
    });
    expect(etat.suppressions).toEqual([]);
    await expect(supprimerMonCompte({}, formulaire({ confirmation: 'SUPPRIMER' }))).rejects.toThrow(
      /^redirection vers \/$/,
    );
    expect(etat.suppressions).toEqual(['compte-test']);
  });

  it('sans connexion : rien n’est supprimé, et la réponse suit la langue', async () => {
    etat.usager = null;
    etat.langue = 'en';
    expect(await supprimerMonCompte({}, formulaire({ confirmation: 'DELETE' }))).toEqual({
      message: 'Sign in to delete your account.',
    });
    etat.langue = 'fr';
    expect(await supprimerMonCompte({}, formulaire({ confirmation: 'SUPPRIMER' }))).toEqual({
      message: 'Connectez-vous pour supprimer votre compte.',
    });
    expect(etat.suppressions).toEqual([]);
  });
});
