/**
 * SCI-03, critère SCI-V02 (score borné, monotone sur une composante isolée, absences explicites) et accord entre le texte
 * d’une règle et son seuil. Fonctions pures : le calcul est le même quel que soit le stockage. Écarts calculés à la main
 * depuis la pondération écrite dans docs/science/formules-huit-moteurs.md.
 */
import { describe, expect, it } from 'vitest';
import { ajouterJoursIso } from '@/lib/domain/validation';
import { textesPerformance } from '@/lib/i18n/textes/performance';
import { proposerAdaptation } from '@/lib/intelligence/adaptatif';
import { dansFenetre, joursAvant } from '@/lib/intelligence/dates';
import { CATALOGUE_FACTEURS } from '@/lib/intelligence/facteurs';
import { scorePerformance, type SeanceScore } from '@/lib/intelligence/performance-score';
import { indiceRecuperation } from '@/lib/intelligence/recovery-index';
import { assemblerIntelligence } from '@/lib/intelligence/moteur';
import { VERSIONS_MOTEURS } from '@/lib/intelligence/version';
import { allureRalentie } from '@/lib/performance-lab/signaux';

const JOUR = '2026-12-26';
const course = (jours: number, distanceM: number, rpe: number | null = 4, dureeS = 2400): SeanceScore => ({
  date: ajouterJoursIso(JOUR, -jours),
  distanceM,
  dureeS,
  rpe,
  doublonDe: null,
  sport: 'course',
  origine: 'saisie',
});
/** Deux courses de 8 km par quinzaine : 0,25 × 4/12 + 0,20 × 0,5 + 0,20 + 0,15 × 0,4 + 0,10 + 0,10 = 0,643. */
const SOCLE = [course(2, 8000), course(9, 8000), course(16, 8000), course(23, 8000)];
const valeur = (seances: readonly SeanceScore[]) => scorePerformance(seances, JOUR).valeur;

describe('SCI-V02 : une seule composante change à la fois', () => {
  it('socle : 64 points', () => expect(valeur(SOCLE)).toBe(64));

  it('demande trois courses, dont une dans chaque quinzaine : ce que la fiche écrit sans données suffisantes', () => {
    expect(valeur([course(2, 8000), course(16, 8000)])).toBeNull();
    expect(valeur([course(2, 8000), course(4, 8000), course(9, 8000)])).toBeNull();
    expect(valeur([course(16, 8000), course(20, 8000), course(23, 8000)])).toBeNull();
    expect(valeur([course(2, 8000), course(9, 8000, null), course(16, 8000)])).toBeNull();
    expect(valeur([course(2, 8000), course(9, 8000), course(16, 8000)])).not.toBeNull();
  });

  it('régularité : ne baisse jamais avec le nombre de séances, plafonne à douze', () => {
    // n séances par quinzaine, toutes identiques : seule la régularité bouge ; le reste vaut 56 points.
    const valeurs = [2, 3, 4, 5, 6, 7].map((n) =>
      valeur(Array.from({ length: n }, (_, i) => [course(i, 8000), course(14 + i, 8000)]).flat()),
    );
    // 56 + 25 × min(1, 2n / 12) : 64,3 ; 68,5 ; 72,7 ; 76,8 ; 81 ; 81.
    expect(valeurs).toEqual([64, 69, 73, 77, 81, 81]);
  });

  it('progression : suit le volume récent, bornée entre 0 et 1', () => {
    const avec = (metres: number) => valeur([course(2, metres), course(9, metres), course(16, 8000), course(23, 8000)]);
    // 0,5 + (récent − avant) / (2 × avant) : 4 km → 0,25 ; 8 km → 0,5 ; 12 km → 0,75 ; 14 km → 0,875.
    expect([4000, 8000, 12_000, 14_000].map(avec)).toEqual([59, 64, 69, 72]);
    // Dix fois le volume d’avant : la progression s’arrête à 1. La sortie dépasse aussi 15 km : + 9 points.
    expect(avec(80_000)).toBe(83);
  });

  it('performance : le seuil est à 3 000 m, et vaut 14 points', () => {
    const avec = (metres: number) =>
      scorePerformance(
        [2, 9, 16, 23].map((j) => course(j, metres)),
        JOUR,
      );
    expect(avec(3000).valeur).toBe(64);
    // 64,3 − 0,20 × 0,7 × 100 = 50,3.
    expect(avec(2999).valeur).toBe(50);
  });

  it('endurance : le seuil est à 15 000 m, et vaut 9 points', () => {
    const avec = (metres: number) => valeur([2, 9, 16, 23].map((j) => course(j, metres)));
    expect([14_999, 15_000].map(avec)).toEqual([64, 73]);
  });

  it('tolérance : tient jusqu’à une hausse de 30 % comprise, puis retire 7 points', () => {
    // Charge d’avant : 2 × 200. Récente : 2 × 260 (exactement 30 %), puis 2 × 265.
    const avec = (dureeS: number) =>
      valeur([course(2, 8000, 5, dureeS), course(9, 8000, 5, dureeS), course(16, 8000, 5), course(23, 8000, 5)]);
    expect([2400, 3120, 3180].map(avec)).toEqual([64, 64, 57]);
  });

  it('une composante absente rend le score absent, et la raison est donnée', () => {
    const sansEffort = scorePerformance([course(2, 8000, null), ...SOCLE.slice(1)], JOUR);
    expect(sansEffort).toMatchObject({ valeur: null, etat: 'indisponible', confiance: 'insuffisante' });
    expect(sansEffort.composantes).toMatchObject({ qualite: null, tolerance: null });
    expect(sansEffort.facteurs).toContain('donnees-score-partielles');
    const sansVolumeAvant = scorePerformance([course(1, 8000), course(2, 8000), course(3, 8000)], JOUR);
    expect(sansVolumeAvant).toMatchObject({ valeur: null, composantes: { progression: null, tolerance: null } });
  });

  it('chaque composante qui baisse le score a son explication, une seule fois', () => {
    const court = scorePerformance(
      [2, 9, 16, 23].map((j) => course(j, 2999)),
      JOUR,
    );
    expect(court.composantes).toMatchObject({ performance: 0.3, endurance: 0.4 });
    expect(court.facteurs).toEqual([
      'regularite-partielle',
      'progression-volume',
      'effort-3km-absent',
      'endurance-absente',
      'qualite-rpe',
      'tolerance-stable',
      'niveau-debutant',
    ]);
    const incomplet = scorePerformance([course(2, 8000, null), ...SOCLE.slice(1)], JOUR);
    expect(new Set(incomplet.facteurs).size).toBe(incomplet.facteurs.length);
  });
});

describe('SCI-V08 : fenêtres civiles', () => {
  it.each(['2026-03-08', '2026-03-11', '2026-11-01', '2026-11-04', '2028-03-01', '2027-01-03'])(
    'sept jours exactement jusqu’au %s, malgré le changement d’heure, l’année ou le 29 février',
    (jour) => {
      const jours = Array.from({ length: 12 }, (_, i) => ajouterJoursIso(jour, 2 - i));
      const dedans = jours.filter((date) => dansFenetre(date, joursAvant(jour, 7), jour));
      expect(dedans).toEqual(Array.from({ length: 7 }, (_, i) => ajouterJoursIso(jour, -i)));
    },
  );
});

describe('le texte d’une règle dit le seuil que le calcul applique', () => {
  it('reprise : dix jours comptent déjà', () => {
    const a = (joursSansSeance: number) =>
      proposerAdaptation({
        seancesManquees: 0,
        chargeRecente: 100,
        chargePrecedente: 100,
        fatigueDeclaree: null,
        joursSansSeance,
      });
    expect(a(9).code).toBe('aucune');
    expect(a(10).code).toBe('reprendre');
    for (const [fr, en] of [
      [a(10).texte, a(10).texteEn],
      [CATALOGUE_FACTEURS['reprise-apres-interruption'].fr, CATALOGUE_FACTEURS['reprise-apres-interruption'].en],
    ] as const) {
      expect(fr).toMatch(/^Dix jours ou plus sans séance/);
      expect(en).toMatch(/^Ten days or more without a (?:logged )?session/);
    }
  });

  it('sommeil : trente minutes sous la moyenne ne suffisent pas, trente et une oui', () => {
    const lire = (sommeilMin: number) =>
      indiceRecuperation({
        accord: true,
        aujourdhui: JOUR,
        bilans: [
          { date: ajouterJoursIso(JOUR, -1), fatigue: 3, sommeilMin: 440, qualiteSommeil: 3 },
          { date: JOUR, fatigue: 3, sommeilMin, qualiteSommeil: 3 },
        ],
        chargeRecente: null,
        chargePrecedente: null,
      });
    // 50 + 8 (fatigue dans la référence), puis rien à 410 minutes, et − 12 à 409.
    expect(lire(410)).toMatchObject({ valeur: 58, facteurs: ['fatigue-dans-la-reference'] });
    expect(lire(409)).toMatchObject({
      valeur: 46,
      facteurs: ['fatigue-dans-la-reference', 'sommeil-sous-la-reference'],
    });
    expect(CATALOGUE_FACTEURS['sommeil-sous-la-reference'].fr).toContain('plus de 30 minutes');
    expect(CATALOGUE_FACTEURS['sommeil-sous-la-reference'].en).toContain('more than 30 minutes');
  });

  it('allure : 8 % de plus ne suffisent pas, au-delà oui, et chaque page dit le même seuil', () => {
    const lire = (dureeS: number) =>
      allureRalentie(
        [
          { date: ajouterJoursIso(JOUR, -1), distanceM: 5000, dureeS },
          { date: ajouterJoursIso(JOUR, -2), distanceM: 5000, dureeS },
          { date: ajouterJoursIso(JOUR, -9), distanceM: 5000, dureeS: 1500 },
          { date: ajouterJoursIso(JOUR, -10), distanceM: 5000, dureeS: 1500 },
        ],
        JOUR,
      );
    // 1 500 × 1,08 = 1 620 secondes.
    expect([1620, 1621].map(lire)).toEqual([false, true]);
    expect(CATALOGUE_FACTEURS['allure-ralentie'].fr).toContain('de plus de 8 %');
    expect(CATALOGUE_FACTEURS['allure-ralentie'].en).toContain('more than 8%');
    // Les textes affichés portent des espaces insécables.
    expect(textesPerformance.fr.labSignal['allure-ralentie'].replace(/\s/g, ' ')).toContain('de plus de 8 %');
    expect(textesPerformance.en.labSignal['allure-ralentie']).toContain('more than 8%');
  });
});

describe('versions', () => {
  it('chaque lecture porte la version publiée de son moteur', () => {
    const lu = assemblerIntelligence({
      sorties: [],
      distanceCibleM: null,
      aujourdhui: JOUR,
      bilans: [],
      accordRecuperation: false,
      discipline: null,
      objectif: null,
      versionProfil: null,
      tests: [],
      seancesManquees: null,
    });
    expect(lu.versions).toEqual(VERSIONS_MOTEURS);
    expect({
      performance: lu.score.version,
      recuperation: lu.recuperation.version,
      adaptatif: lu.adaptation.version,
      athlete: lu.athlete.version,
      course: lu.prediction.version,
      hub: lu.hub.version,
    }).toEqual({
      performance: VERSIONS_MOTEURS.performance,
      recuperation: VERSIONS_MOTEURS.recuperation,
      adaptatif: VERSIONS_MOTEURS.adaptatif,
      athlete: VERSIONS_MOTEURS.athlete,
      course: VERSIONS_MOTEURS.course,
      hub: VERSIONS_MOTEURS.hub,
    });
  });
});
