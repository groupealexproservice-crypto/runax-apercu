import { describe, expect, it } from 'vitest';
import { genererPlan, type ParametresPlan } from '@/lib/domain/plan';
import { calendrierDuPlan, lundiDeLaSemaine } from '@/lib/domain/calendrier-plan';

const PARAMETRES: ParametresPlan = {
  discipline: 'route',
  objectif: '10km',
  niveau: 'intermediaire',
  semaines: 4,
  joursDisponibles: [1, 3, 5, 6],
  sortieLongueJour: 6,
  dureeDepartMin: 60,
};

describe('Lundi de la semaine', () => {
  it('renvoie le lundi de la semaine, quel que soit le jour choisi', () => {
    // 5 octobre 2026 : un lundi. Mercredi 7, dimanche 11 et lundi 12 (semaine suivante) sont vérifiés.
    expect(lundiDeLaSemaine('2026-10-05')).toBe('2026-10-05');
    expect(lundiDeLaSemaine('2026-10-07')).toBe('2026-10-05');
    expect(lundiDeLaSemaine('2026-10-11')).toBe('2026-10-05');
    expect(lundiDeLaSemaine('2026-10-12')).toBe('2026-10-12');
  });

  it('refuse les dates qui ne sont pas réelles ou pas au format AAAA-MM-JJ', () => {
    expect(lundiDeLaSemaine('2026-02-30')).toBeNull();
    expect(lundiDeLaSemaine('2026-10-5')).toBeNull();
    expect(lundiDeLaSemaine('demain')).toBeNull();
    expect(lundiDeLaSemaine('')).toBeNull();
  });
});

describe('Calendrier du plan', () => {
  it('place les séances à leur jour, semaine après semaine, y compris au changement de mois', () => {
    const plan = genererPlan({ ...PARAMETRES, joursDisponibles: [0, 2, 5], sortieLongueJour: 5 });
    const semaines = calendrierDuPlan(plan, '2026-10-26');

    expect(semaines.map((s) => [s.debut, s.fin])).toEqual([
      ['2026-10-26', '2026-11-01'],
      ['2026-11-02', '2026-11-08'],
      ['2026-11-09', '2026-11-15'],
      ['2026-11-16', '2026-11-22'],
    ]);
    expect(semaines[0]?.seances.map((s) => [s.date, s.nomJour])).toEqual([
      ['2026-10-26', 'Lundi'],
      ['2026-10-28', 'Mercredi'],
      ['2026-10-31', 'Samedi'],
    ]);
    expect(semaines[1]?.seances.map((s) => [s.date, s.nomJour])).toEqual([
      ['2026-11-02', 'Lundi'],
      ['2026-11-04', 'Mercredi'],
      ['2026-11-07', 'Samedi'],
    ]);
  });

  it('garde le 29 février d’une année bissextile à sa place', () => {
    // 2028 est bissextile : le 29 février est un mardi, dans la semaine qui commence le lundi 28 février.
    const lundi = lundiDeLaSemaine('2028-02-29');
    expect(lundi).toBe('2028-02-28');
    const semaines = calendrierDuPlan(genererPlan(PARAMETRES), lundi ?? '');
    expect(semaines[0]?.fin).toBe('2028-03-05');
    expect(semaines[1]?.debut).toBe('2028-03-06');
    expect(semaines[0]?.seances.find((s) => s.jour === 1)).toMatchObject({ date: '2028-02-29', nomJour: 'Mardi' });
    expect(semaines[0]?.seances.find((s) => s.jour === 6)).toMatchObject({ date: '2028-03-05', nomJour: 'Dimanche' });
  });

  it('donne à chaque séance le bon jour de la semaine et une date dans sa semaine', () => {
    const plan = genererPlan({ ...PARAMETRES, semaines: 8, joursDisponibles: [0, 1, 2, 3, 4, 5] });
    const semaines = calendrierDuPlan(plan, '2028-02-28');
    let total = 0;
    for (const semaine of semaines) {
      for (const seance of semaine.seances) {
        total++;
        // Dans JavaScript, dimanche vaut 0 et lundi 1 : on convertit le jour de l’application (lundi = 0).
        expect(new Date(`${seance.date}T00:00:00Z`).getUTCDay()).toBe((seance.jour + 1) % 7);
        expect(seance.date >= semaine.debut && seance.date <= semaine.fin).toBe(true);
      }
    }
    const attendu = plan.semaines.reduce((somme, s) => somme + s.seances.length, 0);
    expect(total).toBe(attendu);
  });

  it('refuse une date qui n’est pas un lundi ou pas une date réelle', () => {
    const plan = genererPlan(PARAMETRES);
    expect(() => calendrierDuPlan(plan, '2026-10-07')).toThrow(RangeError);
    expect(() => calendrierDuPlan(plan, '2026-02-30')).toThrow(RangeError);
  });
});
