import { describe, expect, it } from 'vitest';
import { passeportDe, type SortieDeCarriere } from '@/lib/career/carriere';
import { documentDuPasseport } from '@/lib/career/document';
import type { Objectif } from '@/lib/domain/objectifs';
import { formaterAllure } from '@/lib/domain/temps';
import { suitePasseport } from '../partages/carriere';
import { verifierAnglais } from '../partages/pages-rendues';
import { stockageJsonDeTest } from '../partages/stockages';

/**
 * Passeport de carrière : ce qu'il tire du journal et des objectifs, sans rien inventer, et le document que la personne
 * emporte. Sorties et courses fictives.
 */
suitePasseport(stockageJsonDeTest);

const AUJOURDHUI = '2027-06-15';
let numero = 0;
const sortie = (date: string, distanceM: number, dureeS: number, autre: Partial<SortieDeCarriere> = {}) => {
  numero += 1;
  const allure = formaterAllure((dureeS * 1000) / distanceM);
  return {
    ...{ id: `s${numero}`, titre: `Sortie ${numero}`, date, distanceM, dureeS, allure, sport: 'course' as const },
    ...{ deniveleM: null, terrain: null, origine: 'saisie' as const, doublonDe: null },
    ...autre,
  } satisfies SortieDeCarriere;
};
const objectif = (champs: Partial<Objectif> = {}): Objectif => ({
  ...{ id: 'o', nature: 'course', titre: '', date: '2027-05-02', fuseau: 'America/Montreal', distanceM: 10_000 },
  ...{ priorite: 'A', objectifS: 2700, terrain: null, note: 'note privée', etat: 'couru', resultatS: null },
  sortieId: null,
  ...champs,
});
/** Le journal va de la sortie la plus récente à la plus ancienne. */
const lire = (journal: SortieDeCarriere[], objectifs: Objectif[] = []) =>
  passeportDe(
    [...journal].sort((a, b) => b.date.localeCompare(a.date)),
    objectifs,
    AUJOURDHUI,
  );

describe('passeport de carrière', () => {
  it('sans journal ni objectif, il n’a rien à dire', () => {
    expect(lire([])).toEqual({
      ...{ depuis: null, marques: [], saisons: [], progression: [], courses: [], atteints: [] },
      sansMarque: ['1km', '5km', '10km', 'semi', 'marathon'],
    });
    // Un objectif à venir ou abandonné n'est ni une course terminée, ni une saison.
    const attente = [objectif({ etat: 'prevu' }), objectif({ id: 'p', etat: 'abandonne' })];
    expect(lire([], attente)).toMatchObject({ saisons: [], courses: [], atteints: [] });
  });

  it('une marque est le temps d’une sortie entière, à la mesure de la distance', () => {
    const rapide = sortie('2026-05-10', 10_050, 2710);
    const { marques, sansMarque } = lire([
      rapide,
      sortie('2027-05-10', 10_000, 2800),
      // Trop longue de plus de 2 % : son temps au passage n'est pas inventé.
      sortie('2027-05-12', 10_201, 2600),
      sortie('2027-05-14', 9_999, 2500),
      sortie('2027-05-16', 10_000, 1800, { sport: 'autre' }),
      sortie('2027-05-18', 10_000, 2400, { doublonDe: 'une autre' }),
    ]);
    expect(marques).toEqual([{ distance: '10km', sortie: rapide }]);
    expect(sansMarque).toEqual(['1km', '5km', 'semi', 'marathon']);
  });

  it('une saison est une année civile ; une année sans course à pied n’a pas « 0 km »', () => {
    const [longue, courte] = [sortie('2027-01-01', 21_100, 6000), sortie('2027-01-01', 5000, 1500)];
    const bissextile = sortie('2024-02-29', 8000, 2400);
    const { depuis, saisons } = lire(
      [longue, courte, bissextile, sortie('2024-12-31', 4000, 1200)],
      [objectif({ id: 'a', date: '2025-10-05', resultatS: 2690 }), objectif({ id: 'b', date: '2027-04-04' })],
    );
    expect(depuis).toBe('2024-02-29');
    expect(saisons).toEqual([
      {
        ...{ annee: '2027', enCours: true, coursesTerminees: 1, objectifsAtteints: 0 },
        courues: { sorties: 2, metres: 26_100, dureeS: 7500, jours: 1, plusLongue: longue },
      },
      { annee: '2025', enCours: false, coursesTerminees: 1, objectifsAtteints: 1, courues: null },
      {
        ...{ annee: '2024', enCours: false, coursesTerminees: 0, objectifsAtteints: 0 },
        courues: { sorties: 2, metres: 12_000, dureeS: 3600, jours: 2, plusLongue: bissextile },
      },
    ]);
  });

  it('la progression compare deux saisons qui ont la même mesure, même séparées', () => {
    const [ancien, milieu, recent] = [
      sortie('2023-06-01', 5000, 1600),
      sortie('2025-06-01', 5000, 1500),
      sortie('2027-06-01', 5000, 1530),
    ];
    const seule = sortie('2025-07-01', 10_000, 3000);
    expect(lire([ancien, milieu, sortie('2025-08-01', 5000, 1510), recent, seule]).progression).toEqual([
      {
        distance: '5km',
        saisons: [
          { annee: '2027', sortie: recent, ecartS: 30 },
          { annee: '2025', sortie: milieu, ecartS: -100 },
          { annee: '2023', sortie: ancien, ecartS: null },
        ],
      },
    ]);
  });

  it('un objectif est atteint quand le temps visé est tenu, ou quand la personne le dit d’un but sans temps', () => {
    const courue = sortie('2027-05-02', 10_100, 2700, { id: 'liee' });
    const trop = sortie('2027-03-07', 12_000, 2600, { id: 'longue' });
    const { courses, atteints } = lire(
      [courue, trop],
      [
        objectif({ id: 'tenu', sortieId: 'liee' }),
        objectif({ id: 'manque', date: '2027-04-04', resultatS: 2701 }),
        objectif({ id: 'autre-mesure', date: '2027-03-07', sortieId: 'longue' }),
        objectif({ id: 'sans-visee', date: '2027-02-07', objectifS: null, resultatS: 2000 }),
        objectif({ id: 'but', nature: 'personnel', date: '2027-01-31', distanceM: null, objectifS: null }),
      ],
    );
    expect(courses.map(({ objectif: { id }, atteint }) => [id, atteint])).toEqual([
      ...[['tenu', true] as const, ['manque', false] as const, ['autre-mesure', null] as const],
      ['sans-visee', null],
    ]);
    expect(courses[0]).toMatchObject({ sortie: courue, resultat: { tempsS: 2700, source: 'journal', ecartS: 0 } });
    expect(atteints.map(({ objectif: { id } }) => id)).toEqual(['tenu', 'but']);
  });
});

describe('document du passeport', () => {
  const passeport = lire(
    [
      sortie('2027-05-02', 10_050, 2650, { id: 'liee', titre: 'Parc <b>X</b> & "Y"', origine: 'fichier' }),
      sortie('2026-05-02', 10_000, 2712, { terrain: 'route', titre: 'Quai X' }),
    ],
    [
      objectif({ id: 'a', titre: 'Course <script>alert(1)</script>', sortieId: 'liee' }),
      objectif({ id: 'b', titre: 'But X', nature: 'personnel', date: '2025-01-31', distanceM: null, objectifS: null }),
    ],
  );
  const ecrire = (langue: 'fr' | 'en', horsDocument = 0) =>
    documentDuPasseport(passeport, { langue, pseudo: 'test-<ana>', date: AUJOURDHUI, horsDocument });
  const lignes = (html: string) =>
    [...html.matchAll(/<tr><th scope="row">([^<]*)<\/th>(.*)<\/tr>/g)].map(([, nom, cases = '']) =>
      [nom, ...[...cases.matchAll(/<td>([^<]*)<\/td>/g)].map(([, texte]) => texte)]
        .join(' | ')
        .replace(/[\u00a0\u202f]/g, ' '),
    );

  it('dit chaque ligne avec sa source, et rien de privé', () => {
    const html = ecrire('fr');
    expect(html).toMatch(/^<!doctype html>\n<html lang="fr-CA">/);
    expect(lignes(html)).toEqual([
      '10 km | 44:10 | 4:24 /km | 2 mai 2027 | Parc &#60;b&#62;X&#60;/b&#62; &#38; &#34;Y&#34; | Journal, fichier de montre',
      'Course &#60;script&#62;alert(1)&#60;/script&#62; | 2 mai 2027 | 10 km | 44:10 | 45:00 | Journal, fichier de montre',
      'Course &#60;script&#62;alert(1)&#60;/script&#62; | 2 mai 2027 | 10 km | 44:10 | 45:00 | Journal, fichier de montre',
      'But X | 31 janvier 2025 |  |  |  | Marqué atteint par vous',
      '2027, en cours | 1 | 10,05 | 44:10 | 1 | 10,05 km | 1 | 1',
      '2026 | 1 | 10 | 45:12 | 1 | 10 km | 0 | 0',
      '2025 | Rien au journal |  |  |  |  | 0 | 1',
      '2027 | 44:10 | 1:02 de moins | 2 mai 2027 | Journal, fichier de montre',
      '2026 | 45:12 | Première saison | 2 mai 2026 | Journal, saisie à la main',
    ]);
    expect(html).toContain('Rien ici n’est certifié.');
    for (const absent of ['note privée', '<script', '<b>', 'test-<ana>', 'Strava', '<a ', 'src=']) {
      expect(html, absent).not.toContain(absent);
    }
  });

  it('dit combien de sorties n’y sont pas, et s’écrit en anglais sans reste de français', () => {
    expect(ecrire('fr', 1).replaceAll('\u00a0', ' ')).toContain('1 sortie venue de Strava n’est pas dans ce document.');
    const html = ecrire('en', 3);
    expect(html).toContain('3 runs from Strava are not in this document.');
    verifierAnglais(html.replace(/<style>[\s\S]*<\/style>/, ''));
  });

  it('sans aucune donnée à montrer, chaque partie le dit', () => {
    const vide = documentDuPasseport(lire([]), { langue: 'fr', pseudo: 'x', date: AUJOURDHUI, horsDocument: 2 });
    expect(vide).not.toContain('<table>');
    expect(vide.match(/Aucune donnée à montrer\./g)).toHaveLength(3);
  });
});
