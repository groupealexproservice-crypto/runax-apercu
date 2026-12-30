import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ParametresPlan } from '@/lib/domain/plan';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { typographier } from '@/lib/i18n/typographie';

/**
 * Actions de « Mes plans » et de « Mon coaching » (Mon espace, quatrième partie) : chaque réponse et chaque retour
 * suivent la langue de la page d'où vient le formulaire, et l'avertissement du coaching est enregistré avec la langue
 * du texte lu. L'administration répond en français, langue de ses pages ; l'espace coach a ses tests dans
 * actions-moderation-coach.test.ts. La langue de la requête, le compte connecté et le stockage sont simulés ; les
 * adresses suivent la vraie liste des pages traduites. Les parcours navigateur (tests/e2e/langues.spec.ts,
 * tests/e2e/coaching.spec.ts) font le reste.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  usager: null as { id: string; estAdmin: boolean } | null,
  /** Appels reçus par le serveur : nom de la fonction, puis ses arguments. */
  appels: [] as unknown[][],
  erreur: null as Error | null,
  /** Plan rendu par la lecture d'un plan de la personne connectée. */
  plan: null as unknown,
  /** Ce que devient une référence choisie : en vigueur, ou à faire accepter par le coach. */
  reference: 'en-vigueur',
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
  placerPlanDe: serveur('placer', { id: 'plan-test' }),
  ajouterSeanceStructuree: serveur('ajouterSeance'),
  deciderAllure: serveur('decider'),
  proposerAllure: serveur('proposerAllure'),
  revenirAllure: serveur('revenir'),
  planDe: async () => etat.plan,
}));
vi.mock('@/lib/serveur/references-allure', () => ({
  adopterReference: async (...parametres: unknown[]) => {
    await serveur('adopterReference')(...parametres);
    return etat.reference;
  },
  deciderReference: serveur('deciderReference'),
  effacerReferences: serveur('effacerReferences'),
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

const {
  adopterMaReference,
  ajouterSeanceAuPlan,
  comparerSeance,
  deciderProposition,
  dupliquerMonPlan,
  modifierMonPlan,
  placerMonPlan,
  effacerMesReferences,
  proposerEcartCoach,
  repondreReference,
  revenirAuxAllures,
  supprimerMonPlan,
} = await import('@/lib/actions/plans');
const { proposerAffectationEquipe, repondreProposition, terminerMonSuivi } = await import('@/lib/actions/coaching');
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
  etat.plan = null;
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
    validationAthlete: 'oui',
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

  it('modifier : sans la case qui valide la modification, rien n’est écrit, dans chaque langue', async () => {
    for (const [langue, message] of [
      ['fr', 'Cochez la case pour valider cette modification avant de l’enregistrer.'],
      ['en', 'Tick the box to confirm this change before saving it.'],
    ] as const) {
      etat.langue = langue;
      for (const validationAthlete of ['', 'non', 'on']) {
        expect(await modifierMonPlan({}, formulaire({ ...CHAMPS, validationAthlete }, ['0', '3'])), langue).toEqual({
          message,
        });
      }
    }
    expect(etat.appels).toEqual([]);
  });

  it('placer : le plan entre au calendrier ou en sort, puis son calendrier s’ouvre dans la langue de la page', async () => {
    const placer = () => retour(placerMonPlan({}, formulaire({ planId: 'plan-test', debut: '2027-03-01' })));
    const retirer = () => retour(placerMonPlan({}, formulaire({ planId: 'plan-test' })));
    for (const [langue, prefixe] of [
      ['fr', ''],
      ['en', '/en'],
    ] as const) {
      etat.langue = langue;
      etat.erreur = null;
      etat.appels.length = 0;
      expect(await placer()).toBe(`${prefixe}/mon-espace/plans/plan-test/calendrier`);
      expect(await retirer()).toBe(`${prefixe}/mon-espace/plans/plan-test/calendrier`);
      expect(etat.appels).toEqual([
        ['placer', 'compte-test', 'plan-test', '2027-03-01'],
        ['placer', 'compte-test', 'plan-test', null],
      ]);
      etat.erreur = ErreurMetier.traduite('plan.notFound');
      expect(await placer()).toBe(`${prefixe}/mon-espace/plans`);
    }
    // Une panne n'est pas un refus : elle remonte au lieu de passer pour un plan introuvable.
    etat.erreur = new Error('panne');
    await expect(placerMonPlan({}, formulaire({ planId: 'plan-test' }))).rejects.toThrow('panne');
    etat.erreur = null;
    etat.appels.length = 0;
    etat.usager = null;
    expect(await placer()).toContain('/compte/connexion?suite=/mon-espace/plans');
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
    expect(await retour(dupliquerMonPlan({}, champs()))).toBe('/en/mon-espace/plans/plan-copie');
    etat.langue = 'fr';
    expect(await retour(dupliquerMonPlan({}, champs()))).toBe('/mon-espace/plans/plan-copie');
    expect(etat.appels).toEqual([
      ['dupliquer', 'compte-test', 'plan-test'],
      ['dupliquer', 'compte-test', 'plan-test'],
    ]);
    etat.erreur = ErreurMetier.traduite('plan.save.limit', { max: 10 });
    expect(await retour(dupliquerMonPlan({}, champs()))).toBe('/mon-espace/plans');
    etat.langue = 'en';
    expect(await retour(dupliquerMonPlan({}, champs()))).toBe('/en/mon-espace/plans');
  });

  it('supprimer : retour à la liste dans la langue de la page, plan trouvé ou non', async () => {
    const champs = () => formulaire({ planId: 'plan-test' });
    etat.langue = 'en';
    expect(await retour(supprimerMonPlan({}, champs()))).toBe('/en/mon-espace/plans');
    etat.langue = 'fr';
    expect(await retour(supprimerMonPlan({}, champs()))).toBe('/mon-espace/plans');
    expect(etat.appels).toEqual([
      ['supprimer', 'compte-test', 'plan-test'],
      ['supprimer', 'compte-test', 'plan-test'],
    ]);
    etat.erreur = ErreurMetier.traduite('plan.notFound');
    etat.langue = 'en';
    expect(await retour(supprimerMonPlan({}, champs()))).toBe('/en/mon-espace/plans');
  });

  it('sans connexion, dupliquer et supprimer mènent à la connexion dans la langue, avec le retour vers la liste', async () => {
    etat.usager = null;
    for (const [langue, connexion] of [
      ['fr', '/compte/connexion?suite=/mon-espace/plans'],
      ['en', '/en/compte/connexion?suite=/mon-espace/plans'],
    ] as const) {
      etat.langue = langue;
      expect(await retour(dupliquerMonPlan({}, formulaire({ planId: 'plan-test' }))), langue).toBe(connexion);
      expect(await retour(supprimerMonPlan({}, formulaire({ planId: 'plan-test' }))), langue).toBe(connexion);
    }
    expect(etat.appels).toEqual([]);
  });

  it('une panne n’est ni affichée comme un message ni avalée par un retour à la liste', async () => {
    etat.erreur = new Error('panne imprévue');
    await expect(modifierMonPlan({}, formulaire(CHAMPS, ['0', '3']))).rejects.toThrow(/^panne imprévue$/);
    await expect(dupliquerMonPlan({}, formulaire({ planId: 'plan-test' }))).rejects.toThrow(/^panne imprévue$/);
    await expect(supprimerMonPlan({}, formulaire({ planId: 'plan-test' }))).rejects.toThrow(/^panne imprévue$/);
  });
});

describe('séances à répétitions d’un plan et écart d’allure, dans la langue de la page', () => {
  /** Champs renvoyés avec un refus : React vide le formulaire après l'action. */
  const SAISIE = { localDay: '2027-03-02', count: '2', metres: '1000', recoverySeconds: '120', target: '5:00' };
  const SEANCE = { planId: 'plan-test', ...SAISIE };

  it('ajouter une séance : session fermée ou séance refusée, la réponse suit la langue et rend la saisie', async () => {
    for (const [langue, connexion, refus] of [
      ['fr', 'Connectez-vous pour ajouter une séance.', 'Indiquez une date réelle et une allure en m:ss ou h:mm:ss.'],
      ['en', 'Sign in to add a session.', 'Enter a real date and a pace written as m:ss or h:mm:ss.'],
    ] as const) {
      etat.langue = langue;
      etat.usager = null;
      etat.erreur = null;
      expect(await ajouterSeanceAuPlan({}, formulaire(SEANCE)), langue).toEqual({
        message: connexion,
        valeurs: SAISIE,
      });
      etat.usager = { id: 'compte-test', estAdmin: false };
      etat.erreur = ErreurMetier.traduite('plan.sessions.dateOrPace');
      expect(await ajouterSeanceAuPlan({}, formulaire(SEANCE)), langue).toEqual({ message: refus, valeurs: SAISIE });
    }
    expect(etat.appels).toEqual([]);
  });

  it('ajouter une séance : le serveur reçoit les champs, jamais un plan construit par le navigateur', async () => {
    const envoi = formulaire({ ...SEANCE, plan: '{"seancesStructurees":[]}' });
    expect(await ajouterSeanceAuPlan({}, envoi)).toEqual({
      reussi: true,
      message: 'Séance ajoutée. Aucune allure n’a été modifiée automatiquement.',
    });
    expect(etat.appels).toEqual([['ajouterSeance', 'compte-test', 'plan-test', SAISIE]]);
  });

  it('comparer : un temps par répétition ; l’écart est donné répétition par répétition, et rien n’est enregistré', async () => {
    const travail = (rep: number) => ({ phase: 'work', rep, metres: 1000, targetSecKm: 300 });
    etat.plan = {
      plan: {
        seancesStructurees: [
          {
            status: 'planned',
            localDay: '2027-03-02',
            index: 0,
            blocks: [travail(1), { phase: 'recovery', seconds: 120 }, travail(2)],
          },
        ],
      },
    };
    const comparer = (temps: string, index = '0') =>
      comparerSeance({}, formulaire({ planId: 'plan-test', index, temps }));
    for (const [langue, connexion, absente, compte, format, resultat] of [
      [
        'fr',
        'Connectez-vous pour comparer une séance.',
        'Cette séance est introuvable.',
        'Indiquez un temps par répétition, séparés par des virgules.',
        'Chaque temps doit être en m:ss ou h:mm:ss.',
        typographier('répétition 1 : 4:50 /km, écart -10 s/km · répétition 2 : 5:05 /km, écart +5 s/km'),
      ],
      [
        'en',
        'Sign in to compare a session.',
        'This session cannot be found.',
        'Enter one time per repetition, separated by commas.',
        'Each time must be written as m:ss or h:mm:ss.',
        'repetition 1: 4:50 /km, difference -10 s/km · repetition 2: 5:05 /km, difference +5 s/km',
      ],
    ] as const) {
      etat.langue = langue;
      etat.usager = null;
      expect(await comparer('4:50, 5:05'), langue).toEqual({ message: connexion, valeurs: { temps: '4:50, 5:05' } });
      etat.usager = { id: 'compte-test', estAdmin: false };
      expect(await comparer('4:50, 5:05', '3'), langue).toEqual({
        message: absente,
        valeurs: { temps: '4:50, 5:05' },
      });
      expect(await comparer('4:50'), langue).toEqual({ message: compte, valeurs: { temps: '4:50' } });
      expect(await comparer('4:50, vite'), langue).toEqual({ message: format, valeurs: { temps: '4:50, vite' } });
      expect(await comparer('4:50, 5:05'), langue).toEqual({
        reussi: true,
        message: resultat,
        valeurs: { temps: '4:50, 5:05' },
      });
    }
    // Le plan d'une autre personne est introuvable, comme un plan supprimé.
    etat.plan = null;
    etat.langue = 'fr';
    expect((await comparer('4:50, 5:05')).message).toBe('Cette séance est introuvable.');
    expect(etat.appels).toEqual([]);
  });

  it('décider d’un écart : seul un choix clair est transmis ; accepter et refuser ont chacun leur réponse', async () => {
    const decider = (decision: string) =>
      deciderProposition({}, formulaire({ planId: 'plan-test', decision, vu: '2.ecart-test' }));
    for (const [langue, connexion, choix, accepte, refuse, depasse] of [
      [
        'fr',
        'Connectez-vous pour décider.',
        'Choisissez d’accepter ou de refuser.',
        'Écart appliqué aux séances prévues après aujourd’hui.',
        'Proposition refusée. Le plan est inchangé.',
        'Cette proposition ne correspond plus à la version du plan.',
      ],
      [
        'en',
        'Sign in to decide.',
        'Choose to accept or decline.',
        'Pace change applied to the sessions planned after today.',
        'Suggestion declined. The plan is unchanged.',
        'This suggestion no longer matches the version of the plan.',
      ],
    ] as const) {
      etat.langue = langue;
      etat.erreur = null;
      etat.usager = null;
      expect(await decider('accepter'), langue).toEqual({ message: connexion });
      etat.usager = { id: 'compte-test', estAdmin: false };
      for (const inconnu of ['', 'oui']) expect(await decider(inconnu), langue).toEqual({ message: choix });
      expect(etat.appels, langue).toEqual([]);
      expect(await decider('accepter'), langue).toEqual({ reussi: true, message: accepte });
      expect(await decider('refuser'), langue).toEqual({ reussi: true, message: refuse });
      expect(etat.appels.splice(0), langue).toEqual([
        ['decider', 'compte-test', 'plan-test', { accepter: true, vu: '2.ecart-test' }],
        ['decider', 'compte-test', 'plan-test', { accepter: false, vu: '2.ecart-test' }],
      ]);
      etat.erreur = ErreurMetier.traduite('plan.sessions.outdated');
      expect(await decider('accepter'), langue).toEqual({ message: depasse });
    }
  });

  it('revenir aux allures d’avant : l’écart et ce que la page montrait partent ensemble, un refus se lit', async () => {
    const revenir = () =>
      revenirAuxAllures({}, formulaire({ planId: 'plan-test', ajustementId: 'ecart-test', vu: '4.' }));
    for (const [langue, connexion, remises, refus] of [
      [
        'fr',
        'Connectez-vous pour revenir aux allures d’avant.',
        'Les séances prévues après aujourd’hui ont repris leurs allures d’avant.',
        'Aucune séance à venir ne porte encore les allures de cet écart.',
      ],
      [
        'en',
        'Sign in to go back to the previous paces.',
        'The sessions planned after today are back to their previous paces.',
        'No upcoming session still has the paces of this change.',
      ],
    ] as const) {
      etat.langue = langue;
      etat.erreur = null;
      etat.usager = null;
      expect(await revenir(), langue).toEqual({ message: connexion });
      expect(etat.appels, langue).toEqual([]);
      etat.usager = { id: 'compte-test', estAdmin: false };
      expect(await revenir(), langue).toEqual({ reussi: true, message: remises });
      expect(etat.appels.splice(0), langue).toEqual([
        ['revenir', 'compte-test', 'plan-test', { ajustementId: 'ecart-test', vu: '4.' }],
      ]);
      etat.erreur = ErreurMetier.traduite('plan.sessions.undoNone');
      expect(await revenir(), langue).toEqual({ message: refus });
    }
  });

  it('proposer un écart : la virgule est lue comme un point, un refus rend la saisie, et l’athlète garde la décision', async () => {
    const proposer = (deltaSecKm: string) =>
      proposerEcartCoach(
        {},
        formulaire({
          ...{ affectationId: 'affectation-test', planId: 'plan-test', deltaSecKm, raison: 'Raison de test.' },
          // Le formulaire porte le repère de chaque plan de la liste : seul celui du plan choisi part.
          ...{ 'vu:plan-test': '3.', 'vu:autre-plan': '9.' },
        }),
      );
    for (const [langue, connexion, envoyee, refus] of [
      [
        'fr',
        'Connectez-vous pour proposer un écart.',
        'Proposition envoyée. L’athlète doit l’accepter ou la refuser.',
        'Indiquez un écart d’allure entre -60 et 60 secondes par kilomètre, différent de zéro.',
      ],
      [
        'en',
        'Sign in to suggest a pace change.',
        'Suggestion sent. The athlete must accept or decline it.',
        'Enter a pace change between -60 and 60 seconds per kilometre, other than zero.',
      ],
    ] as const) {
      etat.langue = langue;
      etat.erreur = null;
      etat.usager = null;
      expect(await proposer('5'), langue).toEqual({
        message: connexion,
        valeurs: { planId: 'plan-test', deltaSecKm: '5', raison: 'Raison de test.' },
      });
      etat.usager = { id: 'coach-test', estAdmin: false };
      expect(await proposer('-7,5'), langue).toEqual({ reussi: true, message: envoyee });
      expect(etat.appels.splice(0), langue).toEqual([
        [
          ...['proposerAllure', 'coach-test', 'affectation-test', 'plan-test'],
          { deltaSecKm: -7.5, raison: 'Raison de test.', vu: '3.' },
        ],
      ]);
      etat.erreur = ErreurMetier.traduite('plan.sessions.delta', { max: 60 });
      expect(await proposer('90'), langue).toEqual({
        message: refus,
        valeurs: { planId: 'plan-test', deltaSecKm: '90', raison: 'Raison de test.' },
      });
    }
  });

  it('une panne n’est jamais présentée comme un refus', async () => {
    etat.erreur = new Error('panne imprévue');
    await expect(ajouterSeanceAuPlan({}, formulaire(SEANCE))).rejects.toThrow(/^panne imprévue$/);
    await expect(deciderProposition({}, formulaire({ planId: 'plan-test', decision: 'accepter' }))).rejects.toThrow(
      /^panne imprévue$/,
    );
    await expect(
      proposerEcartCoach({}, formulaire({ affectationId: 'a', planId: 'plan-test', deltaSecKm: '5' })),
    ).rejects.toThrow(/^panne imprévue$/);
  });
});

describe('allure de référence : chaque réponse dans la langue de la page', () => {
  const adopter = () =>
    adopterMaReference({}, formulaire({ planId: 'plan-test', source: 'sortie:sortie-test', vu: '2.1.0' }));
  const repondre = (decision: string) =>
    repondreReference({}, formulaire({ ...{ affectationId: 'suivi-test', referenceId: 'reference-test' }, decision }));
  const effacer = () => effacerMesReferences({}, formulaire({ planId: 'plan-test' }));

  it.each(['fr', 'en'] as const)('la personne adopte ou efface, le coach accepte ou refuse (%s)', async (langue) => {
    const t = getT(langue);
    const valeurs = { source: 'sortie:sortie-test' };
    etat.langue = langue;
    etat.usager = null;
    // Session fermée : rien ne part, et le choix reste.
    expect(await adopter()).toEqual({ message: t('plan.reference.signIn'), valeurs });
    expect(await effacer()).toEqual({ message: t('plan.reference.signIn') });
    expect(await repondre('accepter')).toEqual({ message: t('plan.reference.signInCoach') });
    expect(etat.appels).toEqual([]);

    etat.usager = { id: 'membre-test', estAdmin: false };
    etat.reference = 'en-vigueur';
    expect(await adopter()).toEqual({ reussi: true, message: t('plan.reference.adopted') });
    etat.reference = 'a-valider';
    expect(await adopter()).toEqual({ reussi: true, message: t('plan.reference.asked') });
    expect(await effacer()).toEqual({ reussi: true, message: t('plan.reference.erased') });
    expect(await repondre('accepter')).toEqual({ reussi: true, message: t('plan.reference.approved') });
    expect(await repondre('refuser')).toEqual({ reussi: true, message: t('plan.reference.refused') });
    // Une réponse inconnue n'est ni un accord ni un refus.
    expect(await repondre('')).toEqual({ message: t('plan.sessions.choose') });
    const choix = ['adopterReference', 'membre-test', { source: 'sortie:sortie-test', vu: '2.1.0' }];
    const reponse = (accepter: boolean) => [
      'deciderReference',
      'membre-test',
      'suivi-test',
      { referenceId: 'reference-test', accepter },
    ];
    expect(etat.appels).toEqual([choix, choix, ['effacerReferences', 'membre-test'], reponse(true), reponse(false)]);

    // Un refus du service se lit dans la langue, avec le choix de la personne.
    etat.erreur = ErreurMetier.traduite('plan.reference.changed');
    expect(await adopter()).toEqual({ message: t('plan.reference.changed'), valeurs });
    expect(await repondre('accepter')).toEqual({ message: t('plan.reference.changed') });
    // Une panne imprévue remonte telle quelle.
    etat.erreur = new Error('panne imprévue');
    for (const geste of [adopter, effacer, () => repondre('accepter')]) {
      await expect(geste()).rejects.toThrow(/^panne imprévue$/);
    }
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

  it('l’équipe, dont les pages sont en français, reçoit ses réponses en français', async () => {
    etat.langue = 'en';
    etat.erreur = ErreurMetier.traduite('coaching.notCoach');
    etat.usager = { id: 'equipe-test', estAdmin: true };
    const affectation = { coachPseudo: 'test-coach', athletePseudo: 'test-athlete' };
    expect(await proposerAffectationEquipe({}, formulaire(affectation))).toEqual({
      message: 'Ce compte n’a pas le rôle coach.',
      valeurs: affectation,
    });
  });
});
