import { describe, expect, it } from 'vitest';
import { deniveleTrace, parserGpx } from '@/lib/domain/traces';
import { ErreurParcours, lireParcours } from '@/lib/performance-lab/parcours';
import {
  ecrireProfil,
  lireProfil,
  lireStrategie,
  POINTS_PROFIL,
  TRONCONS_MAX,
  type Troncon,
} from '@/lib/performance-lab/strategie';
import { champsDuParcours, saisieDepuis } from '@/lib/performance-lab/strategies-gardees';
import { cote, enGpx, gpxDeTest, pointsGpx } from '../partages/parcours-gpx';

const raisonDe = (xml: string, ecrite: number | null = null): string => {
  try {
    lireParcours(xml, ecrite);
    return 'lu';
  } catch (erreur) {
    return erreur instanceof ErreurParcours ? erreur.raison : `autre : ${String(erreur)}`;
  }
};
const km = (metres: number) => String(metres / 1000).replace('.', ',');

/** Suite pseudo-aléatoire reproductible, entre 0 et 1. */
const suite = (graine: number) => () => {
  graine = (graine * 1_103_515_245 + 12_345) % 2_147_483_648;
  return graine / 2_147_483_648;
};

/** Somme des écarts au carré, sans la formule du code : chaque kilomètre comparé à la montée moyenne de son tronçon. */
function ecartDe(kilometres: readonly Troncon[], coupes: readonly number[]): number {
  let total = 0;
  for (let i = 0; i + 1 < coupes.length; i += 1) {
    const dans = kilometres.slice(coupes[i], coupes[i + 1]);
    const somme = (de: (k: Troncon) => number) => dans.reduce((a, k) => a + de(k), 0);
    const moyenne = somme((k) => k.monteeM) / somme((k) => k.distanceM);
    total += somme((k) => k.distanceM * (k.monteeM / k.distanceM - moyenne) ** 2);
  }
  return total;
}

/** Toutes les façons de couper `n` kilomètres en `parts` tronçons. */
function coupesPossibles(n: number, parts: number, debut = 0): number[][] {
  if (parts === 1) return [[debut, n]];
  return Array.from({ length: n - debut - parts + 1 }, (_, i) => debut + 1 + i).flatMap((fin) =>
    coupesPossibles(n, parts - 1, fin).map((suivantes) => [debut, ...suivantes]),
  );
}

describe('parcours d’une course lu dans un fichier GPX', () => {
  it('coupe à des kilomètres entiers, là où la montée change', () => {
    const lu = lireParcours(gpxDeTest({ metres: 10_000, altitude: cote(4000, 6000, 100) }), null);
    expect(lu.troncons).toEqual([
      { distanceM: 4000, monteeM: 0 },
      { distanceM: 2000, monteeM: 100 },
      { distanceM: 4000, monteeM: 0 },
    ]);
    expect(lu.distanceM).toBe(10_000);
    expect(lu.mesureM).toBeCloseTo(10_000, 0);
    expect(lu.profil).toHaveLength(POINTS_PROFIL);
    expect([lu.profil[0], lu.profil[40], lu.profil[50], lu.profil[60], lu.profil.at(-1)]).toEqual([
      10, 10, 60, 110, 110,
    ]);
  });

  it('garde toute la montée du fichier, celle que le journal compterait, quel que soit le relief', () => {
    for (let graine = 1; graine <= 40; graine += 1) {
      const hasard = suite(graine);
      const metres = 1500 + Math.floor(hasard() * 40_000);
      const [a, b, c] = [hasard() * 80, 400 + hasard() * 3000, hasard() * 12];
      const altitude = (m: number) => 200 + a * Math.sin(m / b) + c * Math.sin(m / 90);
      const xml = gpxDeTest({ metres, altitude, pas: 37 });
      const { troncons, distanceM } = lireParcours(xml, null);
      const somme = (de: (t: Troncon) => number) => troncons.reduce((total, t) => total + de(t), 0);
      expect(
        somme((t) => t.monteeM),
        `graine ${graine}`,
      ).toBe(deniveleTrace(parserGpx(xml)).dPlusM);
      expect(somme((t) => t.distanceM)).toBeCloseTo(distanceM, 6);
      expect(troncons.length).toBeGreaterThanOrEqual(2);
      expect(troncons.length).toBeLessThanOrEqual(TRONCONS_MAX);
      let finM = 0;
      for (const { distanceM: longueur, monteeM } of troncons.slice(0, -1)) {
        expect((finM += longueur) % 1000).toBe(0);
        expect(Number.isInteger(monteeM) && monteeM >= 0).toBe(true);
      }
    }
  });

  it('aucune autre coupe en autant de tronçons ne suit mieux la montée, et il n’y en a pas un de trop', () => {
    for (let graine = 1; graine <= 25; graine += 1) {
      const hasard = suite(graine * 97);
      // Quatre mètres au moins d'un point au suivant : la règle des 3 mètres compte alors chaque côte en entier.
      const montees = Array.from({ length: 9 }, () => (hasard() < 0.35 ? 0 : 80 * Math.floor(hasard() * 9)));
      const cumuls = montees.reduce<number[]>((liste, m) => [...liste, liste.at(-1)! + m], [0]);
      const altitude = (m: number) => {
        const rang = Math.min(Math.floor(m / 1000), montees.length - 1);
        return cumuls[rang]! + (montees[rang]! * (m - rang * 1000)) / 1000;
      };
      if (new Set(cumuls).size === 1) continue;
      const kilometres = montees.map((monteeM) => ({ distanceM: 1000, monteeM }));
      const { troncons } = lireParcours(gpxDeTest({ metres: 9000, altitude, pas: 50 }), null);
      const coupes = troncons.reduce<number[]>((liste, t) => [...liste, liste.at(-1)! + t.distanceM / 1000], [0]);
      const meilleur = (parts: number) =>
        Math.min(...coupesPossibles(9, parts).map((essai) => ecartDe(kilometres, essai)));
      const tout = ecartDe(kilometres, [0, 9]);
      expect(ecartDe(kilometres, coupes), `graine ${graine}`).toBeCloseTo(meilleur(troncons.length), 9);
      if (troncons.length < TRONCONS_MAX) expect(meilleur(troncons.length)).toBeLessThanOrEqual(tout / 10 + 1e-9);
      if (troncons.length > 2) expect(meilleur(troncons.length - 1)).toBeGreaterThan(tout / 10);
    }
  });

  it('un parcours sans montée comptée se coupe en deux moitiés', () => {
    const { troncons } = lireParcours(
      gpxDeTest({ metres: 10_000, altitude: (m) => 5 + (m % 200 === 0 ? 0 : 2) }),
      null,
    );
    expect(troncons).toEqual([
      { distanceM: 5000, monteeM: 0 },
      { distanceM: 5000, monteeM: 0 },
    ]);
  });

  it('garde la distance de la course quand le fichier la mesure à 2 % près, et y ramène les kilomètres', () => {
    // Le fichier mesure 10,15 km : la côte du 4e au 6e kilomètre officiel y va de 4,06 à 6,09 km.
    const xml = gpxDeTest({ metres: 10_150, altitude: cote(4060, 6090, 100), pas: 10.15 });
    expect(lireParcours(xml, null)).toMatchObject({
      distanceM: 10_000,
      troncons: [
        { distanceM: 4000, monteeM: 0 },
        { distanceM: 2000, monteeM: 100 },
        { distanceM: 4000, monteeM: 0 },
      ],
    });
    const distance = (metres: number, ecrite: number | null) =>
      lireParcours(gpxDeTest({ metres, altitude: cote(1000, 2000, 50) }), ecrite).distanceM;
    expect(distance(10_150, 10_100)).toBe(10_100);
    expect(distance(10_150, 42_195)).toBe(10_000);
    expect(distance(21_400, null)).toBe(21_097.5);
    expect(distance(41_500, null)).toBe(42_195);
    // Aucune distance officielle à 2 % près : la mesure, arrondie à dix mètres.
    expect(distance(23_437, null)).toBe(23_440);
    expect(distance(23_437, 23_900)).toBe(23_900);
    expect(distance(23_437, 24_000)).toBe(23_440);
  });

  it('lit une route sans trace, plusieurs segments, et ignore les heures', () => {
    const cotes = { metres: 6000, altitude: cote(2000, 4000, 80) };
    const attendu = lireParcours(gpxDeTest(cotes), null).troncons;
    expect(lireParcours(enGpx(`<rte>${pointsGpx(cotes, 'rtept')}</rte>`), null).troncons).toEqual(attendu);
    const memeHeure = { ...cotes, suite: '<time>1970-01-01T00:00:00Z</time>' };
    expect(lireParcours(gpxDeTest(memeHeure), null).troncons).toEqual(attendu);
    const [debut, fin] = [pointsGpx(cotes).slice(0, pointsGpx(cotes).indexOf('<ele>50')), pointsGpx(cotes)];
    const coupe = debut.lastIndexOf('<trkpt');
    const deux = `${fin.slice(0, coupe)}</trkseg><trkseg>${fin.slice(coupe)}`;
    const lu = lireParcours(enGpx(`<trk><trkseg>${deux}</trkseg></trk>`), null);
    // Entre deux segments, la distance n'est pas comptée, comme dans le journal : ici, cent mètres de moins.
    expect(lu.mesureM).toBeCloseTo(5900, 0);
  });

  it('dit pourquoi un fichier ne donne aucun parcours, sans rien inventer', () => {
    const trace = (points: string) => `<trk><trkseg>${points}</trkseg></trk>`;
    const plat = { metres: 3000, altitude: () => 12 };
    const bon = { metres: 3000, altitude: cote(1000, 2000, 40) };
    expect(raisonDe('<gpx><trk>')).toBe('illisible');
    expect(raisonDe('ceci n’est pas un fichier GPX')).toBe('illisible');
    expect(raisonDe(`<!DOCTYPE gpx [<!ENTITY a "b">]>${gpxDeTest(bon)}`)).toBe('illisible');
    expect(raisonDe(enGpx('<wpt lat="46" lon="-73"><ele>3</ele></wpt>'))).toBe('sansTrace');
    expect(raisonDe(enGpx(trace('<trkpt lat="46" lon="-73"><ele>3</ele></trkpt>')))).toBe('sansTrace');
    expect(raisonDe(enGpx(trace(pointsGpx(bon)) + trace(pointsGpx(bon))))).toBe('plusieurs');
    expect(raisonDe(gpxDeTest({ metres: 3000 }))).toBe('altitudes');
    expect(raisonDe(gpxDeTest(plat))).toBe('altitudes');
    const sansUnQuart = pointsGpx(bon).replace(/(<ele>[^<]*<\/ele>)((?:.*?<\/trkpt>){3})/g, '$2');
    expect(raisonDe(enGpx(trace(sansUnQuart)))).toBe('altitudes');
    expect(raisonDe(gpxDeTest({ metres: 990, altitude: cote(100, 500, 40) }))).toBe('court');
    expect(raisonDe(gpxDeTest({ metres: 320_000, altitude: cote(1000, 90_000, 900), pas: 1000 }))).toBe('long');
    expect(raisonDe(gpxDeTest(bon))).toBe('lu');
  });

  it('remplit le formulaire, efface les lignes en trop, et le calcul relit le même parcours', () => {
    const lu = lireParcours(gpxDeTest({ metres: 10_000, altitude: cote(4000, 6000, 100) }), null);
    const champs = champsDuParcours(lu, km);
    expect(champs).toMatchObject({ distance: '10', fin1: '4', montee1: '0', fin2: '6', montee2: '100', fin3: '' });
    expect(champs).toMatchObject({ montee3: '', fin5: '', montee5: '', monteeArrivee: '0' });
    const relue = lireStrategie({ ...champs, temps: '50:00', terrain: 'route' });
    expect(relue).toEqual({
      ...{ distanceM: 10_000, tempsS: 3000, terrain: 'route' },
      ...{ troncons: lu.troncons, profil: lu.profil },
    });
    if ('erreurs' in relue) throw new Error('Parcours refusé.');
    expect(saisieDepuis(relue, { km, temps: () => '50:00' })).toEqual({ ...champs, temps: '50:00', terrain: 'route' });
    // Un semi : 21,0975 km dans le champ, et le même profil au retour.
    const semi = lireParcours(gpxDeTest({ metres: 21_150, altitude: cote(3000, 9000, 150) }), null);
    const lueSemi = lireStrategie({ ...champsDuParcours(semi, km), temps: '1:45:00', terrain: 'route' });
    expect(lueSemi).toMatchObject({ distanceM: 21_098, profil: semi.profil });
  });
});

describe('profil d’altitude dans l’adresse', () => {
  const altitudes = Array.from({ length: POINTS_PROFIL }, (_, i) => i - 5);

  it('revient tel quel, pour sa distance seulement', () => {
    const ecrit = ecrireProfil(10_000, altitudes);
    expect(ecrit).toMatch(/^10000\.-5\.-4\./);
    expect(encodeURIComponent(ecrit)).toBe(ecrit);
    expect(lireProfil(ecrit, 10_000)).toEqual(altitudes);
    expect(lireProfil(ecrit, 10_001)).toBeNull();
  });

  it.each([
    ['absent', ''],
    ['trop court', ecrireProfil(10_000, altitudes.slice(1))],
    ['trop long', ecrireProfil(10_000, [...altitudes, 3])],
    ['altitude impossible', ecrireProfil(10_000, [12_000, ...altitudes.slice(1)])],
    ['texte', ecrireProfil(10_000, altitudes).replace('.-4.', '.<b>.')],
    ['vide', ecrireProfil(10_000, altitudes).replace('.-4.', '..')],
  ])('un profil %s est ignoré, sans gêner le calcul', (_cas, profil) => {
    expect(lireProfil(profil, 10_000)).toBeNull();
    const lue = lireStrategie({
      ...{ distance: '10', temps: '50:00', terrain: 'route', fin1: '4', montee1: '20', monteeArrivee: '0', profil },
    });
    expect(lue).toMatchObject({ distanceM: 10_000 });
    expect(lue).not.toHaveProperty('profil');
  });
});
