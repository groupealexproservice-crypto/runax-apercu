/**
 * Temps visé réparti entre des tronçons selon leur montée, à effort égal : un mètre monté prend le temps de plusieurs
 * mètres de plat. Rapports publiés, exemple à la main et limites : docs/science/strategie-de-course.md.
 *
 * Le temps est celui que la personne choisit : ni prévision, ni conseil. Ce calcul ne garde rien, et aucun moteur ne le lit.
 * Une stratégie gardée pour un objectif : ./strategies-gardees.ts.
 */
import { lireKmLab, lireTempsLab } from '@/lib/domain/saisie-lab';
import { VITESSE_MAX_KMH } from './seuils';

/** Mètres de plat pour un mètre monté : les deux rapports publiés pour chaque terrain (Scarf, 2007). */
export const RAPPORTS_MONTEE = {
  /** Tapis roulant, puis relais routier en montagne. */
  route: { bas: 3.3, haut: 4.4 },
  /** Records de course en montagne : hommes, puis femmes. La page ne demande pas le sexe et donne les deux. */
  montagne: { bas: 8, haut: 10 },
} as const;
export type TerrainStrategie = keyof typeof RAPPORTS_MONTEE;
export const TERRAINS_STRATEGIE = Object.keys(RAPPORTS_MONTEE) as TerrainStrategie[];

/** Pente la plus forte où le coût de la course a été mesuré (Minetti, 2002). Au-delà, aucun calcul. */
export const PENTE_MAX_PCT = 45;
/** Tronçons à l'écran, arrivée comprise. Choix du produit. */
export const TRONCONS_MAX = 6;

export interface Troncon {
  distanceM: number;
  monteeM: number;
}

export interface Plage {
  min: number;
  max: number;
}

export interface TronconReparti extends Troncon {
  finM: number;
  allureSKm: Plage;
  /** Temps écoulé depuis le départ, à la fin du tronçon. */
  cumulS: Plage;
}

const plage = (valeurs: readonly number[]): Plage => ({ min: Math.min(...valeurs), max: Math.max(...valeurs) });

/**
 * Temps d'un tronçon : T × (d + r × m) ÷ Σ(d + r × m), pour chacun des deux rapports r. Une descente compte comme du plat.
 * D'un rapport à l'autre, un temps ne fait que monter ou que descendre : les deux bouts bornent donc toute la plage.
 */
export function repartirTemps(
  troncons: readonly Troncon[],
  tempsS: number,
  terrain: TerrainStrategie,
): { troncons: TronconReparti[]; platSKm: Plage } {
  const { bas, haut } = RAPPORTS_MONTEE[terrain];
  const cas = [bas, haut].map((rapport) => {
    const plats = troncons.map(({ distanceM, monteeM }) => distanceM + rapport * monteeM);
    const total = plats.reduce((somme, metres) => somme + metres, 0);
    let parcouru = 0;
    return { total, cumuls: plats.map((metres) => (tempsS * (parcouru += metres)) / total) };
  });
  let finM = 0;
  return {
    troncons: troncons.map((troncon, i) => {
      finM += troncon.distanceM;
      return {
        ...troncon,
        finM,
        allureSKm: plage(cas.map(({ cumuls }) => ((cumuls[i]! - (cumuls[i - 1] ?? 0)) * 1000) / troncon.distanceM)),
        cumulS: plage(cas.map(({ cumuls }) => cumuls[i]!)),
      };
    }),
    platSKm: plage(cas.map(({ total }) => (tempsS * 1000) / total)),
  };
}

export type RefusStrategie =
  | 'distance'
  | 'temps'
  | 'tropVite'
  | 'terrain'
  | 'unTroncon'
  | 'finManquante'
  | 'finIllisible'
  | 'finHorsParcours'
  | 'montee'
  | 'pente';

/** Lignes à remplir avant l'arrivée : « fin1 » et « montee1 », et ainsi de suite, puis MONTEE_ARRIVEE. */
export const LIGNES_STRATEGIE = Array.from({ length: TRONCONS_MAX - 1 }, (_, i) => i + 1);
export const MONTEE_ARRIVEE = 'monteeArrivee';

export interface StrategieLue {
  distanceM: number;
  tempsS: number;
  terrain: TerrainStrategie;
  troncons: Troncon[];
  /** Altitudes à intervalles égaux, du départ à l'arrivée : seulement si le parcours vient d'un fichier (./parcours.ts). */
  profil?: number[];
}

/** Altitudes gardées d'un parcours : une à chaque centième de sa longueur. Choix du produit. */
export const POINTS_PROFIL = 101;

/** Le profil dans un champ : la distance de la course, puis les altitudes en mètres. */
export const ecrireProfil = (distanceM: number, altitudes: readonly number[]): string =>
  [Math.round(distanceM), ...altitudes].join('.');

/** Un profil qui n'est pas celui de cette distance, ou qu'aucun fichier ne donnerait, est ignoré : il illustre, sans compter. */
export function lireProfil(champ: string, distanceM: number): number[] | null {
  const [distance, ...lues] = champ.split('.');
  const altitudes = lues.map((lue) => (/^-?\d{1,4}$/.test(lue) ? Number(lue) : Number.NaN));
  if (distance !== String(Math.round(distanceM)) || altitudes.length !== POINTS_PROFIL) return null;
  return altitudes.every((altitude) => altitude >= -500 && altitude <= 9000) ? altitudes : null;
}

type Champs = Readonly<Record<string, string | undefined>>;
type Erreurs = Record<string, RefusStrategie>;

export const PAGE_STRATEGIE = '/mon-espace/performance/strategie';
/** Champs du formulaire, dans l'ordre de la page. */
export const CHAMPS_STRATEGIE: readonly string[] = [
  'distance',
  'temps',
  'terrain',
  ...LIGNES_STRATEGIE.flatMap((n) => [`fin${n}`, `montee${n}`]),
  MONTEE_ARRIVEE,
  'profil',
];

/**
 * Adresse de la page avec sa saisie : la connexion la rouvre quand la session est finie. Une ligne vide n'y est pas. La
 * distance y reste, même vide : c'est elle qui demande un calcul.
 */
export function adresseStrategie(champs: Champs): string {
  const requete = new URLSearchParams();
  for (const nom of CHAMPS_STRATEGIE) {
    const valeur = champs[nom]?.trim();
    if (valeur || (nom === 'distance' && valeur === '')) requete.set(nom, valeur);
  }
  const saisie = requete.toString();
  return saisie ? `${PAGE_STRATEGIE}?${saisie}` : PAGE_STRATEGIE;
}

/** Mètres montés, entiers. Null si la saisie est vide ou illisible : une montée absente n'est pas une montée nulle. */
function lireMontee(saisie = ''): number | null {
  const chiffres = saisie.replace(/\s/g, '');
  return /^\d{1,5}$/.test(chiffres) ? Number(chiffres) : null;
}

/** Tronçons du départ à l'arrivée. Une ligne laissée vide est ignorée. */
function lireTroncons(champs: Champs, distanceM: number, erreurs: Erreurs): Troncon[] {
  const troncons: Troncon[] = [];
  let debutM = 0;
  const ajouter = (finM: number, champ: string) => {
    const [distance, monteeM] = [finM - debutM, lireMontee(champs[champ])];
    if (monteeM === null) erreurs[champ] = 'montee';
    else if (monteeM * 100 > PENTE_MAX_PCT * distance) erreurs[champ] = 'pente';
    else troncons.push({ distanceM: distance, monteeM });
    debutM = finM;
  };
  for (const n of LIGNES_STRATEGIE) {
    const [fin, montee] = [champs[`fin${n}`]?.trim() ?? '', champs[`montee${n}`]?.trim() ?? ''];
    if (fin === '' && montee === '') continue;
    const finM = lireKmLab(fin);
    if (fin === '') erreurs[`fin${n}`] = 'finManquante';
    else if (finM === null) erreurs[`fin${n}`] = 'finIllisible';
    else if (finM <= debutM || finM >= distanceM) erreurs[`fin${n}`] = 'finHorsParcours';
    else ajouter(finM, `montee${n}`);
  }
  if (debutM === 0 && Object.keys(erreurs).length === 0) erreurs.fin1 = 'unTroncon';
  ajouter(distanceM, MONTEE_ARRIVEE);
  return troncons;
}

/** Saisie du formulaire. Une seule valeur en défaut et rien ne se calcule : chaque champ dit alors ce qui manque. */
export function lireStrategie(champs: Champs): StrategieLue | { erreurs: Erreurs } {
  const erreurs: Erreurs = {};
  const distanceM = lireKmLab(champs.distance ?? '');
  const tempsS = lireTempsLab(champs.temps ?? '');
  const terrain = TERRAINS_STRATEGIE.find((nom) => nom === champs.terrain);
  if (distanceM === null) erreurs.distance = 'distance';
  if (tempsS === null) erreurs.temps = 'temps';
  else if (distanceM !== null && (distanceM / tempsS) * 3.6 > VITESSE_MAX_KMH) erreurs.temps = 'tropVite';
  if (!terrain) erreurs.terrain = 'terrain';
  const lus: Erreurs = {};
  const troncons = distanceM === null ? [] : lireTroncons(champs, distanceM, lus);
  Object.assign(erreurs, lus);
  if (distanceM === null || tempsS === null || !terrain || Object.keys(erreurs).length > 0) return { erreurs };
  const profil = lireProfil(champs.profil ?? '', distanceM);
  return { distanceM, tempsS, terrain, troncons, ...(profil ? { profil } : {}) };
}
