import { describe, expect, it } from 'vitest';
import { assemblerLab, type SortieLab } from '@/lib/performance-lab/assemblage';
import { ecartPrevuRealise, prevuDuJour, seancesCompatibles, tempsEcouleS } from '@/lib/performance-lab/analyse';
import { avisVisibleAthlete, planApplicable } from '@/lib/performance-lab/coaching';
import { aucunFournisseurConnecte, MATRICE_CONNECTEURS } from '@/lib/performance-lab/connecteurs-matrice';
import { testUtilisable, validerResultatTest } from '@/lib/performance-lab/essais';
import { comparerResultat, DISTANCES_RACE, lirePassagesStockes, passagesObjectif } from '@/lib/performance-lab/race';
import { ecartPourcent, fenetreSemaine } from '@/lib/performance-lab/semaine';
import { allureSecParKm, depuisMetres, metresDepuis } from '@/lib/performance-lab/unites';
import { jourDans } from '@/lib/domain/fuseaux';
import { formaterAllure } from '@/lib/domain/temps';

const COURSE = {
  sport: 'course' as const,
  terrain: 'route' as const,
  type: 'facile',
  origine: 'fichier' as const,
};

function sortie(partiel: Partial<SortieLab> & Pick<SortieLab, 'id' | 'date' | 'distanceM' | 'dureeS'>): SortieLab {
  return { ...COURSE, doublonDe: null, ...partiel };
}

describe('cas de recette du 25 décembre 2026', () => {
  const dix = sortie({ id: 'dix', date: '2026-12-21', distanceM: 10_000, dureeS: 2400 });
  const cinq = sortie({ id: 'cinq', date: '2026-12-23', distanceM: 5000, dureeS: 1200, origine: 'saisie' });
  const doublon = sortie({
    id: 'dix-bis',
    date: '2026-12-21',
    distanceM: 10_000,
    dureeS: 2400,
    doublonDe: 'dix',
  });
  const avant = sortie({ id: 'avant', date: '2026-12-16', distanceM: 12_000, dureeS: 3000 });

  it('après dédoublonnage : 15 km, 4:00/km, premier effort 1 min plus court, +25 %', () => {
    const lab = assemblerLab({
      aujourdhui: '2026-12-25',
      sorties: [dix, cinq, doublon, avant],
      prevus: [{ date: '2026-12-21', dureeS: 2460, distanceM: 10_000 }],
      course: null,
      avis: { texte: 'Brouillon invisible', date: '2026-12-24', statut: 'brouillon' },
    });
    expect(lab.version).toBe(1);
    expect(lab.etat).toBe('pret');
    expect(lab.semaine).toEqual({
      debut: '2026-12-21',
      fin: '2026-12-25',
      metres: 15_000,
      precedentMetres: 12_000,
    });
    expect(ecartPourcent(lab.semaine.metres, lab.semaine.precedentMetres)).toBe(25);
    expect(lab.seances.map((s) => s.id)).toEqual(['cinq', 'dix']);
    expect(lab.seances.find((s) => s.id === 'dix')).toMatchObject({
      metres: 10_000,
      dureeS: 2400,
      prevuS: 2460,
      source: 'mesuree',
    });
    expect(lab.seances.find((s) => s.id === 'cinq')?.source).toBe('declaree');
    const duree = lab.seances.reduce((t, s) => t + s.dureeS, 0);
    expect(formaterAllure(allureSecParKm(lab.semaine.metres, duree) ?? 0)).toBe('4:00 /km');
    expect(ecartPrevuRealise(2400, 2460)?.deltaS).toBe(-60);
    expect(lab.avisCoach).toBeNull();
    expect(lab.seances.some((s) => s.id === 'dix-bis')).toBe(false);
  });
});

describe('semaine, fuseaux et unités', () => {
  it('va du lundi au jour fourni, période précédente arrêtée au même jour', () => {
    expect(fenetreSemaine('2026-12-25')).toEqual({
      debut: '2026-12-21',
      fin: '2026-12-25',
      precedentDebut: '2026-12-14',
      precedentFin: '2026-12-18',
    });
    expect(fenetreSemaine('2026-12-21')?.fin).toBe('2026-12-21');
  });

  it('garde dimanche et lundi distincts à Montréal, Paris et Tokyo', () => {
    expect(jourDans('2026-12-21T04:30:00.000Z', 'America/Montreal')).toBe('2026-12-20');
    expect(jourDans('2026-12-21T05:00:00.000Z', 'America/Montreal')).toBe('2026-12-21');
    expect(jourDans('2026-12-20T23:30:00.000Z', 'Europe/Paris')).toBe('2026-12-21');
    expect(jourDans('2026-12-20T15:30:00.000Z', 'Asia/Tokyo')).toBe('2026-12-21');
  });

  it('compte dimanche dans la semaine d’avant et lundi dans la semaine en cours', () => {
    const dimanche = sortie({ id: 'dim', date: '2026-12-20', distanceM: 8000, dureeS: 2400 });
    const lundi = sortie({ id: 'lun', date: '2026-12-21', distanceM: 5000, dureeS: 1500 });
    const vendredi = assemblerLab({
      aujourdhui: '2026-12-25',
      sorties: [dimanche, lundi],
      prevus: [],
      course: null,
      avis: null,
    });
    // Semaine incomplète lundi-vendredi : le dimanche 20 n’entre ni dans la semaine ni dans la période d’avant arrêtée au vendredi.
    expect(vendredi.semaine).toEqual({
      debut: '2026-12-21',
      fin: '2026-12-25',
      metres: 5000,
      precedentMetres: 0,
    });
    const dimancheSuivant = assemblerLab({
      aujourdhui: '2026-12-27',
      sorties: [dimanche, lundi],
      prevus: [],
      course: null,
      avis: null,
    });
    expect(dimancheSuivant.semaine).toEqual({
      debut: '2026-12-21',
      fin: '2026-12-27',
      metres: 5000,
      precedentMetres: 8000,
    });
    expect(dimancheSuivant.seances.map((s) => s.id)).toEqual(['lun']);
  });

  it('convertit km et miles sans inventer de séance', () => {
    expect(metresDepuis(15, 'km')).toBe(15_000);
    expect(depuisMetres(15_000, 'km')).toBe(15);
    expect(depuisMetres(1609.344, 'mi')).toBe(1);
    expect(metresDepuis(1, 'mi')).toBe(1609.344);
    expect(depuisMetres(15_000, 'mi')).toBeCloseTo(9.320568, 5);
  });

  it('distingue vide, prévu inconnu et valeur nulle', () => {
    const vide = assemblerLab({
      aujourdhui: '2026-12-25',
      sorties: [],
      prevus: [],
      course: null,
      avis: null,
    });
    expect(vide.etat).toBe('vide');
    expect(vide.semaine.metres).toBe(0);
    expect(vide.semaine.precedentMetres).toBeNull();
    const sansPrevu = assemblerLab({
      aujourdhui: '2026-12-25',
      sorties: [sortie({ id: 'a', date: '2026-12-22', distanceM: 5000, dureeS: 1500 })],
      prevus: [],
      course: null,
      avis: null,
    });
    expect(sansPrevu.seances[0]?.prevuS).toBeNull();
    expect(sansPrevu.semaine.precedentMetres).toBe(0);
  });
});

describe('analyse, Race Lab, tests et coach', () => {
  it('ne rapproche le prévu que s’il est fiable', () => {
    const une = sortie({ id: 'a', date: '2026-12-21', distanceM: 10_000, dureeS: 2400 });
    expect(prevuDuJour('2026-12-21', [une], [{ date: '2026-12-21', dureeS: 2460, distanceM: 10_000 }])).toBe(2460);
    const deux = sortie({ id: 'b', date: '2026-12-21', distanceM: 5000, dureeS: 1200 });
    expect(
      prevuDuJour('2026-12-21', [une, deux], [{ date: '2026-12-21', dureeS: 2460, distanceM: 10_000 }]),
    ).toBeNull();
  });

  it('compare des séances compatibles et sépare effort et temps écoulé', () => {
    const a = sortie({ id: 'a', date: '2026-12-21', distanceM: 10_000, dureeS: 2400 });
    const b = sortie({ id: 'b', date: '2026-12-14', distanceM: 10_100, dureeS: 2410 });
    const trail = sortie({ id: 'c', date: '2026-12-14', distanceM: 10_000, dureeS: 2400, terrain: 'sentier' });
    expect(seancesCompatibles(a, b)).toBe(true);
    expect(seancesCompatibles(a, trail)).toBe(false);
    // L'ordre choisi à l'écran ne change pas la réponse, à la limite non plus.
    for (const [distanceM, attendu] of [
      [9800, true],
      [10_204, true],
      [9799, false],
      [10_205, false],
    ] as const) {
      const autre = { ...a, distanceM };
      expect([seancesCompatibles(a, autre), seancesCompatibles(autre, a)], `${distanceM}`).toEqual([attendu, attendu]);
    }
    expect(tempsEcouleS(null, 2400)).toBeNull();
    expect(tempsEcouleS('2026-12-21T12:00:00.000Z', 2400)).toBe(2400);
  });

  it('calcule les passages du 10 km, du semi et du marathon avec arrondi final', () => {
    expect(DISTANCES_RACE).toEqual({ dixKm: 10_000, semi: 21_097.5, marathon: 42_195 });
    const dix = passagesObjectif(10_000, 2400);
    expect(dix?.at(-1)).toMatchObject({ km: 10, tempsCumule: 2400, nature: 'estimation' });
    const semi = passagesObjectif(21_097.5, 5400);
    expect(semi?.at(-1)?.km).toBe(21.1);
    expect(semi?.at(-1)?.tempsCumule).toBe(5400);
    const marathon = passagesObjectif(42_195, 10_800);
    expect(marathon?.at(-1)?.tempsCumule).toBe(10_800);
    expect(comparerResultat({ date: '2026-12-28', distanceM: 10_000, objectifS: 2400, resultatS: 2460 })).toEqual({
      objectifS: 2400,
      resultatS: 2460,
      deltaS: 60,
      natureResultat: 'mesure',
    });
    expect(dix).not.toBeNull();
    expect(lirePassagesStockes({ v: 1, nature: 'estimation', items: dix ?? [] })).toEqual(dix);
    expect(lirePassagesStockes({ items: [{ km: '10', tempsCumule: 2400 }] })).toEqual([]);
    expect(lirePassagesStockes(null)).toEqual([]);
  });

  it('exige une validation humaine avant d’utiliser un test', () => {
    const brut = {
      protocole: '10km',
      contexte: 'Piste fictive',
      date: '2026-12-14',
      distanceM: 10_000,
      dureeS: 2520,
      valideHumain: false,
    };
    const resultat = validerResultatTest(brut);
    expect(resultat).not.toBeNull();
    expect(testUtilisable(resultat!)).toBe(false);
    expect(testUtilisable({ ...resultat!, valideHumain: true })).toBe(true);
  });

  it('ne montre à l’athlète que l’avis publié, et n’applique un plan qu’après accord', () => {
    expect(avisVisibleAthlete({ texte: 'Brouillon', date: '2026-12-22', statut: 'brouillon' })).toBeNull();
    expect(avisVisibleAthlete({ texte: 'Publié', date: '2026-12-22', statut: 'publie' })).toEqual({
      texte: 'Publié',
      date: '2026-12-22',
    });
    expect(planApplicable(null)).toBe(false);
    expect(planApplicable('refusee')).toBe(false);
    expect(planApplicable('acceptee')).toBe(true);
  });

  it('n’inscrit aucun fournisseur comme connecté', () => {
    expect(aucunFournisseurConnecte()).toBe(true);
    expect(MATRICE_CONNECTEURS.map((l) => l.id)).toEqual([
      'fichier',
      'garmin',
      'coros',
      'polar',
      'suunto',
      'fitbit',
      'healthkit',
      'health-connect',
      'strava',
    ]);
    expect(MATRICE_CONNECTEURS.find((l) => l.id === 'garmin')?.etatProduit).toBe('non_connecte');
  });
});
