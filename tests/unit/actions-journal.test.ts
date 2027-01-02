import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Actions du journal : ce que l'import d'un fichier et le suivi en direct transmettent au serveur. Le stockage est simulé ;
 * creerSortie a ses propres tests, sur les deux stockages.
 */
const etat = vi.hoisted(() => ({
  crees: [] as { origine: string; options?: { depart?: unknown; refuserDoublon?: boolean }; valeur: unknown }[],
  distinctes: [] as [string, string, boolean][],
  connecte: true,
}));

class Redirection extends Error {}

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }));
vi.mock('next/navigation', () => ({
  redirect: (adresse: string) => {
    throw new Redirection(adresse);
  },
}));
vi.mock('@/lib/i18n/serveur', () => ({
  langueDeLaRequete: async () => 'fr',
  adresseDansLaLangue: async (href: string) => href,
}));
vi.mock('@/lib/serveur/limitation', () => ({ autoriser: async () => true }));
vi.mock('@/lib/serveur/vue', () => ({ usagerCourant: async () => (etat.connecte ? { id: 'u1' } : null) }));
vi.mock('@/lib/serveur/journal', () => ({
  creerSortie: async (_usager: string, valeur: unknown, origine: string, options?: object) => {
    etat.crees.push({ valeur, origine, ...(options ? { options } : {}) });
    return 's1';
  },
  modifierSortie: async () => undefined,
  definirSortieDistincte: async (usagerId: string, sortieId: string, distincte: boolean) => {
    etat.distinctes.push([usagerId, sortieId, distincte]);
  },
}));

const actions = await import('@/lib/actions/journal');

vi.useFakeTimers({ now: new Date('2027-01-01T15:00:00.000Z'), toFake: ['Date'] });
afterAll(() => void vi.useRealTimers());

type Action = (etat: object, formData: FormData) => Promise<unknown>;

const jour = (instant: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Montreal' }).format(instant);

/** Envoie le formulaire ; renvoie l'adresse de redirection, ou la réponse. */
async function envoyer(action: Action, champs: Record<string, string>): Promise<string> {
  const formulaire = new FormData();
  const base = { date: jour(new Date()), type: 'autre', titre: 'Essai', distance: '5.00', duree: '30:00' };
  for (const [nom, valeur] of Object.entries({ ...base, ...champs })) formulaire.set(nom, valeur);
  try {
    return JSON.stringify(await action({}, formulaire));
  } catch (erreur) {
    if (erreur instanceof Redirection) return erreur.message;
    throw erreur;
  }
}

beforeEach(() => {
  etat.crees = [];
  etat.distinctes = [];
  etat.connecte = true;
});

describe('heure de départ', () => {
  const debut = new Date(Date.now() - 60 * 60 * 1000);
  const depart = { debutLe: debut.toISOString(), fuseau: 'America/Montreal' };

  it('l’import d’un fichier la transmet, avec l’activité et le terrain', async () => {
    const champs = { ...depart, date: jour(debut), sport: 'marche', terrain: 'sentier' };
    expect(await envoyer(actions.enregistrerImport, champs)).toBe('/mon-espace/sorties/s1');
    expect(etat.crees).toHaveLength(1);
    expect(etat.crees[0]).toMatchObject({
      origine: 'fichier',
      options: { refuserDoublon: true, depart },
      valeur: { sport: 'marche', terrain: 'sentier' },
    });
  });

  it('une date corrigée à la main l’emporte : l’heure du fichier n’est pas gardée', async () => {
    await envoyer(actions.enregistrerImport, { ...depart, date: jour(new Date(debut.getTime() - 3 * 86_400_000)) });
    expect(etat.crees[0]?.options?.depart).toEqual({ debutLe: null, fuseau: null });
  });

  it('une sortie écrite à la main n’en a pas, même si le formulaire en envoie une', async () => {
    await envoyer(actions.enregistrerSortie, depart);
    expect(etat.crees[0]).toMatchObject({ origine: 'saisie' });
    expect(etat.crees[0]?.options?.depart).toBeUndefined();
  });
});

describe('suivi en direct', () => {
  const debut = new Date(Date.now() - 40 * 60 * 1000);
  const suivi = {
    date: jour(debut),
    debutLe: debut.toISOString(),
    fuseau: 'America/Montreal',
    distanceMesureeM: '5003',
  };

  it('distance mesurée par la page : la sortie est enregistrée en direct, à son heure', async () => {
    expect(await envoyer(actions.enregistrerSuivi, suivi)).toBe('/mon-espace/sorties/s1');
    expect(etat.crees[0]).toMatchObject({
      origine: 'direct',
      options: { depart: { debutLe: suivi.debutLe, fuseau: 'America/Montreal' } },
    });
  });

  it('distance corrigée ou jamais mesurée : écrite à la main', async () => {
    await envoyer(actions.enregistrerSuivi, { ...suivi, distance: '7.00' });
    await envoyer(actions.enregistrerSuivi, { ...suivi, distanceMesureeM: '' });
    await envoyer(actions.enregistrerSuivi, { ...suivi, distanceMesureeM: 'beaucoup' });
    expect(etat.crees.map(({ origine }) => origine)).toEqual(['saisie', 'saisie', 'saisie']);
  });
});

describe('deux sorties différentes', () => {
  const formulaire = (champs: Record<string, string>) => {
    const f = new FormData();
    for (const [nom, valeur] of Object.entries(champs)) f.set(nom, valeur);
    return f;
  };

  it('la réponse de la personne est gardée, et peut être reprise', async () => {
    await actions.direSortieDistincte({}, formulaire({ sortieId: 's1', distincte: 'oui' }));
    await actions.direSortieDistincte({}, formulaire({ sortieId: 's1', distincte: 'non' }));
    expect(etat.distinctes).toEqual([
      ['u1', 's1', true],
      ['u1', 's1', false],
    ]);
  });

  it('sans compte, la connexion est demandée', async () => {
    etat.connecte = false;
    await expect(actions.direSortieDistincte({}, formulaire({ sortieId: 's1', distincte: 'oui' }))).rejects.toThrow(
      '/compte/connexion?suite=/mon-espace/sorties/s1',
    );
    expect(etat.distinctes).toEqual([]);
  });
});
