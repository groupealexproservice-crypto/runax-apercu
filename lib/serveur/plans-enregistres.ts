/**
 * Plans enregistrés : création, liste, lecture, modification, copie et suppression. Une personne ne voit,
 * ne modifie et ne supprime que ses plans.
 *
 * Chaque fonction accepte un magasin et une date pour les tests ; l'application utilise le magasin de l'instance.
 */

import { randomUUID } from 'node:crypto';
import { genererPlan, validerParametres, type ParametresPlan } from '@/lib/domain/plan';
import { LIMITE_PLANS_PAR_COMPTE, titreDuPlan, type PlanEnregistre } from '@/lib/domain/plans-enregistres';
import { ErreurMetier } from './erreurs';
import { magasin as magasinDeInstance } from './magasin';
import type { Donnees, PlanStocke } from './modele';
import type { Magasin } from './stockage';

interface Options {
  magasin?: Magasin;
  maintenant?: Date;
}

const MESSAGE_INTROUVABLE = 'Ce plan est introuvable.';
const MESSAGE_LIMITE = `Vous avez déjà ${LIMITE_PLANS_PAR_COMPTE} plans enregistrés. Supprimez-en un pour en ajouter un autre.`;

function magasinDe(options?: Options): Magasin {
  return options?.magasin ?? magasinDeInstance;
}

function versPlan(stocke: PlanStocke): PlanEnregistre {
  return { id: stocke.id, creeLe: stocke.creeLe, titre: stocke.titre, plan: stocke.plan };
}

/** Refuse un plan de plus lorsque la personne a déjà atteint la limite. Appelée dans la transaction. */
function verifierLimite(plans: PlanStocke[], usagerId: string): void {
  if (plans.filter((p) => p.usagerId === usagerId).length >= LIMITE_PLANS_PAR_COMPTE) {
    throw new ErreurMetier(MESSAGE_LIMITE);
  }
}

/**
 * Enregistre un plan pour une personne. Le contenu est généré ici, à partir de paramètres vérifiés :
 * ce que le navigateur envoie n'est jamais recopié tel quel.
 */
export async function enregistrerPlanPour(
  usagerId: string,
  parametres: ParametresPlan,
  options?: Options,
): Promise<PlanEnregistre> {
  const probleme = validerParametres(parametres);
  if (probleme) throw new ErreurMetier(probleme);
  const enregistre: PlanEnregistre = {
    id: randomUUID(),
    creeLe: (options?.maintenant ?? new Date()).toISOString(),
    titre: titreDuPlan(parametres),
    plan: genererPlan(parametres),
  };
  await magasinDe(options).transaction((d) => {
    const plans = d.plans ?? [];
    verifierLimite(plans, usagerId);
    plans.push({ ...enregistre, usagerId });
    d.plans = plans;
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
  options?: Options,
): Promise<PlanEnregistre> {
  const probleme = validerParametres(parametres);
  if (probleme) throw new ErreurMetier(probleme);
  const titre = titreDuPlan(parametres);
  const plan = genererPlan(parametres);
  return magasinDe(options).transaction((d) => {
    const plans = d.plans ?? [];
    const cible = plans.find((p) => p.id === planId && p.usagerId === usagerId);
    if (!cible) throw new ErreurMetier(MESSAGE_INTROUVABLE);
    cible.titre = titre;
    cible.plan = plan;
    d.plans = plans;
    return versPlan(cible);
  });
}

/**
 * Copie un plan de la personne comme nouveau plan. La copie garde le contenu de l'original, avec un nouvel
 * identifiant et la date du jour ; elle compte dans la limite de plans par compte.
 */
export async function dupliquerPlanDe(usagerId: string, planId: string, options?: Options): Promise<PlanEnregistre> {
  const maintenant = options?.maintenant ?? new Date();
  return magasinDe(options).transaction((d) => {
    const plans = d.plans ?? [];
    const source = plans.find((p) => p.id === planId && p.usagerId === usagerId);
    if (!source) throw new ErreurMetier(MESSAGE_INTROUVABLE);
    verifierLimite(plans, usagerId);
    const copie: PlanStocke = {
      id: randomUUID(),
      usagerId,
      creeLe: maintenant.toISOString(),
      titre: `${source.titre} (copie)`,
      plan: structuredClone(source.plan),
    };
    plans.push(copie);
    d.plans = plans;
    return versPlan(copie);
  });
}

/** Les plans d'une personne, du plus récent au plus ancien. */
export async function plansDe(usagerId: string, options?: Options): Promise<PlanEnregistre[]> {
  const donnees = await magasinDe(options).lire();
  return (donnees.plans ?? [])
    .filter((p) => p.usagerId === usagerId)
    .map(versPlan)
    .sort((a, b) => b.creeLe.localeCompare(a.creeLe));
}

/** Un plan, seulement s'il appartient à cette personne. */
export async function planDe(usagerId: string, planId: string, options?: Options): Promise<PlanEnregistre | null> {
  const donnees = await magasinDe(options).lire();
  const trouve = (donnees.plans ?? []).find((p) => p.id === planId && p.usagerId === usagerId);
  return trouve ? versPlan(trouve) : null;
}

/** Supprime un plan de la personne. Le plan d'une autre personne est introuvable pour elle. */
export async function supprimerPlanDe(usagerId: string, planId: string, options?: Options): Promise<void> {
  await magasinDe(options).transaction((d) => {
    const plans = d.plans ?? [];
    const index = plans.findIndex((p) => p.id === planId && p.usagerId === usagerId);
    if (index < 0) throw new ErreurMetier(MESSAGE_INTROUVABLE);
    plans.splice(index, 1);
    d.plans = plans;
  });
}

/** Retire tous les plans d'une personne. Appelée dans la transaction de suppression du compte. */
export function retirerPlansDe(donnees: Donnees, usagerId: string): void {
  donnees.plans = (donnees.plans ?? []).filter((p) => p.usagerId !== usagerId);
}
