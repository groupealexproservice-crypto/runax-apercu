/**
 * Repères publiés de glucides et d’hydratation autour de l’effort. Ce n’est ni un avis médical ni un avis diététique.
 * Aucune recommandation n’est produite lorsqu’une condition médicale est déclarée. Validation professionnelle requise
 * avant toute mise en avant commerciale.
 */

export const SOURCES_NUTRITION_SPORTIVE = [
  {
    id: 'acsm-2016',
    titre: 'Thomas, Erdman et Burke, Nutrition and Athletic Performance, ACSM / AND / DC, 2016',
    url: 'https://pubmed.ncbi.nlm.nih.gov/26891166/',
    doi: 'https://doi.org/10.1249/MSS.0000000000000852',
  },
  {
    id: 'issn-2017',
    titre: 'Kerksick et coll., ISSN position stand: nutrient timing, 2017',
    url: 'https://jissn.biomedcentral.com/articles/10.1186/s12970-017-0189-4',
    doi: 'https://doi.org/10.1186/s12970-017-0189-4',
  },
  {
    id: 'acsm-fluides-2007',
    titre: 'Sawka et coll., ACSM Position Stand: Exercise and Fluid Replacement, 2007',
    url: 'https://pubmed.ncbi.nlm.nih.gov/17277604/',
    doi: 'https://doi.org/10.1249/mss.0b013e31802ca597',
  },
  {
    id: 'ioc-2018',
    titre: 'Maughan et coll., IOC consensus statement: dietary supplements and the high-performance athlete, 2018',
    url: 'https://bjsm.bmj.com/content/52/7/439',
    doi: 'https://doi.org/10.1136/bjsports-2018-099027',
  },
] as const;

/** Domaine de validité des calculs : adultes en bonne santé, hors condition médicale déclarée. */
export const DOMAINE_NUTRITION_SPORTIVE = {
  masseKgMin: 40,
  masseKgMax: 150,
  dureeMinMin: 20,
  dureeMinMax: 360,
  heuresAvantMin: 1,
  heuresAvantMax: 4,
} as const;

export interface SaisieNutritionSportive {
  masseKg: number | null;
  dureeMin: number | null;
  heuresAvant: number | null;
  /** Vrai si la personne déclare une maladie, un traitement, une grossesse, une allergie ou un trouble alimentaire. */
  conditionMedicale: boolean;
}

export interface Fourchette {
  min: number;
  max: number;
  unite: string;
}

export type ResultatNutritionSportive =
  | {
      etat: 'abstention';
      raison: 'saisie-invalide' | 'hors-domaine' | 'condition-medicale';
    }
  | {
      etat: 'disponible';
      glucidesAvantG: Fourchette;
      glucidesPendantGParH: Fourchette;
      glucidesApresGParH: Fourchette | null;
      hydratation: {
        perteMaxPourcent: 2;
        debitObserveLParH: Fourchette;
        note: 'individualiser';
      };
      sources: typeof SOURCES_NUTRITION_SPORTIVE;
      domaine: typeof DOMAINE_NUTRITION_SPORTIVE;
    };

const fini = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function dans(v: number, min: number, max: number): boolean {
  return v >= min && v <= max;
}

function arrondi(v: number): number {
  return Math.round(v * 10) / 10;
}

/**
 * Glucides pendant l’effort selon la durée, d’après ACSM 2016 :
 * moins de 45 min : souvent inutiles ; 45–75 min : petite quantité ou rinçage ; 1–2,5 h : 30–60 g/h ;
 * au-delà de 2,5 h : jusqu’à 90 g/h avec plusieurs glucides transportables.
 */
function glucidesPendant(dureeMin: number): Fourchette {
  if (dureeMin < 45) return { min: 0, max: 0, unite: 'g/h' };
  if (dureeMin < 75) return { min: 0, max: 30, unite: 'g/h' };
  if (dureeMin <= 150) return { min: 30, max: 60, unite: 'g/h' };
  return { min: 60, max: 90, unite: 'g/h' };
}

export function calculerNutritionSportive(saisie: SaisieNutritionSportive): ResultatNutritionSportive {
  if (saisie.conditionMedicale) return { etat: 'abstention', raison: 'condition-medicale' };
  const { masseKg, dureeMin, heuresAvant } = saisie;
  if (!fini(masseKg) || !fini(dureeMin) || !fini(heuresAvant)) {
    return { etat: 'abstention', raison: 'saisie-invalide' };
  }
  const d = DOMAINE_NUTRITION_SPORTIVE;
  if (
    !dans(masseKg, d.masseKgMin, d.masseKgMax) ||
    !dans(dureeMin, d.dureeMinMin, d.dureeMinMax) ||
    !dans(heuresAvant, d.heuresAvantMin, d.heuresAvantMax)
  ) {
    return { etat: 'abstention', raison: 'hors-domaine' };
  }

  // ACSM 2016 et ISSN 2017 : 1–4 g/kg dans les 1–4 h avant l’effort.
  const glucidesAvantG = { min: arrondi(1 * masseKg), max: arrondi(4 * masseKg), unite: 'g' };
  const glucidesPendantGParH = glucidesPendant(dureeMin);
  // Récupération rapide (moins de 8 h avant la séance suivante) : 1,0–1,2 g/kg/h pendant jusqu’à 4 h (ACSM 2016).
  const glucidesApresGParH =
    dureeMin >= 60 ? { min: arrondi(1 * masseKg), max: arrondi(1.2 * masseKg), unite: 'g/h' } : null;

  return {
    etat: 'disponible',
    glucidesAvantG,
    glucidesPendantGParH,
    glucidesApresGParH,
    hydratation: {
      perteMaxPourcent: 2,
      // Fourchette souvent observée, jamais une prescription : ACSM 2007 demande d’individualiser selon la sudation.
      debitObserveLParH: { min: 0.4, max: 0.8, unite: 'L/h' },
      note: 'individualiser',
    },
    sources: SOURCES_NUTRITION_SPORTIVE,
    domaine: d,
  };
}
