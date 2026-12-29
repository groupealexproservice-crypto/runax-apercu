/**
 * Échéance des entrées du journal : ce qui POURRAIT expirer, et le point de départ signé qui permettrait de le prouver.
 *
 * Simulation seulement. Rien ici n'efface, et aucune commande ni tâche de l'application n'appelle ce fichier. La durée est une
 * hypothèse technique, à valider (docs/operations/sec-p0b-support-et-conservation.md). Au moindre doute, tout est gardé.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Ancre } from './ancres';
import { defautsDeSuite, rangDeCle, trousseau, type ClesRevocations, type EntreeRevocation } from './journal';

const JOUR_MS = 24 * 60 * 60 * 1000;
/** Hypothèse : 30 jours de sauvegardes et 5 de marge. */
export const DUREE_HYPOTHESE_JOURS = 35;

/** Dernière entrée retirée d'un journal raccourci. La suite s'y raccroche. */
export interface Depart {
  numero: number;
  empreinte: string;
  le: string;
  etabliLe: string;
  signature: string;
}

const signature = (cles: ClesRevocations, d: Omit<Depart, 'signature'>) =>
  createHmac('sha256', cles.signature)
    .update(JSON.stringify(['runax:revocations-depart:v1', d.numero, d.empreinte, d.le, d.etabliLe]))
    .digest();

export function departValide(cles: ClesRevocations, depart: Depart): boolean {
  const lue = Buffer.from(depart.signature, 'hex');
  return trousseau(cles).some((c) => {
    const attendue = signature(c, depart);
    return lue.length === attendue.length && timingSafeEqual(lue, attendue);
  });
}

/**
 * Une copie de la base qui peut encore être restaurée, où qu'elle soit. `tete` : dernier numéro de son journal. Une copie
 * détruite reste dans la liste jusqu'à la fin de la marge.
 */
export interface CopieRestaurable {
  nom: string;
  tete: number | null;
}

export interface SituationJournal {
  entrees: readonly EntreeRevocation[];
  /** Entrées qui attendent encore en base. */
  enAttente: number;
  copies: readonly CopieRestaurable[];
  /** Une personne atteste que la liste contient toutes les copies, fournisseur et postes compris. */
  inventaireAtteste: boolean;
  /** Reprise, enquête ou obligation en cours : raison écrite. */
  gel: string | null;
  /** Ancre gardée dans les réglages : elle doit rester dans le journal. */
  ancre: Ancre | null;
  maintenant: Date;
  dureeJours?: number;
}

export interface Echeance {
  /** Dernier numéro qui pourrait expirer ; 0 : tout est gardé. */
  jusqua: number;
  /** Pourquoi tout est gardé, ou ce qui retient la suite. */
  motifs: string[];
}

export function calculerEcheance(cles: ClesRevocations, s: SituationJournal): Echeance {
  const duree = s.dureeJours ?? DUREE_HYPOTHESE_JOURS;
  const maintenant = s.maintenant.getTime();
  const doutes: string[] = [];
  if (!Number.isFinite(duree) || duree < DUREE_HYPOTHESE_JOURS)
    doutes.push('durée invalide ou plus courte que l’hypothèse');
  if (s.gel !== null) doutes.push('gel en cours');
  if (!s.inventaireAtteste) doutes.push('inventaire des copies non attesté');
  if (s.copies.length === 0) doutes.push('aucune copie connue');
  for (const c of s.copies) {
    if (c.tete === null || !Number.isInteger(c.tete) || c.tete < 0) doutes.push(`copie ${c.nom} : journal inconnu`);
  }
  if (s.enAttente > 0) doutes.push('des preuves attendent encore en base');
  if (defautsDeSuite(cles, s.entrees).length > 0) doutes.push('suite altérée ou incomplète');
  if (s.entrees.some((e) => !(Date.parse(e.le) <= maintenant))) doutes.push('entrée datée du futur');
  const { ancre } = s;
  if (ancre === null) doutes.push('aucune ancre');
  else if (s.entrees.find((e) => e.numero === ancre.numero)?.empreinte !== ancre.empreinte) {
    doutes.push('ancre non retrouvée');
  }
  if (doutes.length > 0 || ancre === null) return { jusqua: 0, motifs: doutes };

  const plusAncienne = Math.min(...s.copies.map((c) => c.tete ?? 0));
  const limite = Math.min(plusAncienne, ancre.numero - 1);
  let jusqua = 0;
  for (const e of s.entrees) {
    if (e.numero > limite || maintenant - Date.parse(e.le) <= duree * JOUR_MS) break;
    // Un geste ne se coupe pas en deux.
    if (e.numero === e.finLot) jusqua = e.numero;
  }
  const suivante = s.entrees.find((e) => e.numero > jusqua);
  const agee = suivante && maintenant - Date.parse(suivante.le) > duree * JOUR_MS;
  return { jusqua, motifs: agee ? ['entrées âgées retenues par une copie, l’ancre ou leur lot'] : [] };
}

/** Le journal tel qu'il serait après l'échéance. Ne modifie rien : rend de nouveaux objets. */
export function simulerEcheance(
  cles: ClesRevocations,
  entrees: readonly EntreeRevocation[],
  { jusqua }: Echeance,
  maintenant: Date,
): { depart: Depart | null; gardees: EntreeRevocation[]; clesAGarder: number } {
  const derniere = entrees.find((e) => e.numero === jusqua);
  const gardees = entrees.filter((e) => e.numero > jusqua);
  let depart: Depart | null = null;
  if (derniere) {
    const { numero, empreinte, le } = derniere;
    const corps = { numero, empreinte, le, etabliLe: maintenant.toISOString() };
    depart = { ...corps, signature: signature(cles, corps).toString('hex') };
  }
  // Une clé remplacée sert tant qu'une entrée gardée en dépend.
  return { depart, gardees, clesAGarder: Math.max(0, ...gardees.map((e) => rangDeCle(cles, e))) };
}
