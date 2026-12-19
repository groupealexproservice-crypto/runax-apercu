/**
 * Tours lus dans un fichier TCX ou FIT. Aucune coordonnée n'est conservée.
 * Une valeur absente du fichier reste nulle : elle n'est jamais estimée.
 */

import { XMLParser } from 'fast-xml-parser';
import { xmlSansEntite } from './traces';

export const TOURS_MAX = 200;

export interface TourLu {
  distanceM: number | null;
  dureeS: number | null;
  fcMoyenne: number | null;
  cadence: number | null;
}

export interface ToursStockes {
  v: 1;
  items: TourLu[];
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

function nombre(valeur: string | undefined): number | null {
  if (valeur === undefined || valeur.trim() === '') return null;
  const n = Number(valeur);
  return Number.isFinite(n) ? n : null;
}

function cadenceValide(valeur: number | null): number | null {
  if (valeur === null || !Number.isFinite(valeur)) return null;
  const arrondie = Math.round(valeur);
  if (arrondie < 20 || arrondie > 300) return null;
  return arrondie;
}

function fcValide(valeur: number | null): number | null {
  if (valeur === null || !Number.isInteger(valeur) || valeur < 25 || valeur > 250) return null;
  return valeur;
}

/** Tours d'un TCX : distance, durée, fréquence moyenne et cadence du tour, seulement si le fichier les donne. */
export function toursTcx(xml: string): TourLu[] {
  if (!xmlSansEntite(xml)) throw new Error('xml refuse');
  const doc: unknown = parseur.parse(xml);
  const tours: TourLu[] = [];
  for (const tcx of enfants(doc, 'TrainingCenterDatabase')) {
    for (const acts of enfants(tcx, 'Activities')) {
      for (const act of enfants(acts, 'Activity')) {
        for (const lap of enfants(act, 'Lap')) {
          if (tours.length >= TOURS_MAX) return tours;
          const distance = nombre(texte(lap, 'DistanceMeters'));
          const duree = nombre(texte(lap, 'TotalTimeSeconds'));
          const fcNoeud = enfants(lap, 'AverageHeartRateBpm')[0];
          const fc = fcNoeud ? nombre(texte(fcNoeud, 'Value')) : null;
          const cadence = nombre(texte(lap, 'Cadence'));
          tours.push({
            distanceM: distance !== null && distance > 0 ? Math.round(distance) : null,
            dureeS: duree !== null && duree > 0 ? Math.round(duree) : null,
            fcMoyenne: fcValide(fc === null ? null : Math.round(fc)),
            cadence: cadenceValide(cadence === null ? null : Math.round(cadence)),
          });
        }
      }
    }
  }
  return tours;
}

function tourNombre(valeur: unknown, min: number, max: number): number | null {
  if (valeur === null || valeur === undefined) return null;
  if (typeof valeur !== 'number' || !Number.isFinite(valeur)) return null;
  const arrondi = Math.round(valeur);
  if (arrondi < min || arrondi > max) return null;
  return arrondi;
}

/** Relit les tours envoyés à l'enregistrement. Refuse une liste trop longue ou un champ inattendu. */
export function lireTours(brut: string): ToursStockes | null {
  if (brut === '') return null;
  if (brut.length > 100_000) return null;
  let lu: unknown;
  try {
    lu = JSON.parse(brut);
  } catch {
    return null;
  }
  if (!lu || typeof lu !== 'object' || Array.isArray(lu)) return null;
  const objet = lu as { v?: unknown; items?: unknown };
  if (objet.v !== 1 || !Array.isArray(objet.items) || objet.items.length > TOURS_MAX) return null;
  const items: TourLu[] = [];
  for (const item of objet.items) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const tour = item as Record<string, unknown>;
    if ('lat' in tour || 'lon' in tour || 'pts' in tour) return null;
    items.push({
      distanceM: tourNombre(tour.distanceM, 1, 500_000),
      dureeS: tourNombre(tour.dureeS, 1, 200_000),
      fcMoyenne: tourNombre(tour.fcMoyenne, 25, 250),
      cadence: tourNombre(tour.cadence, 20, 300),
    });
  }
  return { v: 1, items };
}

export function toursSansFrequence(tours: ToursStockes | null): ToursStockes | null {
  if (!tours) return null;
  return { v: 1, items: tours.items.map((tour) => ({ ...tour, fcMoyenne: null })) };
}

/** Cadence moyenne des points qui en portent une. Null si le fichier n'en contient aucune. */
export function cadenceMoyenne(points: readonly { cad?: number }[]): number | null {
  const valeurs = points.flatMap((point) =>
    point.cad !== undefined && Number.isFinite(point.cad) && point.cad >= 20 && point.cad <= 300 ? [point.cad] : [],
  );
  if (valeurs.length === 0) return null;
  return Math.round(valeurs.reduce((somme, valeur) => somme + valeur, 0) / valeurs.length);
}
