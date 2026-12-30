export interface RapportDeListe {
  errors?: { message?: string }[];
  suites: SuiteDeListe[];
}
export interface SuiteDeListe {
  title: string;
  file?: string;
  specs?: { title: string; tests: { projectName: string }[] }[];
  suites?: SuiteDeListe[];
}
export interface Ecarts {
  manquants: string[];
  doublons: string[];
  surplus: string[];
}
export interface Partage extends Ecarts {
  listes: { nom: string; parcours: number; empreinte: string }[];
}
export interface ControleDuDiff {
  applicable: boolean;
  parties: number | null;
  erreur: string;
}
export const DIFF: string;
export function lireListe(rapport: RapportDeListe): string[];
export function empreinte(noms: readonly string[]): string;
export function comparer(complete: readonly string[], parties: readonly (readonly string[])[]): Ecarts;
export function partiesDuDiff(diff: string): number | null;
export function controlerDiff(dossier: string, diff?: string): ControleDuDiff;
export function verifierPartage(dossier: string, parties?: number): Partage;
export function partageExact(partage: Partage): boolean;
export function rendre(releve: Partage & { version: string; workflow: ControleDuDiff; exact: boolean }): string;
