/**
 * Confidentialité des positions GPS (C4) : réglages gardés dans le navigateur, masquage du début, de la fin et des
 * zones, centre de zone décalé, tracé sans coordonnées, résumé sans positions. Traces fictives uniquement.
 */
import { describe, expect, it } from 'vitest';
import {
  cheminTrace,
  chiffresImport,
  creerZone,
  lireReglagesGps,
  masquerTrace,
  POINTS_DESSINES_MAX,
  REGLAGES_GPS_PAR_DEFAUT,
  resumerSansPositions,
  VERSION_REGLAGES_GPS,
  ZONES_MAX,
  type ZoneConfidentialite,
} from '@/lib/domain/confidentialite-gps';
import { distanceHaversineM, type PointTrace } from '@/lib/domain/traces';

/** Ligne droite vers le nord : un point tous les 0,001° de latitude, soit environ 111,2 m. */
function ligne(n: number, depart = { lat: 45.5, lon: -73.6 }): PointTrace[] {
  return Array.from({ length: n }, (_, i) => ({
    lat: depart.lat + i * 0.001,
    lon: depart.lon,
    t: Date.UTC(2026, 11, 10, 12, 0, i * 30),
    ele: 30 + i,
  }));
}

const MAINTENANT = new Date('2026-12-13T15:00:00.000Z');

function zone(champs: Partial<ZoneConfidentialite> = {}): ZoneConfidentialite {
  return { id: 'zone-1', lat: 45.51, lon: -73.6, rayonM: 200, creeLe: MAINTENANT.toISOString(), ...champs };
}

describe('réglages de confidentialité GPS gardés dans le navigateur', () => {
  it('sans réglage lisible : aucun choix fait, début et fin masqués sur 200 m, aucune zone', () => {
    for (const brut of [undefined, null, 'texte', 42, [], { version: 99 }, { version: '1' }]) {
      expect(lireReglagesGps(brut)).toEqual(REGLAGES_GPS_PAR_DEFAUT);
    }
    expect(REGLAGES_GPS_PAR_DEFAUT).toEqual({
      version: VERSION_REGLAGES_GPS,
      utiliserPositions: null,
      masqueDepartArriveeM: 200,
      zones: [],
    });
    // Chaque lecture rend sa propre liste : modifier l'une ne touche pas les réglages par défaut.
    lireReglagesGps(null).zones.push(zone());
    expect(REGLAGES_GPS_PAR_DEFAUT.zones).toEqual([]);
  });

  it('relit des réglages valables à l’identique', () => {
    const reglages = { version: 1, utiliserPositions: true, masqueDepartArriveeM: 500, zones: [zone()] };
    expect(lireReglagesGps(JSON.parse(JSON.stringify(reglages)))).toEqual(reglages);
    expect(lireReglagesGps({ ...reglages, utiliserPositions: false }).utiliserPositions).toBe(false);
  });

  it('écarte une zone mal formée, garde les autres, et borne leur nombre', () => {
    const mauvaises = [
      zone({ id: '' }),
      zone({ id: 'a b' }),
      zone({ lat: 91 }),
      zone({ lon: Number.NaN }),
      { ...zone(), rayonM: 300 },
      zone({ creeLe: 'hier' }),
      'zone',
    ];
    const bonnes = Array.from({ length: ZONES_MAX + 3 }, (_, i) => zone({ id: `zone-${i}` }));
    const lus = lireReglagesGps({
      version: 1,
      utiliserPositions: 'oui',
      masqueDepartArriveeM: 300,
      zones: [...mauvaises, ...bonnes],
    });
    expect(lus.utiliserPositions).toBeNull();
    expect(lus.masqueDepartArriveeM).toBe(200);
    expect(lus.zones.map((z) => z.id)).toEqual(bonnes.slice(0, ZONES_MAX).map((z) => z.id));
  });
});

describe('masquage d’une trace', () => {
  it('sans masque ni zone, la trace reste entière, en un seul tronçon', () => {
    const points = ligne(21);
    expect(masquerTrace(points, { masqueDepartArriveeM: 0, zones: [] })).toEqual({
      troncons: [points],
      visibles: 21,
      masques: 0,
    });
  });

  it('masque les premiers et derniers mètres parcourus', () => {
    const points = ligne(21);
    // 200 m : les points à 0 et 111 m du départ, et à 0 et 111 m de l'arrivée.
    const resultat = masquerTrace(points, { masqueDepartArriveeM: 200, zones: [] });
    expect(resultat.masques).toBe(4);
    expect(resultat.troncons).toEqual([points.slice(2, 19)]);
  });

  it('masque les points d’une zone, bord compris, et coupe la trace en tronçons', () => {
    const points = ligne(21);
    const autourDuMilieu = zone({ lat: points[10]?.lat ?? 0, rayonM: 200 });
    const resultat = masquerTrace(points, { masqueDepartArriveeM: 0, zones: [autourDuMilieu] });
    // Points à 0 et 111 m du centre masqués ; ceux à 222 m restent.
    expect(resultat.masques).toBe(3);
    expect(resultat.troncons).toEqual([points.slice(0, 9), points.slice(12)]);
    const auBord = points[12];
    if (!auBord) throw new Error('point absent');
    const rayonExact = distanceHaversineM(autourDuMilieu, auBord);
    expect(
      masquerTrace([auBord], { masqueDepartArriveeM: 0, zones: [{ ...autourDuMilieu, rayonM: 200 }] }).masques,
    ).toBe(rayonExact <= 200 ? 1 : 0);
  });

  it('un masque de 0 m ne cache ni le départ ni l’arrivée, même pour deux points', () => {
    const deux = ligne(2);
    expect(masquerTrace(deux, { masqueDepartArriveeM: 0, zones: [] }).visibles).toBe(2);
    expect(masquerTrace(deux, { masqueDepartArriveeM: 200, zones: [] }).visibles).toBe(0);
  });

  it('une trace plus courte que deux fois le masque est entièrement masquée', () => {
    const resultat = masquerTrace(ligne(4), { masqueDepartArriveeM: 200, zones: [] });
    expect(resultat).toEqual({ troncons: [], visibles: 0, masques: 4 });
    expect(masquerTrace([], { masqueDepartArriveeM: 200, zones: [] })).toEqual({
      troncons: [],
      visibles: 0,
      masques: 0,
    });
  });
});

describe('création d’une zone', () => {
  const depart = { lat: 45.5, lon: -73.6 };

  it('garde l’identifiant, le rayon et la date ; sans décalage, le centre est le point choisi', () => {
    expect(creerZone(depart, 400, { id: 'z1', maintenant: MAINTENANT, hasard: () => 0 })).toEqual({
      id: 'z1',
      lat: 45.5,
      lon: -73.6,
      rayonM: 400,
      creeLe: MAINTENANT.toISOString(),
    });
  });

  it('décale le centre d’au plus la moitié du rayon : le point choisi et ses abords restent masqués', () => {
    const tirages = [0.25, 1];
    const versLEst = creerZone(depart, 400, { id: 'z2', maintenant: MAINTENANT, hasard: () => tirages.shift() ?? 0 });
    expect(distanceHaversineM(depart, versLEst)).toBeCloseTo(200, 0);
    expect(versLEst.lat).toBeCloseTo(45.5, 5);
    expect(versLEst.lon).toBeGreaterThan(-73.6);

    for (let essai = 0; essai < 300; essai += 1) {
      const z = creerZone(depart, 800, { id: `z-${essai}`, maintenant: MAINTENANT, hasard: Math.random });
      expect(distanceHaversineM(depart, z)).toBeLessThanOrEqual(400.5);
      // Un point à 390 m du lieu choisi, dans n'importe quelle direction, reste dans la zone (masque de 0 m : seule
      // la zone peut cacher ces points).
      const cap = essai * 0.7;
      const proche = {
        lat: depart.lat + (390 / 111_195) * Math.cos(cap),
        lon: depart.lon + ((390 / 111_195) * Math.sin(cap)) / Math.cos((depart.lat * Math.PI) / 180),
      };
      expect(distanceHaversineM(depart, proche)).toBeCloseTo(390, -1);
      expect(masquerTrace([depart, proche], { masqueDepartArriveeM: 0, zones: [z] }).visibles).toBe(0);
    }
  });

  it('reste valable près de l’antiméridien', () => {
    const tirages = [0.25, 1];
    const z = creerZone({ lat: 0, lon: 179.9999 }, 1600, {
      id: 'z3',
      maintenant: MAINTENANT,
      hasard: () => tirages.shift() ?? 0,
    });
    expect(z.lon).toBeLessThan(-179.99);
    expect(z.lon).toBeGreaterThanOrEqual(-180);
  });
});

describe('tracé sans fond de carte', () => {
  it('rien à dessiner sans tronçon d’au moins deux points', () => {
    expect(cheminTrace([])).toBeNull();
    expect(cheminTrace([ligne(1), ligne(1, { lat: 46, lon: -73 })])).toBeNull();
  });

  it('ne contient que des valeurs de 0 à 100, jamais une coordonnée, un tronçon par commande M', () => {
    const points = ligne(21);
    const chemin = cheminTrace([points.slice(0, 9), points.slice(12)]);
    expect(chemin).not.toBeNull();
    expect(chemin).not.toMatch(/45\.5|73\.6/);
    expect(chemin?.match(/M/g)).toHaveLength(2);
    const nombres = (chemin ?? '')
      .split(/[ML ]+/)
      .filter(Boolean)
      .map(Number);
    expect(nombres.every((n) => Number.isFinite(n) && n >= 0 && n <= 100)).toBe(true);
  });

  it('allège une longue trace', () => {
    const longue = ligne(5000);
    const commandes = cheminTrace([longue])?.match(/[ML]/g) ?? [];
    expect(commandes.length).toBeLessThanOrEqual(POINTS_DESSINES_MAX + 1);
    expect(commandes.length).toBeGreaterThan(POINTS_DESSINES_MAX / 2);
  });
});

describe('chiffres selon le choix exprès', () => {
  const avecFc = ligne(21).map((p, i) => ({ ...p, fc: 140 + i }));
  const ailleurs = avecFc.map((p, i) => ({ ...p, lat: -33.9 - i * 0.002, lon: 151.2 + i * 0.003 }));
  const gpx = { points: avecFc, distanceTotaleM: null, dureeTotaleS: null };

  it('sans accord, aucune position n’entre dans le calcul : mêmes chiffres où que la trace se trouve', () => {
    const sans = chiffresImport(gpx, false);
    expect(chiffresImport({ ...gpx, points: ailleurs }, false)).toEqual(sans);
    expect(sans).toEqual({
      positionsUtilisees: false,
      distanceM: null,
      dureeS: 600,
      allureSKm: null,
      dPlusM: 18,
      dMoinsM: 0,
      fcMoyenne: 150,
      fcMax: 160,
      cadenceMoyenne: null,
      debut: '2026-12-10T12:00:00.000Z',
      kilometres: [],
      profil: [],
    });
  });

  it('sans accord, la distance vient des totaux de la montre, s’il y en a', () => {
    const fit = { points: avecFc, distanceTotaleM: 2000.4, dureeTotaleS: 590.6 };
    expect(chiffresImport(fit, false)).toMatchObject({ distanceM: 2000, dureeS: 600, allureSKm: 300 });
    // Sans horodatage, la durée des totaux sert.
    const sansHeure = { ...fit, points: avecFc.map((p) => ({ ...p, t: undefined })) };
    expect(chiffresImport(sansHeure, false)).toMatchObject({ dureeS: 591, debut: null });
  });

  it('avec accord, distance, allure par kilomètre et profil viennent des positions, sans coordonnée', () => {
    const avec = chiffresImport(gpx, true);
    expect(avec.positionsUtilisees).toBe(true);
    expect(avec.distanceM).toBeGreaterThan(2200);
    expect(avec.distanceM).toBeLessThan(2250);
    expect(avec.kilometres).toHaveLength(2);
    expect(avec.profil.length).toBeGreaterThan(1);
    expect(JSON.stringify(avec)).not.toMatch(/45\.5|73\.6/);
    expect(chiffresImport({ ...gpx, points: ailleurs }, true).distanceM).not.toBe(avec.distanceM);
  });

  it('avec accord mais sans trace (montre sans GPS), les totaux servent', () => {
    expect(chiffresImport({ points: [], distanceTotaleM: 5000, dureeTotaleS: 1500 }, true)).toMatchObject({
      positionsUtilisees: false,
      distanceM: 5000,
      dureeS: 1500,
      allureSKm: 300,
      dPlusM: null,
      dMoinsM: null,
    });
  });
});

describe('résumé sans positions', () => {
  it('donne la durée, la date, le dénivelé et la fréquence cardiaque, sans distance', () => {
    const points = ligne(11).map(({ t, ele }, i) => ({ t, ele, fc: 140 + 2 * i }));
    expect(resumerSansPositions(points)).toEqual({
      dureeS: 300,
      dPlusM: 9,
      dMoinsM: 0,
      fcMoyenne: 150,
      fcMax: 160,
      cadenceMoyenne: null,
      debut: '2026-12-10T12:00:00.000Z',
    });
  });

  it('sans horodatage ni fréquence : durée et date inconnues', () => {
    expect(resumerSansPositions([{ ele: 10 }, { ele: 20 }])).toEqual({
      dureeS: null,
      dPlusM: 10,
      dMoinsM: 0,
      fcMoyenne: null,
      fcMax: null,
      cadenceMoyenne: null,
      debut: null,
    });
  });
});
