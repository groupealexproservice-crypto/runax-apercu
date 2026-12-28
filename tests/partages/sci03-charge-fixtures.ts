// SCI-03 : références synthétiques communes aux stockages JSON et PostgreSQL.
// Source: docs/science/phase3-lab-contract.md, commit e8d66b3e.
import { expect } from 'vitest';
import { valeurComparable, type EtatLecture, type LectureScientifique, type SeanceScientifique } from '@/lib/science';
import type { Stockage } from '@/lib/serveur/depots';
import type { SortieStockee } from '@/lib/serveur/modele';
import { lireContratDomaineDe } from '@/lib/serveur/science';
import { SAISIE_MAIN, insererUsagers, usagerDeTest } from './stockages';

export const JOUR = '2026-12-26';
export const FENETRE = { debutExclus: '2026-12-19', finIncluse: JOUR, fuseau: 'America/Montreal' } as const;
const SOURCE_CONTRAT = 'foster-rpe-minutes';

type FixtureSeance = SeanceScientifique & { id: string; origine: SortieStockee['origine']; sport: 'course' };
type Valeurs = Pick<LectureScientifique, 'valeur' | 'etat' | 'connues' | 'inconnues'>;

function seance(
  id: string,
  distanceM: number,
  dureeS: number | undefined,
  rpe: number | null,
  autres: Partial<FixtureSeance> = {},
): FixtureSeance {
  return {
    id,
    date: '2026-12-24',
    distanceM,
    dureeS,
    rpe,
    doublonDe: null,
    sport: 'course',
    origine: 'saisie',
    ...autres,
  };
}

// F01 distingue bien deux courses du même jour : distance et durée différentes.
export const A = seance('a', 8000, 2400, 7);
export const B = seance('b', 12_000, 3600, 4);
export const C = seance('c', 5000, 1800, 5);
export const COPIE = { ...A, id: 'z-copie', doublonDe: A.id };
const STRAVA = seance('z-strava', B.distanceM, 3600, 10, { origine: 'strava' });
export interface Cas {
  id: string;
  seances: FixtureSeance[];
  attendu: Valeurs;
  sources: { stravaExclues: number; doublonsIgnores: number };
}
function cas(
  id: string,
  seances: FixtureSeance[],
  valeur: number | null,
  etat: EtatLecture,
  connues: number,
  inconnues: number,
  stravaExclues = 0,
  doublonsIgnores = 0,
): Cas {
  return {
    id,
    seances,
    attendu: { valeur, etat, connues, inconnues },
    sources: { stravaExclues, doublonsIgnores },
  };
}

export const CAS = [
  cas('F01', [A, B], 520, 'complete', 2, 0),
  cas('F02', [A, B, seance('c', 6000, 2400, null)], 520, 'partielle', 2, 1),
  cas('F03', [seance('a', 8000, 2400, null)], null, 'indisponible', 0, 1),
  cas('F04', [], null, 'vide', 0, 0),
  cas('F05', [seance('a', 1000, 1, 1)], 0, 'complete', 1, 0),
  cas('F06', [C, seance('d', 6000, undefined, 4)], 150, 'partielle', 1, 1),
  cas('F07', [C, seance('d', 6000, 1800, 11)], 150, 'partielle', 1, 1),
  cas('F08', [A, B, COPIE], 520, 'complete', 2, 0, 0, 1),
  cas('F09', [A, B, STRAVA], 520, 'complete', 2, 0, 1),
  cas(
    'F10',
    [seance('a', 5000, 1800, 5, { date: '2026-12-19' }), seance('b', 5000, 1800, 5, { date: JOUR })],
    150,
    'complete',
    1,
    0,
  ),
  cas('F11', [STRAVA], null, 'vide', 0, 0, 1),
  cas('F12', [C, seance('d', 6000, Number.NaN, 4)], 150, 'partielle', 1, 1),
];
export const PILES = ['intelligence', 'performance-lab', 'domaine'] as const;

export function verifierLecture(lu: LectureScientifique, fixture: Cas): void {
  expect(lu).toMatchObject({
    ...fixture.attendu,
    unite: 'points-foster',
    methode: SOURCE_CONTRAT,
    fenetre: FENETRE,
  });
  const total = fixture.attendu.connues + fixture.attendu.inconnues;
  expect(lu.sources).toEqual({
    origines: total ? ['saisie'] : [],
    sports: total ? ['course'] : [],
    manuelles: total,
    importees: 0,
    ...fixture.sources,
  });
  // Couverture dérivée des comptes retournés : pas un champ du DTO actuel.
  const compte = lu.connues + lu.inconnues;
  expect(compte === 0 ? null : lu.connues / compte).toBe(total === 0 ? null : fixture.attendu.connues / total);
  expect(valeurComparable(lu)).toBe(fixture.attendu.etat === 'complete' ? fixture.attendu.valeur : null);
}

// La fixture injecte des lignes internes (F06/F07/F12 hors contrat de saisie).
// Le cast de durée ne change pas les valeurs runtime ; undefined / NaN traversent
// la projection pure et JSON sérialise NaN en null. Aucun formulaire n'est simulé.
export function ligneStockee(s: FixtureSeance): SortieStockee {
  return {
    ...SAISIE_MAIN,
    id: s.id,
    auteurId: 'sci03-ana',
    date: s.date,
    titre: s.id,
    type: 'facile',
    distanceM: s.distanceM,
    dureeS: s.dureeS as number,
    deniveleM: null,
    notes: '',
    ressenti: '',
    rpe: s.rpe,
    origine: s.origine,
    fcMoyenne: null,
    fcMax: null,
    partage: 'prive',
    partageLe: null,
    bravos: [],
    commentaires: [],
    masquee: false,
    creeLe: s.origine === 'strava' ? '2026-12-23T12:00:00.000Z' : '2026-12-24T12:00:00.000Z',
    modifieLe: '2026-12-24T12:00:00.000Z',
  };
}

export async function verifierProvenanceSemaineDomaine(stockage: Stockage) {
  const saisie = ligneStockee({ ...C, date: JOUR });
  const lignes: SortieStockee[] = [
    saisie,
    { ...saisie, id: 'z-doublon', rpe: 10 },
    { ...ligneStockee({ ...B, origine: 'fichier', rpe: null }), sport: 'marche' },
    ligneStockee({ ...A, origine: 'strava' }),
    ligneStockee({ ...A, id: 'borne-basse', origine: 'direct', date: FENETRE.debutExclus }),
    ligneStockee({ ...B, id: 'futur', origine: 'direct', date: '2026-12-27' }),
  ];
  await insererUsagers(stockage, usagerDeTest('sci03-ana'));
  await stockage.transaction(async (d) => {
    for (const sortie of lignes) await d.sorties.inserer(sortie);
  });
  const { chargeNative, canonique } = await lireContratDomaineDe('sci03-ana', {
    stockage,
    maintenant: new Date('2026-12-27T02:00:00.000Z'),
  });
  expect(chargeNative).toMatchObject({
    fenetre: FENETRE,
    valeur: 430,
    etat: 'partielle',
    connues: 2,
    inconnues: 1,
    sources: {
      origines: ['fichier', 'saisie', 'strava'],
      sports: ['course', 'marche'],
      manuelles: 1,
      importees: 1,
      stravaExclues: 0,
      doublonsIgnores: 1,
    },
  });
  expect(canonique.charge7).toMatchObject({
    valeur: 150,
    etat: 'complete',
    connues: 1,
    inconnues: 0,
    sources: { origines: ['saisie'], sports: ['course'], stravaExclues: 1, doublonsIgnores: 1 },
  });
}
