/**
 * Géométrie des graphiques du Performance Lab : où se place une valeur, et quels repères l'axe porte. Fonctions pures.
 * Les positions sont des parts de la zone de dessin, de 0 à 1 : le dessin suit la largeur de l'écran et ses textes
 * gardent leur taille.
 */
import type { NatureMesure } from './mesures';

export interface Repere {
  valeur: number;
  texte: string;
}

export interface Axe {
  min: number;
  max: number;
  reperes: Repere[];
}

export interface PointDeGraphe {
  x: number;
  y: number;
  /** Bornes d'une fourchette, pour une valeur estimée. */
  bas?: number;
  haut?: number;
  nature: NatureMesure;
  /** Ce que la personne lit en touchant le point, et dans la liste sous le dessin. */
  texte: string;
  /** Une ligne ne relie que des points du même groupe : ceux qui se comparent. Sans groupe, un point reste seul. */
  groupe?: string;
}

export interface SerieDeGraphe {
  nom: string;
  points: readonly PointDeGraphe[];
}

/** Lignes d'une série : les points d'un même groupe, dans l'ordre, quand il y en a au moins deux. */
export function lignesDe({ points }: SerieDeGraphe): PointDeGraphe[][] {
  const groupes = new Map<string, PointDeGraphe[]>();
  for (const point of points) {
    if (point.groupe === undefined) continue;
    groupes.set(point.groupe, [...(groupes.get(point.groupe) ?? []), point]);
  }
  return [...groupes.values()].filter((groupe) => groupe.length > 1).map((g) => [...g].sort((a, b) => a.x - b.x));
}

/** Place d'une valeur sur un axe, de 0 à 1, sans jamais sortir de la zone. */
export function placeSur({ min, max }: Pick<Axe, 'min' | 'max'>, valeur: number): number {
  if (max <= min) return 0.5;
  return Math.min(1, Math.max(0, (valeur - min) / (max - min)));
}

const PAS = [1, 2, 5, 10] as const;

/** Pas rond au moins aussi grand que `brut` : 1, 2 ou 5 fois une puissance de dix. */
function pasRond(brut: number): number {
  const puissance = 10 ** Math.floor(Math.log10(brut));
  return (PAS.find((pas) => pas * puissance >= brut - 1e-9) ?? 10) * puissance;
}

/** Pas d'un axe en secondes : 5, 10, 15, 30 s, puis des minutes entières. */
function pasDeTemps(brut: number): number {
  return [5, 10, 15, 30, 60, 120, 300, 600].find((pas) => pas >= brut) ?? pasRond(brut / 60) * 60;
}

/**
 * Axe qui contient toutes les valeurs, avec des repères ronds. `ecrire` donne le texte d'un repère ; `temps` choisit des
 * pas qui se lisent en minutes et secondes.
 */
export function axeRond(
  valeurs: readonly number[],
  ecrire: (valeur: number) => string,
  { nombre = 4, temps = false }: { nombre?: number; temps?: boolean } = {},
): Axe {
  const [plusPetite, plusGrande] = [Math.min(...valeurs), Math.max(...valeurs)];
  // Des valeurs presque égales gardent un peu d'air : l'axe ne fait pas passer un détail pour un écart.
  const etendue = Math.max(plusGrande - plusPetite, temps ? 20 : Math.max(Math.abs(plusGrande) * 0.04, 1e-6));
  const milieu = (plusPetite + plusGrande) / 2;
  const [petite, grande] = [milieu - etendue / 2, milieu + etendue / 2];
  const pas = (temps ? pasDeTemps : pasRond)(etendue / nombre);
  let min = Math.floor(petite / pas) * pas;
  let max = Math.ceil(grande / pas) * pas;
  // Une valeur posée sur le bord se verrait à moitié ; une seule valeur se place au milieu.
  if (petite - min < pas * 0.15) min -= pas;
  if (max - grande < pas * 0.15) max += pas;
  const reperes: Repere[] = [];
  for (let rang = 0; min + rang * pas <= max + pas * 1e-6; rang += 1) {
    const valeur = Number((min + rang * pas).toPrecision(12));
    reperes.push({ valeur, texte: ecrire(valeur) });
  }
  return { min, max, reperes };
}

const JOUR_MS = 86_400_000;

/** Numéro d'un jour « AAAA-MM-JJ », pour placer des dates sur un axe. */
export function numeroDuJour(date: string): number {
  return Math.round(Date.parse(`${date}T00:00:00Z`) / JOUR_MS);
}

/** Axe des dates : du premier au dernier jour, avec au plus quatre repères pris parmi les dates données. */
export function axeDesJours(dates: readonly string[], ecrire: (date: string) => string): Axe {
  const jours = [...new Set(dates)].sort();
  const [premier, dernier] = [jours[0] ?? '1970-01-01', jours.at(-1) ?? '1970-01-01'];
  const [min, max] = [numeroDuJour(premier), numeroDuJour(dernier)];
  const marge = Math.max(3, Math.round((max - min) * 0.05));
  const gardes: string[] = [];
  for (const jour of jours) {
    const assezLoin = gardes.every((garde) => numeroDuJour(jour) - numeroDuJour(garde) >= (max - min) / 3);
    if (assezLoin) gardes.push(jour);
  }
  return {
    min: min - marge,
    max: max + marge,
    reperes: gardes.map((jour) => ({ valeur: numeroDuJour(jour), texte: ecrire(jour) })),
  };
}

/** Point le plus proche d'un endroit de la zone, donné en parts de 0 à 1 ; null sans point. */
export function pointLePlusProche(
  places: readonly { gauche: number; haut: number }[],
  x: number,
  y: number,
  /** Largeur de la zone divisée par sa hauteur : une distance se mesure en pixels, pas en parts. */
  rapport: number,
): number | null {
  let choisi: number | null = null;
  let plusCourte = Number.POSITIVE_INFINITY;
  places.forEach(({ gauche, haut }, rang) => {
    const distance = ((gauche - x) * rapport) ** 2 + (haut - y) ** 2;
    if (distance < plusCourte) {
      plusCourte = distance;
      choisi = rang;
    }
  });
  return choisi;
}
