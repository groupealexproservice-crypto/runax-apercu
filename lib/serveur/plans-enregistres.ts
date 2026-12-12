/**
 * Plans enregistrés : création, liste, lecture et suppression. Une personne ne voit et ne supprime que ses plans.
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

function magasinDe(options?: Options): Magasin {
  return options?.magasin ?? magasinDeInstance;
}

function versPlan(stocke: PlanStocke): PlanEnregistre {
  return { id: stocke.id, creeLe: stocke.creeLe, titre: stocke.titre, plan: stocke.plan };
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
    const dejaEnregistres = plans.filter((p) => p.usagerId === usagerId).length;
    if (dejaEnregistres >= LIMITE_PLANS_PAR_COMPTE) {
      throw new ErreurMetier(
        `Vous avez déjà ${LIMITE_PLANS_PAR_COMPTE} plans enregistrés. Supprimez-en un pour en ajouter un autre.`,
      );
    }
    plans.push({ ...enregistre, usagerId });
    d.plans = plans;
  });
  return enregistre;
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
    if (index < 0) throw new ErreurMetier('Ce plan est introuvable.');
    plans.splice(index, 1);
    d.plans = plans;
  });
}

/** Retire tous les plans d'une personne. Appelée dans la transaction de suppression du compte. */
export function retirerPlansDe(donnees: Donnees, usagerId: string): void {
  donnees.plans = (donnees.plans ?? []).filter((p) => p.usagerId !== usagerId);
}
