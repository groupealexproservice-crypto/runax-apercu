import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LecturesLab } from '@/components/performance/LecturesLab';
import { selectionEffortPrediction, type TestCourse } from '@/lib/intelligence/prediction-course';
import { assemblerMoteurs } from '@/lib/performance-lab/moteurs';

const JOUR = '2026-12-26';
const COURT: TestCourse = {
  date: '2026-12-16',
  protocole: 'autre',
  distanceM: 800,
  dureeS: 180,
  valideHumain: true,
};
const LONG: TestCourse = {
  date: '2026-12-16',
  protocole: '10km',
  distanceM: 10_000,
  dureeS: 2400,
  valideHumain: true,
};
const COURTS = [COURT, { ...COURT, dureeS: 200 }];
const LONGS = [LONG, { ...LONG, dureeS: 2700 }];

/** Les entrées suivent la même sélection et le même assemblage que lireMoteursDans, sans stockage réel. */
function monter(tests: TestCourse[]) {
  const { choix, conflit } = selectionEffortPrediction([], tests, JOUR);
  return assemblerMoteurs({
    aujourdhui: JOUR,
    effort: choix?.effort ?? null,
    sourcePrediction: choix?.source,
    conflitTest: conflit,
    distanceCibleM: 10_000,
    chargeRecente: null,
    chargePrecedente: null,
    seancesRpeEleve: 0,
    fatigueDeclaree: null,
    joursJournal: null,
    discipline: null,
    objectif: null,
    versionProfil: null,
    sorties: [],
    tests,
  });
}

const LANGUES = ['fr', 'en'] as const;
const nombreMotifs = (html: string) => (html.match(/data-testid="tests-contradictoires"/g) ?? []).length;

describe('Affichage Lab des conflits de tests', () => {
  it.each(LANGUES)('affiche le conflit propre à Digital Athlete même sans prédiction (%s)', (langue) => {
    const moteurs = monter(COURTS);
    expect(moteurs.prediction.estimeS).toBeNull();
    expect(moteurs.prediction.conflitTest).toBeUndefined();
    expect(moteurs.athlete.dernierTestValide).toBeNull();
    expect(moteurs.athlete.conflitTest).toEqual({ date: COURT.date, protocole: COURT.protocole });

    const html = renderToStaticMarkup(createElement(LecturesLab, { moteurs, langue }));
    expect(nombreMotifs(html)).toBe(1);
    expect(html).toMatch(
      langue === 'fr'
        ? /Tests validés contradictoires.*Autre protocole, 16 décembre 2026/
        : /Conflicting validated tests.*Other protocol, December 16, 2026/,
    );
  });

  it.each(LANGUES)('affiche une seule fois le groupe commun aux deux moteurs (%s)', (langue) => {
    const moteurs = monter(LONGS);
    expect(moteurs.prediction.estimeS).toBeNull();
    expect(moteurs.prediction.conflitTest).toEqual({ date: LONG.date, protocole: LONG.protocole });
    expect(moteurs.athlete.conflitTest).toEqual(moteurs.prediction.conflitTest);

    const html = renderToStaticMarkup(createElement(LecturesLab, { moteurs, langue }));
    expect(nombreMotifs(html)).toBe(1);
    expect(html).toMatch(/10\s*km/i);
  });

  it.each(LANGUES)('affiche les deux groupes distincts quand les sélections diffèrent (%s)', (langue) => {
    const moteurs = monter([...COURTS.map((test) => ({ ...test, date: '2026-12-17' })), ...LONGS]);
    expect(moteurs.prediction.estimeS).toBeNull();
    expect(moteurs.prediction.conflitTest).toEqual({ date: LONG.date, protocole: LONG.protocole });
    expect(moteurs.athlete.conflitTest).toEqual({ date: '2026-12-17', protocole: COURT.protocole });

    const html = renderToStaticMarkup(createElement(LecturesLab, { moteurs, langue }));
    expect(nombreMotifs(html)).toBe(2);
    expect(html).toMatch(/10\s*km/i);
    expect(html).toContain(langue === 'fr' ? 'Autre protocole, 17 décembre 2026' : 'Other protocol, December 17, 2026');
  });
});
