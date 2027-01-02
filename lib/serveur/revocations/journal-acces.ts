/**
 * Journal d’accès aux gestes de clés et de conservation (SEC-P0-B). Une ligne par geste : instant, action, résultat,
 * gardiens d’essai s’il y en a, motif. Jamais la clé, jamais un identifiant de compte, jamais un chemin de secret.
 *
 * Données fictives seulement. Rien ici n’active le journal des révocations.
 */
import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

export const ACTIONS_ACCES = [
  'generer-cle',
  'rotation-essai',
  'purger',
  'lire-temoin',
  'verifier-copie',
  'reveler-cle',
] as const;
export type ActionAcces = (typeof ACTIONS_ACCES)[number];

export interface EvenementAcces {
  le: string;
  action: ActionAcces;
  resultat: 'accepte' | 'refuse';
  gardiens: readonly string[];
  motif: string;
}

const INTERDIT = /RUNAX_REVOCATIONS_CLE|BEGIN |[A-Za-z0-9+/]{43}=/;

export function ligneAcces(e: EvenementAcces): string {
  const gardiens = e.gardiens.length === 0 ? '-' : e.gardiens.join(',');
  const ligne = `${e.le} action=${e.action} resultat=${e.resultat} gardiens=${gardiens} motif=${e.motif}`;
  if (INTERDIT.test(ligne) || INTERDIT.test(e.motif)) {
    throw new Error('Le journal d’accès refuse d’écrire une clé ou un secret.');
  }
  return ligne;
}

export async function noterAcces(fichier: string, evenement: EvenementAcces): Promise<string> {
  const ligne = ligneAcces(evenement);
  await mkdir(path.dirname(path.resolve(fichier)), { recursive: true, mode: 0o700 });
  await appendFile(fichier, `${ligne}\n`, { encoding: 'utf8', mode: 0o600 });
  return ligne;
}
