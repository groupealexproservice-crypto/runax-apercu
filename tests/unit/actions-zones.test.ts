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

const { enregistrerMesSeuils, supprimerMaMesure } = await import('@/lib/actions/zones');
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
