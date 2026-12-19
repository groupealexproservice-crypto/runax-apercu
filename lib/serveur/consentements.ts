/**
 * Consentements particuliers (conformité, C1) : accord, retrait et historique (lib/domain/consentements.ts).
 *
 * - Un accord se donne par un geste exprès (case cochée), à la version actuelle du texte ; il est horodaté.
 * - Le retrait garde la ligne et sa date : c'est la preuve de l'accord passé et de sa fin.
 * - Retirer l'accord « sante » efface, dans la même transaction, la fréquence cardiaque de toutes les sorties.
 * La ligne du compte est verrouillée d'abord : deux demandes simultanées passent l'une après l'autre.
 */

import { randomUUID } from 'node:crypto';
import { accordEnCours, TEXTES_CONSENTEMENT, type TypeConsentement } from '@/lib/domain/consentements';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type { ConsentementStocke } from './modele';

/**
 * Enregistre l'accord à la version actuelle du texte, dans une transaction déjà ouverte où la ligne du compte est
 * verrouillée. Sans effet si cet accord est déjà en cours ; un accord actif donné sur un texte plus ancien prend fin.
 */
export async function accorderDans(
  d: Depots,
  usagerId: string,
  type: TypeConsentement,
  maintenant: Date,
): Promise<ConsentementStocke> {
  const enCours = accordEnCours(await d.consentements.de(usagerId), type);
  if (enCours) return enCours;
  const instant = maintenant.toISOString();
  await d.consentements.retirer(usagerId, type, instant);
  const accord: ConsentementStocke = {
    id: randomUUID(),
    usagerId,
    type,
    version: TEXTES_CONSENTEMENT[type].version,
    accordeLe: instant,
    retireLe: null,
  };
  await d.consentements.inserer(accord);
  return accord;
}

export async function accorderConsentement(
  usagerId: string,
  type: TypeConsentement,
  options?: OptionsStockage,
): Promise<void> {
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    if (!(await d.usagers.verrouiller(usagerId))) throw new ErreurMetier('Compte introuvable.');
    await accorderDans(d, usagerId, type, maintenant);
  });
}

/**
 * Retire l'accord. Pour « sante », les fréquences cardiaques déjà gardées sont effacées, même si aucun accord n'était
 * actif (l'effacement est sans effet dans ce cas). Renvoie vrai si un accord actif a pris fin.
 */
export async function retirerConsentement(
  usagerId: string,
  type: TypeConsentement,
  options?: OptionsStockage,
): Promise<boolean> {
  const instant = maintenantDe(options).toISOString();
  return stockageDe(options).transaction(async (d) => {
    if (!(await d.usagers.verrouiller(usagerId))) throw new ErreurMetier('Compte introuvable.');
    const retires = await d.consentements.retirer(usagerId, type, instant);
    if (type === 'sante') await d.sorties.effacerDonneesSante(usagerId);
    return retires > 0;
  });
}

/** Historique des accords de cette personne, dans l'ordre où ils ont été donnés. */
export async function consentementsDe(usagerId: string, options?: OptionsStockage): Promise<ConsentementStocke[]> {
  return stockageDe(options).lire((d) => d.consentements.de(usagerId));
}
