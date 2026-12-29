/**
 * Confidentialité des positions GPS (conformité, C4). Aucune position ne quitte le navigateur :
 * - le suivi en direct ne demande la position qu'après un accord explicite (Permissions-Policy « geolocation=(self) ») ;
 * - un fichier de sortie est lu sur l'appareil ; si la personne enregistre la sortie après avoir choisi d'utiliser les
 *   positions, seul un dessin sans latitude ni longitude part vers le serveur (trace-stockee.ts).
 *
 * Ce module, pur et testé, porte les trois garanties de l'import :
 * - **Choix exprès** : les positions d'un fichier ne servent au calcul que si la personne l'a choisi. Sinon, seuls les
 *   totaux de la montre (FIT), la durée, le dénivelé et la fréquence cardiaque sont repris.
 * - **Zones de confidentialité** : gardées dans le navigateur, elles masquent le début et la fin de chaque trace, et
 *   les points proches d'un lieu choisi (le domicile, par exemple), dans tout ce qui dessine une trace. Le centre d'une
 *   zone est décalé au hasard à sa création, d'au plus la moitié du rayon : la forme du masque ne désigne pas le lieu.
 * - **Tracé sans coordonnées** : le dessin est ramené à un repère de 0 à 100, sans fond de carte.
 *
 * chiffresImport applique le choix : sans accord, aucune position n'entre dans un calcul ni dans un affichage.
 *
 * Toute fonction future qui afficherait ou partagerait une trace doit passer par masquerTrace (docs/conformite.md).
 */
import { cadenceMoyenne } from './tours';
import {
  deniveleTrace,
  distanceHaversineM,
  RAYON_TERRE_M,
  resumer,
  type Kilometre,
  type PointTrace,
  type ResumeSortie,
} from './traces';

/** Clé du stockage local du navigateur ; rien de ce qui s'y trouve n'est envoyé au serveur. */
export const CLE_REGLAGES_GPS = 'runax-confidentialite-gps';
export const VERSION_REGLAGES_GPS = 1;
export const RAYONS_ZONE_M = [200, 400, 800, 1600] as const;
export const RAYON_ZONE_PAR_DEFAUT_M = 400;
export const MASQUES_DEPART_ARRIVEE_M = [0, 200, 500, 1000] as const;
export const MASQUE_DEPART_ARRIVEE_PAR_DEFAUT_M = 200;
export const ZONES_MAX = 10;
/** Nombre de points dessinés au plus : le tracé reste léger, même pour une longue sortie. */
export const POINTS_DESSINES_MAX = 600;

export type RayonZone = (typeof RAYONS_ZONE_M)[number];
export type MasqueDepartArrivee = (typeof MASQUES_DEPART_ARRIVEE_M)[number];

export interface ZoneConfidentialite {
  id: string;
  lat: number;
  lon: number;
  rayonM: RayonZone;
  /** Date de création (ISO 8601). */
  creeLe: string;
}

export interface ReglagesGps {
  version: typeof VERSION_REGLAGES_GPS;
  /** Choix exprès d'utiliser les positions des fichiers ; null tant qu'aucun choix n'a été fait. */
  utiliserPositions: boolean | null;
  masqueDepartArriveeM: MasqueDepartArrivee;
  zones: ZoneConfidentialite[];
}

export const REGLAGES_GPS_PAR_DEFAUT: ReglagesGps = {
  version: VERSION_REGLAGES_GPS,
  utiliserPositions: null,
  masqueDepartArriveeM: MASQUE_DEPART_ARRIVEE_PAR_DEFAUT_M,
  zones: [],
};

const ID_ZONE = /^[A-Za-z0-9-]{1,64}$/;

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur);
}

function estRayon(valeur: unknown): valeur is RayonZone {
  return RAYONS_ZONE_M.some((r) => r === valeur);
}

function estMasque(valeur: unknown): valeur is MasqueDepartArrivee {
  return MASQUES_DEPART_ARRIVEE_M.some((m) => m === valeur);
}

function lireZone(brut: unknown): ZoneConfidentialite | null {
  if (!estObjet(brut)) return null;
  const { id, lat, lon, rayonM, creeLe } = brut;
  if (typeof id !== 'string' || !ID_ZONE.test(id)) return null;
  if (typeof lat !== 'number' || !Number.isFinite(lat) || Math.abs(lat) > 90) return null;
  if (typeof lon !== 'number' || !Number.isFinite(lon) || Math.abs(lon) > 180) return null;
  if (!estRayon(rayonM)) return null;
  if (typeof creeLe !== 'string' || Number.isNaN(Date.parse(creeLe))) return null;
  return { id, lat, lon, rayonM, creeLe };
}

/**
 * Relit les réglages gardés dans le navigateur. Une valeur illisible ou d'une autre version redonne les réglages par
 * défaut ; une zone mal formée est écartée, les autres sont gardées.
 */
export function lireReglagesGps(brut: unknown): ReglagesGps {
  if (!estObjet(brut) || brut.version !== VERSION_REGLAGES_GPS) return { ...REGLAGES_GPS_PAR_DEFAUT, zones: [] };
  const utiliserPositions = typeof brut.utiliserPositions === 'boolean' ? brut.utiliserPositions : null;
  const masqueDepartArriveeM = estMasque(brut.masqueDepartArriveeM)
    ? brut.masqueDepartArriveeM
    : MASQUE_DEPART_ARRIVEE_PAR_DEFAUT_M;
  const zones = (Array.isArray(brut.zones) ? brut.zones : [])
    .map(lireZone)
    .filter((z): z is ZoneConfidentialite => z !== null)
    .slice(0, ZONES_MAX);
  return { version: VERSION_REGLAGES_GPS, utiliserPositions, masqueDepartArriveeM, zones };
}

function arrondir(valeur: number, decimales: number): number {
  const facteur = 10 ** decimales;
  return Math.round(valeur * facteur) / facteur;
}

/**
 * Zone autour d'un point (le départ ou l'arrivée d'une trace). Son centre est décalé au hasard, uniformément dans un
 * disque de la moitié du rayon : le point choisi reste masqué avec une marge d'au moins la moitié du rayon, et le
 * cercle du masque n'est pas centré sur lui.
 */
export function creerZone(
  point: { lat: number; lon: number },
  rayonM: RayonZone,
  options: { id: string; maintenant: Date; hasard: () => number },
): ZoneConfidentialite {
  const angle = options.hasard() * 2 * Math.PI;
  const decalageM = Math.sqrt(options.hasard()) * (rayonM / 2);
  const rad = Math.PI / 180;
  const dLat = (decalageM * Math.cos(angle)) / RAYON_TERRE_M / rad;
  const cosLat = Math.max(Math.cos(point.lat * rad), 1e-6);
  const dLon = (decalageM * Math.sin(angle)) / (RAYON_TERRE_M * cosLat) / rad;
  const lat = Math.max(-90, Math.min(90, point.lat + dLat));
  const lon = ((((point.lon + dLon + 180) % 360) + 360) % 360) - 180;
  return {
    id: options.id,
    lat: arrondir(lat, 6),
    lon: arrondir(lon, 6),
    rayonM,
    creeLe: options.maintenant.toISOString(),
  };
}

export interface TraceMasquee {
  /** Tronçons de points visibles, dans l'ordre ; une partie masquée coupe la trace en deux tronçons. */
  troncons: PointTrace[][];
  visibles: number;
  masques: number;
}

/**
 * Masque le début et la fin de la trace (distance parcourue, bornes comprises ; rien avec un masque de 0 m) et tous
 * les points situés dans une zone (bord compris). Une trace plus courte que deux fois le masque est entièrement
 * masquée.
 */
export function masquerTrace(
  points: readonly PointTrace[],
  reglages: Pick<ReglagesGps, 'masqueDepartArriveeM' | 'zones'>,
): TraceMasquee {
  const cumul: number[] = [];
  let total = 0;
  points.forEach((p, i) => {
    const precedent = points[i - 1];
    if (precedent && !p.debutSegment) total += distanceHaversineM(precedent, p);
    cumul.push(total);
  });
  const masque = reglages.masqueDepartArriveeM;
  const troncons: PointTrace[][] = [];
  let courant: PointTrace[] = [];
  let masques = 0;
  points.forEach((p, i) => {
    // Un nouveau segment (pause, signal perdu) ouvre un nouveau tronçon : aucun trait ne relie les deux.
    if (p.debutSegment && courant.length > 0) {
      troncons.push(courant);
      courant = [];
    }
    const parcouru = cumul[i] ?? 0;
    const auDebutOuALaFin = masque > 0 && (parcouru <= masque || total - parcouru <= masque);
    const dansUneZone = reglages.zones.some((z) => distanceHaversineM(z, p) <= z.rayonM);
    if (!auDebutOuALaFin && !dansUneZone) {
      courant.push(p);
      return;
    }
    masques += 1;
    if (courant.length > 0) troncons.push(courant);
    courant = [];
  });
  if (courant.length > 0) troncons.push(courant);
  return { troncons, visibles: points.length - masques, masques };
}

/**
 * Chemin SVG des tronçons visibles, dans un repère de 0 à 100 (nord en haut, proportions gardées), sans fond de carte
 * ni coordonnée. Null quand aucun tronçon n'a au moins deux points.
 */
export function cheminTrace(troncons: readonly (readonly PointTrace[])[]): string | null {
  const dessinables = troncons.filter((t) => t.length >= 2);
  const tous = dessinables.flat();
  if (tous.length === 0) return null;
  const rad = Math.PI / 180;
  const latMoyenne = tous.reduce((somme, p) => somme + p.lat, 0) / tous.length;
  const echelleLon = Math.cos(latMoyenne * rad);
  const projetes = dessinables.map((t) => t.map((p) => ({ x: p.lon * echelleLon, y: -p.lat })));
  const xs = projetes.flat().map((p) => p.x);
  const ys = projetes.flat().map((p) => p.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const etendue = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY) || 1;
  const largeur = ((Math.max(...xs) - minX) / etendue) * 96;
  const hauteur = ((Math.max(...ys) - minY) / etendue) * 96;
  const marge = { x: (100 - largeur) / 2, y: (100 - hauteur) / 2 };
  const pas = Math.max(1, Math.ceil(tous.length / POINTS_DESSINES_MAX));
  return projetes
    .map((troncon) => {
      const retenus = troncon.filter((_, i) => i % pas === 0 || i === troncon.length - 1);
      return retenus
        .map((p, i) => {
          const x = marge.x + ((p.x - minX) / etendue) * 96;
          const y = marge.y + ((p.y - minY) / etendue) * 96;
          return `${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`;
        })
        .join(' ');
    })
    .join(' ');
}

export interface ResumeSansPositions {
  dureeS: number | null;
  dPlusM: number;
  dMoinsM: number;
  fcMoyenne: number | null;
  fcMax: number | null;
  /** Null si aucun point ne porte de cadence. */
  cadenceMoyenne: number | null;
  debut: string | null;
}

/**
 * Ce qu'un fichier donne sans ses positions : durée et date (horodatages), dénivelé (altitudes) et fréquence
 * cardiaque. Ni distance, ni allure par kilomètre, ni profil : ils demandent les positions.
 */
export function resumerSansPositions(
  points: readonly Pick<PointTrace, 't' | 'ele' | 'fc' | 'cad' | 'debutSegment' | 'debutSegmentGps'>[],
): ResumeSansPositions {
  const temps = points.flatMap((p) => (p.t === undefined ? [] : [p.t]));
  const premier = temps[0];
  const dernier = temps[temps.length - 1];
  const frequences = points.flatMap((p) => (p.fc === undefined ? [] : [p.fc]));
  // Seules les ruptures déclarées par le fichier comptent sans accord d'utilisation des positions.
  const { dPlusM, dMoinsM } = deniveleTrace(points, false);
  return {
    dureeS: premier !== undefined && dernier !== undefined ? Math.round(Math.max(0, dernier - premier) / 1000) : null,
    dPlusM,
    dMoinsM,
    fcMoyenne: frequences.length
      ? Math.round(frequences.reduce((somme, fc) => somme + fc, 0) / frequences.length)
      : null,
    fcMax: frequences.length ? Math.max(...frequences) : null,
    cadenceMoyenne: cadenceMoyenne(points),
    debut: premier === undefined ? null : new Date(premier).toISOString(),
  };
}

/** Fichier lu dans le navigateur : ses points et les totaux enregistrés par la montre (FIT, TCX), s'il y en a. */
export interface FichierLu {
  points: readonly PointTrace[];
  distanceTotaleM: number | null;
  dureeTotaleS: number | null;
  /** Heure de départ écrite par la montre (FIT, TCX) : elle sert quand aucun point n'est horodaté. */
  debut?: string | null;
}

export interface ChiffresImport {
  /** Vrai seulement si la personne a choisi d'utiliser les positions et que le fichier en contient au moins deux. */
  positionsUtilisees: boolean;
  distanceM: number | null;
  dureeS: number | null;
  allureSKm: number | null;
  /** Null quand le fichier ne donne aucune altitude. */
  dPlusM: number | null;
  dMoinsM: number | null;
  fcMoyenne: number | null;
  fcMax: number | null;
  cadenceMoyenne: number | null;
  debut: string | null;
  kilometres: Kilometre[];
  profil: ResumeSortie['profil'];
}

function arrondiOuNull(valeur: number | null): number | null {
  return valeur === null ? null : Math.round(valeur);
}

/**
 * Chiffres d'un fichier selon le choix exprès de la personne. Avec son accord : distance, allure par kilomètre et
 * profil calculés depuis les positions. Sans son accord, aucune latitude ni longitude n'entre dans le calcul : la
 * distance vient des totaux de la montre (FIT, TCX) ou reste à saisir ; ni allure par kilomètre, ni profil.
 */
export function chiffresImport(fichier: FichierLu, utiliserPositions: boolean): ChiffresImport {
  const avecAltitude = fichier.points.some((p) => p.ele !== undefined);
  if (utiliserPositions && fichier.points.length >= 2) {
    const r = resumer([...fichier.points]);
    return {
      positionsUtilisees: true,
      distanceM: r.distanceM > 0 ? r.distanceM : arrondiOuNull(fichier.distanceTotaleM),
      dureeS: r.dureeS ?? arrondiOuNull(fichier.dureeTotaleS),
      allureSKm: r.allureSKm,
      dPlusM: avecAltitude ? r.dPlusM : null,
      dMoinsM: avecAltitude ? r.dMoinsM : null,
      fcMoyenne: r.fcMoyenne,
      fcMax: r.fcMax,
      cadenceMoyenne: cadenceMoyenne(fichier.points),
      debut: r.debut ?? fichier.debut ?? null,
      kilometres: r.kilometres,
      profil: r.profil,
    };
  }
  const s = resumerSansPositions(fichier.points);
  const distanceM = arrondiOuNull(fichier.distanceTotaleM);
  const dureeS = s.dureeS ?? arrondiOuNull(fichier.dureeTotaleS);
  return {
    positionsUtilisees: false,
    distanceM,
    dureeS,
    allureSKm:
      distanceM !== null && distanceM >= 1 && dureeS !== null && dureeS > 0
        ? Math.round(dureeS / (distanceM / 1000))
        : null,
    dPlusM: avecAltitude ? s.dPlusM : null,
    dMoinsM: avecAltitude ? s.dMoinsM : null,
    fcMoyenne: s.fcMoyenne,
    fcMax: s.fcMax,
    cadenceMoyenne: s.cadenceMoyenne,
    debut: s.debut ?? fichier.debut ?? null,
    kilometres: [],
    profil: [],
  };
}
