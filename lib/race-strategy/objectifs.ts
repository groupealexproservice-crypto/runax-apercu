/**
 * RACE-MVP-01 — passages arithmétiques d'un objectif de durée déclaré.
 * Aucun calcul de forme, Riegel, recommandation d'allure ou lecture de compte.
 */
import { DISTANCES_CALCUL, libelleDistance } from '@/lib/domain/riegel';
import { allureDepuisTemps } from '@/lib/domain/temps';
import { defaultLocale, type Locale } from '@/lib/i18n/locales';

export const DISTANCES_OBJECTIF_IDS = ['5km', '10km', 'semi', 'marathon'] as const;
export type DistanceObjectifId = (typeof DISTANCES_OBJECTIF_IDS)[number];
export type ProfilObjectif = 'regulier' | 'progressif';

/** Bornes techniques du prototype, pas des seuils physiologiques. */
export const BORNES_OBJECTIF = {
  objectifMinS: 1,
  objectifMaxS: 72 * 3600,
  pasMinM: 100,
  pasMaxM: 5000,
  pasDefautM: 1000,
  decalageMinPct: -20,
  decalageMaxPct: 20,
} as const;

export interface EntreeObjectif {
  distanceId: DistanceObjectifId;
  objectifS: number;
  /** Entier en mètres ; 1000 par défaut. */
  pasM?: number;
  profil?: ProfilObjectif;
  /** Entier choisi de −20 à +20, obligatoire pour progressif ; positif = départ moins rapide. */
  decalagePct?: number;
}

export interface SegmentObjectif {
  rang: number;
  distanceSegmentM: number;
  distanceCumuleeM: number;
  dureeSegmentS: number;
  tempsCumuleS: number;
  /** Allure calculée à partir du segment ARRONDI, jamais une recommandation. */
  allureSegmentSKm: number;
  segmentFractionnaire: boolean;
}

const NATURE = 'objectif-declaratif' as const;
const TEXTES = {
  fr: {
    titre: 'Passages de l’objectif déclaré',
    avertissement:
      'Calcul arithmétique hypothétique, sans prédiction de forme ni conseil personnalisé. Aucun chrono n’est garanti.',
    regulier: 'Répartition régulière',
    progressif: 'Variation progressive choisie',
    distance: 'Distance (m)',
    segment: 'Segment (m)',
    duree: 'Durée du segment (s)',
    cumul: 'Temps cumulé (s)',
    allure: 'Allure calculée (s/km)',
    erreurs: {
      entree: 'Paramètres de calcul non reconnus.',
      distance: 'Choisir le 5 km, le 10 km, le semi-marathon ou le marathon.',
      duree: 'Déclarer un objectif entier de 1 s à 72 heures.',
      pas: 'Choisir une taille de segment entière de 100 à 5 000 m.',
      profil: 'Choisir une répartition régulière ou une variation progressive.',
      decalage: 'Déclarer une variation entière de −20 à +20 % pour le profil progressif, zéro pour le régulier.',
      arrondi: 'Objectif trop court pour obtenir des segments positifs à la seconde avec ce découpage.',
    },
  },
  en: {
    titre: 'Declared goal splits',
    avertissement:
      'Hypothetical arithmetic calculation, not a fitness prediction or personalized advice. No finish time is guaranteed.',
    regulier: 'Even distribution',
    progressif: 'Chosen progressive variation',
    distance: 'Distance (m)',
    segment: 'Segment (m)',
    duree: 'Segment duration (s)',
    cumul: 'Cumulative time (s)',
    allure: 'Calculated pace (s/km)',
    erreurs: {
      entree: 'Calculation parameters are not recognized.',
      distance: 'Choose 5 km, 10 km, half marathon or marathon.',
      duree: 'Declare a whole-second goal from 1 s to 72 hours.',
      pas: 'Choose a whole-metre segment length from 100 to 5,000 m.',
      profil: 'Choose even distribution or progressive variation.',
      decalage: 'Declare a whole-number variation from −20 to +20% for progressive, zero for even.',
      arrondi: 'Goal duration is too short for positive whole-second segments with this split size.',
    },
  },
} as const;

export type MotifObjectifInvalide = keyof (typeof TEXTES)['fr']['erreurs'];

export type ResultatObjectif =
  | {
      statut: 'invalide';
      nature: typeof NATURE;
      motif: MotifObjectifInvalide;
      message: string;
      avertissement: string;
    }
  | {
      statut: 'calcule';
      nature: typeof NATURE;
      distanceId: DistanceObjectifId;
      distanceM: number;
      objectifS: number;
      pasM: number;
      profil: ProfilObjectif;
      decalagePct: number;
      allureMoyenneSKm: number;
      segments: SegmentObjectif[];
      libelles: {
        titre: string;
        avertissement: string;
        distanceChoisie: string;
        profil: string;
        distance: string;
        segment: string;
        duree: string;
        cumul: string;
        allure: string;
      };
    };

const CLES_ENTREE = ['distanceId', 'objectifS', 'pasM', 'profil', 'decalagePct'] as const;

/** Objet de données borné au contrat, pas d'héritage ni d'accesseur (entrée JSON future). */
function lireEntree(entree: unknown): Record<string, unknown> | null {
  if (typeof entree !== 'object' || entree === null || Array.isArray(entree)) return null;
  const prototype = Object.getPrototypeOf(entree);
  if (prototype !== Object.prototype && prototype !== null) return null;
  const champs: Record<string, unknown> = {};
  for (const cle of Reflect.ownKeys(entree)) {
    if (typeof cle !== 'string' || !(CLES_ENTREE as readonly string[]).includes(cle)) return null;
    const descripteur = Object.getOwnPropertyDescriptor(entree, cle);
    if (!descripteur || !('value' in descripteur)) return null;
    champs[cle] = descripteur.value;
  }
  return champs;
}

function entierBorne(valeur: unknown, min: number, max: number): valeur is number {
  return typeof valeur === 'number' && Number.isSafeInteger(valeur) && valeur >= min && valeur <= max;
}

/** Cumul exact rationnel : T × [x + p×x×(1−x)], p = decalagePct/100, x = fraction de distance. */
function tempsArrondi(objectifS: number, positionDemiM: number, totalDemiM: number, decalagePct: number): number {
  const position = BigInt(positionDemiM);
  const total = BigInt(totalDemiM);
  const denominateur = 100n * total * total;
  const numerateur =
    BigInt(objectifS) * (100n * position * total + BigInt(decalagePct) * position * (total - position));
  // Arrondir les CUMULS, pas chaque segment : demi-seconde positive arrondie au supérieur.
  return Number((2n * numerateur + denominateur) / (2n * denominateur));
}

/**
 * Le profil progressif est seulement une courbe de répartition choisie.
 * À mi-course, le cumul représente 1/2 + decalagePct/400 du total avant arrondi.
 * Positif : départ +p % en s/km, arrivée −p % ; négatif : l'inverse.
 */
export function calculerPassagesObjectif(entreeBrute: unknown, langue: Locale = defaultLocale): ResultatObjectif {
  const locale = langue === 'en' ? 'en' : 'fr';
  const t = TEXTES[locale];
  const invalide = (motif: MotifObjectifInvalide): ResultatObjectif => ({
    statut: 'invalide',
    nature: NATURE,
    motif,
    message: t.erreurs[motif],
    avertissement: t.avertissement,
  });
  const entree = lireEntree(entreeBrute);
  if (!entree) return invalide('entree');
  const { distanceId, objectifS } = entree;
  if (typeof distanceId !== 'string' || !(DISTANCES_OBJECTIF_IDS as readonly string[]).includes(distanceId))
    return invalide('distance');
  const distance = DISTANCES_CALCUL.find((d) => d.id === distanceId);
  if (!distance) return invalide('distance');
  const totalDemiM = distance.km * 2000;
  if (!Number.isSafeInteger(totalDemiM) || totalDemiM <= 0) return invalide('distance');

  if (!entierBorne(objectifS, BORNES_OBJECTIF.objectifMinS, BORNES_OBJECTIF.objectifMaxS)) return invalide('duree');
  const pasM = entree.pasM === undefined ? BORNES_OBJECTIF.pasDefautM : entree.pasM;
  if (!entierBorne(pasM, BORNES_OBJECTIF.pasMinM, BORNES_OBJECTIF.pasMaxM)) return invalide('pas');
  const profil = entree.profil === undefined ? 'regulier' : entree.profil;
  if (profil !== 'regulier' && profil !== 'progressif') return invalide('profil');

  const decalage = profil === 'regulier' && entree.decalagePct === undefined ? 0 : entree.decalagePct;
  if (
    !entierBorne(decalage, BORNES_OBJECTIF.decalageMinPct, BORNES_OBJECTIF.decalageMaxPct) ||
    (profil === 'regulier' && decalage !== 0)
  ) {
    return invalide('decalage');
  }
  const decalagePct = decalage === 0 ? 0 : decalage; // normaliser −0 pour le JSON
  const pasDemiM = pasM * 2;
  const segments: SegmentObjectif[] = [];
  let debut = 0;
  let precedentS = 0;
  while (debut < totalDemiM) {
    const fin = Math.min(debut + pasDemiM, totalDemiM);
    const tempsCumuleS = tempsArrondi(objectifS, fin, totalDemiM, decalagePct);
    const dureeSegmentS = tempsCumuleS - precedentS;
    if (dureeSegmentS <= 0) return invalide('arrondi');
    const distanceSegmentM = (fin - debut) / 2;
    segments.push({
      rang: segments.length + 1,
      distanceSegmentM,
      distanceCumuleeM: fin / 2,
      dureeSegmentS,
      tempsCumuleS,
      allureSegmentSKm: allureDepuisTemps(distanceSegmentM / 1000, dureeSegmentS),
      segmentFractionnaire: fin - debut < pasDemiM,
    });
    debut = fin;
    precedentS = tempsCumuleS;
  }
  return {
    statut: 'calcule',
    nature: NATURE,
    distanceId: distanceId as DistanceObjectifId,
    distanceM: totalDemiM / 2,
    objectifS,
    pasM,
    profil,
    decalagePct,
    allureMoyenneSKm: allureDepuisTemps(totalDemiM / 2000, objectifS),
    segments,
    libelles: {
      titre: t.titre,
      avertissement: t.avertissement,
      distanceChoisie: libelleDistance(distance, locale),
      profil: t[profil],
      distance: t.distance,
      segment: t.segment,
      duree: t.duree,
      cumul: t.cumul,
      allure: t.allure,
    },
  };
}
