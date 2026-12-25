/**
 * Récap d'un mois ou d'une année : ce qu'il compte, ce qu'il compare, et ce qu'il se retient de dire. Les dates sont
 * celles de décembre 2026, qui commence un mardi : ses semaines vont du 30 novembre au 3 janvier.
 */
import { describe, expect, it } from 'vitest';
import {
  periodeDe,
  periodesDuJournal,
  recapAProposer,
  recapDe,
  type Periode,
  type Recap,
  type SortieRecap,
} from '@/lib/domain/recap';

let numero = 0;
function sortie(date: string, km: number, champs: Partial<SortieRecap> = {}): SortieRecap {
  numero += 1;
  return {
    id: `s${numero}`,
    date,
    titre: 'Sortie d’essai',
    sport: 'course',
    distanceM: km * 1000,
    dureeS: km * 360,
    allure: '6:00 /km',
    deniveleM: null,
    doublonDe: null,
    ...champs,
  };
}
const p = (cle: string): Periode => {
  const periode = periodeDe(cle);
  if (!periode) throw new Error(`Période illisible : ${cle}`);
  return periode;
};
const recap = (journal: SortieRecap[], cle: string, aujourdhui: string): Recap => {
  const lu = recapDe(journal, p(cle), aujourdhui);
  if (!lu) throw new Error('Récap attendu.');
  return lu;
};
/** Le journal existait bien avant : ni comparaison refusée, ni semaine laissée de côté. */
const ANCIENNE = sortie('2026-01-05', 4);
const codes = (lu: Recap) => lu.reperes.map(({ code }) => code);

describe('période', () => {
  it('se lit dans son adresse, avec ses bornes', () => {
    expect(periodeDe('2026-12')).toEqual({ cle: '2026-12', genre: 'mois', debut: '2026-12-01', fin: '2026-12-31' });
    expect(periodeDe('2028-02')?.fin).toBe('2028-02-29');
    expect(periodeDe('2026')).toEqual({ cle: '2026', genre: 'annee', debut: '2026-01-01', fin: '2026-12-31' });
  });

  it('refuse toute autre écriture', () => {
    for (const cle of [
      '2026-13',
      '2026-00',
      '2026-1',
      '26-12',
      '1999',
      '1999-12',
      '2026-12-01',
      '',
      ' 2026',
      '20261',
    ]) {
      expect(periodeDe(cle), cle).toBeNull();
    }
  });

  it('n’a pas de récap avant de commencer ; en cours, elle s’arrête à aujourd’hui', () => {
    expect(recapDe([ANCIENNE], p('2027-01'), '2026-12-31')).toBeNull();
    expect(recapDe([ANCIENNE], p('2027'), '2026-12-31')).toBeNull();
    expect(recap([ANCIENNE], '2026-12', '2026-12-10')).toMatchObject({ enCours: true, jusquAu: '2026-12-10' });
    // Le dernier jour n'est pas fini : une sortie peut encore s'ajouter.
    expect(recap([ANCIENNE], '2026-12', '2026-12-31')).toMatchObject({ enCours: true, jusquAu: '2026-12-31' });
    expect(recap([ANCIENNE], '2026-12', '2027-01-01')).toMatchObject({ enCours: false, jusquAu: '2026-12-31' });
  });
});

describe('totaux', () => {
  it('les courses à pied de la période, chacune une fois ; les autres activités à part', () => {
    const premiere = sortie('2026-12-01', 5, { deniveleM: 40 });
    const velo = sortie('2026-12-22', 40, { sport: 'autre', dureeS: 7200 });
    const lu = recap(
      [
        ANCIENNE,
        sortie('2026-11-30', 9),
        premiere,
        sortie('2026-12-01', 5.1, { doublonDe: premiere.id, deniveleM: 38 }),
        sortie('2026-12-20', 10),
        sortie('2026-12-20', 3, { deniveleM: 12 }),
        sortie('2026-12-21', 6, { sport: 'marche', dureeS: 5400 }),
        velo,
        sortie('2026-12-22', 40.2, { sport: 'autre', dureeS: 7230, doublonDe: velo.id }),
        sortie('2026-12-26', 7),
      ],
      '2026-12',
      '2026-12-25',
    );
    expect(lu.totaux).toEqual({
      sorties: 3,
      metres: 18_000,
      dureeS: 18 * 360,
      jours: 2,
      denivele: { metres: 52, sorties: 2 },
    });
    expect(lu.autres).toEqual({ seances: 2, dureeS: 12_600 });
    expect(lu.joursCourus).toEqual(['2026-12-01', '2026-12-20']);
    // Rien d'autre de la sortie ne part vers la page.
    expect(lu.plusLongue).toEqual({ id: expect.any(String), date: '2026-12-20', distanceM: 10_000 });
  });

  it('sans dénivelé mesuré, aucun zéro à sa place ; sans sortie, rien à montrer', () => {
    expect(recap([ANCIENNE, sortie('2026-12-02', 5)], '2026-12', '2026-12-25').totaux.denivele).toBeNull();
    const vide = recap([ANCIENNE], '2026-12', '2026-12-25');
    expect(vide.totaux).toEqual({ sorties: 0, metres: 0, dureeS: 0, jours: 0, denivele: null });
    expect(vide).toMatchObject({ plusLongue: null, reperes: [], joursCourus: [] });
  });

  it('un mois se découpe en semaines coupées à ses bords, une année en mois ; leur somme est le total', () => {
    const journal = [
      ANCIENNE,
      sortie('2026-11-30', 9),
      sortie('2026-12-06', 5),
      sortie('2026-12-07', 6),
      sortie('2026-12-31', 7),
      sortie('2027-01-01', 8),
    ];
    const mois = recap(journal, '2026-12', '2027-01-02');
    expect(mois.barres.map(({ debut, fin, metres }) => [debut, fin, metres])).toEqual([
      ['2026-12-01', '2026-12-06', 5000],
      ['2026-12-07', '2026-12-13', 6000],
      ['2026-12-14', '2026-12-20', 0],
      ['2026-12-21', '2026-12-27', 0],
      ['2026-12-28', '2026-12-31', 7000],
    ]);
    const annee = recap(journal, '2026', '2026-12-10');
    expect(annee.barres).toHaveLength(12);
    expect(annee.barres[0]).toMatchObject({ debut: '2026-01-01', fin: '2026-01-31', metres: 4000, sorties: 1 });
    expect(annee.barres[11]).toMatchObject({ debut: '2026-12-01', fin: '2026-12-31', metres: 11_000, sorties: 2 });
    for (const lu of [mois, annee]) {
      expect(lu.barres.reduce((somme, { metres }) => somme + metres, 0)).toBe(lu.totaux.metres);
    }
    const enCours = recap(journal, '2026-12', '2026-12-13');
    expect(enCours.barres.map(({ etat }) => etat)).toEqual(['compte', 'compte', 'a-venir', 'a-venir', 'a-venir']);
  });

  it('avant le journal, rien n’est mesuré : ni zéro kilomètre, ni semaine vide', () => {
    const journal = [sortie('2026-11-12', 5), sortie('2026-12-08', 6)];
    const annee = recap(journal, '2026', '2026-12-10');
    expect(annee.barres.map(({ etat }) => etat)).toEqual([...Array<string>(10).fill('avant'), 'compte', 'compte']);
    // La semaine où il commence compte ; celles d'avant, non.
    const novembre = recap(journal, '2026-11', '2026-12-10');
    expect(novembre.barres.map(({ debut, etat }) => [debut, etat])).toEqual([
      ['2026-11-01', 'avant'],
      ['2026-11-02', 'avant'],
      ['2026-11-09', 'compte'],
      ['2026-11-16', 'compte'],
      ['2026-11-23', 'compte'],
      ['2026-11-30', 'compte'],
    ]);
    // Un journal vide n'a pas de premier jour : un zéro y est un zéro.
    expect(recap([], '2026-11', '2026-12-10').barres.every(({ etat }) => etat === 'compte')).toBe(true);
  });
});

describe('régularité', () => {
  it('compte des semaines entières, chacune dans le mois où tombe son jeudi', () => {
    // La semaine du 30 novembre est à décembre (jeudi 3) : sa sortie du lundi la valide.
    const journal = [ANCIENNE, sortie('2026-11-30', 5), sortie('2026-12-10', 5), sortie('2027-01-02', 5)];
    expect(recap(journal, '2026-12', '2027-01-10').regularite).toEqual({
      semaines: 5,
      actives: 3,
      serie: 2,
      depuis: null,
    });
    // Celle du 28 décembre aussi (jeudi 31) : janvier commence le 4.
    expect(recap(journal, '2027-01', '2027-01-10').regularite).toMatchObject({ semaines: 0, actives: 0 });
    expect(recap(journal, '2027-01', '2027-01-11').regularite).toMatchObject({ semaines: 1, actives: 0 });
  });

  it('la semaine en cours ne compte que si une sortie y est déjà : elle n’est pas perdue', () => {
    const journal = [ANCIENNE, sortie('2026-12-02', 5), sortie('2026-12-09', 5)];
    expect(recap(journal, '2026-12', '2026-12-16').regularite).toMatchObject({ semaines: 2, actives: 2, serie: 2 });
    // Le dimanche soir, il est encore temps.
    expect(recap(journal, '2026-12', '2026-12-20').regularite).toMatchObject({ semaines: 2, actives: 2 });
    expect(recap(journal, '2026-12', '2026-12-21').regularite).toMatchObject({ semaines: 3, actives: 2 });
    const couru = [...journal, sortie('2026-12-15', 5)];
    expect(recap(couru, '2026-12', '2026-12-16').regularite).toMatchObject({ semaines: 3, actives: 3, serie: 3 });
  });

  it('une semaine à cheval sur deux mois compte dans celui de son jeudi, et une date à venir ne compte pas', () => {
    // La semaine du 30 novembre a son jeudi en décembre.
    const journal = [ANCIENNE, sortie('2026-11-30', 5), sortie('2026-12-17', 5)];
    expect(recap(journal, '2026-11', '2026-12-31').regularite).toMatchObject({ semaines: 4, actives: 0 });
    expect(recap(journal, '2026-12', '2026-12-13').regularite).toMatchObject({ semaines: 1, actives: 1 });
    expect(recap(journal, '2026-12', '2026-12-15').regularite).toMatchObject({ semaines: 2, actives: 1 });
  });

  it('un journal commencé pendant la période se compte depuis son premier jour', () => {
    const journal = [sortie('2026-12-16', 5), sortie('2026-12-22', 5)];
    expect(recap(journal, '2026-12', '2027-01-10').regularite).toEqual({
      semaines: 3,
      actives: 2,
      serie: 2,
      depuis: '2026-12-16',
    });
    expect(recap([ANCIENNE, ...journal], '2026-12', '2027-01-10').regularite).toMatchObject({
      semaines: 5,
      depuis: null,
    });
  });

  it('la semaine où le journal commence compte si une course y est, sinon elle est laissée de côté', () => {
    const vendredi = recap([sortie('2026-12-18', 5)], '2026-12', '2026-12-28').regularite;
    expect(vendredi).toMatchObject({ semaines: 2, actives: 1, depuis: '2026-12-18' });
    const marche = recap([sortie('2026-12-20', 5, { sport: 'marche' })], '2026-12', '2026-12-28').regularite;
    expect(marche).toMatchObject({ semaines: 1, actives: 0, depuis: '2026-12-20' });
  });

  it('une série ou toutes les semaines : un seul repère, à partir de trois', () => {
    const toutes = ['2026-12-01', '2026-12-08', '2026-12-15', '2026-12-22', '2026-12-29'].map((d) => sortie(d, 5));
    expect(recap([ANCIENNE, ...toutes], '2026-12', '2027-01-05').reperes).toEqual([
      { code: 'toutes-semaines', semaines: 5 },
    ]);
    const serie = [toutes[0], toutes[2], toutes[3], toutes[4]] as SortieRecap[];
    expect(recap([ANCIENNE, ...serie], '2026-12', '2027-01-05').reperes).toEqual([{ code: 'serie', semaines: 3 }]);
    expect(codes(recap([ANCIENNE, ...toutes.slice(0, 2)], '2026-12', '2026-12-14'))).toEqual([]);
  });

  it('le repos se remarque chez qui court souvent, et jamais une semaine sans jour de repos', () => {
    const jours = (dates: number[]) => dates.map((jour) => sortie(`2026-12-${String(jour).padStart(2, '0')}`, 5));
    const quatre = jours([7, 8, 10, 12]);
    expect(recap([ANCIENNE, ...quatre], '2026-12', '2026-12-14').reperes).toEqual([{ code: 'repos', semaines: 1 }]);
    expect(codes(recap([ANCIENNE, ...jours([7, 8, 10])], '2026-12', '2026-12-14'))).toEqual([]);
    // La semaine n'est pas finie : son repos n'est pas encore sûr.
    expect(codes(recap([ANCIENNE, ...quatre], '2026-12', '2026-12-13'))).toEqual([]);
    const sept = jours([14, 15, 16, 17, 18, 19, 20]);
    expect(codes(recap([ANCIENNE, ...quatre, ...sept], '2026-12', '2026-12-21'))).toEqual([]);
  });
});

describe('premières fois et meilleurs temps', () => {
  const cinq = ['2026-10-01', '2026-10-08', '2026-10-15', '2026-10-22', '2026-10-29'].map((d) => sortie(d, 4));

  it('une première distance demande cinq sorties plus courtes avant elle', () => {
    const dix = sortie('2026-12-12', 10.2);
    expect(recap([...cinq, dix], '2026-12', '2026-12-14').reperes).toEqual([
      { code: 'premiere-distance', distance: '10km', date: '2026-12-12' },
    ]);
    // Quatre sorties ne suffisent pas à dire que c'est une première.
    expect(codes(recap([...cinq.slice(1), dix], '2026-12', '2026-12-14'))).toEqual([]);
    // Un premier kilomètre n'est pas une distance qui se fête.
    const courtes = cinq.map(({ date }) => sortie(date, 0.8));
    expect(codes(recap([...courtes, sortie('2026-12-12', 2)], '2026-12', '2026-12-14'))).toEqual([]);
    // Déjà faite avant : ce n'en est plus une.
    expect(codes(recap([...cinq, sortie('2026-11-20', 11), dix], '2026-12', '2026-12-14'))).toEqual([]);
  });

  it('sur une année, chaque distance atteinte à son tour a son repère, dans l’ordre', () => {
    const lu = recap([...cinq, sortie('2026-11-10', 5), sortie('2026-12-12', 21.2)], '2026', '2026-12-14');
    expect(lu.reperes.filter(({ code }) => code === 'premiere-distance')).toEqual([
      { code: 'premiere-distance', distance: '5km', date: '2026-11-10' },
      { code: 'premiere-distance', distance: 'semi', date: '2026-12-12' },
    ]);
  });

  it('un meilleur temps bat un temps d’avant la période, à cette date', () => {
    const avant = sortie('2026-11-05', 5, { dureeS: 1500 });
    const mieux = sortie('2026-12-05', 5, { dureeS: 1450 });
    const plusTard = sortie('2027-01-05', 5, { dureeS: 1400 });
    expect(recap([ANCIENNE, avant, mieux, plusTard], '2026-12', '2027-01-20').reperes).toEqual([
      { code: 'meilleur-temps', distance: '5km', date: '2026-12-05', dureeS: 1450, avantS: 1500 },
    ]);
    // Le premier jour de la période en fait partie.
    const premierJour = sortie('2026-12-01', 5, { dureeS: 1450 });
    expect(codes(recap([ANCIENNE, avant, premierJour], '2026-12', '2026-12-20'))).toEqual(['meilleur-temps']);
    // Sans temps à battre, c'est un premier temps, pas un record.
    expect(codes(recap([ANCIENNE, mieux], '2026-12', '2026-12-20'))).toEqual([]);
    expect(codes(recap([ANCIENNE, avant, sortie('2026-12-05', 5, { dureeS: 1500 })], '2026-12', '2026-12-20'))).toEqual(
      [],
    );
  });
});

describe('comparaison', () => {
  it('une période en cours se compare au même jour de la précédente', () => {
    const journal = [ANCIENNE, sortie('2026-11-10', 5), sortie('2026-11-28', 9), sortie('2026-12-02', 6)];
    expect(recap(journal, '2026-12', '2026-12-10').comparaison).toEqual({
      possible: true,
      avec: p('2026-11'),
      jusquAu: '2026-11-10',
      avant: { sorties: 1, metres: 5000, dureeS: 1800, jours: 1, denivele: null },
      depuis: null,
    });
    // Le 31, novembre est entier : il n'a que 30 jours.
    expect(recap(journal, '2026-12', '2026-12-31').comparaison).toMatchObject({
      jusquAu: '2026-11-30',
      avant: { sorties: 2 },
    });
    expect(recap(journal, '2026-12', '2027-01-05').comparaison).toMatchObject({ jusquAu: '2026-11-30' });
  });

  it('janvier se compare à décembre, une année à la précédente, le 29 février au 28', () => {
    const ancien = sortie('2025-01-02', 5);
    expect(recap([ancien], '2026-01', '2026-01-20').comparaison).toMatchObject({
      avec: { cle: '2025-12' },
      jusquAu: '2025-12-20',
    });
    expect(recap([ancien], '2026', '2026-12-25').comparaison).toMatchObject({
      avec: { cle: '2025' },
      jusquAu: '2025-12-25',
      avant: { sorties: 1 },
    });
    expect(recap([sortie('2027-01-02', 5)], '2028', '2028-02-29').comparaison).toMatchObject({ jusquAu: '2027-02-28' });
  });

  it('un journal plus récent que la période d’avant ne se compare pas, et le dit', () => {
    const recent = [sortie('2026-11-09', 5), sortie('2026-12-02', 6)];
    expect(recap(recent, '2026-12', '2026-12-10').comparaison).toEqual({
      possible: false,
      avec: p('2026-11'),
      depuis: '2026-11-09',
    });
    // Une semaine de battement : un journal ouvert le 7 couvre le mois.
    // Six jours de retard au plus : la comparaison se fait, et dit d'où elle part.
    expect(recap([sortie('2026-11-07', 5)], '2026-12', '2026-12-10').comparaison).toMatchObject({
      possible: true,
      depuis: '2026-11-07',
    });
    expect(recap([sortie('2026-11-08', 5)], '2026-12', '2026-12-10').comparaison).toMatchObject({ possible: false });
    expect(recap([], '2026-12', '2026-12-10').comparaison).toMatchObject({ possible: false, depuis: null });
  });
});

describe('périodes du journal', () => {
  it('les années et les mois qui ont une course, les plus récents d’abord', () => {
    const premiere = sortie('2026-12-02', 5);
    const journal = [
      sortie('2025-06-01', 4),
      sortie('2026-10-01', 6),
      premiere,
      sortie('2026-12-02', 5, { doublonDe: premiere.id }),
      sortie('2026-11-11', 8, { sport: 'marche' }),
      sortie('2026-12-26', 9),
    ];
    const lues = periodesDuJournal(journal, '2026-12-25');
    expect(lues.map(({ periode, sorties, metres }) => [periode.cle, sorties, metres])).toEqual([
      ['2026', 2, 11_000],
      ['2025', 1, 4000],
    ]);
    expect(lues[0]?.mois.map(({ periode, metres }) => [periode.cle, metres])).toEqual([
      ['2026-12', 5000],
      ['2026-10', 6000],
    ]);
    expect(periodesDuJournal([], '2026-12-25')).toEqual([]);
  });

  it('propose le mois passé sa première semaine, l’année passée la première quinzaine de janvier', () => {
    const journal = [sortie('2026-11-20', 5), sortie('2026-12-02', 5)];
    const propose = (jour: string, sorties = journal) => recapAProposer(sorties, jour)?.cle ?? null;
    expect(propose('2026-12-07')).toBe('2026-11');
    expect(propose('2026-12-08')).toBe('2026-12');
    expect(propose('2027-01-14')).toBe('2026');
    expect(propose('2027-01-15')).toBeNull();
    // Rien en novembre : le mois en cours, s'il a une sortie.
    expect(propose('2026-12-05', [sortie('2026-12-02', 5)])).toBe('2026-12');
    expect(propose('2026-12-05', [])).toBeNull();
  });
});
