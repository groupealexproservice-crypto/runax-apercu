import { describe, expect, it } from 'vitest';
import { tableauAthlete, type PlanTableau, type SortieTableau } from '@/lib/domain/tableau-athlete';

const AUJOURDHUI = '2026-12-26';

function sortie(partiel: Partial<SortieTableau> & Pick<SortieTableau, 'id' | 'date'>): SortieTableau {
  return {
    titre: partiel.titre ?? partiel.id,
    sport: 'course',
    distanceM: 5000,
    dureeS: 1500,
    rpe: 5,
    doublonDe: null,
    allure: '5:00 /km',
    ...partiel,
  };
}

describe('tableau de bord athlète', () => {
  it('compte le mois civil, ignore le mois précédent et ne double pas une sortie répétée', () => {
    const tableau = tableauAthlete({
      aujourdhui: AUJOURDHUI,
      profil: {
        discipline: 'route',
        objectif: '10 km',
        niveau: 'regulier',
        volumeHebdoMin: 180,
        disponibilites: 'Mardi et jeudi soir',
        historique: 'Deux saisons de route',
      },
      course: { date: '2027-04-12', distanceM: 10000, objectifS: 2400 },
      plans: [],
      sorties: [
        sortie({ id: 'novembre', date: '2026-11-30', distanceM: 8000, dureeS: 2400 }),
        sortie({ id: 'decembre', date: '2026-12-02', distanceM: 10000, dureeS: 3000, titre: 'Dix' }),
        sortie({
          id: 'repetee',
          date: '2026-12-02',
          distanceM: 10000,
          dureeS: 3000,
          doublonDe: 'decembre',
        }),
        sortie({ id: 'veille', date: '2026-12-25', distanceM: 5000, dureeS: 1500 }),
      ],
    });
    expect(tableau.mois).toEqual({ debut: '2026-12-01', metres: 15000, dureeS: 4500, courses: 2 });
    expect(tableau.profil?.objectif).toBe('10 km');
    expect(tableau.profil?.disponibilites).toBe('Mardi et jeudi soir');
    expect(tableau.profil?.volumeHebdoMin).toBe(180);
    expect(tableau.course?.objectifS).toBe(2400);
    expect(tableau.records.distance?.titre).toBe('Dix');
  });

  it('prend la prochaine séance après aujourd’hui, pas celle du jour, et départage deux plans par identifiant', () => {
    const plans: PlanTableau[] = [
      {
        id: 'plan-b',
        titre: 'Plan B',
        seances: [
          { status: 'planned', localDay: '2026-12-26' },
          { status: 'planned', localDay: '2026-12-28' },
        ],
      },
      {
        id: 'plan-a',
        titre: 'Plan A',
        seances: [
          { status: 'done', localDay: '2026-12-27' },
          { status: 'planned', localDay: '2026-12-28' },
        ],
      },
    ];
    const tableau = tableauAthlete({
      aujourdhui: AUJOURDHUI,
      profil: null,
      course: null,
      plans,
      sorties: [],
    });
    expect(tableau.prochaine).toEqual({ planId: 'plan-a', titrePlan: 'Plan A', jour: '2026-12-28' });
    expect(tableau.progression.code).toBe('insuffisante');
    expect(tableau.records.distance).toBeNull();
  });

  it('compare les 7 derniers jours aux 7 jours d’avant, dimanche et lundi restant distincts', () => {
    const tableau = tableauAthlete({
      aujourdhui: '2026-12-21',
      profil: null,
      course: null,
      plans: [],
      sorties: [
        sortie({ id: 'dimanche', date: '2026-12-20', distanceM: 12000, dureeS: 3600 }),
        sortie({ id: 'lundi', date: '2026-12-21', distanceM: 5000, dureeS: 1500 }),
        sortie({ id: 'avant', date: '2026-12-14', distanceM: 4000, dureeS: 1200 }),
      ],
    });
    // Semaine du 15 au 21 : dimanche 20 et lundi 21. Le 14 appartient à la fenêtre d’avant.
    expect(tableau.semaine).toEqual({ metres: 17000, precedentMetres: 4000, dureeS: 5100 });
    expect(tableau.progression).toEqual({ code: 'hausse', metres: 17000, precedentMetres: 4000 });
    expect(tableau.mois.metres).toBe(21000);
  });
});
