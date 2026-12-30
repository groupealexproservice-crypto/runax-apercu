import { describe, expect, it } from 'vitest';
import { comparerBlocs, periodesParDefaut, validerPeriodes } from '@/lib/performance-lab/blocs';
import {
  composerRapport,
  lireRapport,
  validerRapport,
  type SortieDeRapport,
  type TestDeRapport,
} from '@/lib/performance-lab/rapports';
import { csvDuRapport, versCsv } from '@/lib/performance-lab/rapports-csv';
import { lignesDesBlocs } from '@/lib/performance-lab/rapports-lignes';
import { ecartLisible, valeurLisible } from '@/components/performance/RapportLibelles';

/** Un lundi : les deux semaines du 14 au 27 décembre sont finies. */
const LUNDI = '2026-12-28';
const sortie = (date: string, champs: Partial<SortieDeRapport>): SortieDeRapport => ({
  ...({
    id: `sortie-${date}`,
    sport: 'course',
    type: 'facile',
    origine: 'saisie',
    distanceM: 5000,
    dureeS: 1500,
    deniveleM: null,
    rpe: 4,
    terrain: null,
    doublonDe: null,
  } as unknown as SortieDeRapport),
  date,
  ...champs,
});
const JOURNAL = [
  sortie('2026-12-01', { origine: 'fichier', dureeS: 1560, rpe: 3 }),
  sortie('2026-12-15', { origine: 'fichier', distanceM: 10_000, dureeS: 3000, rpe: 5, terrain: 'route' }),
  sortie('2026-12-17', {}),
  sortie('2026-12-22', { distanceM: 8000, dureeS: 2880, rpe: 8 }),
];
const TESTS: TestDeRapport[] = [
  { protocole: 'cooper', date: '2026-12-20', distanceM: 2800, dureeS: 720, valideHumain: true },
  { protocole: 'cooper', date: '2026-11-20', distanceM: 2700, dureeS: 720, valideHumain: false },
];
const PERIODE = { debut: '2026-12-14', semaines: 2 };
const rapport = () => composerRapport(PERIODE, JOURNAL, TESTS, LUNDI);

describe('deux périodes côte à côte', () => {
  it('additionne chaque période, sans rien prêter à l’autre', () => {
    const { avant, apres, reserves } = rapport().blocs;
    expect(reserves).toEqual([]);
    expect(avant).toMatchObject({ debut: '2026-11-30', fin: '2026-12-13', courses: 1, distanceM: 5000, charge: 78 });
    expect(apres).toEqual({
      debut: '2026-12-14',
      fin: '2026-12-27',
      courses: 3,
      distanceM: 23_000,
      dureeCourseS: 7380,
      plusLongueM: 10_000,
      seances: 3,
      declarees: 2,
      dureeS: 7380,
      // 50 min à 5, 25 min à 4, 48 min à 8.
      charge: 734,
      sansEffort: 0,
      joursSansSeance: 11,
      minutes: { facile: 25, soutenu: 50, dur: 48, inconnu: 0 },
    });
  });

  it('dit pourquoi deux périodes ne se comparent pas : l’une n’est pas finie, ou elle est vide', () => {
    const choix = { debutA: '2026-12-14', debutB: '2026-12-21', semaines: 1 };
    expect(comparerBlocs(JOURNAL, choix, '2026-12-24').reserves).toContain('periode-en-cours');
    const vide = { debutA: '2026-10-05', debutB: '2026-12-21', semaines: 1 };
    expect(comparerBlocs(JOURNAL, vide, LUNDI).reserves).toEqual(['periode-vide']);
  });

  it('un effort absent ne fait pas une charge fictive : elle n’est pas donnée, et c’est dit', () => {
    const sansNote = JOURNAL.map((s) => (s.date > '2026-12-15' ? { ...s, rpe: null } : s));
    const { apres, reserves } = composerRapport(PERIODE, sansNote, [], LUNDI).blocs;
    expect(apres).toMatchObject({ charge: null, sansEffort: 2, minutes: { inconnu: 73 } });
    expect(reserves).toEqual(['effort-incomplet']);
    const charge = lignesDesBlocs({ avant: rapport().blocs.avant, apres }).find(({ cle }) => cle === 'charge')!;
    expect(ecartLisible(charge, 'fr')).toBe('Non donnée');
  });

  it('refuse deux périodes qui se chevauchent, une date à venir et une durée hors bornes', () => {
    const essai = (debutA: string, debutB: string, semaines: string) =>
      validerPeriodes({ debutA, debutB, semaines }, LUNDI, 'fr').ok;
    expect(essai('2026-11-30', '2026-12-14', '2')).toBe(true);
    expect(essai('2026-12-07', '2026-12-14', '2')).toBe(false);
    expect(essai('2026-12-14', '2027-01-04', '1')).toBe(false);
    for (const semaines of ['0', '13', 'deux', '1.5']) expect(essai('2026-09-07', '2026-12-14', semaines)).toBe(false);
    const { debutA, debutB, semaines } = periodesParDefaut(LUNDI);
    expect({ debutA, debutB, semaines }).toEqual({ debutA: '2026-11-02', debutB: '2026-11-30', semaines: 4 });
  });

  it('chaque ligne dit d’où viennent ses nombres ; un écart invisible à l’affichage n’est pas annoncé', () => {
    const lignes = lignesDesBlocs(rapport().blocs);
    expect(Object.fromEntries(lignes.map(({ cle, nature }) => [cle, nature]))).toMatchObject({
      distance: 'mixte',
      declarees: 'declaree',
      dur: 'declaree',
      charge: 'estimee',
    });
    expect(lignes.map((l) => l.nature)).not.toContain(null);
    expect(ecartLisible({ sorte: 'metres', avant: 10_000, apres: 10_001 }, 'fr')).toBe('Aucun');
    expect(ecartLisible({ sorte: 'metres', avant: 5000, apres: 23_000 }, 'fr')).toMatch(/^\+18\s?km$/);
    expect(ecartLisible({ sorte: 'nombre', avant: 12, apres: 9 }, 'en')).toBe('−3');
    expect(valeurLisible('nombre', null, 'en')).toBe('Not given');
  });
});

describe('contenu d’un rapport', () => {
  it('garde les semaines commencées, les meilleurs temps et les tests de la période, avec leur nature', () => {
    const { semaines, temps, tests, donnees } = rapport();
    expect(semaines).toEqual([
      { debut: '2026-12-14', distanceM: 15_000, courses: 2, seances: 2, charge: 350 },
      { debut: '2026-12-21', distanceM: 8000, courses: 1, seances: 1, charge: 384 },
    ]);
    expect(temps.map(({ distance, dureeS, nature }) => [distance, dureeS, nature])).toEqual([
      ['5km', 1500, 'declaree'],
      ['10km', 3000, 'mesuree'],
    ]);
    expect(tests).toEqual([TESTS[0]]);
    expect(donnees).toEqual({ courses: 3, sansEffort: 0, sansTerrain: 2 });
    const enCours = composerRapport(PERIODE, JOURNAL, [], '2026-12-18');
    expect(enCours.semaines.map(({ debut }) => debut)).toEqual(['2026-12-14']);
  });

  it('se relit tel quel ; un contenu inconnu ou abîmé donne « illisible », jamais des zéros', () => {
    const contenu = rapport();
    expect(lireRapport(JSON.parse(JSON.stringify(contenu)))).toEqual(contenu);
    for (const abime of [null, {}, { ...contenu, v: 2 }, { ...contenu, blocs: null }, { ...contenu, semaines: 'x' }]) {
      expect(lireRapport(abime)).toBeNull();
    }
  });

  it('refuse un titre ou une note trop longs, une date à venir et une durée hors bornes', () => {
    const saisie = { titre: 'T'.repeat(81), note: 'n'.repeat(1001), debut: '2027-01-04', semaines: '13' };
    const refus = validerRapport(saisie, LUNDI, 'fr');
    expect(refus.ok ? [] : refus.erreurs.map(({ champ }) => champ)).toEqual(['titre', 'note', 'debut', 'semaines']);
    const lu = validerRapport({ titre: '  Mon bloc ', note: '', debut: '2026-12-16', semaines: '2' }, LUNDI, 'fr');
    expect(lu).toEqual({ ok: true, valeur: { titre: 'Mon bloc', note: '', ...PERIODE } });
  });
});

describe('tableur', () => {
  const fichier = { titre: '=SOMME(A1)', debut: '2026-12-14', fin: '2026-12-27', creeLe: '2026-12-28T15:00:00.000Z' };

  it('écrit les mêmes chiffres dans la langue de la page, avec leur nature', () => {
    const [fr, en] = (['fr', 'en'] as const).map((l) => csvDuRapport({ ...fichier, contenu: rapport() }, l));
    expect(fr).toContain('Distance courue (km);Mesuré et déclaré;5;23\r\n');
    expect(fr).toContain('Charge;Estimé;78;734\r\n');
    expect(en).toContain('Distance run (km),Measured and entered by hand,5,23\r\n');
    expect(fr).toContain('Test');
  });

  it('un titre qui ressemble à une formule reste un texte ; une donnée absente reste vide', () => {
    expect(csvDuRapport({ ...fichier, contenu: rapport() }, 'fr')).toContain("Rapport;'=SOMME(A1)\r\n");
    expect(versCsv([['a;b', 1.5, null, 'dit "oui"']], 'fr')).toBe('\uFEFF"a;b";1,5;;"dit ""oui"""\r\n');
    expect(versCsv([['a;b', 1.5, null]], 'en')).toBe('\uFEFFa;b,1.5,\r\n');
  });
});
