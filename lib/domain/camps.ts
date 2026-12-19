/**
 * Stages : places limitées et liste d'attente. Fonctions pures.
 * Un prix éventuel n'ouvre pas l'encaissement : aucun débit n'est fait ici.
 * Le catalogue publié est vide tant qu'un stage réel n'est pas ajouté.
 */

export interface Camp {
  id: string;
  nom: string;
  lieu: string;
  debut: string;
  fin: string;
  places: number;
  listeAttente: boolean;
  ouvert: boolean;
  /** Null : stage sans tarif. Une valeur n'autorise pas un paiement. */
  prixCents: number | null;
}

export interface InscriptionCamp {
  campId: string;
  athleteId: string;
  statut: 'inscrit' | 'attente' | 'annule';
  creeLe: string;
}

export type RefusCamp = 'ferme' | 'deja' | 'complet';

/** Aucun stage inventé. On n'ouvre pas une date, un lieu ou un prix qui n'ont pas été décidés. */
export const CAMPS_PUBLIES: readonly Camp[] = [];

export function placesPrises(inscriptions: readonly InscriptionCamp[], campId: string): number {
  return inscriptions.filter((i) => i.campId === campId && i.statut === 'inscrit').length;
}

export function inscrire(
  camp: Camp,
  inscriptions: readonly InscriptionCamp[],
  athleteId: string,
  creeLe: string,
): { ok: true; inscription: InscriptionCamp } | { ok: false; raison: RefusCamp } {
  if (!camp.ouvert) return { ok: false, raison: 'ferme' };
  const active = inscriptions.some((i) => i.campId === camp.id && i.athleteId === athleteId && i.statut !== 'annule');
  if (active) return { ok: false, raison: 'deja' };
  const statut = placesPrises(inscriptions, camp.id) < camp.places ? 'inscrit' : camp.listeAttente ? 'attente' : null;
  if (statut === null) return { ok: false, raison: 'complet' };
  return { ok: true, inscription: { campId: camp.id, athleteId, statut, creeLe } };
}

/**
 * Annule l'inscription active. Si une place se libère, la personne en attente la plus ancienne
 * (puis l'identifiant, pour un ordre stable) passe « inscrit ».
 */
export function annuler(
  inscriptions: readonly InscriptionCamp[],
  campId: string,
  athleteId: string,
): InscriptionCamp[] {
  const cible = inscriptions.find((i) => i.campId === campId && i.athleteId === athleteId && i.statut !== 'annule');
  if (!cible) return [...inscriptions];
  const suivantes = inscriptions.map((i) => (i === cible ? { ...i, statut: 'annule' as const } : i));
  if (cible.statut !== 'inscrit') return suivantes;
  const suivante = suivantes
    .filter((i) => i.campId === campId && i.statut === 'attente')
    .sort((a, b) => a.creeLe.localeCompare(b.creeLe) || a.athleteId.localeCompare(b.athleteId))[0];
  if (!suivante) return suivantes;
  return suivantes.map((i) => (i === suivante ? { ...i, statut: 'inscrit' as const } : i));
}
