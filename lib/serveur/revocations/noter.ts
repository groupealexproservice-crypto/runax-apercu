/**
 * Point d'appel des règles métier : « ceci vient d'être révoqué ». Rien n'est écrit ici. Le stockage journalisé
 * (stockage.ts) relève ces révocations à la fin de la transaction ; sans lui, elles sont oubliées sans effet.
 */
import type { Depots } from '../depots';
import type { TypeRevocation } from '../modele-decrit';

export interface RevocationNotee {
  type: Exclude<TypeRevocation, 'ouverture' | 'battement'>;
  compteId: string;
  /** Ce qui est révoqué : l'accord, le suivi, le partage, la sortie, ou le compte lui-même. */
  objetId: string;
}

/** Accords qui ouvrent un accès. L'avertissement du coaching est une lecture confirmée : il n'entre pas au journal. */
export const TYPES_CONSENTEMENT_JOURNALISES = ['sante', 'recuperation'] as const;

/** Séance choisie pour le coach au laboratoire : sa sélection n'a pas d'identifiant propre. */
export const objetSeanceLab = (sortieId: string) => `seance-lab:${sortieId}`;

const notees = new WeakMap<Depots, RevocationNotee[]>();

export function noterRevocation(d: Depots, revocation: RevocationNotee): void {
  const liste = notees.get(d);
  if (liste) liste.push(revocation);
  else notees.set(d, [revocation]);
}

export function revocationsNotees(d: Depots): RevocationNotee[] {
  return [...(notees.get(d) ?? [])];
}
