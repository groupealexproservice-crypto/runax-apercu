/** Le compte possède des bilans réels, dont certains ne contiennent qu'une note. */
import { afterEach, beforeEach, expect, it } from 'vitest';
import type { SortieValidee } from '@/lib/domain/sorties';
import { ajouterJoursIso } from '@/lib/domain/validation';
import { accorderConsentement } from '@/lib/serveur/consentements';
import type { Stockage } from '@/lib/serveur/depots';
import { lireIntelligenceDe } from '@/lib/serveur/intelligence';
import { creerSortie } from '@/lib/serveur/journal';
import { bilansDe, enregistrerBilanDuJour } from '@/lib/serveur/recuperation';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const JOUR = '2026-12-26';
const AUJOURDHUI = { fatigue: 3, sommeilMin: 450, qualiteSommeil: 3, note: null };
const NOTE_SEULE = { fatigue: null, sommeilMin: null, qualiteSommeil: null, note: 'Note fictive sans mesure' };
const sortie = (jours: number): SortieValidee => ({
  date: ajouterJoursIso(JOUR, -jours),
  type: 'facile',
  sport: 'course',
  terrain: 'route',
  titre: 'Sortie fictive',
  distanceM: 4000,
  dureeS: 1200,
  deniveleM: null,
  notes: '',
  ressenti: '',
  rpe: 5,
});

export function suiteRecoveryCouverture(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;
  const le = (joursAvant = 0) => ({
    stockage,
    maintenant: new Date(`${ajouterJoursIso(JOUR, -joursAvant)}T15:00:00.000Z`),
  });
  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(stockage, usagerDeTest('ana'), usagerDeTest('bea'));
    for (const id of ['ana', 'bea']) {
      await accorderConsentement(id, 'recuperation', 'fr', le(9));
      // Chaque fenêtre a une charge connue et égale à 1200 / 60 × 5 = 100.
      for (const jour of [1, 8]) await creerSortie(id, sortie(jour), 'saisie', le());
    }
  });
  afterEach(() => base.fermer());

  it('cinq notes gardées dans le journal de récupération ne créent pas une référence mesurée', async () => {
    for (const jour of [5, 4, 3, 2, 1]) await enregistrerBilanDuJour('ana', NOTE_SEULE, le(jour));
    for (const id of ['ana', 'bea']) await enregistrerBilanDuJour(id, AUJOURDHUI, le());

    const historique = await bilansDe('ana', le());
    expect(historique.filter((b) => b.note === NOTE_SEULE.note)).toHaveLength(5);
    const avecNotes = await lireIntelligenceDe('ana', le());
    const sansNotes = await lireIntelligenceDe('bea', le());
    // 50 + 8 (fatigue modérée) + 10 (450 min) = 68 ; charge stable, qualité moyenne.
    expect(sansNotes.recuperation).toMatchObject({ valeur: 68, confiance: 'insuffisante', reference: 'aucune' });
    expect(avecNotes.recuperation).toEqual(sansNotes.recuperation);
  });

  it('des bilans partiels renseignent une référence réelle sans crédibiliser le composite à eux seuls', async () => {
    for (const jour of [5, 4, 3, 2, 1]) {
      await enregistrerBilanDuJour('ana', { ...NOTE_SEULE, fatigue: 2 }, le(jour));
    }
    await enregistrerBilanDuJour('ana', AUJOURDHUI, le());
    const { recuperation } = await lireIntelligenceDe('ana', le());
    // 50 − 15 (fatigue au-dessus de la vraie moyenne 2 de plus de 0,5) + 10 (sommeil) = 45.
    expect(recuperation).toMatchObject({ valeur: 45, confiance: 'insuffisante', reference: 'personnelle' });
    expect(recuperation.facteurs).toContain('fatigue-au-dessus-de-la-reference');
  });
}
