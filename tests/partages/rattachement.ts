/**
 * Données fictives d'avant la migration 0029, et ce que la reprise doit en faire : la migration SQL et la lecture d'un
 * fichier JSON (lib/serveur/rattachement.ts) partent des mêmes lignes et donnent les mêmes identifiants.
 */
export const ATHLETE = 'ratt-athlete';
export const [ANCIEN, ACTUEL] = ['ratt-coach-1', 'ratt-coach-2'] as const;
const le = (jour: number, heure = 12) => new Date(Date.UTC(2026, 11, jour, heure)).toISOString();

export const SUIVIS = [
  { id: 'suivi-1', coachId: ANCIEN, statut: 'terminee', proposeeLe: le(1), repondueLe: le(2), termineeLe: le(10) },
  { id: 'suivi-2', coachId: ACTUEL, statut: 'active', proposeeLe: le(12), repondueLe: le(14), termineeLe: null },
  { id: 'suivi-refuse', coachId: ANCIEN, statut: 'refusee', proposeeLe: le(11), repondueLe: le(11), termineeLe: null },
] as const;
export const ACCORDS = [
  { id: 'accord-1', type: 'recuperation', accordeLe: le(4), retireLe: le(16) },
  { id: 'accord-2', type: 'recuperation', accordeLe: le(16), retireLe: null },
  { id: 'accord-autre', type: 'sante', accordeLe: le(1), retireLe: null },
] as const;

/** Une ligne par situation : [identifiant, instant, suivi attendu, accord attendu pour une donnée de santé]. */
export const INSTANTS = [
  ['avant-tout', le(1), null, null],
  ['suivi-1-sans-accord', le(3), 'suivi-1', null],
  ['suivi-1-accord-1', le(5), 'suivi-1', 'accord-1'],
  // À l'instant exact d'une limite, rien ne permet de trancher.
  ['fin-du-suivi-1', le(10), null, 'accord-1'],
  ['entre-deux', le(12), null, 'accord-1'],
  ['debut-du-suivi-2', le(14), null, 'accord-1'],
  ['suivi-2-accord-1', le(15), 'suivi-2', 'accord-1'],
  ['renouvellement', le(16), 'suivi-2', null],
  ['suivi-2-accord-2', le(17), 'suivi-2', 'accord-2'],
] as const;
