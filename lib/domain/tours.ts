/**
 * Tours lus dans un fichier TCX ou FIT. Aucune coordonnée n'est conservée.
 * Une valeur absente du fichier reste nulle : elle n'est jamais estimée.
 */

import { enfants, lireXml, texte } from './xml';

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
  const doc: unknown = lireXml(xml);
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
