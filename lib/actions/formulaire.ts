/**
 * Outils communs aux actions de formulaire. Ce module n'est pas une action serveur : il peut exporter des types et des constantes.
 */

import { getT } from '@/lib/i18n/messages';
import type { CompteTrouve } from '@/lib/serveur/equipe';

export interface EtatForm {
  message?: string;
  erreurs?: Record<string, string>;
  reussi?: boolean;
  /** Connexion arrêtée après le mot de passe, le temps du code du second facteur. */
  etape?: 'second-facteur';
  /**
   * Secret et codes de secours, montrés une seule fois à la préparation du second facteur.
   * Ils ne sont pas remis dans un champ de formulaire.
   */
  enrolement?: { secret: string; uri: string; codes: string[] };
  /**
   * Valeurs soumises, renvoyées à la page pour que React ne vide pas les champs après l'action.
   * Jamais de mot de passe ici.
   */
  valeurs?: Record<string, string>;
}

/** Message d'un formulaire à corriger, en français ; une action traduite lit « forms.fixFields » dans sa langue. */
export const MESSAGE_CORRIGER = getT('fr')('forms.fixFields');

export function texteDe(formData: FormData, nom: string): string {
  const valeur = formData.get(nom);
  return typeof valeur === 'string' ? valeur : '';
}

export function caseCochee(formData: FormData, nom: string): boolean {
  return formData.get(nom) === 'on';
}

/** Copie les champs non sensibles soumis, pour les réafficher après une erreur ou un succès. */
export function valeursDe(formData: FormData, noms: readonly string[]): Record<string, string> {
  const valeurs: Record<string, string> = {};
  for (const nom of noms) valeurs[nom] = texteDe(formData, nom);
  return valeurs;
}

/** Une seule erreur par champ : la première est celle qui compte pour la personne. */
export function erreursPar(erreurs: { champ: string; message: string }[]): Record<string, string> {
  const resultat: Record<string, string> = {};
  for (const erreur of erreurs) {
    if (!(erreur.champ in resultat)) resultat[erreur.champ] = erreur.message;
  }
  return resultat;
}

/** Recherche d'un compte par l'équipe (/administration/comptes) : le compte trouvé, sans son adresse. */
export interface EtatRechercheCompte extends EtatForm {
  compte?: CompteTrouve;
}
