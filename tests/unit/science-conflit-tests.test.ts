import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RaisonsConfiance } from '@/components/performance/RaisonsConfiance';
import {
  predireCourseIntelligence,
  raisonsConfiance,
  selectionEffortPrediction,
  type TestCourse,
} from '@/lib/intelligence/prediction-course';
import { VERSIONS_MOTEURS } from '@/lib/intelligence/version';

const JOUR = '2026-12-26';
const TEST: TestCourse = { date: '2026-12-16', protocole: '10km', valideHumain: true, distanceM: 10_000, dureeS: 2700 };
const ANCIEN = { ...TEST, date: '2026-12-15' };
const CONTRADICTOIRE = { ...TEST, dureeS: 2400 };
const EFFORT = { distanceM: 10_000, dureeS: 3000, date: JOUR, origine: 'saisie' };

describe('SCI-ORDRE : restitution d’un groupe de tests contradictoire', () => {
  it('laisse vide sans substituer une référence plus ancienne ; annonce le groupe dans les deux langues', () => {
    const tests = [ANCIEN, TEST, CONTRADICTOIRE];
    const selection = selectionEffortPrediction([], tests, JOUR);
    expect(selectionEffortPrediction([], [...tests].reverse(), JOUR)).toEqual(selection);
    expect(selection).toEqual({ choix: null, conflit: { date: TEST.date, protocole: TEST.protocole } });
    const prediction = predireCourseIntelligence(null, 10_000, JOUR, { conflitTest: selection.conflit });
    expect(prediction).toMatchObject({
      version: 6,
      estimeS: null,
      source: null,
      effort: null,
      confiance: 'insuffisante',
      conflitTest: selection.conflit,
    });
    expect(VERSIONS_MOTEURS.course).toBe(6);
    expect(VERSIONS_MOTEURS.athlete).toBe(6);
    expect(raisonsConfiance(prediction)).toEqual([]);
    const fr = renderToStaticMarkup(createElement(RaisonsConfiance, { prediction, langue: 'fr' }));
    const en = renderToStaticMarkup(createElement(RaisonsConfiance, { prediction, langue: 'en' }));
    expect(fr).toContain('Tests validés contradictoires');
    expect(fr).toMatch(/16 décembre 2026/);
    expect(en).toContain('Conflicting validated tests');
    expect(en).toMatch(/December 16, 2026/);
    expect(fr).toMatch(/10\s*km/i);
    expect(en).toMatch(/10\s*km/i);
  });

  it('annonce le conflit avec un effort de journal admissible sans baisser artificiellement sa confiance', () => {
    const { choix, conflit } = selectionEffortPrediction([EFFORT], [TEST, CONTRADICTOIRE], JOUR);
    expect(choix?.source).toBe('effort-journal');
    const prediction = predireCourseIntelligence(choix?.effort ?? null, 10_000, JOUR, {
      source: choix?.source,
      conflitTest: conflit,
      joursSansSeance: 0,
    });
    expect(prediction).toMatchObject({ estimeS: 3000, confiance: 'elevee', source: 'effort-journal' });
    expect(raisonsConfiance(prediction)).toEqual([]);
    expect(prediction.explications).toEqual(
      expect.arrayContaining([expect.objectContaining({ code: 'tests-contradictoires' })]),
    );
    expect(renderToStaticMarkup(createElement(RaisonsConfiance, { prediction, langue: 'en' }))).toContain(
      'Conflicting validated tests',
    );
  });

  it('ne signale pas de contradiction si deux mesures admissibles sont identiques', () => {
    const { choix, conflit } = selectionEffortPrediction([], [TEST, { ...TEST }], JOUR);
    expect(choix?.source).toBe('test-valide');
    expect(conflit).toBeNull();
    const prediction = predireCourseIntelligence(choix?.effort ?? null, 10_000, JOUR, {
      source: choix?.source,
      joursSansSeance: 0,
    });
    expect(prediction.facteurs).not.toContain('tests-contradictoires');
    expect(renderToStaticMarkup(createElement(RaisonsConfiance, { prediction, langue: 'fr' }))).toBe('');
  });
});
