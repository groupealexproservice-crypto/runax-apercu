/** Les huit moteurs lus par le service, depuis un même journal fictif, sur les deux stockages. Résultats calculés à la main. */
import { afterEach, beforeEach, expect, it } from 'vitest';
import { ajouterJoursIso } from '@/lib/domain/validation';
import type { Stockage } from '@/lib/serveur/depots';
import { lireIntelligenceDe } from '@/lib/serveur/intelligence';
import { creerSortie } from '@/lib/serveur/journal';
import { enregistrerCourseLab, enregistrerPrevuLab } from '@/lib/serveur/performance-lab';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const JOUR = '2026-12-20';

export function suiteHuitMoteursServeur(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;
  const options = () => ({ stockage, maintenant: new Date(`${JOUR}T15:00:00.000Z`) });

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(stockage, usagerDeTest('ana'));
  });
  afterEach(() => base.fermer());

  it('un journal complet donne les mêmes huit lectures ; un journal vide n’en invente aucune', async () => {
    const vide = await lireIntelligenceDe('ana', options());
    expect(vide.score.valeur).toBeNull();
    expect(vide.recuperation.valeur).toBeNull();
    expect(vide.prediction.estimeS).toBeNull();
    expect(vide.athlete.seancesJournal).toBe(0);
    expect(vide.hub.seances).toBe(0);

    // Six courses de 10 km en 50 minutes, effort 4 : trois par quinzaine.
    for (const jours of [2, 5, 8, 16, 19, 22]) {
      await creerSortie(
        'ana',
        {
          date: ajouterJoursIso(JOUR, -jours),
          type: 'facile',
          sport: 'course',
          terrain: 'route',
          titre: 'Sortie fictive',
          distanceM: 10_000,
          dureeS: 3000,
          deniveleM: null,
          notes: '',
          ressenti: '',
          rpe: 4,
        },
        'saisie',
        options(),
      );
    }
    await enregistrerCourseLab(
      'ana',
      { date: '2027-01-10', distanceM: 10_000, objectifS: null, resultatS: null },
      options(),
    );
    for (const jours of [3, 4]) {
      await enregistrerPrevuLab(
        'ana',
        { date: ajouterJoursIso(JOUR, -jours), dureeS: 1800, distanceM: null },
        options(),
      );
    }
    const lu = await lireIntelligenceDe('ana', options());
    // 100 × (6/12 × 0,25 + 0,5 × 0,20 + 1 × 0,20 + 0,4 × 0,15 + 1 × 0,10 + 1 × 0,10) = 68,5.
    expect(lu.score).toMatchObject({ valeur: 69, confiance: 'moyenne' });
    expect(lu.recuperation.valeur).toBeNull();
    // Même distance : Riegel rend le temps couru.
    expect(lu.prediction).toMatchObject({ estimeS: 3000, source: 'effort-journal' });
    expect(lu.athlete).toMatchObject({
      seancesJournal: 6,
      metres28: 60_000,
      allureMedianeSKm: 300,
      niveau: 'regulier',
    });
    expect(lu.hub).toMatchObject({ seances: 6, metres: 60_000, dureeS: 18_000 });
    expect(lu.adaptation).toMatchObject({ code: 'alleger', appliquee: false });
    // Deux séances sur sept jours, une sur les sept d'avant : la charge double.
    expect(lu.signaux.map((s) => s.code)).toEqual(['historique-court', 'charge-hausse']);
  });
}
