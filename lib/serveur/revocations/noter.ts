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

const notees = new WeakMap<Depots, RevocationNotee[]>();

export function noterRevocation(d: Depots, revocation: RevocationNotee): void {
  const liste = notees.get(d);
  if (liste) liste.push(revocation);
  else notees.set(d, [revocation]);
}

export function revocationsNotees(d: Depots): RevocationNotee[] {
  return [...(notees.get(d) ?? [])];
}

/** Joue une action sans que ses révocations soient notées : elles ont déjà leur entrée au journal. */
export async function sansNoter(d: Depots, action: () => Promise<void>): Promise<void> {
  const avant = revocationsNotees(d);
  await action();
  notees.set(d, avant);
}
