export const PILE_SERVEUR: string;
export const LIMITE_PILE: number;
export function variablesExigees(texte: string): string[];
export function controlerPile(texte: string): string[];
export interface ReglagesServeur {
  erreurs: string[];
  utilisateur: string;
  motDePasse: string | null;
  variables: Record<string, string> | null;
}
export function reglagesServeur(options: {
  commit?: string;
  hote?: string;
  reseau?: string;
  resolveur?: string;
  utilisateur?: string;
}): ReglagesServeur;
