/**
 * Mêmes données, mêmes signaux : Intelligence et le laboratoire lisent le même journal, par leurs services réels et sur
 * les deux stockages. Une seule différence, voulue : la fatigue déclarée est une donnée de santé, elle n'entre jamais dans
 * le laboratoire. Données fictives ; chaque attente est calculée à la main à côté du cas.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { OrigineSortie, SortieValidee } from '@/lib/domain/sorties';
import { ajouterJoursIso } from '@/lib/domain/validation';
import { accorderConsentement } from '@/lib/serveur/consentements';
import type { Stockage } from '@/lib/serveur/depots';
import { lireIntelligenceDe } from '@/lib/serveur/intelligence';
import { creerSortie } from '@/lib/serveur/journal';
import { lireMoteursDe } from '@/lib/serveur/performance-lab';
import { enregistrerBilanDuJour } from '@/lib/serveur/recuperation';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const JOUR = '2026-12-25';
const ID = 'signaux';

export function suitePariteSignauxServices(fabrique: FabriqueStockage): void {
  describe('signaux d’Intelligence et du laboratoire', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    const le = () => ({ stockage, maintenant: new Date(`${JOUR}T15:00:00.000Z`) });
    /** Course courue il y a `jours` jours. Charge de Foster : effort ressenti × minutes. */
    const courir = (
      jours: number,
      km: number,
      minutes: number,
      rpe: number | null = 4,
      origine: OrigineSortie = 'saisie',
    ) => {
      const valeur: SortieValidee = {
        ...{ date: ajouterJoursIso(JOUR, -jours), type: 'facile', sport: 'course', terrain: null, titre: 'Fictive' },
        ...{ distanceM: km * 1000, dureeS: minutes * 60, deniveleM: null, notes: '', ressenti: '', rpe },
      };
      return creerSortie(ID, valeur, origine, le());
    };
    /** Codes lus des deux côtés, après avoir vérifié que les deux listes sont les mêmes, phrases comprises. */
    const comparer = async () => {
      const [intelligence, laboratoire] = [await lireIntelligenceDe(ID, le()), await lireMoteursDe(ID, le())];
      expect(laboratoire.signaux).toEqual(intelligence.signaux);
      return laboratoire.signaux.map((signal) => signal.code);
    };

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      await insererUsagers(stockage, usagerDeTest(ID));
    });
    afterEach(() => base.fermer());

    it('journal vide, puis journal ancien et calme : un historique court, puis aucun signal', async () => {
      expect(await comparer()).toEqual(['historique-court']);
      for (const jours of [40, 4, 2]) await courir(jours, 8, 40);
      expect(await comparer()).toEqual([]);
    });

    it('allure ralentie : 5:30 par km contre 5:00, soit plus de 8 %', async () => {
      // Référence : 300 s par km ; seuil : 300 × 1,08 = 324 s. Récentes : 330 s.
      for (const jours of [20, 15]) await courir(jours, 10, 50);
      for (const jours of [5, 2]) await courir(jours, 10, 55);
      expect(await comparer()).toEqual(['historique-court', 'allure-ralentie']);
    });

    it('dix jours sans course : une reprise, que Strava n’efface pas', async () => {
      await courir(10, 8, 40);
      expect(await comparer()).toEqual(['historique-court', 'reprise-apres-interruption']);
      await courir(1, 12, 60, 9, 'strava');
      expect(await comparer()).toEqual(['historique-court', 'reprise-apres-interruption']);
    });

    it('semaine monotone : sept charges presque égales', async () => {
      // Six jours à 5 × 60 = 300, un jour à 4 × 60 = 240 : moyenne 291,4 ; écart type 21,0 ; rapport 13,9, au-dessus de 2.
      for (const jours of [0, 1, 2, 3, 4, 5, 6]) await courir(jours, 10, 60, jours === 3 ? 4 : 5);
      expect(await comparer()).toEqual(['historique-court', 'monotonie-elevee']);
    });

    it('28 jours notés, puis une semaine deux fois plus chargée que la moyenne', async () => {
      // 21 jours à 4 × 30 = 120, puis 7 jours à 6 × 60 = 360. Semaine : 2 520 ; semaine d’avant : 840.
      // 28 jours : 21 × 120 + 2 520 = 5 040, soit 1 260 par semaine. Rapport : 2 520 / 1 260 = 2, au-dessus de 1,5.
      for (let jours = 27; jours >= 7; jours -= 1) await courir(jours, 5, 30, 4);
      for (let jours = 6; jours >= 0; jours -= 1) await courir(jours, 10, 60, 6);
      expect(await comparer()).toEqual(['charge-hausse', 'acwr-eleve']);
    });

    it('une charge inconnue ne donne aucune comparaison, d’aucun côté', async () => {
      for (const jours of [40, 9, 8]) await courir(jours, 8, 40, 2);
      await courir(2, 24, 120, 7);
      await courir(1, 8, 40, null);
      expect(await comparer()).toEqual([]);
    });

    it('fatigue déclarée : Intelligence la lit avec l’accord, le laboratoire jamais', async () => {
      for (const jours of [40, 4, 2]) await courir(jours, 8, 40);
      await accorderConsentement(ID, 'recuperation', 'fr', le());
      await enregistrerBilanDuJour(ID, { fatigue: 5, sommeilMin: 420, qualiteSommeil: 3, note: '' }, le());
      const [intelligence, laboratoire] = [await lireIntelligenceDe(ID, le()), await lireMoteursDe(ID, le())];
      expect(intelligence.signaux.map((signal) => signal.code)).toEqual(['fatigue-declaree']);
      expect(laboratoire.signaux).toEqual([]);
      const { athlete, prediction, hub } = laboratoire;
      expect(JSON.stringify({ athlete, prediction, hub })).not.toMatch(/fatigue|sommeil/i);
    });
  });
}
