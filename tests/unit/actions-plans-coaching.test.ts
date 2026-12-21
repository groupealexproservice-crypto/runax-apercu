import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ParametresPlan } from '@/lib/domain/plan';
import type { Locale } from '@/lib/i18n/locales';

/**
 * Actions de « Mes plans » et de « Mon coaching » (Mon espace, quatrième partie) : chaque réponse et chaque retour
 * suivent la langue de la page d'où vient le formulaire, et l'avertissement du coaching est enregistré avec la langue
 * du texte lu. L'espace coach et l'administration répondent en français, langue de leurs pages. La langue de la
 * requête, le compte connecté et le stockage sont simulés ; les adresses suivent la vraie liste des pages traduites.
 * Les parcours navigateur (tests/e2e/langues.spec.ts, tests/e2e/coaching.spec.ts) font le reste.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  usager: null as { id: string; estAdmin: boolean } | null,
  /** Appels reçus par le serveur : nom de la fonction, puis ses arguments. */
  appels: [] as unknown[][],
  erreur: null as Error | null,
}));

/** Fonction du serveur : note son appel et échoue si une erreur est prévue. */
const serveur = vi.hoisted(() => (nom: string, reponse?: unknown) => async (...parametres: unknown[]) => {
  if (etat.erreur) throw etat.erreur;
  etat.appels.push([nom, ...parametres]);
  return reponse;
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
vi.mock('@/lib/serveur/plans-enregistres', () => ({
  enregistrerPlanPour: serveur('enregistrer'),
  modifierPlanDe: serveur('modifier'),
  dupliquerPlanDe: serveur('dupliquer', { id: 'plan-copie' }),
  supprimerPlanDe: serveur('supprimer'),
}));
vi.mock('@/lib/serveur/coaching', () => ({
  accorderRoleCoach: serveur('accorderRole', 'test-coach'),
  changerStatutProgramme: serveur('changerStatut'),
  enregistrerProgramme: serveur('enregistrerProgramme'),
  modifierProgramme: serveur('modifierProgramme'),
  proposerAffectation: serveur('proposer'),
  repondreAProposition: serveur('repondre'),
  retirerRoleCoach: serveur('retirerRole'),
  terminerAffectationParEquipe: serveur('terminerAffectation'),
  terminerMonCoaching: serveur('terminer'),
}));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  redirect: (adresse: string) => {
    throw new Error(`redirection vers ${adresse}`);
  },
}));

const { dupliquerMonPlan, modifierMonPlan, supprimerMonPlan } = await import('@/lib/actions/plans');
const { enregistrerProgrammeCoach, proposerAffectationEquipe, repondreProposition, terminerMonSuivi } =
  await import('@/lib/actions/coaching');
const { ErreurMetier } = await import('@/lib/serveur/erreurs');

function formulaire(champs: Record<string, string>, jours: string[] = []): FormData {
  const donnees = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) donnees.set(nom, valeur);
  for (const jour of jours) donnees.append('jours', jour);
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
});

describe('« Mes plans » : modifier, dupliquer et supprimer dans la langue de la page', () => {
  const CHAMPS = {
    planId: 'plan-test',
    discipline: 'route',
    objectif: '10km',
    niveau: 'intermediaire',
    semaines: '8',
    sortieLongueJour: '0',
    dureeDepartMin: '60',
  };
  const PARAMETRES: ParametresPlan = {
    discipline: 'route',
    objectif: '10km',
    niveau: 'intermediaire',
    semaines: 8,
    joursDisponibles: [0, 3],
    sortieLongueJour: 0,
    dureeDepartMin: 60,
  };

  it('modifier : session fermée, champ refusé ou plan introuvable, la réponse suit la langue et rien n’est écrit', async () => {
    for (const [langue, connexion, semaines, introuvable] of [
      [
        'fr',
        'Connectez-vous pour modifier un plan.',
        'La durée du plan doit être un nombre entier de semaines.',
        'Ce plan est introuvable.',
      ],
      [
        'en',
        'Sign in to edit a plan.',
        'The plan length must be a whole number of weeks.',
        'This plan cannot be found.',
      ],
    ] as const) {
      etat.langue = langue;
      etat.usager = null;
      etat.erreur = null;
      expect(await modifierMonPlan({}, formulaire(CHAMPS, ['0', '3'])), langue).toEqual({ message: connexion });
      etat.usager = { id: 'compte-test', estAdmin: false };
      expect(await modifierMonPlan({}, formulaire({ ...CHAMPS, semaines: '8.5' }, ['0', '3'])), langue).toEqual({
        message: semaines,
      });
      etat.erreur = ErreurMetier.traduite('plan.notFound');
      expect(await modifierMonPlan({}, formulaire(CHAMPS, ['0', '3'])), langue).toEqual({ message: introuvable });
    }
    expect(etat.appels).toEqual([]);
  });

  it('modifier : le plan est régénéré à partir des mêmes paramètres vérifiés, puis montré dans la langue de la page', async () => {
    etat.langue = 'en';
    expect(await retour(modifierMonPlan({}, formulaire(CHAMPS, ['3', '0'])))).toBe('/en/mon-espace/plans/plan-test');
    etat.langue = 'fr';
    expect(await retour(modifierMonPlan({}, formulaire(CHAMPS, ['3', '0'])))).toBe('/mon-espace/plans/plan-test');
    expect(etat.appels).toEqual([
      ['modifier', 'compte-test', 'plan-test', PARAMETRES],
      ['modifier', 'compte-test', 'plan-test', PARAMETRES],
    ]);
  });

  it('dupliquer : la copie s’ouvre dans la langue de la page ; refusée, la liste s’ouvre', async () => {
    const champs = () => formulaire({ planId: 'plan-test' });
    etat.langue = 'en';
    expect(await retour(dupliquerMonPlan(champs()))).toBe('/en/mon-espace/plans/plan-copie');
    etat.langue = 'fr';
    expect(await retour(dupliquerMonPlan(champs()))).toBe('/mon-espace/plans/plan-copie');
    expect(etat.appels).toEqual([
      ['dupliquer', 'compte-test', 'plan-test'],
      ['dupliquer', 'compte-test', 'plan-test'],
    ]);
    etat.erreur = ErreurMetier.traduite('plan.save.limit', { max: 10 });
    expect(await retour(dupliquerMonPlan(champs()))).toBe('/mon-espace/plans');
    etat.langue = 'en';
    expect(await retour(dupliquerMonPlan(champs()))).toBe('/en/mon-espace/plans');
  });

  it('supprimer : retour à la liste dans la langue de la page, plan trouvé ou non', async () => {
    const champs = () => formulaire({ planId: 'plan-test' });
    etat.langue = 'en';
    expect(await retour(supprimerMonPlan(champs()))).toBe('/en/mon-espace/plans');
    etat.langue = 'fr';
    expect(await retour(supprimerMonPlan(champs()))).toBe('/mon-espace/plans');
    expect(etat.appels).toEqual([
      ['supprimer', 'compte-test', 'plan-test'],
      ['supprimer', 'compte-test', 'plan-test'],
    ]);
    etat.erreur = ErreurMetier.traduite('plan.notFound');
    etat.langue = 'en';
    expect(await retour(supprimerMonPlan(champs()))).toBe('/en/mon-espace/plans');
  });

  it('sans connexion, dupliquer et supprimer mènent à la connexion dans la langue, avec le retour vers la liste', async () => {
    etat.usager = null;
    for (const [langue, connexion] of [
      ['fr', '/compte/connexion?suite=/mon-espace/plans'],
      ['en', '/en/compte/connexion?suite=/mon-espace/plans'],
    ] as const) {
      etat.langue = langue;
      expect(await retour(dupliquerMonPlan(formulaire({ planId: 'plan-test' }))), langue).toBe(connexion);
      expect(await retour(supprimerMonPlan(formulaire({ planId: 'plan-test' }))), langue).toBe(connexion);
    }
    expect(etat.appels).toEqual([]);
  });

  it('une panne n’est ni affichée comme un message ni avalée par un retour à la liste', async () => {
    etat.erreur = new Error('panne imprévue');
    await expect(modifierMonPlan({}, formulaire(CHAMPS, ['0', '3']))).rejects.toThrow(/^panne imprévue$/);
    await expect(dupliquerMonPlan(formulaire({ planId: 'plan-test' }))).rejects.toThrow(/^panne imprévue$/);
    await expect(supprimerMonPlan(formulaire({ planId: 'plan-test' }))).rejects.toThrow(/^panne imprévue$/);
  });
});

describe('« Mon coaching » : réponses et retours dans la langue de la page, langue de l’avertissement enregistrée', () => {
  const ACCEPTER = { affectationId: 'affectation-test', reponse: 'accepter', avertissement: 'on' };

  it('session fermée, réponse inconnue ou case non cochée : la réponse suit la langue et rien n’est envoyé', async () => {
    for (const [langue, connexion, inconnue, avertissement] of [
      [
        'fr',
        'Connectez-vous pour continuer.',
        'Réponse inconnue.',
        'Lisez l’avertissement de responsabilité, puis cochez la case pour accepter le suivi.',
      ],
      [
        'en',
        'Sign in to continue.',
        'Unknown answer.',
        'Read the liability notice, then tick the box to accept the coaching.',
      ],
    ] as const) {
      etat.langue = langue;
      etat.usager = null;
      expect(await repondreProposition({}, formulaire(ACCEPTER)), langue).toEqual({ message: connexion });
      expect(await terminerMonSuivi({}, formulaire({ affectationId: 'affectation-test' })), langue).toEqual({
        message: connexion,
      });
      etat.usager = { id: 'compte-test', estAdmin: false };
      expect(await repondreProposition({}, formulaire({ ...ACCEPTER, reponse: 'peut-être' })), langue).toEqual({
        message: inconnue,
      });
      const sansCase = formulaire({ affectationId: 'affectation-test', reponse: 'accepter' });
      expect(await repondreProposition({}, sansCase), langue).toEqual({
        erreurs: { avertissement },
        message: avertissement,
      });
    }
    expect(etat.appels).toEqual([]);
  });

  it('accepter : la langue du texte lu part avec l’accord, et l’avis s’affiche dans la langue de la page', async () => {
    etat.langue = 'en';
    expect(await retour(repondreProposition({}, formulaire(ACCEPTER)))).toBe(
      '/en/mon-espace/coaching?avis=proposition-acceptee',
    );
    etat.langue = 'fr';
    expect(await retour(repondreProposition({}, formulaire(ACCEPTER)))).toBe(
      '/mon-espace/coaching?avis=proposition-acceptee',
    );
    expect(etat.appels).toEqual([
      ['repondre', 'compte-test', 'affectation-test', true, { avertissementLu: true, langue: 'en' }],
      ['repondre', 'compte-test', 'affectation-test', true, { avertissementLu: true, langue: 'fr' }],
    ]);
  });

  it('refuser ne demande pas la case ; mettre fin au suivi non plus', async () => {
    const refus = () => formulaire({ affectationId: 'affectation-test', reponse: 'refuser' });
    etat.langue = 'en';
    expect(await retour(repondreProposition({}, refus()))).toBe('/en/mon-espace/coaching?avis=proposition-refusee');
    expect(await retour(terminerMonSuivi({}, formulaire({ affectationId: 'affectation-test' })))).toBe(
      '/en/mon-espace/coaching?avis=suivi-termine',
    );
    etat.langue = 'fr';
    expect(await retour(repondreProposition({}, refus()))).toBe('/mon-espace/coaching?avis=proposition-refusee');
    expect(await retour(terminerMonSuivi({}, formulaire({ affectationId: 'affectation-test' })))).toBe(
      '/mon-espace/coaching?avis=suivi-termine',
    );
    expect(etat.appels.map(([nom, usager, affectation, accepte]) => [nom, usager, affectation, accepte])).toEqual([
      ['repondre', 'compte-test', 'affectation-test', false],
      ['terminer', 'compte-test', 'affectation-test', undefined],
      ['repondre', 'compte-test', 'affectation-test', false],
      ['terminer', 'compte-test', 'affectation-test', undefined],
    ]);
  });

  it('un refus du serveur est rendu dans la langue de la page ; une panne n’est pas maquillée', async () => {
    const fin = () => formulaire({ affectationId: 'affectation-test' });
    for (const [langue, proposition, suivi] of [
      [
        'fr',
        'Cette proposition est introuvable ou n’est plus en attente.',
        'Ce suivi est introuvable ou déjà terminé.',
      ],
      [
        'en',
        'This proposal cannot be found or is no longer pending.',
        'This coaching cannot be found or has already ended.',
      ],
    ] as const) {
      etat.langue = langue;
      etat.erreur = ErreurMetier.traduite('coaching.proposalNotFound');
      expect((await repondreProposition({}, formulaire(ACCEPTER))).message, langue).toBe(proposition);
      etat.erreur = ErreurMetier.traduite('coaching.followUpNotFound');
      expect((await terminerMonSuivi({}, fin())).message, langue).toBe(suivi);
    }
    etat.erreur = new Error('panne imprévue');
    await expect(repondreProposition({}, formulaire(ACCEPTER))).rejects.toThrow(/^panne imprévue$/);
    await expect(terminerMonSuivi({}, fin())).rejects.toThrow(/^panne imprévue$/);
  });

  it('l’espace coach et l’équipe, dont les pages sont en français, reçoivent leurs réponses en français', async () => {
    etat.langue = 'en';
    etat.erreur = ErreurMetier.traduite('coaching.notCoach');
    const programme = { affectationId: 'affectation-test', titre: 'Titre de test', contenu: 'Texte de test.' };
    expect(await enregistrerProgrammeCoach({}, formulaire(programme))).toEqual({
      message: 'Ce compte n’a pas le rôle coach.',
      valeurs: { titre: 'Titre de test', contenu: 'Texte de test.' },
    });
    etat.usager = { id: 'equipe-test', estAdmin: true };
    const affectation = { coachPseudo: 'test-coach', athletePseudo: 'test-athlete' };
    expect(await proposerAffectationEquipe({}, formulaire(affectation))).toEqual({
      message: 'Ce compte n’a pas le rôle coach.',
      valeurs: affectation,
    });
  });
});
