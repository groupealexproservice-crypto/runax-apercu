/**
 * Allures, vitesses, temps de passage et prédiction de Riegel.
 * Unités internes : mètres et secondes. Fonctions pures, testées.
 */

export const METRES_PAR_MILLE = 1609.344;

/** Distances de référence, en mètres. */
export const distancesReference = [
  { id: '400m', nom: '400 m', metres: 400 },
  { id: '1km', nom: '1 km', metres: 1000 },
  { id: '5km', nom: '5 km', metres: 5000 },
  { id: '10km', nom: '10 km', metres: 10000 },
  { id: 'semi', nom: 'Semi-marathon', metres: 21097.5 },
  { id: 'marathon', nom: 'Marathon', metres: 42195 },
] as const;

/** Exposant de Riegel, affiché à côté de chaque prédiction. */
export const EXPOSANT_RIEGEL = 1.06;

function verifierPositif(valeur: number, nom: string): void {
  if (!Number.isFinite(valeur) || valeur <= 0) {
    throw new RangeError(`${nom} doit être un nombre positif`);
  }
}

/** Allure en secondes par kilomètre. */
export function allureParKm(metres: number, secondes: number): number {
  verifierPositif(metres, 'La distance');
  verifierPositif(secondes, 'Le temps');
  return (secondes * 1000) / metres;
}

/** Allure en secondes par mille. */
export const allureParMille = (metres: number, secondes: number): number =>
  allureParKm(metres, secondes) * (METRES_PAR_MILLE / 1000);

/** Vitesse en km/h à partir d'une allure en s/km. */
export function vitesseDepuisAllure(secondesParKm: number): number {
  verifierPositif(secondesParKm, "L'allure");
  return 3600 / secondesParKm;
}

/** Allure en s/km à partir d'une vitesse en km/h. */
export function allureDepuisVitesse(kmh: number): number {
  verifierPositif(kmh, 'La vitesse');
  return 3600 / kmh;
}

/** Temps en secondes pour une distance à une allure donnée (s/km). */
export function tempsPour(metres: number, secondesParKm: number): number {
  verifierPositif(metres, 'La distance');
  verifierPositif(secondesParKm, "L'allure");
  return (metres / 1000) * secondesParKm;
}

/** Conversion d'allure entre s/km et s/mi. */
export const kmVersMille = (secondesParKm: number): number =>
  secondesParKm * (METRES_PAR_MILLE / 1000);
export const milleVersKm = (secondesParMille: number): number =>
  secondesParMille / (METRES_PAR_MILLE / 1000);

/**
 * Prédiction de Riegel : T2 = T1 × (D2 / D1)^exposant.
 * C'est une estimation, d'autant moins fiable que D2 s'éloigne de D1.
 */
export function riegel(
  metres1: number,
  secondes1: number,
  metres2: number,
  exposant: number = EXPOSANT_RIEGEL,
): number {
  verifierPositif(metres1, 'La distance de référence');
  verifierPositif(secondes1, 'Le temps de référence');
  verifierPositif(metres2, 'La distance visée');
  return secondes1 * Math.pow(metres2 / metres1, exposant);
}

/** Temps de passage tous les `pas` mètres jusqu'à `metres`, à allure constante. */
export function tempsDePassage(
  metres: number,
  secondesParKm: number,
  pas: number,
): { metres: number; secondes: number }[] {
  verifierPositif(pas, 'Le pas');
  const passages: { metres: number; secondes: number }[] = [];
  for (let m = pas; m < metres - 1e-9; m += pas) {
    passages.push({ metres: m, secondes: tempsPour(m, secondesParKm) });
  }
  passages.push({ metres, secondes: tempsPour(metres, secondesParKm) });
  return passages;
}

/**
 * Lit une durée saisie : « 45:30 », « 1:23:45 », « 3:45.5 » ou un nombre de secondes.
 * Renvoie null si la saisie n'est pas une durée valide.
 */
export function lireDuree(saisie: string): number | null {
  const texte = saisie.trim().replace(',', '.');
  if (texte === '') return null;
  if (/^\d+(\.\d+)?$/.test(texte)) {
    const s = Number(texte);
    return s > 0 ? s : null;
  }
  const morceaux = texte.split(':');
  if (morceaux.length < 2 || morceaux.length > 3) return null;
  if (!morceaux.every((m, i) => (i === morceaux.length - 1 ? /^\d+(\.\d+)?$/ : /^\d+$/).test(m))) {
    return null;
  }
  const nombres = morceaux.map(Number);
  const secondes = nombres[nombres.length - 1] ?? 0;
  const minutes = nombres[nombres.length - 2] ?? 0;
  const heures = morceaux.length === 3 ? (nombres[0] ?? 0) : 0;
  if (secondes >= 60 || (morceaux.length === 3 && minutes >= 60)) return null;
  const total = heures * 3600 + minutes * 60 + secondes;
  return total > 0 ? total : null;
}

/**
 * Formate une durée : « 3:45 », « 1:02:03 », avec des dixièmes ou des centièmes si demandé.
 * L'arrondi se fait sur l'unité affichée la plus fine, sans jamais afficher « 60 ».
 */
export function formaterDuree(secondes: number, decimales: 0 | 1 | 2 = 0): string {
  if (!Number.isFinite(secondes) || secondes < 0) return '--:--';
  const facteur = 10 ** decimales;
  const unites = Math.round(secondes * facteur);
  const entieres = Math.floor(unites / facteur);
  const fraction = unites % facteur;
  const h = Math.floor(entieres / 3600);
  const m = Math.floor((entieres % 3600) / 60);
  const s = entieres % 60;
  const ss = String(s).padStart(2, '0');
  const queue = decimales > 0 ? `.${String(fraction).padStart(decimales, '0')}` : '';
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}${queue}` : `${m}:${ss}${queue}`;
}
