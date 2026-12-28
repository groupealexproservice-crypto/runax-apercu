import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EtatForm } from '@/lib/actions/formulaire';
import { ACCORD_INTERET } from '@/lib/domain/stages';
import type { Locale } from '@/lib/i18n/locales';

/**
 * Formulaires des stages : la demande d'une personne et son retrait, puis les gestes de l'équipe. Où ils mènent, ce qu'ils
 * répondent et dans quelle langue. Le compte, la limite et le serveur sont simulés ; ses règles sont dans
 * tests/partages/stages-serveur.ts.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  usager: null as { id: string; estAdmin: boolean; politiqueAJour: boolean } | null,
  bloque: false,
  erreur: null as Error | null,
  issue: 'enregistree' as 'enregistree' | 'deja',
  appels: [] as [string, ...unknown[]][],
  rafraichis: [] as string[],
}));

class Redirection extends Error {}

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: (chemin: string) => void etat.rafraichis.push(chemin) }));
vi.mock('next/navigation', () => ({
  redirect: (adresse: string) => {
    throw new Redirection(adresse);
  },
}));
vi.mock('@/lib/i18n/serveur', () => ({ langueDeLaRequete: async () => etat.langue }));
vi.mock('@/lib/serveur/vue', async () => {
  const { renvoiPagePrivee } = await import('@/lib/domain/comptes');
  return {
    usagerCourant: async () => (etat.usager?.politiqueAJour ? etat.usager : null),
    vueDe: (usager: { id: string; estAdmin: boolean }) => ({ usagerId: usager.id, estAdmin: usager.estAdmin }),
    exigerUsager: async (suite: string, options?: { memeSansAccord?: boolean }) => {
      const renvoi = renvoiPagePrivee(etat.usager, suite, options?.memeSansAccord ?? false);
      if (renvoi !== null) throw new Redirection(renvoi);
      return etat.usager;
    },
  };
});
vi.mock('@/lib/serveur/limitation', () => ({ autoriser: async () => !etat.bloque }));
vi.mock('@/lib/serveur/stages', async (importOriginal) => {
  const reel = await importOriginal<typeof import('@/lib/serveur/stages')>();
  const simuler = (nom: string, valeur: () => unknown = () => undefined) => ({
    [nom]: async (...parametres: unknown[]) => {
      etat.appels.push([nom, ...parametres]);
      if (etat.erreur) throw etat.erreur;
      return valeur();
    },
  });
  return {
    ErreurStage: reel.ErreurStage,
    ...simuler('signalerInteret', () => etat.issue),
    ...simuler('retirerInteret', () => true),
    ...simuler('creerStage', () => 's1'),
    ...simuler('modifierStage'),
    ...simuler('enregistrerProgramme'),
    ...simuler('relireStage'),
    ...simuler('publierStage'),
    ...simuler('fermerStage'),
    ...simuler('rouvrirStage'),
    ...simuler('archiverStage'),
    ...simuler('supprimerBrouillonStage'),
    ...simuler('noterContact'),
  };
});

const { gererInteret } = await import('@/lib/actions/stages');
const { enregistrerJours, enregistrerStage, gererStage, noterEcrit } = await import('@/lib/actions/stages-equipe');
const { ErreurStage } = await import('@/lib/serveur/stages');
const { ErreurMetier } = await import('@/lib/serveur/erreurs');

type Action = (etat: EtatForm, formData: FormData) => Promise<EtatForm>;
/** Réponse d'une action, ou l'adresse où elle mène. */
async function jouer(action: Action, champs: Record<string, string>): Promise<EtatForm | string> {
  const formData = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) formData.set(nom, valeur);
  try {
    return await action({}, formData);
  } catch (erreur) {
    if (erreur instanceof Redirection) return erreur.message;
    throw erreur;
  }
}

const DEMANDE = {
  stageId: 's1',
  slug: 'stage-essai',
  version: '2',
  accordVersion: ACCORD_INTERET.version,
  geste: 'signaler',
  accord: 'on',
  majorite: 'on',
};
const FICHE = {
  titreFr: 'Stage d’essai',
  debut: '2027-05-14',
  fin: '2027-05-15',
  fuseau: 'America/Montreal',
  niveau: 'tous',
};
const EQUIPE = { usagerId: 'a', estAdmin: true };

beforeEach(() => {
  Object.assign(etat, { langue: 'fr', bloque: false, erreur: null, issue: 'enregistree', appels: [], rafraichis: [] });
  etat.usager = { id: 'a', estAdmin: false, politiqueAJour: true };
});

describe('demande d’intérêt', () => {
  it('mène à la connexion puis ramène au stage ; une adresse forgée ramène au catalogue', async () => {
    etat.usager = null;
    const connexion = (suite: string) => `/compte/connexion?suite=${encodeURIComponent(suite)}`;
    expect(await jouer(gererInteret, DEMANDE)).toBe(connexion('/espaces/camps/stage-essai'));
    expect(await jouer(gererInteret, { ...DEMANDE, geste: 'retirer' })).toBe(connexion('/espaces/camps/stage-essai'));
    for (const slug of ['../../administration', '//exemple.test', '']) {
      expect(await jouer(gererInteret, { ...DEMANDE, slug })).toBe(connexion('/espaces/camps'));
    }
    expect(etat.appels).toEqual([]);
  });

  it('demande la politique en vigueur pour signaler, jamais pour retirer', async () => {
    etat.usager = { id: 'a', estAdmin: false, politiqueAJour: false };
    expect(await jouer(gererInteret, DEMANDE)).toContain('/compte/politique');
    etat.bloque = true;
    expect(await jouer(gererInteret, { ...DEMANDE, geste: 'retirer' })).toEqual({
      reussi: true,
      message: 'Votre demande est retirée et effacée.',
    });
    expect(etat.appels).toEqual([['retirerInteret', 'a', 's1']]);
  });

  it('refuse sous sa case chaque accord qui manque, et garde l’autre cochée', async () => {
    expect(await jouer(gererInteret, { ...DEMANDE, accord: '' })).toEqual({
      erreurs: { accord: 'Cochez cette case pour continuer.' },
      valeurs: { accord: '', majorite: 'on' },
    });
    const vide = (await jouer(gererInteret, { stageId: 's1', slug: 'stage-essai' })) as EtatForm;
    expect(Object.keys(vide.erreurs ?? {})).toEqual(['accord', 'majorite']);
    expect(etat.appels).toEqual([]);
  });

  it('envoie la version lue et la langue de la page, et répond dans cette langue', async () => {
    etat.langue = 'en';
    expect(await jouer(gererInteret, DEMANDE)).toMatchObject({
      reussi: true,
      message: expect.stringContaining('No place'),
    });
    etat.issue = 'deja';
    expect(await jouer(gererInteret, DEMANDE)).toMatchObject({ message: 'Your interest was already signalled.' });
    expect(etat.appels[0]).toEqual([
      'signalerInteret',
      'a',
      { stageId: 's1', version: 2, accordVersion: ACCORD_INTERET.version, langue: 'en' },
    ]);
    expect(etat.rafraichis).toContain('/espaces/camps');
  });

  it('dit un refus dans la langue de la page, avec les cases cochées ; une panne remonte', async () => {
    etat.langue = 'en';
    etat.erreur = new ErreurStage('change');
    expect(await jouer(gererInteret, DEMANDE)).toEqual({
      message: 'This camp has just changed. Read the updated page, then send your request again.',
      valeurs: { accord: 'on', majorite: 'on' },
    });
    etat.bloque = true;
    expect(await jouer(gererInteret, DEMANDE)).toMatchObject({ message: expect.stringContaining('Too many attempts') });
    etat.bloque = false;
    etat.erreur = new Error('panne');
    await expect(jouer(gererInteret, DEMANDE)).rejects.toThrow('panne');
  });
});

describe('gestes de l’équipe', () => {
  it('ne répondent qu’à l’équipe', async () => {
    for (const usager of [null, { id: 'a', estAdmin: false, politiqueAJour: true }]) {
      etat.usager = usager;
      for (const action of [enregistrerStage, enregistrerJours, gererStage, noterEcrit]) {
        expect(await jouer(action, { ...FICHE, geste: 'publier' })).toEqual({
          message: expect.stringContaining('réservée à l’équipe'),
        });
      }
    }
    expect(etat.appels).toEqual([]);
  });

  it('créent, corrigent, et rendent la saisie refusée sous ses champs', async () => {
    etat.usager = { id: 'a', estAdmin: true, politiqueAJour: true };
    expect(await jouer(enregistrerStage, FICHE)).toBe('/administration/stages/s1?avis=cree');
    expect(await jouer(enregistrerStage, { ...FICHE, stageId: 's1', vuLe: 'v' })).toEqual({
      reussi: true,
      message: 'Fiche enregistrée. Le stage est à relire.',
    });
    expect(etat.appels.map(([nom]) => nom)).toEqual(['creerStage', 'modifierStage']);
    expect(etat.appels[1]?.slice(1, 3)).toEqual([EQUIPE, 's1']);
    expect(etat.appels[1]?.[4]).toBe('v');
    const refusee = (await jouer(enregistrerStage, { ...FICHE, fin: '2027-05-01', titreFr: '' })) as EtatForm;
    expect(Object.keys(refusee.erreurs ?? {}).sort()).toEqual(['fin', 'titreFr']);
    expect(refusee.valeurs).toMatchObject({ debut: '2027-05-14', fin: '2027-05-01' });
    etat.erreur = new ErreurMetier('rechargez-la');
    expect(await jouer(enregistrerStage, { ...FICHE, stageId: 's1' })).toMatchObject({
      message: 'rechargez-la',
      valeurs: { titreFr: 'Stage d’essai' },
    });
  });

  it('enregistrent les journées écrites, dans la limite d’un stage', async () => {
    etat.usager = { id: 'a', estAdmin: true, politiqueAJour: true };
    const jour = {
      'jour-1-titreFr': 'Arrivée',
      'jour-1-titreEn': 'Arrival',
      'jour-1-texteFr': 'a',
      'jour-1-texteEn': 'b',
    };
    expect(await jouer(enregistrerJours, { stageId: 's1', vuLe: 'v', jours: '2', ...jour })).toMatchObject({
      reussi: true,
    });
    expect(etat.appels[0]?.[3]).toEqual([
      { numero: 1, titreFr: 'Arrivée', titreEn: 'Arrival', texteFr: 'a', texteEn: 'b' },
    ]);
    expect(await jouer(enregistrerJours, { jours: '1', 'jour-1-texteFr': 'Repas : 20 $' })).toMatchObject({
      erreurs: { 'jour-1-texteFr': expect.any(String) },
      valeurs: { 'jour-1-texteFr': 'Repas : 20 $' },
    });
    await jouer(enregistrerJours, { jours: '99999999', 'jour-32-titreFr': 'Hors du stage' });
    expect(etat.appels.at(-1)?.[3]).toEqual([]);
  });

  it('mènent à la fiche avec leur avis, et disent un refus', async () => {
    etat.usager = { id: 'a', estAdmin: true, politiqueAJour: true };
    const geste = (nom: string) => jouer(gererStage, { stageId: 's1', vuLe: 'v', geste: nom, motif: 'complet' });
    const avis = async (nom: string) => String(await geste(nom)).replace('/administration/stages', '');
    expect(await avis('relire')).toBe('/s1?avis=relu');
    expect(await avis('publier')).toBe('/s1?avis=publie');
    expect(await avis('fermer')).toBe('/s1?avis=ferme');
    expect(await avis('rouvrir')).toBe('/s1?avis=rouvert');
    expect(await avis('archiver')).toBe('/s1?avis=archive');
    expect(await avis('supprimer')).toBe('?avis=supprime');
    expect(etat.appels.slice(0, 3)).toEqual([
      ['relireStage', EQUIPE, 's1', 'v'],
      ['publierStage', EQUIPE, 's1', 'v'],
      ['fermerStage', EQUIPE, 's1', 'complet'],
    ]);
    expect(await geste('inventer')).toEqual({ message: 'Geste inconnu.' });
    etat.erreur = new ErreurMetier('Relisez d’abord.');
    expect(await geste('publier')).toEqual({ message: 'Relisez d’abord.' });
  });

  it('notent qu’une personne a reçu un message, ou retirent la note', async () => {
    etat.usager = { id: 'a', estAdmin: true, politiqueAJour: true };
    const personne = { stageId: 's1', usagerId: 'b' };
    expect(await jouer(noterEcrit, { ...personne, geste: 'ecrit' })).toMatchObject({ reussi: true });
    expect(await jouer(noterEcrit, { ...personne, geste: 'retirer' })).toEqual({
      reussi: true,
      message: 'Note retirée.',
    });
    expect(etat.appels).toEqual([
      ['noterContact', EQUIPE, 's1', 'b', true],
      ['noterContact', EQUIPE, 's1', 'b', false],
    ]);
    etat.erreur = new ErreurMetier('retirée');
    expect(await jouer(noterEcrit, personne)).toEqual({ message: 'retirée' });
  });
});
