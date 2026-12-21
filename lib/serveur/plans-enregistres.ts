/**
 * Plans enregistrés : création, liste, lecture, modification, copie et suppression. Une personne ne voit,
 * ne modifie et ne supprime que ses plans.
 *
 * Chaque fonction accepte un stockage et une date pour les tests ; l'application utilise le stockage de l'instance.
 * La limite de plans par compte est vérifiée sous verrou de la ligne du compte : deux enregistrements simultanés
 * ne peuvent pas la dépasser. Les refus (limite atteinte, plan introuvable) sont traduits (messages/*.json, « plan ») :
 * le générateur et « Mes plans » les affichent dans la langue de la page. Les plans sont gardés en français, et montrés
 * dans la langue de la page (planDansLaLangue, lib/domain/plans-enregistres.ts).
 */

import { randomUUID } from 'node:crypto';
import { genererPlan, validerParametres, type ParametresPlan } from '@/lib/domain/plan';
import {
  LIMITE_PLANS_PAR_COMPTE,
  MENTION_COPIE,
  titreDuPlan,
  type PlanEnregistre,
} from '@/lib/domain/plans-enregistres';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type { PlanStocke } from './modele';

function versPlan(stocke: PlanStocke): PlanEnregistre {
  return { id: stocke.id, creeLe: stocke.creeLe, titre: stocke.titre, plan: stocke.plan };
}

/**
 * Refuse un plan de plus lorsque la personne a déjà atteint la limite. Appelée dans la transaction, après le
 * verrouillage de la ligne du compte.
 */
async function verifierLimite(d: Depots, usagerId: string): Promise<void> {
  if ((await d.plans.compterDe(usagerId)) >= LIMITE_PLANS_PAR_COMPTE) {
    throw ErreurMetier.traduite('plan.save.limit', { max: LIMITE_PLANS_PAR_COMPTE });
  }
}

/**
 * Enregistre un plan pour une personne. Le contenu est généré ici, à partir de paramètres vérifiés :
 * ce que le navigateur envoie n'est jamais recopié tel quel.
 */
export async function enregistrerPlanPour(
  usagerId: string,
  parametres: ParametresPlan,
  options?: OptionsStockage,
): Promise<PlanEnregistre> {
  const probleme = validerParametres(parametres);
  if (probleme) throw new ErreurMetier(probleme);
  const enregistre: PlanEnregistre = {
    id: randomUUID(),
    creeLe: maintenantDe(options).toISOString(),
    titre: titreDuPlan(parametres),
    plan: genererPlan(parametres),
  };
  await stockageDe(options).transaction(async (d) => {
    await d.usagers.verrouiller(usagerId);
    await verifierLimite(d, usagerId);
    await d.plans.inserer({ ...enregistre, usagerId });
  });
  return enregistre;
}

/**
 * Remplace les paramètres d'un plan de la personne. Le contenu est régénéré par le serveur ; le plan garde
 * son identifiant et sa date de création.
 */
export async function modifierPlanDe(
  usagerId: string,
  planId: string,
  parametres: ParametresPlan,
  options?: OptionsStockage,
): Promise<PlanEnregistre> {
  const probleme = validerParametres(parametres);
  if (probleme) throw new ErreurMetier(probleme);
  const titre = titreDuPlan(parametres);
  const plan = genererPlan(parametres);
  return stockageDe(options).transaction(async (d) => {
    const cible = await d.plans.parIdDe(usagerId, planId);
    if (!cible) throw ErreurMetier.traduite('plan.notFound');
    await d.plans.modifier(cible.id, { titre, plan });
    return versPlan({ ...cible, titre, plan });
  });
}

/**
 * Copie un plan de la personne comme nouveau plan. La copie garde le contenu de l'original, avec un nouvel
 * identifiant et la date du jour ; elle compte dans la limite de plans par compte.
 */
export async function dupliquerPlanDe(
  usagerId: string,
  planId: string,
  options?: OptionsStockage,
): Promise<PlanEnregistre> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).transaction(async (d) => {
    await d.usagers.verrouiller(usagerId);
    const source = await d.plans.parIdDe(usagerId, planId);
    if (!source) throw ErreurMetier.traduite('plan.notFound');
    await verifierLimite(d, usagerId);
    const copie: PlanStocke = {
      id: randomUUID(),
      usagerId,
      creeLe: maintenant.toISOString(),
      titre: `${source.titre}${MENTION_COPIE.fr}`,
      plan: structuredClone(source.plan),
    };
    await d.plans.inserer(copie);
    return versPlan(copie);
  });
}

/** Les plans d'une personne, du plus récent au plus ancien. */
export async function plansDe(usagerId: string, options?: OptionsStockage): Promise<PlanEnregistre[]> {
  const plans = await stockageDe(options).lire((d) => d.plans.de(usagerId));
  return plans.map(versPlan).sort((a, b) => b.creeLe.localeCompare(a.creeLe));
}

/** Un plan, seulement s'il appartient à cette personne. */
export async function planDe(
  usagerId: string,
  planId: string,
  options?: OptionsStockage,
): Promise<PlanEnregistre | null> {
  const trouve = await stockageDe(options).lire((d) => d.plans.parIdDe(usagerId, planId));
  return trouve ? versPlan(trouve) : null;
}

/** Supprime un plan de la personne. Le plan d'une autre personne est introuvable pour elle. */
export async function supprimerPlanDe(usagerId: string, planId: string, options?: OptionsStockage): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const plan = await d.plans.parIdDe(usagerId, planId);
    if (!plan) throw ErreurMetier.traduite('plan.notFound');
    await d.plans.supprimer(plan.id);
  });
}

/** Retire tous les plans d'une personne. Appelée dans la transaction de suppression du compte. */
export async function retirerPlansDe(d: Depots, usagerId: string): Promise<void> {
  await d.plans.supprimerDe(usagerId);
}
