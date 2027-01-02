import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locale } from '@/lib/i18n/locales';

/**
 * Actions des objectifs : ce que les formulaires transmettent, et la réponse dans la langue de la page. Le service est
 * simulé ; il a ses propres tests, sur les deux stockages.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  appels: [] as unknown[][],
  refus: null as Error | null,
  distanceM: 10_000 as number | null,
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
  langueDeLaRequete: async () => etat.langue,
  adresseDansLaLangue: async (href: string) => (etat.langue === 'en' ? `/en${href}` : href),
}));
vi.mock('@/lib/serveur/vue', () => ({ exigerUsager: async () => ({ id: 'u1' }) }));
vi.mock('@/lib/serveur/objectifs', () => {
  const noter =
    (nom: string) =>
    async (...valeurs: unknown[]) => {
      if (etat.refus) throw etat.refus;
      etat.appels.push([nom, ...valeurs]);
      return 'nouveau';
    };
  return {
    ajouterObjectif: noter('ajouter'),
    modifierObjectif: noter('modifier'),
    noterResultat: noter('noter'),
    changerEtat: noter('changer'),
    supprimerObjectif: noter('supprimer'),
    objectifDe: async (_usagerId: string, id: string) =>
      id === 'inconnu' ? null : { objectif: { distanceM: etat.distanceM } },
  };
});

const actions = await import('@/lib/actions/objectifs');
const { ErreurMetier } = await import('@/lib/serveur/erreurs');

type Action = (etat: object, formData: FormData) => Promise<unknown>;

/** Envoie le formulaire ; renvoie l'adresse où il mène, ou la réponse. */
async function envoyer(action: Action, champs: Record<string, string>): Promise<unknown> {
  const formulaire = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) formulaire.set(nom, valeur);
  try {
    return await action({}, formulaire);
  } catch (erreur) {
    if (erreur instanceof Redirection) return erreur.message;
    throw erreur;
  }
}

vi.useFakeTimers({ now: new Date('2027-01-01T15:00:00.000Z'), toFake: ['Date'] });
afterAll(() => void vi.useRealTimers());
const dansUnAn = '2028-05-02';
const saisie = {
  ...{ nature: 'course', titre: 'Course du parc', date: dansUnAn, fuseau: 'America/Montreal', distance: '10000' },
  ...{ autreDistance: '', priorite: 'A', temps: '45:00', terrain: '', note: '' },
};

beforeEach(() => {
  Object.assign(etat, { langue: 'fr', appels: [], refus: null, distanceM: 10_000 });
});

describe('enregistrer un objectif', () => {
  it('ajoute, puis ouvre sa page dans la langue de la personne', async () => {
    expect(await envoyer(actions.enregistrerMonObjectif, saisie)).toBe('/mon-espace/objectifs/nouveau');
    etat.langue = 'en';
    expect(await envoyer(actions.enregistrerMonObjectif, saisie)).toBe('/en/mon-espace/objectifs/nouveau');
    expect(etat.appels[0]).toEqual([
      'ajouter',
      'u1',
      expect.objectContaining({ titre: 'Course du parc', distanceM: 10_000, objectifS: 2700, date: dansUnAn }),
    ]);
  });

  it('modifie celui dont l’envoi porte l’identifiant et la version', async () => {
    expect(await envoyer(actions.enregistrerMonObjectif, { ...saisie, id: 'o1', version: 'v1' })).toBe(
      '/mon-espace/objectifs/o1',
    );
    expect(etat.appels).toEqual([['modifier', 'u1', 'o1', 'v1', expect.objectContaining({ priorite: 'A' })]]);
  });

  it('dit chaque erreur sous son champ, dans la langue de la page, sans rien perdre ni rien écrire', async () => {
    const mauvaise = { ...saisie, distance: 'autre', autreDistance: '900', titre: 'x'.repeat(81), date: '2027-02-30' };
    expect(await envoyer(actions.enregistrerMonObjectif, mauvaise)).toMatchObject({
      erreurs: {
        titre: 'Le nom compte 80 caractères au plus.',
        date: expect.stringContaining('1er janvier 1950'),
        autreDistance: expect.stringContaining('jusqu’à 300'),
      },
      valeurs: mauvaise,
    });
    etat.langue = 'en';
    const reponse = (await envoyer(actions.enregistrerMonObjectif, { ...saisie, temps: '0:20' })) as {
      erreurs: Record<string, string>;
    };
    expect(reponse.erreurs.temps).toContain('too short for this distance');
    expect(JSON.stringify(reponse)).not.toMatch(/\{\w+\}/);
    expect(etat.appels).toEqual([]);
  });

  it('un refus du service se lit au-dessus du bouton, et garde ce qui était écrit', async () => {
    etat.refus = new ErreurMetier('Cet objectif a changé depuis.');
    expect(await envoyer(actions.enregistrerMonObjectif, saisie)).toEqual({
      message: 'Cet objectif a changé depuis.',
      valeurs: saisie,
    });
  });
});

describe('résultat et état', () => {
  it('transmet le temps lu, la sortie choisie, ou aucun des deux', async () => {
    const envoi = { id: 'o1', version: 'v1' };
    const reussite = { reussi: true, message: 'Résultat enregistré.' };
    expect(await envoyer(actions.noterMonResultat, { ...envoi, temps: '44:10', sortieId: 's1' })).toEqual(reussite);
    expect(await envoyer(actions.noterMonResultat, { ...envoi, temps: '', sortieId: '' })).toEqual(reussite);
    expect(etat.appels).toEqual([
      ['noter', 'u1', 'o1', 'v1', { resultatS: 2650, sortieId: 's1' }],
      ['noter', 'u1', 'o1', 'v1', { resultatS: null, sortieId: null }],
    ]);
  });

  it('refuse un temps illisible, un temps sans distance et un objectif inconnu', async () => {
    const envoi = { id: 'o1', version: 'v1', sortieId: '' };
    expect(await envoyer(actions.noterMonResultat, { ...envoi, temps: 'vite' })).toMatchObject({
      erreurs: { temps: expect.stringContaining('deux-points') },
      valeurs: { temps: 'vite' },
    });
    etat.distanceM = null;
    expect(await envoyer(actions.noterMonResultat, { ...envoi, temps: '44:10' })).toMatchObject({
      erreurs: { temps: expect.stringContaining('distance') },
    });
    expect(await envoyer(actions.noterMonResultat, { ...envoi, id: 'inconnu', temps: '' })).toMatchObject({
      message: 'Objectif introuvable.',
    });
    expect(etat.appels).toEqual([]);
  });

  it('relie une sortie depuis sa page, abandonne, reprend, retire et supprime', async () => {
    expect(await envoyer(actions.relierMaSortie, { id: 'o1', version: 'v1', sortieId: 's1' })).toMatchObject({
      reussi: true,
    });
    await envoyer(actions.abandonnerMonObjectif, { id: 'o1' });
    await envoyer(actions.reprendreMonObjectif, { id: 'o1' });
    await envoyer(actions.retirerMonResultat, { id: 'o1' });
    expect(await envoyer(actions.supprimerMonObjectif, { id: 'o1' })).toBe('/mon-espace/objectifs');
    expect(etat.appels).toEqual([
      ['noter', 'u1', 'o1', 'v1', { resultatS: null, sortieId: 's1' }],
      ['changer', 'u1', 'o1', 'abandonner'],
      ['changer', 'u1', 'o1', 'reprendre'],
      ['changer', 'u1', 'o1', 'rouvrir'],
      ['supprimer', 'u1', 'o1'],
    ]);
  });
});
