import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { EnsembleAthletes, type LigneEnsemble } from '@/components/coaching/EnsembleAthletes';
import { FournisseurLangue } from '@/components/i18n/Langue';
import { ensembleDe } from '@/lib/domain/ensemble-coach';
import type { SeanceSuivie } from '@/lib/domain/fenetres';
import { suiteEnsembleCoach } from '../partages/ensemble-coach';
import { stockageJsonDeTest } from '../partages/stockages';

const LE = '2027-03-29';
/** Course de `km` kilomètres à 6 min/km, effort 5. */
const course = (date: string, km: number, change: Partial<SeanceSuivie> = {}): SeanceSuivie => ({
  ...{ id: `${date}-${km}`, date, distanceM: km * 1000, dureeS: km * 360, rpe: 5, sport: 'course', doublonDe: null },
  ...change,
});
const JOURNAL = [course('2027-03-28', 10), course('2027-03-23', 6), course('2027-03-22', 8), course('2027-03-10', 20)];

describe('vue d’ensemble d’un athlète', () => {
  it('compte deux fenêtres de sept jours qui se suivent, et date la dernière activité', () => {
    const { recente, precedente, derniere, incomplete } = ensembleDe(JOURNAL, LE, null);
    expect([recente.distanceM, recente.seances, recente.charge]).toEqual([16_000, 2, 480]);
    expect([precedente?.distanceM, precedente?.seances]).toEqual([8000, 1]);
    expect([derniere, incomplete]).toEqual(['2027-03-28', false]);
  });

  it.each([
    // Suivi commencé, sept derniers jours incomplets, sept jours d'avant lisibles.
    ['2027-03-15', false, true],
    ['2027-03-16', false, false],
    ['2027-03-22', false, false],
    ['2027-03-23', true, false],
    ['2027-03-29', true, false],
  ])('suivi commencé le %s : une fenêtre qu’il ne couvre pas en entier le dit', (depuis, incomplete, avant) => {
    const lu = ensembleDe(JOURNAL, LE, depuis);
    expect([lu.incomplete, lu.precedente !== null]).toEqual([incomplete, avant]);
  });

  it('un journal vide ne donne aucune date et aucune charge', () => {
    const { recente, precedente, derniere } = ensembleDe([], LE, null);
    expect([recente.seances, recente.distanceM, recente.charge, precedente?.seances]).toEqual([0, 0, null, 0]);
    expect(derniere).toBeNull();
  });
});

describe('tableau des athlètes', () => {
  const ligne = (pseudo: string, change: Partial<LigneEnsemble> = {}): LigneEnsemble => ({
    ...{ ...ensembleDe(JOURNAL, LE, null), affectationId: `suivi-${pseudo}`, pseudo, debut: '2027-01-04' },
    ...{ alertes: 0, course: null, ...change },
  });
  const rendre = (langue: 'fr' | 'en', lignes: LigneEnsemble[]) =>
    renderToStaticMarkup(
      createElement(
        FournisseurLangue,
        { langue, langues: ['fr', 'en'] },
        createElement(EnsembleAthletes, { langue, lignes }),
      ),
    )
      .replace(/<br\/?>/g, ' ')
      .replace(/<[^>]+>/g, '|')
      .replace(/[\u00a0\u202f]/g, ' ')
      .replace(/\|+/g, '|');

  const LIGNES = [
    ligne('zoe', { course: { date: '2027-05-02', distanceM: 21_097.5 } }),
    ligne('abel', ensembleDe([], LE, null)),
    ligne('yann', { alertes: 2, ...ensembleDe(JOURNAL, LE, '2027-03-27'), debut: '2027-03-27' }),
  ];

  it('montre d’abord les alertes à examiner, puis l’ordre alphabétique, sans classer personne', () => {
    const page = rendre('fr', LIGNES);
    expect(['yann', 'abel', 'zoe'].map((nom) => page.indexOf(`|${nom}|`))).toEqual(
      ['yann', 'abel', 'zoe'].map((nom) => page.indexOf(`|${nom}|`)).sort((a, b) => a - b),
    );
    expect(page).toContain('3 athlètes suivis, dont 2 avec une activité au journal ces sept derniers jours.');
    expect(page).toContain('Depuis le 27 mars 2027 seulement');
    expect(page).toContain('Avant votre suivi');
    expect(page).toContain('Aucune en 28 jours');
    expect(page).toContain('2 mai 2027');
  });

  it('se lit en anglais, au singulier comme au pluriel', () => {
    expect(rendre('en', LIGNES)).toContain(
      '3 athletes followed, 2 with an activity in the log over the last seven days.',
    );
    expect(rendre('en', LIGNES.slice(0, 1))).toContain('1 athlete followed, 1 with an activity');
    expect(rendre('en', LIGNES)).toContain('Since March 27, 2027 only');
  });
});

describe('JSON', () => suiteEnsembleCoach(stockageJsonDeTest));
