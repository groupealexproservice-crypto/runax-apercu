import { describe, expect, it } from 'vitest';
import { masquerTrace, type ReglagesGps, type ZoneConfidentialite } from '@/lib/domain/confidentialite-gps';
import {
  DISTANCE_MIN_TRACE_M,
  POINTS_TRACE_MAX,
  ROGNAGE_M,
  TRACE_HAUTEUR,
  TRACE_LARGEUR,
  TRACE_MARGE,
  cheminSvg,
  ecrireDessin,
  lireDessin,
  lireTraceStockee,
  partiesVisibles,
  preparerTrace,
  type TraceStockee,
} from '@/lib/domain/trace-stockee';
import { distanceHaversineM, type PointTrace } from '@/lib/domain/traces';
import { xmlSansEntite } from '@/lib/domain/xml';
import {
  formaterDureeSommeil,
  libelleSommeil,
  lireSommeil,
  signauxRecuperation,
  validerBilan,
} from '@/lib/domain/recuperation';

/** Ligne droite vers le nord : un point tous les 111 m environ. */
function ligne(n: number): PointTrace[] {
  return Array.from({ length: n }, (_, i) => ({ lat: 45.5 + i * 0.001, lon: -73.6 }));
}

const SANS_ZONE: Pick<ReglagesGps, 'masqueDepartArriveeM' | 'zones'> = { masqueDepartArriveeM: 200, zones: [] };
const zone = (lat: number, lon: number, rayonM = 400): ZoneConfidentialite => ({
  id: 'zone-test',
  lat,
  lon,
  rayonM: rayonM as ZoneConfidentialite['rayonM'],
  creeLe: '2026-12-01T12:00:00.000Z',
});

describe('dessin du tracé, fait dans le navigateur', () => {
  it('refuse une trace de 600 m ou moins et ne garde aucune coordonnée', () => {
    expect(preparerTrace(ligne(4))).toBeNull();
    const trace = preparerTrace(ligne(20));
    expect(trace).not.toBeNull();
    expect(JSON.stringify(trace)).not.toMatch(/45\.5|-73\.6/);
    expect(trace?.pts.length).toBeGreaterThan(1);
    expect(trace?.pts.every(([x, y]) => Number.isInteger(x) && Number.isInteger(y))).toBe(true);
    // Le dessin ne contient que sa forme : ni date, ni heure, ni échelle, ni lieu.
    expect(Object.keys(trace ?? {}).sort()).toEqual(['h', 'pts', 'v', 'w']);
  });

  it('retire au moins 200 m au départ et à l’arrivée, et leurs abords quand le parcours y repasse', () => {
    const points = ligne(20);
    const depart = points[0] as PointTrace;
    const arrivee = points[19] as PointTrace;
    const parties = partiesVisibles(points);
    expect(parties).toHaveLength(1);
    for (const point of parties?.flat() ?? []) {
      expect(distanceHaversineM(point, depart)).toBeGreaterThanOrEqual(ROGNAGE_M - 1);
      expect(distanceHaversineM(point, arrivee)).toBeGreaterThanOrEqual(ROGNAGE_M - 1);
    }
    // Un aller-retour qui se termine 600 m plus loin repasse devant le départ : ce passage est masqué aussi.
    const allerRetour = [...ligne(15), ...ligne(15).reverse(), ...ligne(20).map((p) => ({ ...p, lat: 91 - p.lat }))];
    const restant = partiesVisibles(allerRetour)?.flat() ?? [];
    expect(restant.length).toBeGreaterThan(0);
    for (const point of restant) expect(distanceHaversineM(point, depart)).toBeGreaterThanOrEqual(ROGNAGE_M - 1);
  });

  it('un masque plus large choisi par la personne est respecté ; un masque plus petit ne descend pas sous 200 m', () => {
    const points = ligne(40);
    const depart = points[0] as PointTrace;
    const premier = (masqueDepartArriveeM: 0 | 200 | 500 | 1000) => {
      const [partie] = partiesVisibles(points, { masqueDepartArriveeM, zones: [] }) ?? [];
      return distanceHaversineM(partie?.[0] as PointTrace, depart);
    };
    expect(premier(0)).toBeGreaterThanOrEqual(ROGNAGE_M - 1);
    expect(premier(0)).toBe(premier(200));
    expect(premier(1000)).toBeGreaterThanOrEqual(999);
  });

  it('une zone de confidentialité coupe le dessin : rien n’est tracé entre les deux parties', () => {
    const points = ligne(40);
    const milieu = points[20] as PointTrace;
    const reglages = { masqueDepartArriveeM: 200 as const, zones: [zone(milieu.lat, milieu.lon)] };
    const parties = partiesVisibles(points, reglages);
    expect(parties).toHaveLength(2);
    for (const point of parties?.flat() ?? []) expect(distanceHaversineM(point, milieu)).toBeGreaterThanOrEqual(399);
    const trace = preparerTrace(points, reglages) as TraceStockee;
    expect(trace.coupes).toHaveLength(1);
    expect(cheminSvg(trace).match(/M/g)).toHaveLength(2);
    expect(cheminSvg(trace)).toMatch(/^M\d+ \d+ L\d+ \d+/);
    // Une pause du fichier (nouveau segment) coupe aussi le dessin.
    const pause = points.map((point, i) => (i === 20 ? { ...point, debutSegment: true } : point));
    expect(preparerTrace(pause)?.coupes).toHaveLength(1);
  });

  it('une zone qui couvre tout le parcours ne laisse aucun dessin : le formulaire envoie « masque »', () => {
    const points = ligne(12);
    const tout = { masqueDepartArriveeM: 200 as const, zones: [zone(45.5055, -73.6, 1600)] };
    expect(masquerTrace(points, tout).troncons.flat()).toEqual([]);
    expect(partiesVisibles(points, tout)).toBeNull();
    expect(ecrireDessin(points, tout)).toBe('masque');
    expect(ecrireDessin(ligne(4), SANS_ZONE)).toBe('masque');
    expect(lireDessin('masque')).toEqual({ trace: null, masquee: true });
  });

  it('garde les proportions du parcours et le centre dans le cadre', () => {
    // Un carré d'environ 2 km de côté, à la latitude de Montréal.
    const pas = 0.0005;
    const cote = Array.from({ length: 36 }, (_, i) => i * pas);
    const largeur = pas / Math.cos((45.5 * Math.PI) / 180);
    const carre: PointTrace[] = [
      ...cote.map((d) => ({ lat: 45.5 + d, lon: -73.6 })),
      ...cote.map((_, i) => ({ lat: 45.518, lon: -73.6 + i * largeur })),
      ...cote.map((d) => ({ lat: 45.518 - d, lon: -73.6 + 36 * largeur })),
      ...cote.map((_, i) => ({ lat: 45.5, lon: -73.6 + (36 - i) * largeur })),
    ];
    const trace = preparerTrace(carre) as TraceStockee;
    const xs = trace.pts.map(([x]) => x);
    const ys = trace.pts.map(([, y]) => y);
    const l = Math.max(...xs) - Math.min(...xs);
    const h = Math.max(...ys) - Math.min(...ys);
    expect(Math.abs(l / h - 1)).toBeLessThan(0.03);
    expect(h).toBe(TRACE_HAUTEUR - 2 * TRACE_MARGE);
    expect(Math.abs((Math.max(...xs) + Math.min(...xs)) / 2 - TRACE_LARGEUR / 2)).toBeLessThanOrEqual(1);
    expect(Math.min(...ys)).toBe(TRACE_MARGE);
  });

  it('simplifie une polyligne dense sans dépasser la pile ni 200 points', () => {
    const points = Array.from({ length: 8_000 }, (_, i) => ({
      lat: 45.5 + i * 0.00005,
      lon: -73.6 + (i % 2 === 0 ? 0 : 0.0004 + i * 0.0000001),
    }));
    const trace = preparerTrace(points);
    expect(trace).not.toBeNull();
    expect(trace?.pts.length).toBeGreaterThan(1);
    expect(trace?.pts.length).toBeLessThanOrEqual(POINTS_TRACE_MAX);
    expect(JSON.stringify(trace)).not.toMatch(/45\.5|-73\.6/);
  });

  it('un départ isolé, avant une première position juste, ne sert pas de point de départ', () => {
    const vrai = ligne(20);
    const faux: PointTrace[] = [
      { lat: 10, lon: 10 },
      { ...(vrai[0] as PointTrace), debutSegment: true },
      ...vrai.slice(1),
    ];
    const depart = vrai[0] as PointTrace;
    for (const point of partiesVisibles(faux)?.flat() ?? [depart])
      expect(distanceHaversineM(point, depart)).toBeGreaterThanOrEqual(ROGNAGE_M - 1);
  });

  it('une longueur juste au-dessus de la limite n’est dessinée que s’il reste deux points', () => {
    const points = ligne(7);
    expect(distanceHaversineM(points[0] as PointTrace, points[6] as PointTrace)).toBeGreaterThan(DISTANCE_MIN_TRACE_M);
    const trace = preparerTrace(points);
    expect(trace === null || trace.pts.length >= 2).toBe(true);
  });

  it('refuse une DTD', () => {
    expect(xmlSansEntite('<!DOCTYPE gpx [<!ENTITY x "y">]><gpx></gpx>')).toBe(false);
    expect(xmlSansEntite('<gpx></gpx>')).toBe(true);
  });
});

describe('dessin reçu par le serveur', () => {
  const dessin = (autres: object = {}) => ({
    v: 1,
    w: 1000,
    h: 600,
    pts: [
      [20, 20],
      [500, 300],
      [980, 580],
    ],
    ...autres,
  });

  it('relit ce que le navigateur a écrit, avec ses coupes', () => {
    const points = ligne(40);
    const milieu = points[20] as PointTrace;
    const envoye = ecrireDessin(points, { masqueDepartArriveeM: 200, zones: [zone(milieu.lat, milieu.lon)] });
    const lu = lireDessin(envoye);
    expect(lu?.masquee).toBe(false);
    expect(lu?.trace).toEqual(JSON.parse(envoye));
    expect(lu?.trace?.coupes).toHaveLength(1);
  });

  it('refuse toute autre forme : des coordonnées, un cadre, un point ou une coupe inattendus, un texte trop long', () => {
    expect(lireTraceStockee(dessin())).toEqual(dessin());
    expect(lireTraceStockee(dessin({ coupes: [1] }))).toEqual(dessin({ coupes: [1] }));
    for (const refuse of [
      null,
      [],
      'masque',
      dessin({ v: 2 }),
      dessin({ w: 600 }),
      dessin({ pts: [[20, 20]] }),
      dessin({ pts: Array.from({ length: POINTS_TRACE_MAX + 1 }, () => [1, 1]) }),
      dessin({
        pts: [
          [45.51, -73.62],
          [45.52, -73.63],
        ],
      }),
      dessin({
        pts: [
          [20, 20],
          [1001, 20],
        ],
      }),
      dessin({
        pts: [
          [20, 20],
          [20, 601],
        ],
      }),
      dessin({
        pts: [
          [20, 20, 1],
          [30, 30, 2],
        ],
      }),
      dessin({ coupes: [] }),
      dessin({ coupes: [0] }),
      dessin({ coupes: [2, 1] }),
      dessin({ coupes: [3] }),
      dessin({ coupes: 'x' }),
    ]) {
      expect(lireTraceStockee(refuse), JSON.stringify(refuse)?.slice(0, 80)).toBeNull();
    }
    // Un champ en trop, comme les positions d'origine, n'est jamais gardé.
    expect(lireTraceStockee(dessin({ positions: ligne(3) }))).toEqual(dessin());
    expect(lireDessin('{')).toBeNull();
    expect(lireDessin('')).toBeNull();
    expect(lireDessin(JSON.stringify(ligne(3)))).toBeNull();
    expect(lireDessin(`${JSON.stringify(dessin())}${' '.repeat(5_000)}`)).toBeNull();
  });
});

describe('bilan de récupération', () => {
  const nuit = (date: string, sommeilMin: number | null) => ({
    date,
    fatigue: null,
    sommeilMin,
    qualiteSommeil: null,
    note: null,
  });

  it('laisse une valeur absente à null et n’invente pas de moyenne', () => {
    const bilan = validerBilan({ fatigue: '4', sommeil: '', qualite: '', note: '' });
    expect(bilan.ok).toBe(true);
    if (bilan.ok) expect(bilan.valeur.sommeilMin).toBeNull();
    expect(libelleSommeil([], '2026-12-19')).toBe('non renseigné sur les 7 derniers jours');
    expect(libelleSommeil([nuit('2026-12-19', 400)], '2026-12-19')).toBe('données partielles, 1 sur 7 jours');
    // Une nuit sans durée, ou d'il y a plus de 7 jours, ne compte pas.
    expect(libelleSommeil([nuit('2026-12-19', null), nuit('2026-12-12', 400)], '2026-12-19')).toBe(
      'non renseigné sur les 7 derniers jours',
    );
    const trois = [nuit('2026-12-19', 420), nuit('2026-12-18', 450), nuit('2026-12-13', 480)];
    expect(libelleSommeil(trois, '2026-12-19')).toBe('7 h 30 par nuit en moyenne, sur 3 nuits saisies en 7 jours');
    expect(libelleSommeil(trois, '2026-12-19', 'en')).toBe(
      '7 h 30 min per night on average, over 3 nights entered in 7 days',
    );
    expect([formaterDureeSommeil(425), formaterDureeSommeil(425, 'en')]).toEqual(['7 h 05', '7 h 05 min']);
  });

  it('lit la durée du sommeil sans deviner l’unité d’un nombre ambigu', () => {
    for (const [saisie, minutes] of [
      ['', null],
      ['8', 480],
      ['16', 960],
      ['7 h 30', 450],
      ['7h30', 450],
      ['7 h 30 min', 450],
      ['7:30', 450],
      ['7 h', 420],
      ['90', 90],
      ['450', 450],
      ['45', 'invalide'],
      ['17', 'invalide'],
      ['7 h 75', 'invalide'],
      ['17:00', 'invalide'],
      ['961', 'invalide'],
      ['sept heures', 'invalide'],
      ['-7', 'invalide'],
    ] as const) {
      expect(lireSommeil(saisie), saisie).toBe(minutes);
    }
  });

  it('signale une fatigue persistante seulement sur des saisies réelles', () => {
    const signaux = signauxRecuperation(
      [
        { date: '2026-12-17', fatigue: 5, sommeilMin: null, qualiteSommeil: null, note: null },
        { date: '2026-12-18', fatigue: 5, sommeilMin: null, qualiteSommeil: null, note: null },
        { date: '2026-12-19', fatigue: 5, sommeilMin: null, qualiteSommeil: null, note: null },
      ],
      '2026-12-19',
      [],
    );
    expect(signaux.map((signal) => signal.code)).toContain('fatigue-persistante');
  });
});
