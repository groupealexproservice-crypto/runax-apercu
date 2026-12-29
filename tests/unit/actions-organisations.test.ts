import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EtatForm } from '@/lib/actions/formulaire';
import type { Locale } from '@/lib/i18n/locales';
import { textesOrganisations } from '@/lib/i18n/textes/organisations';

/**
 * Gestes sur une organisation : chacun passe par une limite d'envois avant d'agir, répond dans la langue de la page, et
 * mène où il faut. Le compte, la limite et le service sont simulés ; les règles du service sont dans
 * tests/partages/organisations-serveur.ts, sur les deux stockages.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  usager: null as { id: string; estAdmin: boolean } | null,
  autorise: true,
  limites: [] as [string, number][],
  refus: null as string | null,
  appels: [] as [string, ...unknown[]][],
  relues: [] as string[],
}));

/** Redirection simulée ; son message est l'adresse. */
class Redirection extends Error {}

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: (chemin: string) => etat.relues.push(chemin) }));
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
vi.mock('@/lib/serveur/vue', () => ({
  usagerCourant: async () => etat.usager,
  vueDe: ({ id, estAdmin }: { id: string; estAdmin: boolean }) => ({ usagerId: id, estAdmin }),
}));
vi.mock('@/lib/serveur/limitation', () => ({
  autoriser: async (cle: string, maximum: number) => {
    etat.limites.push([cle, maximum]);
    return etat.autorise;
  },
}));
const SERVICE = [
  'accepterInvitationOrganisation',
  'refuserInvitationOrganisation',
  'quitterOrganisation',
  'inviterDansOrganisation',
  'retirerInvitationOrganisation',
  'changerRoleOrganisation',
  'retirerDeOrganisation',
  'renommerOrganisation',
  'creerOrganisation',
  'designerAdministration',
  'fermerOrganisation',
] as const;
vi.mock('@/lib/serveur/organisations', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/lib/serveur/organisations')>();
  const simules = SERVICE.map((nom) => [
    nom,
    async (...parametres: unknown[]) => {
      etat.appels.push([nom, ...parametres]);
      if (etat.refus !== null) throw new original.ErreurOrganisation(etat.refus as never);
    },
  ]);
  return { ...original, ...Object.fromEntries(simules) };
});

const membre = await import('@/lib/actions/organisations');
const equipe = await import('@/lib/actions/organisations-equipe');
type Action = (etat: EtatForm, formData: FormData) => Promise<EtatForm>;

const ID = '0b6f4c1e-1f5a-4a51-9d0f-3f0c2f6d7e8a';
const EQUIPE = { usagerId: 'moi', estAdmin: true };
const FORMULAIRE = { organisationId: ID, usagerId: 'maud', pseudo: 'test-maud', role: 'membre', nom: 'Un nom' };

/** Chaque geste : la limite qu'il compte, l'appel au service, et où la personne arrive (null : elle reste). */
const GESTES: Record<string, { limite: string; appel: unknown[]; arrivee?: string; champs?: object }> = {
  actionAccepterOrganisation: {
    limite: 'organisation-reponse',
    appel: ['accepterInvitationOrganisation', 'moi', ID],
    arrivee: `/organisations/${ID}?avis=bienvenue`,
  },
  actionRefuserOrganisation: {
    limite: 'organisation-reponse',
    appel: ['refuserInvitationOrganisation', 'moi', ID],
  },
  actionQuitterOrganisation: {
    limite: 'organisation-reponse',
    appel: ['quitterOrganisation', 'moi', ID],
    arrivee: '/organisations?avis=parti',
  },
  actionInviterOrganisation: {
    limite: 'organisation-invitation',
    appel: ['inviterDansOrganisation', 'moi', ID, { pseudo: 'test-maud', role: 'membre' }],
  },
  actionRetirerInvitationOrganisation: {
    limite: 'organisation-geste',
    appel: ['retirerInvitationOrganisation', 'moi', ID, 'maud'],
  },
  actionChangerRoleOrganisation: {
    limite: 'organisation-geste',
    appel: ['changerRoleOrganisation', 'moi', ID, 'maud', 'membre'],
  },
  actionRetirerDeOrganisation: {
    limite: 'organisation-geste',
    appel: ['retirerDeOrganisation', 'moi', ID, 'maud'],
  },
  actionRenommerOrganisation: {
    limite: 'organisation-geste',
    appel: ['renommerOrganisation', 'moi', ID, 'Un nom'],
  },
  actionCreerOrganisation: {
    limite: 'organisation-equipe',
    appel: ['creerOrganisation', EQUIPE, { nom: 'Un nom', administration: 'test-maud' }],
  },
  actionDesignerAdministration: {
    limite: 'organisation-equipe',
    appel: ['designerAdministration', EQUIPE, ID, 'test-maud'],
  },
  actionFermerOrganisation: {
    limite: 'organisation-equipe',
    appel: ['fermerOrganisation', EQUIPE, ID, true],
    champs: { geste: 'fermer' },
  },
};
const ACTIONS = { ...membre, ...equipe } as Record<string, Action>;

async function envoyer(nom: string, champs: Record<string, string> = {}): Promise<EtatForm | string> {
  const formulaire = new FormData();
  for (const [champ, valeur] of Object.entries({ ...FORMULAIRE, ...GESTES[nom]?.champs, ...champs })) {
    formulaire.set(champ, valeur);
  }
  try {
    return await ACTIONS[nom]!({}, formulaire);
  } catch (erreur) {
    if (erreur instanceof Redirection) return erreur.message;
    throw erreur;
  }
}

beforeEach(() => {
  Object.assign(etat, {
    langue: 'fr',
    usager: { id: 'moi', estAdmin: true },
    autorise: true,
    limites: [],
    refus: null,
    appels: [],
    relues: [],
  });
});

describe('limite d’envois', () => {
  it('chaque action écrite a sa ligne ici : une action neuve sans limite fait échouer ce fichier', () => {
    expect(Object.keys(ACTIONS).toSorted()).toEqual(Object.keys(GESTES).toSorted());
    expect(new Set(Object.values(GESTES).map(({ appel }) => appel[0]))).toEqual(new Set(SERVICE));
  });

  it.each(Object.keys(GESTES))('%s compte l’envoi, puis agit', async (nom) => {
    const { limite, appel, arrivee } = GESTES[nom]!;
    const reponse = await envoyer(nom);
    expect(etat.limites.map(([cle]) => cle)).toEqual([`${limite}:moi`]);
    expect(etat.appels).toEqual([appel]);
    if (arrivee) expect(reponse).toBe(arrivee);
    else expect(reponse).toMatchObject({ reussi: true, message: expect.stringMatching(/\S/) });
  });

  it.each(Object.keys(GESTES))('%s, au-delà, ne touche à rien et le dit', async (nom) => {
    etat.autorise = false;
    for (const langue of ['fr', 'en'] as const) {
      etat.langue = langue;
      expect(await envoyer(nom)).toMatchObject({ message: textesOrganisations[langue].refus.limite });
    }
    expect(etat.appels).toEqual([]);
    expect(etat.relues).toEqual([]);
  });

  it('partir a son propre compte : les gestes de gestion ne l’épuisent pas', () => {
    const partagent = Object.entries(GESTES).filter(([, { limite }]) => limite === 'organisation-reponse');
    expect(partagent.map(([nom]) => nom)).toEqual([
      'actionAccepterOrganisation',
      'actionRefuserOrganisation',
      'actionQuitterOrganisation',
    ]);
  });
});

describe('qui agit', () => {
  it('sans compte, la connexion ramène à l’organisation, ou à la liste si l’adresse n’en est pas une', async () => {
    etat.usager = null;
    for (const nom of Object.keys(membre)) {
      expect(await envoyer(nom)).toBe(`/compte/connexion?suite=${encodeURIComponent(`/organisations/${ID}`)}`);
      for (const organisationId of ['', '//ailleurs.example', '../administration', `${ID}/..`]) {
        expect(await envoyer(nom, { organisationId })).toBe('/compte/connexion?suite=%2Forganisations');
      }
    }
    expect(etat.limites).toEqual([]);
    expect(etat.appels).toEqual([]);
  });

  it('hors de l’équipe, créer, désigner et fermer ne vont pas plus loin', async () => {
    for (const usager of [null, { id: 'moi', estAdmin: false }]) {
      etat.usager = usager;
      for (const nom of Object.keys(equipe)) {
        expect(await envoyer(nom)).toMatchObject({ message: expect.stringContaining('réservée à l’équipe') });
      }
    }
    expect(etat.limites).toEqual([]);
    expect(etat.appels).toEqual([]);
  });

  it('un geste inventé ne ferme ni ne rouvre', async () => {
    expect(await envoyer('actionFermerOrganisation', { geste: 'supprimer' })).toEqual({ message: 'Geste inconnu.' });
    await envoyer('actionFermerOrganisation', { geste: 'rouvrir' });
    expect(etat.appels).toEqual([['fermerOrganisation', EQUIPE, ID, false]]);
  });
});

describe('réponses', () => {
  it('un refus se lit dans la langue de la page, sous son champ, avec ce qui était écrit', async () => {
    for (const langue of ['fr', 'en'] as const) {
      etat.langue = langue;
      const { refus } = textesOrganisations[langue];
      for (const [nom, raison, champ] of [
        ['actionInviterOrganisation', 'personne', 'pseudo'],
        ['actionInviterOrganisation', 'deja', 'pseudo'],
        ['actionRenommerOrganisation', 'nom', 'nom'],
        ['actionCreerOrganisation', 'reserve', 'nom'],
        ['actionCreerOrganisation', 'personne', 'pseudo'],
        ['actionDesignerAdministration', 'personne', 'pseudo'],
      ] as const) {
        etat.refus = raison;
        const reponse = (await envoyer(nom)) as EtatForm;
        expect(reponse.erreurs, `${nom} ${raison}`).toEqual({ [champ]: refus[raison] });
        expect(reponse.valeurs?.[champ]).toBe(FORMULAIRE[champ]);
        expect(reponse.reussi).toBeUndefined();
      }
      etat.refus = 'complet';
      expect(await envoyer('actionInviterOrganisation')).toEqual({
        message: refus.complet,
        valeurs: { pseudo: 'test-maud', role: 'membre' },
      });
      etat.refus = 'dernier';
      for (const nom of ['actionQuitterOrganisation', 'actionChangerRoleOrganisation']) {
        expect(await envoyer(nom)).toEqual({ message: refus.dernier });
      }
    }
    expect(etat.relues).toEqual([]);
  });

  it('en anglais, accepter et partir mènent aux pages anglaises', async () => {
    etat.langue = 'en';
    expect(await envoyer('actionAccepterOrganisation')).toBe(`/en/organisations/${ID}?avis=bienvenue`);
    expect(await envoyer('actionQuitterOrganisation')).toBe('/en/organisations?avis=parti');
  });

  it('une réussite relit la liste et la page de l’organisation, jamais une adresse inventée', async () => {
    await envoyer('actionRenommerOrganisation');
    expect(etat.relues).toEqual(['/organisations', `/organisations/${ID}`]);
    etat.relues = [];
    await envoyer('actionRenommerOrganisation', { organisationId: '../administration' });
    expect(etat.relues).toEqual(['/organisations']);
  });
});
