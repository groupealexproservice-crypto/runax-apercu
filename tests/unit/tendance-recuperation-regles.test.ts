import { describe, expect, it } from 'vitest';
import { formaterDureeSommeil, libelleSommeil, type BilanRecuperation } from '@/lib/domain/recuperation';
import { lirePeriode, REPONSES_POUR_MOYENNE, tendanceRecuperation } from '@/lib/domain/tendance-recuperation';
import { ajouterJoursIso } from '@/lib/domain/validation';

/** Bilans dans le temps : rien d'ajouté, rien de comblé. Le 3 mars 2027 est à trois jours du début du mois. */
const AUJOURDHUI = '2027-03-03';
const bilan = (recul: number, champs: Partial<BilanRecuperation> = {}): BilanRecuperation => ({
  ...{ date: ajouterJoursIso(AUJOURDHUI, -recul), fatigue: null, sommeilMin: null, qualiteSommeil: null, note: null },
  ...champs,
});

describe('bilans de récupération dans le temps', () => {
  it('chaque jour de la période est là, du plus récent au plus ancien, et un jour sans bilan reste vide', () => {
    const { jours, remplis } = tendanceRecuperation(
      [bilan(6, { fatigue: 2 }), bilan(0, { fatigue: 4 })],
      AUJOURDHUI,
      7,
    );
    expect(jours.map(({ date }) => date)).toEqual([
      ...['2027-03-03', '2027-03-02', '2027-03-01', '2027-02-28', '2027-02-27', '2027-02-26', '2027-02-25'],
    ]);
    expect(jours.map((jour) => jour.bilan?.fatigue ?? null)).toEqual([4, null, null, null, null, null, 2]);
    expect(remplis).toBe(2);
  });

  it('un bilan d’avant la période, ou daté d’après aujourd’hui, n’y entre pas', () => {
    const bilans = [bilan(7, { fatigue: 5 }), bilan(-1, { fatigue: 5 }), bilan(28, { fatigue: 5 })];
    expect(tendanceRecuperation(bilans, AUJOURDHUI, 7).remplis).toBe(0);
    const mois = tendanceRecuperation(bilans, AUJOURDHUI, 28);
    expect(mois.jours).toHaveLength(28);
    expect(mois.remplis).toBe(1);
  });

  it('sous trois réponses, pas de moyenne ; au-delà, elle ne divise que par les réponses', () => {
    const lire = (...fatigues: (number | null)[]) =>
      tendanceRecuperation(
        fatigues.map((fatigue, recul) => bilan(recul, { fatigue })),
        AUJOURDHUI,
        7,
      ).semaines[0]?.moyennes.fatigue;
    expect(lire()).toEqual({ reponses: 0, valeur: null });
    expect(lire(5, 5)).toEqual({ reponses: 2, valeur: null });
    expect(lire(5, null, 5, null, null)).toEqual({ reponses: 2, valeur: null });
    expect(lire(5, null, 3, null, 4)).toEqual({ reponses: 3, valeur: 4 });
  });

  it('chaque question a son propre compte : les réponses de l’une ne servent pas à l’autre', () => {
    const bilans = [bilan(0, { fatigue: 1 }), bilan(1, { fatigue: 2, sommeilMin: 480 }), bilan(2, { fatigue: 3 })];
    expect(tendanceRecuperation(bilans, AUJOURDHUI, 7).semaines[0]?.moyennes).toEqual({
      fatigue: { reponses: 3, valeur: 2 },
      sommeilMin: { reponses: 1, valeur: null },
      qualiteSommeil: { reponses: 0, valeur: null },
    });
  });

  it('28 jours font quatre tranches de sept, sans jour perdu ni compté deux fois', () => {
    const bilans = Array.from({ length: 28 }, (_, recul) => bilan(recul, { fatigue: Math.floor(recul / 7) + 1 }));
    const { semaines } = tendanceRecuperation(bilans, AUJOURDHUI, 28);
    expect(semaines.map(({ debut, fin }) => [debut, fin])).toEqual([
      ['2027-02-25', '2027-03-03'],
      ['2027-02-18', '2027-02-24'],
      ['2027-02-11', '2027-02-17'],
      ['2027-02-04', '2027-02-10'],
    ]);
    expect(semaines.map(({ moyennes }) => moyennes.fatigue)).toEqual(
      [1, 2, 3, 4].map((valeur) => ({ reponses: 7, valeur })),
    );
  });

  it('la moyenne du sommeil est celle du résumé de Mon espace, et demande autant de nuits', () => {
    const nuits = [430, 401, 455, 512];
    for (let n = 0; n <= nuits.length; n += 1) {
      const bilans = nuits.slice(0, n).map((sommeilMin, recul) => bilan(recul * 2, { sommeilMin }));
      const { valeur } = tendanceRecuperation(bilans, AUJOURDHUI, 7).semaines[0]!.moyennes.sommeilMin;
      expect(valeur === null, `${n} nuits`).toBe(n < REPONSES_POUR_MOYENNE);
      const resume = libelleSommeil(bilans, AUJOURDHUI);
      if (valeur === null) expect(resume).not.toMatch(/moyenne/i);
      else expect(resume).toContain(formaterDureeSommeil(Math.round(valeur)));
    }
  });

  it('l’adresse choisit 28 jours ; toute autre valeur ouvre 7 jours', () => {
    expect(lirePeriode('28')).toBe(28);
    for (const brut of [undefined, '7', '', '0', '-28', '28.0', ' 28', '365', '28jours', ['28', '7'], ['28']]) {
      expect(lirePeriode(brut), String(brut)).toBe(7);
    }
  });
});
