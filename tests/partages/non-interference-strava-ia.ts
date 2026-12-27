/** Invariance des calculs IA à l'ajout d'une sortie Strava, y compris les doublons inter-sources. */
import { afterEach, beforeEach, expect, it } from 'vitest';
import type { OrigineSortie, SortieValidee } from '@/lib/domain/sorties';
import type { Stockage } from '@/lib/serveur/depots';
import { repondreCoach } from '@/lib/intelligence/coach';
import { lireIntelligenceEtContratDe } from '@/lib/serveur/intelligence';
import { creerSortie, journalDe } from '@/lib/serveur/journal';
import { enregistrerCourseLab, enregistrerPrevuLab, lireMoteursDe } from '@/lib/serveur/performance-lab';
import { lireContratIntelligenceDe, lireContratLabDe, lireContratDomaineDe } from '@/lib/serveur/science';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const COURSE: SortieValidee = {
  date: '2026-12-20',
  type: 'facile',
  sport: 'course',
  terrain: 'route',
  titre: 'Course synthétique',
  distanceM: 5000,
  dureeS: 1500,
  deniveleM: null,
  notes: '',
  ressenti: '',
  rpe: 5,
};

const ORIGINES: readonly Exclude<OrigineSortie, 'strava'>[] = ['saisie', 'fichier', 'direct', 'connecteur'];

export function suiteNonInterferenceStravaIa(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;
  const le = (jour: string) => ({ stockage, maintenant: new Date(`${jour}T15:00:00.000Z`) });
  const J = '2026-12-25';

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(stockage, usagerDeTest('ana'), usagerDeTest('temoin'));
    for (const id of ['ana', 'temoin']) {
      await enregistrerCourseLab(id, { date: '2027-01-20', distanceM: 10000, objectifS: null, resultatS: null }, le(J));
    }
  });

  afterEach(() => base.fermer());

  it.each(ORIGINES.flatMap((origine) => [true, false].map((stravaAvant) => ({ origine, stravaAvant }))))(
    'conserve la sortie $origine malgré le doublon Strava (Strava enregistré avant : $stravaAvant)',
    async ({ origine, stravaAvant }) => {
      await creerSortie('temoin', COURSE, origine, le('2026-12-21'));
      if (stravaAvant) {
        await creerSortie('ana', { ...COURSE, rpe: 9 }, 'strava', le('2026-12-20'));
        await creerSortie('ana', COURSE, origine, le('2026-12-21'));
      } else {
        await creerSortie('ana', COURSE, origine, le('2026-12-21'));
        await creerSortie('ana', { ...COURSE, rpe: 9 }, 'strava', le('2026-12-22'));
      }
      const { instantane, contrat } = await lireIntelligenceEtContratDe('ana', le(J));
      const temoin = await lireIntelligenceEtContratDe('temoin', le(J));
      const lab = await lireMoteursDe('ana', le(J));
      const labTemoin = await lireMoteursDe('temoin', le(J));

      expect(instantane.stravaExclues).toBe(1);
      expect(instantane.metres7).toBe(5000);
      expect(instantane.charge7).toBe(125);
      expect(instantane.charge7Etat).toBe('complete');
      expect(instantane.athlete.metresConnus).toBe(5000);
      expect(instantane.athlete.seancesJournal).toBe(1);
      expect(instantane.hub.seancesRetenues).toBe(1);
      expect(instantane.prediction.estimeS).toBe(Math.round(1500 * 2 ** 1.06));
      expect(instantane.score).toEqual(temoin.instantane.score);
      expect(instantane.prediction).toEqual(temoin.instantane.prediction);
      expect(instantane.signaux).toEqual(temoin.instantane.signaux);
      expect(instantane.adaptation).toEqual(temoin.instantane.adaptation);
      expect(contrat.charge7.valeur).toBe(125);
      expect(contrat.volume7.valeur).toBe(5000);
      for (const lecture of [
        (await lireContratIntelligenceDe('ana', le(J))).canonique,
        (await lireContratLabDe('ana', le(J))).lab,
        (await lireContratDomaineDe('ana', le(J))).canonique,
      ]) {
        expect(lecture.charge7).toMatchObject({ valeur: 125, etat: 'complete' });
        expect(lecture.volume7).toMatchObject({ valeur: 5000, etat: 'complete' });
      }
      expect(lab.athlete.metresConnus).toBe(5000);
      expect(lab.prediction).toEqual(labTemoin.prediction);
      expect(lab.signaux).toEqual(labTemoin.signaux);
      expect(repondreCoach('Quel est mon volume cette semaine ?', instantane, 'fr').texte).toBe(
        repondreCoach('Quel est mon volume cette semaine ?', temoin.instantane, 'fr').texte,
      );
      // Le journal personnel garde les deux sorties, sans modification de sa règle de présentation.
      expect(await journalDe('ana', le(J))).toHaveLength(2);
    },
  );

  it('conserve la déduplication des origines autorisées, indépendante de Strava', async () => {
    await creerSortie('ana', { ...COURSE, rpe: 4 }, 'saisie', le('2026-12-22'));
    await creerSortie('ana', COURSE, 'fichier', le('2026-12-21'));
    await creerSortie('ana', { ...COURSE, rpe: 9 }, 'strava', le('2026-12-20'));
    const { instantane } = await lireIntelligenceEtContratDe('ana', le(J));
    expect(instantane.stravaExclues).toBe(1);
    expect(instantane.metres7).toBe(5000);
    expect(instantane.charge7).toBe(125);
    expect(instantane.hub.doublons).toBe(1);
    expect(instantane.hub.seancesRetenues).toBe(1);
    expect(await journalDe('ana', le(J))).toHaveLength(3);
  });

  it('une sortie Strava seule ne constitue ni mesure de charge ni effort de prédiction', async () => {
    await creerSortie('ana', COURSE, 'strava', le('2026-12-21'));
    const { instantane, contrat } = await lireIntelligenceEtContratDe('ana', le(J));
    const lab = await lireMoteursDe('ana', le(J));
    expect(instantane.stravaExclues).toBe(1);
    expect(instantane.metres7).toBe(0);
    expect(instantane.charge7).toBeNull();
    expect(instantane.prediction.estimeS).toBeNull();
    expect(instantane.score.valeur).toBeNull();
    expect(contrat.charge7.valeur).toBeNull();
    for (const lecture of [
      (await lireContratIntelligenceDe('ana', le(J))).canonique,
      (await lireContratLabDe('ana', le(J))).lab,
      (await lireContratDomaineDe('ana', le(J))).canonique,
    ]) {
      expect(lecture.charge7).toMatchObject({ valeur: null, etat: 'vide' });
      expect(lecture.volume7).toMatchObject({ valeur: null, etat: 'vide' });
    }
    expect(lab.athlete.seancesJournal).toBe(0);
    expect(lab.prediction.estimeS).toBeNull();
  });

  it('Strava ne peut effacer une séance manquée ni changer la recommandation', async () => {
    for (const date of ['2026-12-12', '2026-12-20']) {
      await creerSortie('ana', { ...COURSE, date, dureeS: 1800, rpe: 4 }, 'saisie', le(date));
    }
    for (const date of ['2026-12-23', '2026-12-24']) {
      await enregistrerPrevuLab('ana', { date, dureeS: 1800, distanceM: 5000 }, le('2026-12-20'));
    }
    const avant = (await lireIntelligenceEtContratDe('ana', le(J))).instantane;
    expect(avant.adaptation.code).toBe('alleger');
    for (const date of ['2026-12-23', '2026-12-24']) {
      await creerSortie('ana', { ...COURSE, date, dureeS: 1800, rpe: 9 }, 'strava', le(date));
    }
    const apres = (await lireIntelligenceEtContratDe('ana', le(J))).instantane;
    expect(apres.stravaExclues).toBe(2);
    expect(apres.charge7).toBe(avant.charge7);
    expect(apres.adaptation).toEqual(avant.adaptation);
  });
}
