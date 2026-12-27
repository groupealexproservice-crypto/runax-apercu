// SCI-03 F01–F12: synthetic reference fixtures, not physiological thresholds.
// Source: docs/science/phase3-lab-contract.md at e8d66b3e (see companion report).
import { describe, expect, it } from 'vitest';
import { chargeCumulee, chargeComparable } from '@/lib/domain/charge';
import { assemblerIntelligenceEtContrat } from '@/lib/intelligence/moteur';
import { lireChargeFenetre } from '@/lib/intelligence/charge-interne';
import {
  adapterDepuisDomaine,
  adapterDepuisIntelligence,
  adapterDepuisLab,
  fenetreGlissante,
  lecturesEquivalentes,
  lireChargeFoster,
  optionsCanoniques,
  retenirSeances,
  valeurComparable,
  type EtatLecture,
  type LectureScientifique,
  type SeanceScientifique,
} from '@/lib/science';
import { versJournalPourIa } from '@/lib/serveur/journal';
import type { SortieStockee } from '@/lib/serveur/modele';
import { lireContratDomaineDe, lireContratIntelligenceDe, lireContratLabDe } from '@/lib/serveur/science';
import { insererUsagers, SAISIE_MAIN, stockageJsonDeTest, usagerDeTest } from '../partages/stockages';

const JOUR = '2026-12-26';
const FENETRE = { debutExclus: '2026-12-19', finIncluse: JOUR, fuseau: 'America/Montreal' } as const;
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
const A = seance('a', 8000, 2400, 7);
const B = seance('b', 12_000, 3600, 4);
const C = seance('c', 5000, 1800, 5);
const COPIE = { ...A, id: 'z-copie', doublonDe: A.id };
const STRAVA = seance('z-strava', B.distanceM, 3600, 10, { origine: 'strava' });
interface Cas {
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

const CAS = [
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
const ADAPTATEURS = [adapterDepuisIntelligence, adapterDepuisLab, adapterDepuisDomaine] as const;
const PILES = ['intelligence', 'performance-lab', 'domaine'] as const;

function verifierLecture(lu: LectureScientifique, fixture: Cas): void {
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

describe('SCI-03 : douze fixtures sur le noyau et les trois adaptateurs réels', () => {
  it.each(CAS)('$id : lecture, comparabilité, provenance et permutation', (fixture) => {
    const options = optionsCanoniques(fenetreGlissante(JOUR, 7));
    expect(options.fenetre).toEqual(FENETRE);
    const lecture = lireChargeFoster(fixture.seances, options);
    verifierLecture(lecture, fixture);
    expect(lecture.provenance).toEqual({ pile: 'core', fonction: 'lireChargeFoster' });
    const permutees = [...fixture.seances].reverse();
    expect(lireChargeFoster(permutees, options)).toEqual(lecture);
    for (const [i, adapter] of ADAPTATEURS.entries()) {
      const charge = adapter(fixture.seances, JOUR).charge7;
      verifierLecture(charge, fixture);
      expect(lecturesEquivalentes(lecture, charge)).toBe(true);
      expect(charge.fenetre).toEqual(lecture.fenetre);
      expect(charge.sources).toEqual(lecture.sources);
      expect(charge.provenance).toEqual({ pile: PILES[i], fonction: `adaptateur-${PILES[i]}` });
      expect(adapter(permutees, JOUR).charge7).toEqual(charge);
    }
    const { retenues } = retenirSeances(fixture.seances, options);
    expect(retenues).toHaveLength(fixture.attendu.connues + fixture.attendu.inconnues);
    expect(chargeCumulee(retenues)).toEqual(fixture.attendu);
    expect(lireChargeFenetre(retenues)).toEqual({ ...fixture.attendu, comparable: valeurComparable(lecture) });
    expect(chargeComparable(retenues)).toBe(valeurComparable(lecture));
  });

  it('F02 : couverture 2/3 et F04 : couverture absente ne donnent jamais un total comparable', () => {
    const options = optionsCanoniques(FENETRE);
    const partielle = lireChargeFoster(CAS[1]!.seances, options);
    expect(partielle.connues / (partielle.connues + partielle.inconnues)).toBe(2 / 3);
    expect(valeurComparable(partielle)).toBeNull();
    expect(lireChargeFoster(CAS[3]!.seances, options)).toMatchObject({
      valeur: null,
      etat: 'vide',
      connues: 0,
      inconnues: 0,
    });
  });
});

// La fixture injecte des lignes internes (F06/F07/F12 hors contrat de saisie).
// Le cast de durée ne change pas les valeurs runtime ; undefined / NaN traversent
// la projection pure et JSON sérialise NaN en null. Aucun formulaire n'est simulé.
function ligneStockee(s: FixtureSeance): SortieStockee {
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
function lireProjection(sorties: SortieStockee[]) {
  return versJournalPourIa(sorties);
}
function assemblage(sorties: ReturnType<typeof lireProjection>) {
  return assemblerIntelligenceEtContrat({
    aujourdhui: JOUR,
    sorties,
    accordRecuperation: false,
    bilans: [],
    distanceCibleM: null,
    discipline: null,
    objectif: null,
    versionProfil: null,
    tests: [],
    seancesManquees: null,
  });
}

describe('SCI-03 : projection réelle du journal et moteur Intelligence', () => {
  it.each(CAS)('$id : filtres et marqueurs calculés par le journal, puis charge native et canonique', (fixture) => {
    const lignes = fixture.seances.map(ligneStockee);
    const projection = lireProjection(lignes);
    const { instantane, contrat } = assemblage(projection);
    expect(projection).toHaveLength(lignes.length);
    if (fixture.id === 'F08') {
      expect(projection.find((s) => s.id === COPIE.id)?.doublonDe).toBe(A.id);
    }
    if (fixture.id === 'F09') {
      // La sortie Strava ressemble exactement à B, mais ne doit pas en installer le doublon.
      expect(projection.find((s) => s.id === B.id)?.doublonDe).toBeNull();
    }
    verifierLecture(contrat.charge7, fixture);
    expect({
      valeur: instantane.charge7,
      etat: instantane.charge7Etat,
      connues: instantane.charge7Connues,
      inconnues: instantane.charge7Inconnues,
    }).toEqual(fixture.attendu);
    // Le moteur natif expose un compteur Strava du journal global, également dans ces fixtures.
    expect(instantane.stravaExclues).toBe(fixture.sources.stravaExclues);
    expect(assemblage(lireProjection([...lignes].reverse())).contrat.charge7).toEqual(contrat.charge7);
  });
});

describe('SCI-03 : trois services réels sur stockage JSON jetable', () => {
  it.each(CAS)('$id : même périmètre projeté persisté, sans réécriture', async (fixture) => {
    const base = await stockageJsonDeTest();
    const { stockage } = base;
    // F10 : le 27 UTC à 02 h est encore le 26 à Montréal.
    const maintenant = new Date(fixture.id === 'F10' ? '2026-12-27T02:00:00.000Z' : '2026-12-26T15:00:00.000Z');
    const options = { stockage, maintenant };
    try {
      await insererUsagers(stockage, usagerDeTest('sci03-ana'), usagerDeTest('sci03-temoin'));
      await stockage.transaction(async (d) => {
        for (const s of fixture.seances) await d.sorties.inserer(ligneStockee(s));
        await d.sorties.inserer({ ...ligneStockee(C), id: 'temoin', auteurId: 'sci03-temoin' });
      });
      const lireStock = () => stockage.lire((d) => d.sorties.deAuteur('sci03-ana'));
      const avant = await lireStock();
      expect(avant).toHaveLength(fixture.seances.length);
      if (fixture.id === 'F06') expect(avant.find((s) => s.id === 'd')?.dureeS).toBeUndefined();
      if (fixture.id === 'F07') expect(avant.find((s) => s.id === 'd')?.rpe).toBe(11);
      if (fixture.id === 'F12') expect(avant.find((s) => s.id === 'd')?.dureeS).toBeNull();
      const intel = await lireContratIntelligenceDe('sci03-ana', options);
      const lab = await lireContratLabDe('sci03-ana', options);
      const domaine = await lireContratDomaineDe('sci03-ana', options);
      const lectures = [intel.canonique.charge7, lab.lab.charge7, domaine.canonique.charge7];
      for (const [i, lecture] of lectures.entries()) {
        verifierLecture(lecture, fixture);
        expect(lecture.provenance.pile).toBe(PILES[i]);
        expect(lecturesEquivalentes(lectures[0]!, lecture)).toBe(true);
      }
      expect(intel.chargeNative).toMatchObject(fixture.attendu);
      expect(await lireStock()).toEqual(avant);
      const temoin = await lireContratIntelligenceDe('sci03-temoin', options);
      expect(temoin.canonique.charge7).toMatchObject({ valeur: 150, etat: 'complete', connues: 1, inconnues: 0 });
    } finally {
      await base.fermer();
    }
  });
});
