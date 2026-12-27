/**
 * Consentements particuliers (conformité, C1) : accord, retrait et historique (lib/domain/consentements.ts).
 *
 * - Un accord se donne par un geste exprès (case cochée), à la version actuelle du texte, lu dans la langue de la
 *   page ; il est horodaté, et sa langue est enregistrée.
 * - Le retrait garde la ligne et sa date : c'est la preuve de l'accord passé et de sa fin.
 * - Retirer l'accord « sante » efface, dans la même transaction, la fréquence cardiaque de toutes les sorties.
 * - Retirer l'accord « recuperation » efface les bilans, les alertes de santé et les messages automatiques qui les
 *   citent (migration 0019).
 * La ligne du compte est verrouillée d'abord : deux demandes simultanées passent l'une après l'autre.
 */

import { randomUUID } from 'node:crypto';
import { accordEnCours, TEXTES_CONSENTEMENT, type TypeConsentement } from '@/lib/domain/consentements';
import { CODES_ALERTE_SANTE } from '@/lib/domain/pilotage';
import type { Locale } from '@/lib/i18n/locales';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type { ConsentementStocke } from './modele';

/**
 * Enregistre l'accord à la version actuelle du texte, lu dans cette langue, dans une transaction déjà ouverte où la
 * ligne du compte est verrouillée. Sans effet si cet accord est déjà en cours, quelle que soit la langue où il a été
 * donné ; un accord actif donné sur un texte plus ancien prend fin.
 */
export async function accorderDans(
  d: Depots,
  usagerId: string,
  type: TypeConsentement,
  maintenant: Date,
  langue: Locale,
): Promise<ConsentementStocke> {
  const enCours = accordEnCours(await d.consentements.de(usagerId), type);
  if (enCours) return enCours;
  if (type === 'recuperation') await refuserSiDonneesPosterieures(d, usagerId, maintenant);
  const instant = maintenant.toISOString();
  await d.consentements.retirer(usagerId, type, instant);
  const accord: ConsentementStocke = {
    id: randomUUID(),
    usagerId,
    type,
    version: TEXTES_CONSENTEMENT[type].version,
    langue,
    accordeLe: instant,
    retireLe: null,
  };
  await d.consentements.inserer(accord);
  return accord;
}

/**
 * La date de l'accord sépare les données de santé qu'il couvre des précédentes. Alertes et messages d'un suivi sont datés
 * après son début, donc parfois après l'horloge (instantDuSuivi). Un accord donné avant leur date les rendrait visibles :
 * il est refusé jusqu'à ce que l'heure les dépasse, sans jamais écrire une fausse date d'accord.
 */
async function refuserSiDonneesPosterieures(d: Depots, usagerId: string, maintenant: Date): Promise<void> {
  const dates = (await d.alertesSuivi.deAthlete(usagerId)).flatMap((a) => [a.detecteeLe, a.decideeLe]);
  const coachs = new Set((await d.affectations.deAthlete(usagerId)).map((a) => a.coachId));
  for (const coachId of coachs) {
    const automatiques = (await d.messagesCoach.duFil(usagerId, coachId)).filter((m) => m.alerteCode !== null);
    dates.push(...automatiques.map((m) => m.creeLe));
  }
  dates.push(...(await d.bilansRecuperation.deAthlete(usagerId)).map((b) => b.saisiLe));
  // Les notes ne sont triées qu'après un accord précédent (accordRenouvele) : elles ne retiennent pas le premier.
  if ((await d.consentements.de(usagerId)).some((c) => c.type === 'recuperation')) {
    const notees = (await d.sorties.deAuteur(usagerId)).filter((s) => s.ressenti !== '' || s.notes !== '');
    dates.push(...notees.map((s) => s.modifieLe));
  }
  if (dates.some((date) => date !== null && Date.parse(date) >= maintenant.getTime())) {
    throw ErreurMetier.traduite('recovery.consentTooSoon');
  }
}

/** Accord donné sur la page, dont la langue est celle du texte lu. */
export async function accorderConsentement(
  usagerId: string,
  type: TypeConsentement,
  langue: Locale,
  options?: OptionsStockage,
): Promise<void> {
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    if (!(await d.usagers.verrouiller(usagerId))) throw ErreurMetier.traduite('account.errors.accountNotFound');
    await accorderDans(d, usagerId, type, maintenant, langue);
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
  const instant = maintenantDe(options);
  return stockageDe(options).transaction((d) => retirerConsentementDans(d, usagerId, type, instant));
}

/** Même retrait, avec verrou et purge dans une transaction déjà ouverte (reprise contrôlée comprise). */
export async function retirerConsentementDans(
  d: Depots,
  usagerId: string,
  type: TypeConsentement,
  maintenant: Date,
): Promise<boolean> {
  if (!(await d.usagers.verrouiller(usagerId))) throw ErreurMetier.traduite('account.errors.accountNotFound');
  const retires = await d.consentements.retirer(usagerId, type, maintenant.toISOString());
  if (type === 'sante') await d.sorties.effacerDonneesSante(usagerId);
  if (type === 'recuperation') {
    await d.bilansRecuperation.supprimerDe(usagerId);
    await d.alertesSuivi.supprimerCodes(usagerId, CODES_ALERTE_SANTE);
    await d.messagesCoach.supprimerAutomatiques(usagerId, CODES_ALERTE_SANTE);
  }
  return retires > 0;
}

/** Historique des accords de cette personne, dans l'ordre où ils ont été donnés. */
export async function consentementsDe(usagerId: string, options?: OptionsStockage): Promise<ConsentementStocke[]> {
  return stockageDe(options).lire((d) => d.consentements.de(usagerId));
}
