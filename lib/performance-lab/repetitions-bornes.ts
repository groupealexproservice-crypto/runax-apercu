/** Bornes et champs d'une répétition, communs au formulaire, au serveur et à la base. Aucun calcul ici. */
export const ESSAIS = ['allure', 'ravitaillement', 'materiel', 'parcours'] as const;
export type Essai = (typeof ESSAIS)[number];

/** Répétitions par course, longueur de chaque note, sorties proposées. Choix du produit. */
export const REPETITIONS_MAX = 20;
export const REPETITION_TEXTE_MAX = 300;
export const SORTIES_A_CHOISIR = 30;

/** Ce que la personne note d'une répétition, dans ses mots. */
export interface NotesRepetition {
  essais: Essai[];
  ravitaillement: string;
  bilan: string;
}

export const champEssai = (essai: Essai) => `essai-${essai}`;
export const CHAMPS_REPETITION = [...ESSAIS.map(champEssai), 'ravitaillement', 'bilan'];
