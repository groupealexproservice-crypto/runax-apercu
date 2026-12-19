/**
 * Plans enregistrés : création, liste, lecture, modification, copie et suppression. Une personne ne voit,
 * ne modifie et ne supprime que ses plans.
 *
 * Chaque fonction accepte un stockage et une date pour les tests ; l'application utilise le stockage de l'instance.
 * La limite de plans par compte est vérifiée sous verrou de la ligne du compte : deux enregistrements simultanés
 * ne peuvent pas la dépasser.
 */

import { randomUUID } from 'node:crypto';
import { duration } from '@/lib/domain/activite-fusion';
import { decide, intervals, jourCivil, type PlanFusion, type SeanceFusion } from '@/lib/domain/entrainement-fusion';
import { genererPlan, validerParametres, type ParametresPlan, type PlanGenere } from '@/lib/domain/plan';
import { LIMITE_PLANS_PAR_COMPTE, titreDuPlan, type PlanEnregistre } from '@/lib/domain/plans-enregistres';
import { dateDuJour } from '@/lib/domain/validation';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type { PlanStocke } from './modele';

const MESSAGE_INTROUVABLE = 'Ce plan est introuvable.';
const MESSAGE_LIMITE = `Vous avez déjà ${LIMITE_PLANS_PAR_COMPTE} plans enregistrés. Supprimez-en un pour en ajouter un autre.`;

function versPlan(stocke: PlanStocke): PlanEnregistre {
  return { id: stocke.id, creeLe: stocke.creeLe, titre: stocke.titre, plan: stocke.plan };
}

function versionDe(plan: PlanGenere): number {
  return Number.isSafeInteger(plan.version) && (plan.version ?? 0) > 0 ? (plan.version as number) : 1;
}

function fusionDe(id: string, plan: PlanGenere): PlanFusion {
  return { id, version: versionDe(plan), sessions: plan.seancesStructurees ?? [] };
}

/**
 * Refuse un plan de plus lorsque la personne a déjà atteint la limite. Appelée dans la transaction, après le
 * verrouillage de la ligne du compte.
 */
async function verifierLimite(d: Depots, usagerId: string): Promise<void> {
  if ((await d.plans.compterDe(usagerId)) >= LIMITE_PLANS_PAR_COMPTE) throw new ErreurMetier(MESSAGE_LIMITE);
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
    plan: { ...genererPlan(parametres), version: 1 },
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
  return stockageDe(options).transaction(async (d) => {
    const cible = await d.plans.parIdDe(usagerId, planId);
    if (!cible) throw new ErreurMetier(MESSAGE_INTROUVABLE);
    const plan: PlanGenere = {
      ...genererPlan(parametres),
      version: versionDe(cible.plan) + 1,
      seancesStructurees: cible.plan.seancesStructurees ?? [],
      proposition: null,
    };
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
    if (!source) throw new ErreurMetier(MESSAGE_INTROUVABLE);
    await verifierLimite(d, usagerId);
    const copie: PlanStocke = {
      id: randomUUID(),
      usagerId,
      creeLe: maintenant.toISOString(),
      titre: `${source.titre} (copie)`,
      plan: { ...structuredClone(source.plan), proposition: null },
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
    if (!plan) throw new ErreurMetier(MESSAGE_INTROUVABLE);
    await d.plans.supprimer(plan.id);
  });
}

/** Retire tous les plans d'une personne. Appelée dans la transaction de suppression du compte. */
export async function retirerPlansDe(d: Depots, usagerId: string): Promise<void> {
  await d.plans.supprimerDe(usagerId);
}

export interface ChampsSeanceStructuree {
  localDay: string;
  count: string;
  metres: string;
  recoverySeconds: string;
  target: string;
}

/** Ajoute une séance à répétitions sur un plan de l’athlète. La version augmente. */
export async function ajouterSeanceStructuree(
  usagerId: string,
  planId: string,
  champs: ChampsSeanceStructuree,
  options?: OptionsStockage,
): Promise<PlanEnregistre> {
  let localDay: string;
  let targetSecKm: number;
  try {
    localDay = jourCivil(champs.localDay.trim());
    targetSecKm = duration(champs.target);
  } catch {
    throw new ErreurMetier('Indiquez une date réelle et une allure en m:ss ou h:mm:ss.');
  }
  const count = Number(champs.count);
  const metres = Number(champs.metres);
  const recoverySeconds = Number(champs.recoverySeconds);
  let blocks;
  try {
    blocks = intervals({ count, metres, recoverySeconds, targetSecKm });
  } catch {
    throw new ErreurMetier('Indiquez un nombre de répétitions, une distance et une récupération valides.');
  }
  return stockageDe(options).transaction(async (d) => {
    const cible = await d.plans.parIdDe(usagerId, planId);
    if (!cible) throw new ErreurMetier(MESSAGE_INTROUVABLE);
    const sessions = [...(cible.plan.seancesStructurees ?? [])];
    if (sessions.length >= 40) throw new ErreurMetier('Ce plan a déjà 40 séances à répétitions.');
    const seance: SeanceFusion = { status: 'planned', localDay, blocks, index: sessions.length };
    sessions.push(seance);
    const plan: PlanGenere = {
      ...cible.plan,
      version: versionDe(cible.plan) + 1,
      seancesStructurees: sessions,
      proposition: null,
    };
    await d.plans.modifier(cible.id, { titre: cible.titre, plan });
    return versPlan({ ...cible, plan });
  });
}

/**
 * Le coach propose un écart d’allure. Rien n’est appliqué tant que l’athlète n’a pas décidé.
 * Seule une affectation active de ce coach autorise la proposition.
 */
export async function proposerAllure(
  coachId: string,
  affectationId: string,
  planId: string,
  deltaSecKm: number,
  options?: OptionsStockage,
): Promise<void> {
  if (!Number.isFinite(deltaSecKm) || deltaSecKm === 0 || Math.abs(deltaSecKm) > 60) {
    throw new ErreurMetier('Indiquez un écart d’allure entre -60 et 60 secondes par kilomètre, différent de zéro.');
  }
  await stockageDe(options).transaction(async (d) => {
    if ((await d.coachs.parUsager(coachId)) === null) throw new ErreurMetier('Ce compte n’est pas coach.');
    const affectation = await d.affectations.parId(affectationId);
    if (!affectation || affectation.coachId !== coachId || affectation.statut !== 'active') {
      throw new ErreurMetier('Ce suivi n’est pas actif.');
    }
    const cible = await d.plans.parIdDe(affectation.athleteId, planId);
    if (!cible) throw new ErreurMetier(MESSAGE_INTROUVABLE);
    if ((cible.plan.seancesStructurees ?? []).length === 0) {
      throw new ErreurMetier('L’athlète n’a pas encore de séance à répétitions sur ce plan.');
    }
    const plan: PlanGenere = {
      ...cible.plan,
      version: versionDe(cible.plan),
      proposition: {
        coachId,
        deltaSecKm,
        version: versionDe(cible.plan),
        statut: 'proposee',
        creeLe: maintenantDe(options).toISOString(),
      },
    };
    await d.plans.modifier(cible.id, { titre: cible.titre, plan });
  });
}

/**
 * L’athlète accepte ou refuse. Le refus laisse les allures intactes.
 * L’acceptation ne change que les séances prévues après aujourd’hui, au fuseau de Montréal.
 */
export async function deciderAllure(
  usagerId: string,
  planId: string,
  accept: boolean,
  options?: OptionsStockage,
): Promise<PlanEnregistre> {
  const today = dateDuJour(maintenantDe(options));
  return stockageDe(options).transaction(async (d) => {
    const cible = await d.plans.parIdDe(usagerId, planId);
    if (!cible) throw new ErreurMetier(MESSAGE_INTROUVABLE);
    const proposition = cible.plan.proposition;
    if (!proposition || proposition.statut !== 'proposee') throw new ErreurMetier('Aucune proposition en attente.');
    let suivant: PlanFusion;
    try {
      suivant = decide(
        fusionDe(cible.id, cible.plan),
        { planId: cible.id, version: proposition.version, deltaSecKm: proposition.deltaSecKm },
        accept,
        today,
      );
    } catch {
      throw new ErreurMetier('Cette proposition ne correspond plus à la version du plan.');
    }
    const plan: PlanGenere = {
      ...cible.plan,
      version: suivant.version,
      seancesStructurees: suivant.sessions,
      proposition: null,
    };
    await d.plans.modifier(cible.id, { titre: cible.titre, plan });
    return versPlan({ ...cible, plan });
  });
}

/** Plans d’une athlète, lus par son coach pendant un suivi actif. */
export async function plansPourCoach(
  coachId: string,
  affectationId: string,
  options?: OptionsStockage,
): Promise<PlanEnregistre[]> {
  return stockageDe(options).lire(async (d) => {
    if ((await d.coachs.parUsager(coachId)) === null) return [];
    const affectation = await d.affectations.parId(affectationId);
    if (!affectation || affectation.coachId !== coachId || affectation.statut !== 'active') return [];
    const plans = await d.plans.de(affectation.athleteId);
    return plans.map(versPlan).sort((a, b) => b.creeLe.localeCompare(a.creeLe));
  });
}
