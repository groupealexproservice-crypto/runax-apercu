import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locale } from '@/lib/i18n/locales';

/**
 * Actions de la page des zones : ce que les formulaires transmettent, et la réponse dans la langue de la page. Le service
 * est simulé ; il a ses propres tests, sur les deux stockages.
 */
const etat = vi.hoisted(() => ({ langue: 'fr' as Locale, appels: [] as unknown[][], refus: null as Error | null }));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }));
vi.mock('@/lib/i18n/serveur', () => ({ langueDeLaRequete: async () => etat.langue }));
vi.mock('@/lib/serveur/vue', () => ({ exigerUsager: async () => ({ id: 'u1' }) }));
vi.mock('@/lib/serveur/mesures-lab', async (original) => {
  const noter =
    (nom: string) =>
    async (...valeurs: unknown[]) => {
      if (etat.refus) throw etat.refus;
      etat.appels.push([nom, ...valeurs]);
    };
  return {
    ...(await original<typeof import('@/lib/serveur/mesures-lab')>()),
    ajouterSeuilsLab: noter('ajouter'),
    corrigerSeuilsLab: noter('corriger'),
    supprimerMesureLab: noter('supprimer'),
  };
});

vi.mock('@/lib/serveur/tests-terrain', () => ({
  ajouterTestTerrain: async (...valeurs: unknown[]) => {
    if (etat.refus) throw etat.refus;
    etat.appels.push(['ajouterTest', ...valeurs]);
  },
  supprimerTestTerrain: async (...valeurs: unknown[]) => {
    etat.appels.push(['supprimerTest', ...valeurs]);
  },
}));

const { enregistrerMesEssais, enregistrerMesSeuils, enregistrerMonTest30, supprimerMaMesure, supprimerMonTest } =
  await import('@/lib/actions/zones');
const { ErreurMesure } = await import('@/lib/serveur/mesures-lab');

function envoyer(action: typeof enregistrerMesSeuils, champs: Record<string, string>) {
  const formulaire = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) formulaire.set(nom, valeur);
  return action({}, formulaire);
}

const SAISIE = { date: '2026-12-10', seuil1KmH: '12,5', seuil2KmH: '15' };
const LUE = { date: '2026-12-10', seuil1KmH: 12.5, seuil2KmH: 15 };

beforeEach(() => Object.assign(etat, { langue: 'fr', appels: [], refus: null }));

describe('seuils de laboratoire', () => {
  it('sans identifiant, ajoute ; avec, corrige', async () => {
    expect(await envoyer(enregistrerMesSeuils, SAISIE)).toEqual({ reussi: true, message: 'Seuils enregistrés.' });
    etat.langue = 'en';
    expect(await envoyer(enregistrerMesSeuils, { ...SAISIE, seuil1KmH: '12.5', id: 'm1' })).toEqual({
      reussi: true,
      message: 'Thresholds corrected.',
    });
    expect(etat.appels).toEqual([
      ['ajouter', 'u1', LUE],
      ['corriger', 'u1', 'm1', LUE],
    ]);
  });

  it('dit chaque champ à corriger dans la langue de la page, garde la saisie et n’appelle pas le service', async () => {
    const vide = { date: '', seuil1KmH: 'douze', seuil2KmH: '25' };
    expect(await envoyer(enregistrerMesSeuils, vide)).toMatchObject({
      erreurs: {
        date: expect.stringMatching(/^Indiquez la date du test/),
        seuil1KmH: expect.stringMatching(/entre 5 et 24\skm\/h/),
        seuil2KmH: expect.stringMatching(/entre 5 et 24\skm\/h/),
      },
      valeurs: vide,
    });
    etat.langue = 'en';
    expect(await envoyer(enregistrerMesSeuils, { ...SAISIE, seuil2KmH: '12' })).toMatchObject({
      erreurs: { seuil2KmH: 'The speed at the second threshold must be faster than the first.' },
    });
    expect(etat.appels).toEqual([]);
  });

  it('un refus du service se lit dans la langue de la page, avec la saisie', async () => {
    etat.refus = new ErreurMesure('dejaCetteDate');
    expect(await envoyer(enregistrerMesSeuils, SAISIE)).toEqual({
      message: 'Des seuils existent déjà à cette date : corrigez-les plutôt.'.replace(' :', '\u00a0:'),
      valeurs: SAISIE,
    });
    etat.langue = 'en';
    expect(await envoyer(enregistrerMesSeuils, SAISIE)).toMatchObject({
      message: 'Thresholds already exist for this date: correct them instead.',
    });
    etat.refus = new ErreurMesure('introuvable');
    expect(await envoyer(supprimerMaMesure, { id: 'autre' })).toMatchObject({
      message: 'This measurement cannot be found. Refresh the page.',
    });
  });

  it('supprime la mesure demandée', async () => {
    expect(await envoyer(supprimerMaMesure, { id: 'm1' })).toEqual({ reussi: true, message: 'Mesure supprimée.' });
    expect(etat.appels).toEqual([['supprimer', 'u1', 'm1']]);
  });

  it('une panne n’est pas déguisée en refus', async () => {
    etat.refus = new Error('panne');
    await expect(envoyer(enregistrerMesSeuils, SAISIE)).rejects.toThrow('panne');
  });
});

describe('tests de terrain', () => {
  const ESSAIS = {
    date: '2026-12-10',
    conditions: ' Piste ',
    distance1: '3 600',
    duree1: '13:34',
    distance2: '2400',
    duree2: '8:49',
    distance3: '1200',
    duree3: '4:03',
  };

  it('30 minutes : la distance se lit en kilomètres, la durée ne se saisit pas', async () => {
    const saisie = { date: '2026-12-10', distanceKm: '7,2', conditions: '' };
    expect(await envoyer(enregistrerMonTest30, saisie)).toEqual({ reussi: true, message: 'Test enregistré.' });
    expect(etat.appels).toEqual([
      ['ajouterTest', 'u1', { methode: 'test30', date: '2026-12-10', distanceM: 7200, conditions: '' }],
    ]);
  });

  it('30 minutes : une saisie vide nomme les deux champs, dans la langue de la page', async () => {
    etat.langue = 'en';
    const vide = await envoyer(enregistrerMonTest30, { date: '', distanceKm: '', conditions: '' });
    expect(vide.erreurs).toEqual({
      date: 'Enter the test date, from 1950 on.',
      distanceKm: 'Enter a distance between 2.9 and 11.6 km, for example 5.2.',
    });
    expect(etat.appels).toEqual([]);
  });

  it('trois essais se lisent en mètres et en minutes', async () => {
    expect(await envoyer(enregistrerMesEssais, ESSAIS)).toMatchObject({ reussi: true });
    expect(etat.appels[0]![2]).toMatchObject({
      methode: 'vitesseCritique',
      essais: [
        { distanceM: 3600, dureeS: 814 },
        { distanceM: 2400, dureeS: 529 },
        { distanceM: 1200, dureeS: 243 },
      ],
    });
  });

  it('chaque champ illisible est nommé ; un refus de la série se lit dans le message, sans perdre la saisie', async () => {
    const illisible = await envoyer(enregistrerMesEssais, { ...ESSAIS, distance1: '3,6', duree2: '8.49', duree3: '1' });
    expect(Object.keys(illisible.erreurs ?? {})).toEqual(['distance1', 'duree2', 'duree3']);
    const irreguliere = await envoyer(enregistrerMesEssais, { ...ESSAIS, duree3: '5:00' });
    expect(irreguliere.message).toMatch(/^Un essai plus long doit être couru moins vite/);
    expect(irreguliere.erreurs).toBeUndefined();
    expect(irreguliere.valeurs).toMatchObject({ distance1: '3 600', duree3: '5:00' });
    expect(etat.appels).toEqual([]);
  });

  it('un refus du service se dit dans la langue de la page', async () => {
    Object.assign(etat, { langue: 'en', refus: new ErreurMesure('testDejaCetteDate') });
    expect((await envoyer(enregistrerMesEssais, ESSAIS)).message).toBe(
      'A test of this kind already exists for this date: delete it first.',
    );
  });

  it('la suppression transmet l’identifiant', async () => {
    expect(await envoyer(supprimerMonTest, { id: 't1' })).toEqual({ reussi: true, message: 'Test supprimé.' });
    expect(etat.appels).toEqual([['supprimerTest', 'u1', 't1']]);
  });
});
