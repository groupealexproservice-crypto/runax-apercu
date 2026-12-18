/**
 * Résumé d'une trace : distance, durée, allure, dénivelés, découpage par kilomètre, profil.
 * Tout se calcule dans le navigateur ; aucune donnée ne sort de l'appareil.
 */
import { ErreurTrace, type FormatTrace, type PointTrace } from './types';
import { lireGpx, lireTcx } from './xml';
import { lireFit } from './fit';

const RAYON_TERRE_M = 6371008.8;
/** Seuil d'hystérésis pour le dénivelé : filtre le bruit de l'altimètre ou du GPS. */
export const SEUIL_DENIVELE_M = 3;

export function distanceHaversine(a: PointTrace, b: PointTrace): number {
  if (a.lat === undefined || a.lon === undefined || b.lat === undefined || b.lon === undefined)
    return 0;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * RAYON_TERRE_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Distances cumulées : celles de l'appareil si elles existent partout, sinon calculées. */
export function distancesCumulees(points: readonly PointTrace[]): number[] {
  const parAppareil = points.length > 0 && points.every((p) => p.dist !== undefined);
  if (parAppareil) {
    const depart = points[0]?.dist ?? 0;
    let max = 0;
    return points.map((p) => (max = Math.max(max, (p.dist ?? 0) - depart)));
  }
  const cumul: number[] = [];
  let total = 0;
  points.forEach((p, i) => {
    const precedent = points[i - 1];
    if (precedent) total += distanceHaversine(precedent, p);
    cumul.push(total);
  });
  return cumul;
}

export function denivele(
  altitudes: readonly number[],
  seuil = SEUIL_DENIVELE_M,
): { positif: number; negatif: number } {
  let positif = 0;
  let negatif = 0;
  let reference = altitudes[0];
  for (const a of altitudes) {
    if (reference === undefined) {
      reference = a;
      continue;
    }
    if (a - reference >= seuil) {
      positif += a - reference;
      reference = a;
    } else if (reference - a >= seuil) {
      negatif += reference - a;
      reference = a;
    }
  }
  return { positif, negatif };
}

export interface Tranche {
  /** Numéro du kilomètre, à partir de 1. */
  numero: number;
  distanceM: number;
  dureeS: number;
  /** Allure de la tranche, en s/km. */
  allureS: number;
}

export interface Resume {
  points: number;
  distanceM: number;
  dureeS: number | null;
  allureMoyenneS: number | null;
  denivelePositifM: number | null;
  deniveleNegatifM: number | null;
  debut: number | null;
  tranches: Tranche[];
  profil: { distanceM: number; altitudeM: number }[];
}

/** Instant (ms) où la distance cumulée atteint `cible`, par interpolation linéaire. */
function instantA(
  cumul: readonly number[],
  temps: readonly number[],
  cible: number,
): number | null {
  for (let i = 1; i < cumul.length; i++) {
    const d0 = cumul[i - 1] ?? 0;
    const d1 = cumul[i] ?? 0;
    const t0 = temps[i - 1];
    const t1 = temps[i];
    if (t0 === undefined || t1 === undefined) continue;
    if (d1 >= cible && d1 > d0) return t0 + ((cible - d0) / (d1 - d0)) * (t1 - t0);
  }
  return null;
}

export function resumer(points: readonly PointTrace[], nombreProfil = 120): Resume {
  if (points.length < 2)
    throw new ErreurTrace('La trace contient trop peu de points pour être analysée.');
  const cumul = distancesCumulees(points);
  const distanceM = cumul.at(-1) ?? 0;

  const avecTemps = points.every((p) => p.t !== undefined);
  const temps = avecTemps ? points.map((p) => p.t ?? 0) : [];
  const debut = avecTemps ? (temps[0] ?? null) : null;
  const dureeS = avecTemps && debut !== null ? ((temps.at(-1) ?? debut) - debut) / 1000 : null;
  const allureMoyenneS = dureeS && distanceM > 0 ? dureeS / (distanceM / 1000) : null;

  const altitudes = points.map((p) => p.ele).filter((e): e is number => e !== undefined);
  const aAltitude = altitudes.length >= 2;
  const d = aAltitude ? denivele(altitudes) : null;

  const tranches: Tranche[] = [];
  if (avecTemps && debut !== null && distanceM > 0) {
    let precedent = debut;
    const complets = Math.floor(distanceM / 1000);
    for (let k = 1; k <= complets; k++) {
      const t = instantA(cumul, temps, k * 1000);
      if (t === null) break;
      const dureeTranche = (t - precedent) / 1000;
      tranches.push({ numero: k, distanceM: 1000, dureeS: dureeTranche, allureS: dureeTranche });
      precedent = t;
    }
    const reste = distanceM - complets * 1000;
    if (reste >= 50) {
      const dureeTranche = ((temps.at(-1) ?? precedent) - precedent) / 1000;
      tranches.push({
        numero: complets + 1,
        distanceM: reste,
        dureeS: dureeTranche,
        allureS: dureeTranche / (reste / 1000),
      });
    }
  }

  const profil: Resume['profil'] = [];
  if (aAltitude && distanceM > 0) {
    const pas = distanceM / (nombreProfil - 1);
    let j = 0;
    for (let k = 0; k < nombreProfil; k++) {
      const cible = k * pas;
      while (j < cumul.length - 1 && (cumul[j + 1] ?? 0) < cible) j++;
      const ele = points[j]?.ele ?? points.find((p) => p.ele !== undefined)?.ele;
      if (ele !== undefined) profil.push({ distanceM: cible, altitudeM: ele });
    }
  }

  return {
    points: points.length,
    distanceM,
    dureeS,
    allureMoyenneS,
    denivelePositifM: d?.positif ?? null,
    deniveleNegatifM: d?.negatif ?? null,
    debut,
    tranches,
    profil,
  };
}

export function detecterFormat(nom: string, debutFichier: Uint8Array): FormatTrace | null {
  const extension = nom.toLowerCase().split('.').pop();
  if (extension === 'gpx' || extension === 'tcx' || extension === 'fit') return extension;
  const sig = String.fromCharCode(...debutFichier.slice(8, 12));
  if (sig === '.FIT') return 'fit';
  const texte = new TextDecoder().decode(debutFichier.slice(0, 512));
  if (/<(?:[\w-]+:)?gpx\b/.test(texte)) return 'gpx';
  if (/TrainingCenterDatabase/.test(texte)) return 'tcx';
  return null;
}

/** Taille maximale acceptée : au-delà, le navigateur d'un téléphone peine. */
export const TAILLE_MAX_OCTETS = 25 * 1024 * 1024;

export function lireTrace(format: FormatTrace, donnees: ArrayBuffer): PointTrace[] {
  if (donnees.byteLength > TAILLE_MAX_OCTETS)
    throw new ErreurTrace('Fichier trop volumineux (25 Mo au plus).');
  if (format === 'fit') return lireFit(donnees);
  const texte = new TextDecoder().decode(donnees);
  return format === 'gpx' ? lireGpx(texte) : lireTcx(texte);
}
