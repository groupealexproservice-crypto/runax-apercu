/** Parité réelle des services Intelligence et Lab sur les deux stockages. */
import { afterEach, beforeEach, expect, it } from 'vitest';
import { lireIntelligenceDe } from '@/lib/serveur/intelligence';
import { creerSortie } from '@/lib/serveur/journal';
import { enregistrerCourseLab, enregistrerTestLab, lireMoteursDe } from '@/lib/serveur/performance-lab';
import type { SortieValidee, OrigineSortie } from '@/lib/domain/sorties';
import type { Stockage } from '@/lib/serveur/depots';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const JOUR = '2026-12-25';
const COURSE: SortieValidee = {
  date: JOUR,
  type: 'facile',
  sport: 'course',
  terrain: 'route',
  titre: 'Course synthétique',
  distanceM: 5000,
  dureeS: 1500,
  deniveleM: null,
  notes: '',
  ressenti: '',
  rpe: 4,
};

export function suiteParitePredictionServices(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;
  const le = (jour = JOUR) => ({ stockage, maintenant: new Date(`${jour}T15:00:00.000Z`) });
  const cible = () =>
    enregistrerCourseLab('parite', { date: '2027-01-20', distanceM: 10_000, objectifS: null, resultatS: null }, le());
  const testValide = (date = '2026-12-11') =>
    enregistrerTestLab(
      'parite',
      { protocole: '10 km', contexte: 'route', date, distanceM: 10_000, dureeS: 2400, valideHumain: true },
      le(),
    );
  const sortie = (date: string, origine: OrigineSortie = 'saisie', champs: Partial<SortieValidee> = {}) =>
    creerSortie('parite', { ...COURSE, ...champs, date }, origine, le(date));

  const comparer = async () => {
    const intel = (await lireIntelligenceDe('parite', le())).prediction;
    const lab = (await lireMoteursDe('parite', le())).prediction;
    expect(lab).toEqual(intel);
    return intel;
  };

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(stockage, usagerDeTest('parite'));
  });
  afterEach(() => base.fermer());

  it('absence de cible ou effort : les deux services laissent la prédiction absente', async () => {
    expect(await comparer()).toMatchObject({
      estimeS: null,
      basS: null,
      hautS: null,
      confiance: 'insuffisante',
      source: null,
    });
    await cible();
    expect(await comparer()).toMatchObject({ estimeS: null, confiance: 'insuffisante' });
  });

  it('le test validé est préféré avec source explicite, mais absence de sortie signifie interruption inconnue', async () => {
    await cible();
    await testValide();
    expect(await comparer()).toMatchObject({
      estimeS: 2400,
      basS: 2328,
      hautS: 2472,
      confiance: 'moyenne',
      source: 'test-valide',
    });
  });

  it.each([
    { date: '2026-12-15', confiance: 'moyenne', jours: 10 },
    { date: '2026-12-16', confiance: 'elevee', jours: 9 },
    { date: JOUR, confiance: 'elevee', jours: 0 },
  ] as const)('jours depuis la dernière course : $jours (pas joursJournal inclusif)', async ({ date, confiance }) => {
    await cible();
    await testValide();
    await sortie(date);
    const prediction = await comparer();
    expect(prediction).toMatchObject({ estimeS: 2400, confiance, source: 'test-valide' });
    expect(prediction.facteurs.includes('reprise-confiance-baisse')).toBe(confiance === 'moyenne');
  });

  it('une course récente autorisée ne rend pas le test ancien plus précis ; Strava ne change rien', async () => {
    await cible();
    await testValide('2026-09-01');
    await sortie('2026-12-16');
    const historique = await comparer();
    expect(historique).toMatchObject({
      estimeS: 2400,
      basS: 2208,
      hautS: 2592,
      source: 'test-valide',
      confiance: 'moyenne',
    });
    await sortie(JOUR, 'strava', { distanceM: 21_000, dureeS: 7200 });
    expect(await comparer()).toEqual(historique);
  });

  it('un effort du journal récent et autorisé conserve sa provenance ; Strava et marche ne datent pas la reprise', async () => {
    await cible();
    await sortie('2026-12-15', 'saisie', { distanceM: 10_000, dureeS: 2400 });
    const avant = await comparer();
    expect(avant).toMatchObject({ estimeS: 2400, source: 'effort-journal', confiance: 'moyenne' });
    expect(avant.facteurs).toContain('reprise-confiance-baisse');
    await sortie(JOUR, 'strava', { distanceM: 21_000, dureeS: 7200 });
    await sortie('2026-12-24', 'saisie', { sport: 'marche', distanceM: 3000, dureeS: 1800 });
    expect(await comparer()).toEqual(avant);
  });
}
