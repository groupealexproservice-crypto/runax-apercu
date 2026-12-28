/**
 * Doublons : la même sortie venue de deux sources (une montre et un téléphone, un fichier et une saisie à la main), ou le
 * même fichier envoyé deux fois. Une seule règle sert à l'import, aux challenges collectifs et au bilan de course.
 */

import { usageIaAutorise, type OrigineSortie } from './sorties';

export const ECART_DISTANCE_M = 50;
export const ECART_DUREE_S = 60;

export interface SortieComparable {
  date: string;
  distanceM: number;
  dureeS: number;
  empreinteFichier?: string | null;
  /** Instant du départ (ISO 8601, UTC), quand la source le donne. */
  debutLe?: string | null;
}

export function estEmpreinteFichier(valeur: string): boolean {
  return /^[a-f0-9]{64}$/.test(valeur);
}

/**
 * Ce qui tranche : le même fichier (oui), ou deux heures de départ connues (oui si les sorties se chevauchent sur plus de
 * la moitié de la plus courte, car personne ne court deux fois en même temps). Null quand rien ne tranche.
 */
function memeSortieCertaine(a: SortieComparable, b: SortieComparable): boolean | null {
  const empreinte = a.empreinteFichier ?? null;
  if (empreinte !== null && estEmpreinteFichier(empreinte) && empreinte === b.empreinteFichier) return true;
  if (!a.debutLe || !b.debutLe) return null;
  const [debutA, debutB] = [Date.parse(a.debutLe), Date.parse(b.debutLe)];
  const commun = Math.min(debutA + a.dureeS * 1000, debutB + b.dureeS * 1000) - Math.max(debutA, debutB);
  return commun > (Math.min(a.dureeS, b.dureeS) * 1000) / 2;
}

/** Vrai si deux sorties décrivent sans doute la même course : à défaut de certitude, même jour, 50 m et 60 s d'écart. */
export function sontLaMemeSortie(a: SortieComparable, b: SortieComparable): boolean {
  return (
    memeSortieCertaine(a, b) ??
    (a.date === b.date &&
      Math.abs(a.distanceM - b.distanceM) <= ECART_DISTANCE_M &&
      Math.abs(a.dureeS - b.dureeS) <= ECART_DUREE_S)
  );
}

/**
 * Vrai si le journal contient déjà cette sortie, à coup sûr : l'import la refuse. Une simple ressemblance avec une sortie
 * sans heure ne refuse rien : les deux entrent, les totaux n'en comptent qu'une, et la personne peut dire le contraire.
 */
export function dejaAuJournal(existantes: readonly SortieComparable[], candidate: SortieComparable): boolean {
  return existantes.some((sortie) => memeSortieCertaine(sortie, candidate) === true);
}

export interface SortieDeSource extends SortieComparable {
  id: string;
  origine: string;
  creeLe: string;
  /** La personne a dit que ce n'est pas un doublon. */
  distincte?: boolean;
}

/** Une source mesurée passe avant une saisie à la main ; à égalité, la première enregistrée. */
function parPreference(a: SortieDeSource, b: SortieDeSource): number {
  return (
    Number(a.origine === 'saisie') - Number(b.origine === 'saisie') ||
    a.creeLe.localeCompare(b.creeLe) ||
    a.id.localeCompare(b.id)
  );
}

const UN_JOUR_MS = 24 * 60 * 60 * 1000;

/**
 * Ce que deux sorties semblables ont forcément en commun : leur fichier, leur jour écrit, ou un jour (UTC) où les deux
 * étaient en cours. Un long journal se compare ainsi par petits groupes, sans rien manquer.
 */
function reperes(sortie: SortieDeSource): string[] {
  const communs = [`jour ${sortie.date}`];
  if (sortie.empreinteFichier) communs.push(`fichier ${sortie.empreinteFichier}`);
  if (sortie.debutLe) {
    const debut = Date.parse(sortie.debutLe);
    const dernier = Math.floor((debut + sortie.dureeS * 1000) / UN_JOUR_MS);
    for (let jour = Math.floor(debut / UN_JOUR_MS); jour <= dernier; jour += 1) communs.push(`en cours ${jour}`);
  }
  return communs;
}

/** Sorties qui en répètent une autre, par préférence : identifiant du doublon -> identifiant de la sortie gardée. */
export function doublonsParmi(sorties: readonly SortieDeSource[]): Map<string, string> {
  const gardees = new Map<string, { rang: number; sortie: SortieDeSource }[]>();
  const doublons = new Map<string, string>();
  [...sorties].sort(parPreference).forEach((sortie, rang) => {
    const communs = reperes(sortie);
    // La première gardée l'emporte, comme si toutes étaient comparées dans l'ordre.
    const originale = sortie.distincte
      ? undefined
      : communs
          .flatMap((repere) => gardees.get(repere) ?? [])
          .sort((a, b) => a.rang - b.rang)
          .find((gardee) => sontLaMemeSortie(gardee.sortie, sortie));
    if (originale !== undefined) {
      doublons.set(sortie.id, originale.sortie.id);
      return;
    }
    for (const repere of communs) {
      const groupe = gardees.get(repere);
      if (groupe) groupe.push({ rang, sortie });
      else gardees.set(repere, [{ rang, sortie }]);
    }
  });
  return doublons;
}

/** Une sortie lue avec les autres. Un résultat de lecture : il ne s'enregistre jamais. */
export type SortieRapprochee<T> = T & {
  /** Sortie que celle-ci répète. */
  doublonDe: string | null;
  /** Sortie répétée où la personne a écrit l'effort ressenti lu ici ; null si cet effort est le sien, ou s'il manque. */
  effortDe: string | null;
};

/**
 * Les sorties dans l'ordre reçu, chacune avec celle qu'elle répète et l'effort ressenti à compter.
 * Une personne note son effort sur sa saisie, puis importe le fichier de sa montre : le fichier est gardé, et reprend cet
 * effort s'il n'en a pas. Le sien fait toujours foi. Rien ne passe entre une sortie Strava et une autre. Donner seulement
 * les sorties que le lecteur peut lire : l'effort d'une autre se lirait ici.
 */
export function rapprocherSorties<T extends SortieDeSource & { origine: OrigineSortie; rpe: number | null }>(
  sorties: readonly T[],
): SortieRapprochee<T>[] {
  const doublons = doublonsParmi(sorties);
  const parId = new Map(sorties.map((sortie) => [sortie.id, sortie]));
  const efforts = new Map<string, T>();
  for (const [copieId, gardeeId] of doublons) {
    const [copie, gardee] = [parId.get(copieId), parId.get(gardeeId)];
    if (!copie || !gardee || copie.rpe === null || gardee.rpe !== null || efforts.has(gardeeId)) continue;
    if (usageIaAutorise(copie.origine) === usageIaAutorise(gardee.origine)) efforts.set(gardeeId, copie);
  }
  return sorties.map((sortie) => {
    const source = efforts.get(sortie.id);
    return {
      ...sortie,
      rpe: source ? source.rpe : sortie.rpe,
      doublonDe: doublons.get(sortie.id) ?? null,
      effortDe: source?.id ?? null,
    };
  });
}

/** Les sorties sans leurs doublons, dans l'ordre reçu. */
export function sansDoublons<T extends SortieDeSource>(sorties: readonly T[]): T[] {
  const doublons = doublonsParmi(sorties);
  return sorties.filter((sortie) => !doublons.has(sortie.id));
}
