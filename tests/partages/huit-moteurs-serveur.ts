/** Les huit moteurs lus par le service, depuis un même journal fictif, sur les deux stockages. Résultats calculés à la main. */
import { afterEach, beforeEach, expect, it } from 'vitest';
import { ajouterJoursIso } from '@/lib/domain/validation';
import { accorderConsentement } from '@/lib/serveur/consentements';
import type { Stockage } from '@/lib/serveur/depots';
import { lireIntelligenceDe } from '@/lib/serveur/intelligence';
import { creerSortie } from '@/lib/serveur/journal';
import { enregistrerCourseLab, enregistrerPrevuLab, lireMoteursDe } from '@/lib/serveur/performance-lab';
import { enregistrerBilanDuJour } from '@/lib/serveur/recuperation';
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

  it('une marche ou un autre sport ne réalise pas une séance prévue', async () => {
    for (const jours of [3, 4]) {
      await enregistrerPrevuLab(
        'ana',
        { date: ajouterJoursIso(JOUR, -jours), dureeS: 1800, distanceM: 8_000 },
        options(),
      );
    }
    await creerSortie(
      'ana',
      {
        date: ajouterJoursIso(JOUR, -3),
        type: 'facile',
        sport: 'marche',
        terrain: 'route',
        titre: 'Marche fictive',
        distanceM: 8_000,
        dureeS: 1800,
        deniveleM: null,
        notes: '',
        ressenti: '',
        rpe: 3,
      },
      'saisie',
      options(),
    );
    await creerSortie(
      'ana',
      {
        date: ajouterJoursIso(JOUR, -4),
        type: 'facile',
        sport: 'autre',
        terrain: null,
        titre: 'Autre sport fictif',
        distanceM: 8_000,
        dureeS: 1800,
        deniveleM: null,
        notes: '',
        ressenti: '',
        rpe: 4,
      },
      'saisie',
      options(),
    );
    const lu = await lireIntelligenceDe('ana', options());
    expect(lu.adaptation).toMatchObject({ code: 'alleger', appliquee: false });
    expect(lu.athlete.seancesJournal).toBe(0);
    expect(lu.score.valeur).toBeNull();
    expect(lu.metres7).toBe(0);
  });

  it('un doublon autorisé ne compte qu’une fois, et la course gardée réalise la séance prévue', async () => {
    const jour = ajouterJoursIso(JOUR, -3);
    await enregistrerPrevuLab('ana', { date: jour, dureeS: 1800, distanceM: 8_000 }, options());
    await enregistrerPrevuLab('ana', { date: ajouterJoursIso(JOUR, -4), dureeS: 1800, distanceM: 8_000 }, options());
    const course = {
      date: jour,
      type: 'facile' as const,
      sport: 'course' as const,
      terrain: 'route' as const,
      distanceM: 8_000,
      dureeS: 1800,
      deniveleM: null,
      notes: '',
      ressenti: '',
      rpe: 4,
    };
    await creerSortie('ana', { ...course, titre: 'Course fictive' }, 'saisie', {
      ...options(),
      maintenant: new Date(`${jour}T10:00:00.000Z`),
    });
    await creerSortie('ana', { ...course, titre: 'Doublon fichier fictif' }, 'fichier', {
      ...options(),
      maintenant: new Date(`${jour}T12:00:00.000Z`),
    });
    const lu = await lireIntelligenceDe('ana', options());
    expect(lu.hub.doublons).toBe(1);
    expect(lu.athlete.seancesJournal).toBe(1);
    expect(lu.metres7).toBe(8_000);
    // Une seule séance prévue reste sans course : l’adaptation n’allège pas encore.
    expect(lu.adaptation.code).not.toBe('alleger');
  });

  it('Intelligence et le Lab lisent le même instantané : marche, Strava et date future exclus', async () => {
    await enregistrerCourseLab(
      'ana',
      { date: '2027-01-10', distanceM: 10_000, objectifS: null, resultatS: null },
      options(),
    );
    await creerSortie(
      'ana',
      {
        date: ajouterJoursIso(JOUR, -2),
        type: 'facile',
        sport: 'course',
        terrain: 'route',
        titre: 'Course fictive',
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
    await creerSortie(
      'ana',
      {
        date: ajouterJoursIso(JOUR, -1),
        type: 'facile',
        sport: 'marche',
        terrain: 'route',
        titre: 'Marche fictive',
        distanceM: 6_000,
        dureeS: 3600,
        deniveleM: null,
        notes: '',
        ressenti: '',
        rpe: 3,
      },
      'saisie',
      options(),
    );
    await creerSortie(
      'ana',
      {
        date: ajouterJoursIso(JOUR, -3),
        type: 'longue',
        sport: 'course',
        terrain: 'route',
        titre: 'Course Strava fictive',
        distanceM: 21_000,
        dureeS: 7000,
        deniveleM: null,
        notes: '',
        ressenti: '',
        rpe: 5,
      },
      'strava',
      options(),
    );
    await creerSortie(
      'ana',
      {
        date: ajouterJoursIso(JOUR, 2),
        type: 'facile',
        sport: 'course',
        terrain: 'route',
        titre: 'Course future fictive',
        distanceM: 12_000,
        dureeS: 3600,
        deniveleM: null,
        notes: '',
        ressenti: '',
        rpe: 4,
      },
      'saisie',
      options(),
    );
    const intel = await lireIntelligenceDe('ana', options());
    const lab = await lireMoteursDe('ana', options());
    expect(intel.athlete.seancesJournal).toBe(1);
    expect(lab.athlete.seancesJournal).toBe(intel.athlete.seancesJournal);
    expect(lab.athlete.metresConnus).toBe(intel.athlete.metresConnus);
    expect(intel.athlete.metresConnus).toBe(10_000);
    expect(lab.prediction.estimeS).toBe(intel.prediction.estimeS);
    expect(lab.prediction.estimeS).toBe(3000);
    expect(lab.prediction.confiance).toBe(intel.prediction.confiance);
    expect(lab.prediction.nature).toBe('estimation');
    expect(intel.prediction.nature).toBe('estimation');
    expect(intel.score.valeur).toBeNull();
    expect(intel.stravaExclues).toBe(1);
    expect(lab.hub.seances).toBe(2);
  });

  it('une donnée manquante laisse le score, la récupération et le chrono indisponibles', async () => {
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
          rpe: jours === 2 ? null : 4,
        },
        'saisie',
        options(),
      );
    }
    const sansRpe = await lireIntelligenceDe('ana', options());
    expect(sansRpe.score.valeur).toBeNull();
    expect(sansRpe.score.etat).toBe('indisponible');
    expect(sansRpe.charge7Etat).toBe('partielle');
    expect(sansRpe.prediction.estimeS).toBeNull();
    expect(sansRpe.prediction.nature).toBe('estimation');
    const labSansCible = await lireMoteursDe('ana', options());
    expect(labSansCible.prediction.estimeS).toBeNull();
    expect(labSansCible.prediction.nature).toBe('estimation');

    await accorderConsentement('ana', 'recuperation', 'fr', options());
    await enregistrerBilanDuJour('ana', { fatigue: 3, sommeilMin: null, qualiteSommeil: 3, note: null }, options());
    const bilanPartiel = await lireIntelligenceDe('ana', options());
    expect(bilanPartiel.recuperation.valeur).toBeNull();
    expect(bilanPartiel.recuperation.confiance).toBe('insuffisante');
    expect(bilanPartiel.recuperation.facteurs).toContain('donnees-recuperation-partielles');
  });

  it('un signal non vérifiable est nommé, et le hub garde la provenance sans compter Strava', async () => {
    const vide = await lireIntelligenceDe('ana', options());
    expect(vide.signaux.map((s) => s.code)).toEqual(['historique-court']);
    expect(vide.signauxNonCalcules.map((s) => [s.code, s.motif.code])).toEqual([
      ['charge-hausse', 'charge-non-comparable'],
      ['fatigue-declaree', 'fatigue-non-declaree'],
      ['acwr-eleve', 'charge-quotidienne-incomplete'],
      ['reprise-apres-interruption', 'derniere-course-inconnue'],
      ['monotonie-elevee', 'charge-quotidienne-incomplete'],
      ['allure-ralentie', 'allure-non-comparable'],
    ]);
    const labVide = await lireMoteursDe('ana', options());
    expect(labVide.signaux.map((s) => s.code)).toEqual(['historique-court']);

    await creerSortie(
      'ana',
      {
        date: ajouterJoursIso(JOUR, -2),
        type: 'facile',
        sport: 'course',
        terrain: 'route',
        titre: 'Course saisie fictive',
        distanceM: 8_000,
        dureeS: 2400,
        deniveleM: null,
        notes: '',
        ressenti: '',
        rpe: null,
      },
      'saisie',
      options(),
    );
    await creerSortie(
      'ana',
      {
        date: ajouterJoursIso(JOUR, -5),
        type: 'facile',
        sport: 'course',
        terrain: 'route',
        titre: 'Course fichier fictive',
        distanceM: 8_000,
        dureeS: 2400,
        deniveleM: null,
        notes: '',
        ressenti: '',
        rpe: null,
      },
      'fichier',
      options(),
    );
    await creerSortie(
      'ana',
      {
        date: ajouterJoursIso(JOUR, -3),
        type: 'longue',
        sport: 'course',
        terrain: 'route',
        titre: 'Course Strava fictive',
        distanceM: 21_000,
        dureeS: 7000,
        deniveleM: null,
        notes: '',
        ressenti: '',
        rpe: 5,
      },
      'strava',
      options(),
    );
    await creerSortie(
      'ana',
      {
        date: ajouterJoursIso(JOUR, 2),
        type: 'facile',
        sport: 'course',
        terrain: 'route',
        titre: 'Course future fictive',
        distanceM: 12_000,
        dureeS: 3600,
        deniveleM: null,
        notes: '',
        ressenti: '',
        rpe: 4,
      },
      'saisie',
      options(),
    );

    const lu = await lireIntelligenceDe('ana', options());
    const lab = await lireMoteursDe('ana', options());
    expect(lu.hub).toMatchObject({
      seances: 2,
      seancesRetenues: 2,
      metres: 16_000,
      dureeS: 4_800,
      sources: { saisie: 1, fichier: 1, autre: 0 },
      stravaExclues: 1,
    });
    // Le Lab expose une projection plus courte du même hub : séances, doublons et sources.
    expect(lab.hub).toMatchObject({
      seances: 2,
      doublons: 0,
      sources: { saisie: 1, fichier: 1, autre: 0 },
    });
    expect(lu.signaux.map((s) => s.code)).toEqual(['historique-court']);
    expect(lu.signauxNonCalcules.map((s) => [s.code, s.motif.code])).toEqual([
      ['charge-hausse', 'charge-non-comparable'],
      ['rpe-eleve', 'efforts-non-notes'],
      ['fatigue-declaree', 'fatigue-non-declaree'],
      ['acwr-eleve', 'charge-quotidienne-incomplete'],
      ['monotonie-elevee', 'charge-quotidienne-incomplete'],
      ['allure-ralentie', 'allure-non-comparable'],
    ]);
    expect(lab.signaux.map((s) => s.code)).toEqual(lu.signaux.map((s) => s.code));
    expect(lu.score.valeur).toBeNull();
  });

  it('sans journal, l’adaptation et le niveau restent indisponibles ; un dénivelé noté baisse la confiance', async () => {
    const vide = await lireIntelligenceDe('ana', options());
    expect(vide.adaptation).toMatchObject({
      code: 'indisponible',
      appliquee: false,
      facteurs: ['derniere-course-inconnue'],
    });
    expect(vide.adaptation.base.joursSansSeance).toBeNull();
    expect(vide.athlete).toMatchObject({ seancesJournal: 0, niveau: 'indetermine' });
    expect(vide.athlete.facteurs).toContain('niveau-indetermine');

    await enregistrerCourseLab(
      'ana',
      { date: '2027-01-10', distanceM: 10_000, objectifS: null, resultatS: null },
      options(),
    );
    await creerSortie(
      'ana',
      {
        date: ajouterJoursIso(JOUR, -2),
        type: 'facile',
        sport: 'course',
        terrain: 'route',
        titre: 'Course dénivelée fictive',
        distanceM: 10_000,
        dureeS: 3000,
        deniveleM: 120,
        notes: '',
        ressenti: '',
        rpe: 4,
      },
      'saisie',
      options(),
    );
    const intel = await lireIntelligenceDe('ana', options());
    const lab = await lireMoteursDe('ana', options());
    expect(intel.athlete.niveau).toBe('indetermine');
    expect(intel.prediction).toMatchObject({
      estimeS: 3000,
      confiance: 'moyenne',
      nature: 'estimation',
    });
    expect(intel.prediction.facteurs).toContain('effort-avec-denivele');
    expect(lab.prediction.estimeS).toBe(intel.prediction.estimeS);
    expect(lab.prediction.confiance).toBe(intel.prediction.confiance);
    expect(lab.prediction.nature).toBe('estimation');
  });

  it('la récupération ignore un bilan sans accord ou daté plus tard ; sans dénivelé, l’estimation reste incertaine', async () => {
    await stockage.transaction(async (d) => {
      await d.bilansRecuperation.enregistrer({
        athleteId: 'ana',
        dateBilan: JOUR,
        fatigue: 3,
        sommeilMin: 450,
        qualiteSommeil: 3,
        note: null,
        saisiLe: options().maintenant.toISOString(),
      });
    });
    const sansAccord = await lireIntelligenceDe('ana', options());
    expect(sansAccord.recuperation).toMatchObject({
      valeur: null,
      dateBilan: null,
      facteurs: ['accord-recuperation-absent'],
      nature: 'estimation',
    });

    await accorderConsentement('ana', 'recuperation', 'fr', options());
    await enregistrerBilanDuJour('ana', { fatigue: 3, sommeilMin: 450, qualiteSommeil: 3, note: null }, options());
    await stockage.transaction(async (d) => {
      await d.bilansRecuperation.enregistrer({
        athleteId: 'ana',
        dateBilan: ajouterJoursIso(JOUR, 2),
        fatigue: 5,
        sommeilMin: 300,
        qualiteSommeil: 1,
        note: null,
        saisiLe: options().maintenant.toISOString(),
      });
    });
    const avec = await lireIntelligenceDe('ana', options());
    // 50 + 8 (fatigue 3) + 10 (450 min) = 68 ; le bilan futur n’entre pas.
    expect(avec.recuperation).toMatchObject({
      valeur: 68,
      dateBilan: JOUR,
      confiance: 'insuffisante',
      nature: 'estimation',
    });

    await enregistrerCourseLab(
      'ana',
      { date: '2027-01-10', distanceM: 10_000, objectifS: null, resultatS: null },
      options(),
    );
    await creerSortie(
      'ana',
      {
        date: ajouterJoursIso(JOUR, -2),
        type: 'facile',
        sport: 'course',
        terrain: 'route',
        titre: 'Course sans dénivelé fictive',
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
    const intel = await lireIntelligenceDe('ana', options());
    const lab = await lireMoteursDe('ana', options());
    expect(intel.prediction).toMatchObject({ estimeS: 3000, confiance: 'elevee', nature: 'estimation' });
    expect(intel.prediction.facteurs).not.toContain('effort-avec-denivele');
    expect(lab.prediction.estimeS).toBe(3000);
    expect(lab.prediction.confiance).toBe('elevee');
    expect(lab.prediction.nature).toBe('estimation');
  });
}
