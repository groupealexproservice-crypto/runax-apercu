/**
 * Ce qu'une source (montre, fichier, connecteur) dit d'une activité, ramené aux mots du journal. Une source muette, un
 * mot inconnu ou « Other » donnent null : rien n'est deviné, la personne choisit.
 */

import type { SportSortie, TerrainSortie } from './sorties';
import { FUSEAU_ECRIT, enfants, lireXml, texte } from './xml';

export interface ActiviteSource {
  sport: SportSortie | null;
  terrain: TerrainSortie | null;
}

export interface ActiviteFichier extends ActiviteSource {
  /** Heure de départ écrite dans le fichier (instant ISO), si elle porte un fuseau. */
  debut: string | null;
}

const MUETTE: ActiviteSource = { sport: null, terrain: null };

/** Champ « sport » du profil FIT : course (1), marche (11), randonnée (17). « Générique » (0) et « tous » (254) ne disent rien. */
const SPORTS_FIT: Record<number, SportSortie | null> = { 0: null, 1: 'course', 11: 'marche', 17: 'marche', 254: null };
/** Champ « sub_sport » : tapis (1), rue (2), sentier (3), piste (4), course en salle (45), activité virtuelle (58). */
const TERRAINS_FIT: Record<number, TerrainSortie> = {
  1: 'tapis',
  2: 'route',
  3: 'sentier',
  4: 'piste',
  45: 'tapis',
  58: 'tapis',
};

export function activiteFit(sport: number | undefined, sousSport?: number): ActiviteSource {
  if (sport === undefined) return MUETTE;
  const lu = sport in SPORTS_FIT ? (SPORTS_FIT[sport] ?? null) : 'autre';
  return { sport: lu, terrain: lu === 'course' && sousSport !== undefined ? (TERRAINS_FIT[sousSport] ?? null) : null };
}

/** Numéros écrits par certains sites à la place d'un nom. Les autres numéros ne sont pas interprétés. */
const NUMEROS: Record<string, SportSortie> = { '1': 'autre', '9': 'course' };
const SANS_REPONSE = /^(other|autre|generic|unknown|uncategorized|workout|training|activity)$/;
const TERRAINS_NOMMES: readonly (readonly [RegExp, TerrainSortie])[] = [
  [/treadmill|indoor|virtual|tapis/, 'tapis'],
  [/trail|sentier/, 'sentier'],
  [/track|piste/, 'piste'],
  [/street|road|route/, 'route'],
];

/** Nom d'activité d'un GPX (`<type>`), d'un TCX (`Sport`) ou d'un connecteur : « trail_running », « Walking »… */
export function activiteNommee(nom: string | undefined): ActiviteSource {
  const propre = (nom ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[_\-\s]+/g, ' ')
    .trim();
  if (propre === '' || SANS_REPONSE.test(propre)) return MUETTE;
  if (/^\d+$/.test(propre)) return { sport: NUMEROS[propre] ?? null, terrain: null };
  if (/walk|hik|marche|randonn/.test(propre)) return { sport: 'marche', terrain: null };
  if (!/run|jog|course|trail/.test(propre)) return { sport: 'autre', terrain: null };
  return { sport: 'course', terrain: TERRAINS_NOMMES.find(([motif]) => motif.test(propre))?.[1] ?? null };
}

function instantDe(brut: string | undefined): string | null {
  const heure = brut?.trim() ?? '';
  if (!FUSEAU_ECRIT.test(heure)) return null;
  const instant = Date.parse(heure);
  return Number.isFinite(instant) ? new Date(instant).toISOString() : null;
}

/** Type de la première trace d'un GPX. L'heure de départ vient de ses points (resumer) : un GPX n'en écrit pas d'autre. */
export function lireActiviteGpx(xml: string): ActiviteFichier {
  const type = enfants(lireXml(xml), 'gpx')
    .flatMap((gpx) => enfants(gpx, 'trk'))
    .map((trk) => texte(trk, 'type'))
    .find((nom) => nom !== undefined);
  return { ...activiteNommee(type), debut: null };
}

/** Sport et heure de départ de la première activité d'un TCX. L'heure vaut aussi pour une course sans position. */
export function lireActiviteTcx(xml: string): ActiviteFichier {
  const activite = enfants(lireXml(xml), 'TrainingCenterDatabase')
    .flatMap((base) => enfants(base, 'Activities'))
    .flatMap((activites) => enfants(activites, 'Activity'))[0];
  if (!activite) return { ...MUETTE, debut: null };
  return { ...activiteNommee(texte(activite, '@_Sport')), debut: instantDe(texte(activite, 'Id')) };
}
