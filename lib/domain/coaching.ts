/**
 * Rôle coach sans paiement : règles pures, sans accès aux données ni à l'horloge.
 *
 * - Le rôle est accordé par l'équipe BENEX ATHLETIC, jamais à l'inscription.
 * - L'équipe rattache une athlète à un coach. L'affectation n'est active qu'après l'accord de l'athlète.
 * - Un programme n'est visible de l'athlète que publié, pendant une affectation active.
 * - Le coach voit le pseudo, les programmes, le profil de coureur, les alertes de charge et le fil de suivi.
 *   La fréquence cardiaque et la position n'entrent pas dans cet espace.
 */

import { echec, nettoyerTexte, reussi, type Resultat } from './validation';

export const STATUTS_AFFECTATION = ['proposee', 'active', 'refusee', 'terminee'] as const;
export type StatutAffectation = (typeof STATUTS_AFFECTATION)[number];

export const STATUTS_PROGRAMME = ['brouillon', 'publie', 'archive'] as const;
export type StatutProgramme = (typeof STATUTS_PROGRAMME)[number];

export const TITRE_PROGRAMME_MIN = 3;
export const TITRE_PROGRAMME_MAX = 120;
export const CONTENU_PROGRAMME_MIN = 10;
export const CONTENU_PROGRAMME_MAX = 4000;

const LIBELLES_AFFECTATION: Record<StatutAffectation, string> = {
  proposee: 'En attente de l’accord',
  active: 'Active',
  refusee: 'Refusée par l’athlète',
  terminee: 'Terminée',
};

const LIBELLES_PROGRAMME: Record<StatutProgramme, string> = {
  brouillon: 'Brouillon',
  publie: 'Publié',
  archive: 'Archivé',
};

/** Libellé du bouton qui fait passer un programme dans ce statut. */
const ACTIONS_PROGRAMME: Record<StatutProgramme, string> = {
  brouillon: 'Repasser en brouillon',
  publie: 'Publier',
  archive: 'Archiver',
};

export function libelleStatutAffectation(statut: StatutAffectation): string {
  return LIBELLES_AFFECTATION[statut];
}

export function libelleStatutProgramme(statut: StatutProgramme): string {
  return LIBELLES_PROGRAMME[statut];
}

export function libelleActionProgramme(statut: StatutProgramme): string {
  return ACTIONS_PROGRAMME[statut];
}

export function estStatutProgramme(valeur: string): valeur is StatutProgramme {
  return (STATUTS_PROGRAMME as readonly string[]).includes(valeur);
}

/** Les statuts vers lesquels le coach peut faire passer un programme : tous, sauf le sien. */
export function statutsAccessibles(statut: StatutProgramme): StatutProgramme[] {
  return STATUTS_PROGRAMME.filter((s) => s !== statut);
}

/** Une affectation qui n'est pas terminée : proposée (en attente de l'athlète) ou active. */
export function affectationOuverte(statut: StatutAffectation): boolean {
  return statut === 'proposee' || statut === 'active';
}

/** Un programme n'est visible de l'athlète que publié, et seulement pendant une affectation active. */
export function programmeVisible(
  programme: { statut: StatutProgramme },
  affectation: { statut: StatutAffectation } | null,
): boolean {
  return programme.statut === 'publie' && affectation?.statut === 'active';
}

export function validerTitreProgramme(brut: string): Resultat<string> {
  const titre = nettoyerTexte(brut);
  if (titre.length < TITRE_PROGRAMME_MIN) {
    return echec([{ champ: 'titre', message: `Le titre compte au moins ${TITRE_PROGRAMME_MIN} caractères.` }]);
  }
  if (titre.length > TITRE_PROGRAMME_MAX) {
    return echec([{ champ: 'titre', message: `Le titre ne dépasse pas ${TITRE_PROGRAMME_MAX} caractères.` }]);
  }
  return reussi(titre);
}

export function validerContenuProgramme(brut: string): Resultat<string> {
  const contenu = nettoyerTexte(brut, true);
  if (contenu.length < CONTENU_PROGRAMME_MIN) {
    return echec([{ champ: 'contenu', message: `Le programme compte au moins ${CONTENU_PROGRAMME_MIN} caractères.` }]);
  }
  if (contenu.length > CONTENU_PROGRAMME_MAX) {
    return echec([{ champ: 'contenu', message: `Le programme ne dépasse pas ${CONTENU_PROGRAMME_MAX} caractères.` }]);
  }
  return reussi(contenu);
}

/**
 * Avis affiché sur la page après une décision dont le bouton disparaît de la page. Le code de l'adresse ne fait que
 * choisir une entrée de cette liste fixe : une adresse ne peut donc pas afficher un texte qui n'existe pas ici.
 */
export const AVIS_COACHING = {
  'role-retire': 'Rôle coach retiré. Ses affectations sont terminées et ses programmes publiés sont archivés.',
  'affectation-terminee': 'Affectation terminée. Les programmes publiés pour cette athlète sont archivés.',
  'proposition-acceptee': 'Coaching accepté. Votre coach peut maintenant rédiger pour vous.',
  'proposition-refusee': 'Proposition refusée. Ce coach ne voit rien de vous.',
  'suivi-termine': 'Suivi terminé. Les programmes publiés ne vous sont plus visibles.',
  'programme-brouillon': 'Programme repassé en brouillon. L’athlète ne le voit plus.',
  'programme-publie': 'Programme publié. L’athlète le voit pendant que le suivi est actif.',
  'programme-archive': 'Programme archivé. L’athlète ne le voit plus.',
  alerte: 'Cette alerte n’a pas pu être décidée. Rechargez la page et réessayez.',
} as const;

export type CodeAvisCoaching = keyof typeof AVIS_COACHING;

/** Texte de l'avis pour le code d'une adresse, ou null si le code est absent, inconnu ou répété. */
export function avisCoaching(code: unknown): string | null {
  if (typeof code !== 'string' || !Object.hasOwn(AVIS_COACHING, code)) return null;
  return AVIS_COACHING[code as CodeAvisCoaching];
}
