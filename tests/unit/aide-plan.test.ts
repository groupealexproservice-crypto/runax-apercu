import { describe, expect, it } from 'vitest';
import { journalPourPlan, parametresDepuisJournal } from '@/lib/domain/aide-plan';
import type { SeanceSuivie } from '@/lib/domain/fenetres';
import type { ParametresPlan } from '@/lib/domain/plan';

const DEFAUT: ParametresPlan = {
  discipline: 'route',
  objectif: '10km',
  niveau: 'intermediaire',
  semaines: 8,
  joursDisponibles: [1, 3, 5, 6],
  sortieLongueJour: 6,
  dureeDepartMin: 60,
};

function seance(partiel: Partial<SeanceSuivie> & Pick<SeanceSuivie, 'date'>): SeanceSuivie {
  return { sport: 'course', distanceM: 5000, dureeS: 1800, rpe: 5, doublonDe: null, ...partiel };
}

describe('aide au plan depuis le journal', () => {
  it('prend les minutes réelles des 7 derniers jours, sans compter un doublon', () => {
    const journal = journalPourPlan(
      [
        seance({ date: '2026-12-26', dureeS: 3600, distanceM: 10000 }),
        seance({ date: '2026-12-26', dureeS: 3600, distanceM: 10000, doublonDe: 'x' }),
        seance({ date: '2026-12-18', dureeS: 2400, distanceM: 8000 }),
      ],
      '2026-12-26',
    );
    expect(journal).toEqual({ minutes: 60, metres: 10000, courses: 1 });
  });

  it('préfère le journal au volume déclaré, et borne la durée du générateur', () => {
    const depuisJournal = parametresDepuisJournal(
      DEFAUT,
      { minutes: 140, metres: 20000, courses: 3 },
      { discipline: 'piste', niveau: 'competition', volumeHebdoMin: 90 },
    );
    expect(depuisJournal).toMatchObject({
      discipline: 'piste',
      objectif: '800m',
      niveau: 'avance',
      dureeDepartMin: 140,
    });
    const tropCourt = parametresDepuisJournal(DEFAUT, { minutes: 20, metres: 3000, courses: 1 }, null);
    expect(tropCourt.dureeDepartMin).toBe(60);
    const vide = parametresDepuisJournal(DEFAUT, { minutes: 0, metres: 0, courses: 0 }, null);
    expect(vide).toEqual(DEFAUT);
  });

  it('laisse la route quand le profil est en cross, faute de discipline correspondante', () => {
    const parametres = parametresDepuisJournal(
      DEFAUT,
      { minutes: 0, metres: 0, courses: 0 },
      { discipline: 'cross', niveau: 'debut', volumeHebdoMin: 80 },
    );
    expect(parametres.discipline).toBe('route');
    expect(parametres.niveau).toBe('debutant');
    expect(parametres.dureeDepartMin).toBe(80);
  });
});
