/**
 * L'estimation de course dit pourquoi sa confiance baisse. Règle écrite dans docs/science/formules-huit-moteurs.md :
 * « élevée » demande un effort de 90 jours au plus, d'au moins 3 km et sans dénivelé noté, une distance visée entre 0,7 et
 * 1,5 fois la sienne, et moins de dix jours sans course. Ces bornes sont un choix du projet, pas un résultat d'étude.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FichePrediction } from '@/components/performance/FichesMoteurs';
import { ajouterJoursIso } from '@/lib/domain/validation';
import { CATALOGUE_FACTEURS, type CodeFacteur } from '@/lib/intelligence/facteurs';
import { assemblerIntelligence } from '@/lib/intelligence/moteur';
import { predireCourseIntelligence } from '@/lib/intelligence/prediction-course';

const JOUR = '2026-12-26';

interface Cas {
  ageJours?: number;
  distanceM?: number;
  cibleM?: number;
  deniveleM?: number | null;
  joursSansSeance?: number | null;
}

/** 10 km en 45:00 il y a dix jours, 10 km visés, dernière course il y a trois jours : rien ne baisse la confiance. */
function estimer({ ageJours = 10, distanceM = 10_000, cibleM = 10_000, deniveleM = null, ...reste }: Cas) {
  return predireCourseIntelligence(
    // Même allure partout, 4:30 par km : seule la condition testée change.
    { date: ajouterJoursIso(JOUR, -ageJours), distanceM, dureeS: Math.round(distanceM * 0.27), deniveleM },
    cibleM,
    JOUR,
    { joursSansSeance: 'joursSansSeance' in reste ? reste.joursSansSeance : 3 },
  );
}
/** Raisons données en plus de la formule elle-même. */
const raisons = (cas: Cas) => estimer(cas).facteurs.filter((code) => code !== 'prediction-riegel');

describe('l’estimation de course dit pourquoi sa confiance baisse', () => {
  it.each<[string, Cas, string]>([
    ['effort de 91 jours', { ageJours: 91 }, 'effort-ancien'],
    ['cible à plus de 1,5 fois l’effort', { cibleM: 15_001 }, 'distance-eloignee'],
    ['cible à moins de 0,7 fois l’effort', { cibleM: 6999 }, 'distance-eloignee'],
    ['effort de 2 999 m', { distanceM: 2999, cibleM: 3000 }, 'effort-moins-de-3km'],
    ['effort avec un mètre de dénivelé', { deniveleM: 1 }, 'effort-avec-denivele'],
    ['dix jours sans course', { joursSansSeance: 10 }, 'reprise-confiance-baisse'],
    ['dernière course inconnue', { joursSansSeance: null }, 'interruption-inconnue'],
    ['nombre de jours impossible', { joursSansSeance: -1 }, 'interruption-inconnue'],
    ['nombre de jours à décimale', { joursSansSeance: 2.5 }, 'interruption-inconnue'],
  ])('%s : confiance moyenne, et cette seule raison', (_, cas, raison) => {
    expect(estimer(cas).confiance).toBe('moyenne');
    expect(raisons(cas)).toEqual([raison]);
  });

  it.each<[string, Cas]>([
    ['cas de départ', {}],
    ['effort de 90 jours', { ageJours: 90 }],
    ['cible à 1,5 fois l’effort', { cibleM: 15_000 }],
    ['cible à 0,7 fois l’effort', { cibleM: 7000 }],
    ['effort de 3 000 m', { distanceM: 3000, cibleM: 3000 }],
    ['dénivelé noté à zéro', { deniveleM: 0 }],
    ['neuf jours sans course', { joursSansSeance: 9 }],
    ['course le jour même', { joursSansSeance: 0 }],
  ])('%s : confiance élevée, aucune raison à donner', (_, cas) => {
    expect(estimer(cas).confiance).toBe('elevee');
    expect(raisons(cas)).toEqual([]);
  });

  it('donne toutes les raisons à la fois, toujours dans le même ordre', () => {
    const tout = { ageJours: 200, distanceM: 2000, cibleM: 10_000, deniveleM: 40, joursSansSeance: 30 };
    expect(raisons(tout)).toEqual([
      'effort-ancien',
      'distance-eloignee',
      'effort-moins-de-3km',
      'effort-avec-denivele',
      'reprise-confiance-baisse',
    ]);
  });

  it('jamais une confiance moyenne sans raison, ni une raison avec une confiance élevée', () => {
    let vus = 0;
    for (const ageJours of [0, 90, 91, 400])
      for (const distanceM of [1500, 2999, 3000, 10_000, 42_195])
        for (const cibleM of [1500, 3000, 10_000, 21_097, 42_195])
          for (const deniveleM of [null, 0, 250])
            for (const joursSansSeance of [null, 0, 9, 10, 60]) {
              const cas = { ageJours, distanceM, cibleM, deniveleM, joursSansSeance };
              // La règle, écrite ici une seconde fois, indépendamment du moteur.
              const elevee =
                ageJours <= 90 &&
                distanceM >= 3000 &&
                cibleM >= 0.7 * distanceM &&
                cibleM <= 1.5 * distanceM &&
                !deniveleM &&
                joursSansSeance !== null &&
                joursSansSeance < 10;
              expect(estimer(cas).confiance, JSON.stringify(cas)).toBe(elevee ? 'elevee' : 'moyenne');
              expect(raisons(cas).length === 0, JSON.stringify(cas)).toBe(elevee);
              vus += 1;
            }
    expect(vus).toBe(4 * 5 * 5 * 3 * 5);
  });

  it('chaque raison se lit dans les deux langues, et dit que la confiance baisse', () => {
    const codes = ['effort-ancien', 'distance-eloignee', 'effort-moins-de-3km', 'effort-avec-denivele'] as const;
    for (const code of [...codes, 'reprise-confiance-baisse', 'interruption-inconnue'] satisfies CodeFacteur[]) {
      expect(CATALOGUE_FACTEURS[code].fr, code).toMatch(/confiance.*baisse/);
      expect(CATALOGUE_FACTEURS[code].en, code).toMatch(/confidence drops/i);
    }
  });

  it('une estimation refusée garde sa seule raison de refus : il n’y a pas de confiance à baisser', () => {
    const refus = estimer({ distanceM: 1200, deniveleM: 40, ageJours: 200, joursSansSeance: null });
    expect(refus).toMatchObject({ estimeS: null, confiance: 'insuffisante', facteurs: ['effort-trop-court'] });
  });
});

describe('ce que la personne lit', () => {
  const lire = (deniveleM: number | null, joursDerniere: number) =>
    assemblerIntelligence({
      aujourdhui: JOUR,
      sorties: [
        {
          date: ajouterJoursIso(JOUR, -joursDerniere),
          distanceM: 10_000,
          dureeS: 2700,
          rpe: 7,
          doublonDe: null,
          sport: 'course',
          origine: 'saisie',
          deniveleM,
        },
      ],
      accordRecuperation: false,
      bilans: [],
      distanceCibleM: 21_097,
      discipline: null,
      objectif: null,
      versionProfil: null,
      tests: [],
      seancesManquees: null,
    });
  const fiche = (lu: ReturnType<typeof lire>, langue: 'fr' | 'en') =>
    renderToStaticMarkup(createElement(FichePrediction, { lu, langue })).replace(/\s/g, ' ');

  it('la fiche écrit les raisons à côté de la confiance, dans les deux langues', () => {
    const lu = lire(180, 12);
    expect(lu.prediction.confiance).toBe('moyenne');
    const [fr, en] = [fiche(lu, 'fr'), fiche(lu, 'en')];
    for (const code of [
      'distance-eloignee',
      'effort-avec-denivele',
      'reprise-confiance-baisse',
    ] satisfies CodeFacteur[]) {
      expect(fr).toContain(CATALOGUE_FACTEURS[code].fr);
      expect(en).toContain(CATALOGUE_FACTEURS[code].en);
    }
  });
});
