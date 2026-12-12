/**
 * Outils communs aux actions de formulaire. Ce module n'est pas une action serveur : il peut exporter des types et des constantes.
 */

export interface EtatForm {
  message?: string;
  erreurs?: Record<string, string>;
  reussi?: boolean;
}

export const MESSAGE_CORRIGER = 'Corrigez les champs indiqués.';

export function texteDe(formData: FormData, nom: string): string {
  const valeur = formData.get(nom);
  return typeof valeur === 'string' ? valeur : '';
}

export function caseCochee(formData: FormData, nom: string): boolean {
  return formData.get(nom) === 'on';
}

/** Une seule erreur par champ : la première est celle qui compte pour la personne. */
export function erreursPar(erreurs: { champ: string; message: string }[]): Record<string, string> {
  const resultat: Record<string, string> = {};
  for (const erreur of erreurs) {
    if (!(erreur.champ in resultat)) resultat[erreur.champ] = erreur.message;
  }
  return resultat;
}
