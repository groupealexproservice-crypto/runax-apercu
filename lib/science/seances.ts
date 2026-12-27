/**
 * Séance lue par le contrat commun. Le sport ou l’origine absents restent absents.
 * Ils ne deviennent ni « course » ni une origine inventée.
 */

export interface SeanceScientifique {
  date: string;
  distanceM: number;
  dureeS?: number;
  rpe: number | null;
  doublonDe: string | null;
  sport?: string;
  origine?: string;
}

export function origineManuelle(origine: string | undefined): boolean {
  return origine === 'saisie';
}

export function origineImportee(origine: string | undefined): boolean {
  return origine === 'fichier' || origine === 'direct' || origine === 'connecteur';
}

export function origineStrava(origine: string | undefined): boolean {
  return origine === 'strava';
}
