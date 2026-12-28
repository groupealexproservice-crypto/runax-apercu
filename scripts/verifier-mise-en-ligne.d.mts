export type EtatPoint = 'réussi' | 'échoué' | 'non vérifiable';
export interface Point {
  id: string;
  titre: string;
  etat: EtatPoint;
  preuve: string;
}
export interface OptionsMiseEnLigne {
  adresse: string;
  commit?: string;
  construction?: string;
  vers?: { ip: string; https: number; http?: number };
  langues?: string[];
  indexation?: string;
  /** Autorités reconnues par un navigateur ordinaire (essais seulement). */
  autoritesPubliques?: readonly string[];
  /** Autorités reconnues par ce poste (essais seulement). */
  autoritesDuPoste?: readonly string[];
  mandataire?: string;
}
export const POINTS: Record<string, string>;
export function verifierMiseEnLigne(options: OptionsMiseEnLigne): Promise<Point[]>;
export function codeDeSortie(releve: readonly Point[]): 0 | 1 | 2;
export function rendre(releve: readonly Point[], adresse: string, instant: Date): string;
export function lireArguments(arguments_: readonly string[]): OptionsMiseEnLigne & { json?: string };
