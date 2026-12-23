/**
 * Analyse de traces de course : GPX et TCX (XML), résumé de la sortie.
 * Tout se passe dans le navigateur ou sur le serveur, sans appel réseau.
 * Les coordonnées GPS ne quittent pas le navigateur : seul un dessin sans coordonnées peut être gardé avec la sortie
 * (trace-stockee.ts).
 */

import { XMLParser } from 'fast-xml-parser';

export interface PointTrace {
  /** Horodatage en millisecondes depuis l'époque Unix, si présent dans le fichier. */
  t?: number | undefined;
  lat: number;
  lon: number;
  ele?: number | undefined;
  fc?: number | undefined;
  /** Cadence lue dans le fichier, seulement si le point la donne. */
  cad?: number | undefined;
  /** Premier point d’un segment GPX suivant : la distance jusqu’au segment précédent n’est pas comptée. */
  debutSegment?: boolean | undefined;
}

export interface Kilometre {
  km: number;
  dureeS: number | null;
  allureSKm: number | null;
}

export interface ResumeSortie {
  points: number;
  distanceM: number;
  dureeS: number | null;
  allureSKm: number | null;
  dPlusM: number;
  dMoinsM: number;
  kilometres: Kilometre[];
  /** Profil d'altitude échantillonné (au plus 300 points). */
  profil: { distanceM: number; eleM: number }[];
  fcMoyenne: number | null;
  fcMax: number | null;
  debut: string | null;
}

/** Seuil de hauteur sous lequel une variation d'altitude est considérée comme du bruit GPS. */
export const SEUIL_ALTITUDE_M = 3;
export const RAYON_TERRE_M = 6371008.8;

export function distanceHaversineM(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * RAYON_TERRE_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Dénivelé positif et négatif avec hystérésis : une variation sous le seuil n'est pas comptée. */
export function denivele(elevations: number[]): { dPlusM: number; dMoinsM: number } {
  if (elevations.length === 0) return { dPlusM: 0, dMoinsM: 0 };
  let reference = elevations[0] ?? 0;
  let dPlus = 0;
  let dMoins = 0;
  for (const e of elevations.slice(1)) {
    const delta = e - reference;
    if (delta >= SEUIL_ALTITUDE_M) {
      dPlus += delta;
      reference = e;
    } else if (delta <= -SEUIL_ALTITUDE_M) {
      dMoins += -delta;
      reference = e;
    }
  }
  return { dPlusM: Math.round(dPlus), dMoinsM: Math.round(dMoins) };
}

export function resumer(points: PointTrace[]): ResumeSortie {
  const cumul: number[] = [0];
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const cur = points[i];
    if (!prev || !cur) continue;
    const pas = cur.debutSegment ? 0 : distanceHaversineM(prev, cur);
    cumul.push((cumul[i - 1] ?? 0) + pas);
  }
  const distanceM = cumul[cumul.length - 1] ?? 0;
  const premier = points.find((p) => p.t !== undefined);
  const dernier = [...points].reverse().find((p) => p.t !== undefined);
  const dureeS =
    premier?.t !== undefined && dernier?.t !== undefined ? Math.max(0, (dernier.t - premier.t) / 1000) : null;

  const elevations = points.flatMap((p) => (p.ele === undefined ? [] : [p.ele]));
  const { dPlusM, dMoinsM } = denivele(elevations);

  // Découpage par kilomètre complet, temps interpolé entre les deux points encadrants.
  const kilometres: Kilometre[] = [];
  let kmSuivant = 1;
  let tempsPrecedentS: number | null = 0;
  for (let i = 1; i < points.length && kmSuivant * 1000 <= distanceM; i++) {
    const prev = points[i - 1];
    const cur = points[i];
    const dPrev = cumul[i - 1] ?? 0;
    const dCur = cumul[i] ?? 0;
    if (!prev || !cur || dCur <= dPrev) continue;
    while (kmSuivant * 1000 <= dCur && kmSuivant * 1000 <= distanceM) {
      const f = (kmSuivant * 1000 - dPrev) / (dCur - dPrev);
      let tempsCibleS: number | null = null;
      if (prev.t !== undefined && cur.t !== undefined && premier?.t !== undefined) {
        tempsCibleS = (prev.t + f * (cur.t - prev.t) - premier.t) / 1000;
      }
      const duree = tempsCibleS !== null && tempsPrecedentS !== null ? tempsCibleS - tempsPrecedentS : null;
      kilometres.push({
        km: kmSuivant,
        dureeS: duree === null ? null : round1(duree),
        allureSKm: duree === null ? null : round1(duree),
      });
      if (tempsCibleS !== null) tempsPrecedentS = tempsCibleS;
      kmSuivant++;
    }
  }

  const frequences = points.flatMap((p) => (p.fc === undefined ? [] : [p.fc]));
  const fcMoyenne = frequences.length ? Math.round(frequences.reduce((a, b) => a + b, 0) / frequences.length) : null;
  const fcMax = frequences.length ? Math.max(...frequences) : null;

  const profil: { distanceM: number; eleM: number }[] = [];
  const pas = Math.max(1, Math.ceil(points.length / 300));
  for (let i = 0; i < points.length; i += pas) {
    const p = points[i];
    if (p?.ele !== undefined) profil.push({ distanceM: Math.round(cumul[i] ?? 0), eleM: Math.round(p.ele) });
  }

  const allureSKm = dureeS !== null && distanceM >= 1 ? dureeS / (distanceM / 1000) : null;
  const premierT = premier?.t;
  return {
    points: points.length,
    distanceM: Math.round(distanceM),
    dureeS: dureeS === null ? null : Math.round(dureeS),
    allureSKm: allureSKm === null ? null : Math.round(allureSKm),
    dPlusM,
    dMoinsM,
    kilometres,
    profil,
    fcMoyenne,
    fcMax,
    debut: premierT === undefined ? null : new Date(premierT).toISOString(),
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

type Noeud = { [cle: string]: unknown };

const parseur = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
  processEntities: false,
});

/** Refuse un XML qui déclare une DTD ou une entité, avant toute analyse. */
export function xmlSansEntite(xml: string): boolean {
  return !/<!DOCTYPE/i.test(xml) && !/<!ENTITY/i.test(xml);
}

function enfants(noeud: unknown, cle: string): Noeud[] {
  if (!noeud || typeof noeud !== 'object') return [];
  const valeur = (noeud as Noeud)[cle];
  if (valeur === undefined) return [];
  return (Array.isArray(valeur) ? valeur : [valeur]).filter((x): x is Noeud => typeof x === 'object' && x !== null);
}

function texte(noeud: Noeud, cle: string): string | undefined {
  const valeur = noeud[cle];
  if (typeof valeur === 'string') return valeur;
  if (typeof valeur === 'number') return String(valeur);
  if (valeur && typeof valeur === 'object' && '#text' in valeur) return String((valeur as Noeud)['#text']);
  return undefined;
}

function nombre(valeur: string | undefined): number | undefined {
  if (valeur === undefined || valeur.trim() === '') return undefined;
  const n = Number(valeur);
  return Number.isFinite(n) ? n : undefined;
}

function horodatage(valeur: string | undefined): number | undefined {
  if (!valeur) return undefined;
  const t = Date.parse(valeur);
  return Number.isFinite(t) ? t : undefined;
}

const FUSEAU = /(Z|[+-]\d{2}:\d{2})$/i;

/** Au-delà de cette vitesse, un déplacement n'est pas couru : signal perdu puis retrouvé, ou trajet en voiture. */
export const VITESSE_MAX_KMH = 100;

/** Fichier lu, mais refusé pour une raison que l'écran d'import explique dans la langue de la page. */
export class ErreurTrace extends Error {
  readonly raison: 'fuseau' | 'horodatage';

  constructor(raison: 'fuseau' | 'horodatage') {
    super(raison === 'fuseau' ? 'Chaque point horodaté doit avoir un fuseau.' : 'Horodatage GPS invalide.');
    this.name = 'ErreurTrace';
    this.raison = raison;
  }
}

/**
 * Écarte ce qui fausserait les calculs, sans refuser le fichier : un point dont l'heure ne progresse pas est retiré ;
 * un déplacement de plus de 100 km/h entre deux points horodatés ouvre un nouveau segment, dont la distance depuis le
 * point précédent n'est pas comptée. Un fichier sans heure est gardé tel quel.
 */
export function nettoyerTrace(points: readonly PointTrace[]): PointTrace[] {
  const gardes: PointTrace[] = [];
  let dernierT: number | undefined;
  let metres = 0;
  let coupe = false;
  /** Rang, dans les points gardés, du premier point qui suit le dernier point horodaté. */
  let suite = 0;
  let ouvrir = false;
  for (const brut of points) {
    if (brut.t !== undefined && dernierT !== undefined && brut.t <= dernierT) {
      ouvrir ||= brut.debutSegment === true;
      continue;
    }
    const point: PointTrace = ouvrir ? { ...brut, debutSegment: true } : brut;
    ouvrir = false;
    const precedent = gardes[gardes.length - 1];
    if (point.debutSegment) {
      coupe = true;
      metres = 0;
    } else if (precedent) {
      metres += distanceHaversineM(precedent, point);
    }
    gardes.push(point);
    if (point.t === undefined) continue;
    if (dernierT !== undefined && !coupe && (metres / ((point.t - dernierT) / 1000)) * 3.6 > VITESSE_MAX_KMH) {
      for (let i = suite; i < gardes.length; i += 1) {
        const entre = gardes[i];
        if (entre) gardes[i] = { ...entre, debutSegment: true };
      }
    }
    dernierT = point.t;
    metres = 0;
    coupe = false;
    suite = gardes.length;
  }
  return gardes;
}

/** Points d'un fichier GPX 1.0 ou 1.1 (trkpt, avec fréquence cardiaque si l'extension TrackPointExtension est présente). */
export function parserGpx(xml: string): PointTrace[] {
  if (!xmlSansEntite(xml)) throw new Error('xml refuse');
  const doc: unknown = parseur.parse(xml);
  const points: PointTrace[] = [];
  let premierSegment = true;
  for (const gpx of enfants(doc, 'gpx')) {
    for (const trk of enfants(gpx, 'trk')) {
      for (const seg of enfants(trk, 'trkseg')) {
        let premierDuSegment = true;
        for (const pt of enfants(seg, 'trkpt')) {
          const lat = nombre(pt['@_lat'] as string | undefined);
          const lon = nombre(pt['@_lon'] as string | undefined);
          if (lat === undefined || lon === undefined || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
          const brut = texte(pt, 'time');
          if (brut && !FUSEAU.test(brut.trim())) throw new ErreurTrace('fuseau');
          const t = horodatage(brut);
          if (brut && t === undefined) throw new ErreurTrace('horodatage');
          let fc: number | undefined;
          let cad: number | undefined;
          for (const ext of enfants(pt, 'extensions')) {
            for (const tpe of enfants(ext, 'TrackPointExtension')) {
              fc ??= nombre(texte(tpe, 'hr'));
              cad ??= nombre(texte(tpe, 'cad'));
            }
          }
          const debutSegment = !premierSegment && premierDuSegment;
          points.push({
            lat,
            lon,
            ele: nombre(texte(pt, 'ele')),
            t,
            fc,
            cad,
            ...(debutSegment ? { debutSegment: true } : {}),
          });
          premierDuSegment = false;
        }
        if (!premierDuSegment) premierSegment = false;
      }
    }
  }
  return nettoyerTrace(points);
}

/**
 * Totaux enregistrés par la montre dans un fichier TCX (somme des tours) : distance et durée, sans les positions.
 * Null pour une valeur absente ou nulle.
 */
export function totauxTcx(xml: string): { distanceM: number | null; dureeS: number | null } {
  if (!xmlSansEntite(xml)) throw new Error('xml refuse');
  const doc: unknown = parseur.parse(xml);
  let distanceM = 0;
  let dureeS = 0;
  for (const tcx of enfants(doc, 'TrainingCenterDatabase')) {
    for (const acts of enfants(tcx, 'Activities')) {
      for (const act of enfants(acts, 'Activity')) {
        for (const lap of enfants(act, 'Lap')) {
          const distance = nombre(texte(lap, 'DistanceMeters'));
          const duree = nombre(texte(lap, 'TotalTimeSeconds'));
          if (distance !== undefined && distance > 0) distanceM += distance;
          if (duree !== undefined && duree > 0) dureeS += duree;
        }
      }
    }
  }
  return { distanceM: distanceM > 0 ? distanceM : null, dureeS: dureeS > 0 ? dureeS : null };
}

/** Points d'un fichier TCX (Garmin Training Center), avec altitude et fréquence cardiaque. */
export function parserTcx(xml: string): PointTrace[] {
  if (!xmlSansEntite(xml)) throw new Error('xml refuse');
  const doc: unknown = parseur.parse(xml);
  const points: PointTrace[] = [];
  for (const tcx of enfants(doc, 'TrainingCenterDatabase')) {
    for (const acts of enfants(tcx, 'Activities')) {
      for (const act of enfants(acts, 'Activity')) {
        for (const lap of enfants(act, 'Lap')) {
          for (const track of enfants(lap, 'Track')) {
            for (const tp of enfants(track, 'Trackpoint')) {
              const pos = enfants(tp, 'Position')[0];
              if (!pos) continue;
              const lat = nombre(texte(pos, 'LatitudeDegrees'));
              const lon = nombre(texte(pos, 'LongitudeDegrees'));
              if (lat === undefined || lon === undefined || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
              const fcNoeud = enfants(tp, 'HeartRateBpm')[0];
              points.push({
                lat,
                lon,
                ele: nombre(texte(tp, 'AltitudeMeters')),
                t: horodatage(texte(tp, 'Time')),
                fc: fcNoeud ? nombre(texte(fcNoeud, 'Value')) : undefined,
                cad: nombre(texte(tp, 'Cadence')),
              });
            }
          }
        }
      }
    }
  }
  return nettoyerTrace(points);
}
