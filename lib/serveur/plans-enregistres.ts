/**
 * Plans enregistrés : création, liste, lecture, modification, copie et suppression. Une personne ne voit,
 * ne modifie et ne supprime que ses plans.
 *
 * Chaque fonction accepte un stockage et une date pour les tests ; l'application utilise le stockage de l'instance.
 * La limite de plans par compte est vérifiée sous verrou de la ligne du compte : deux enregistrements simultanés
 * ne peuvent pas la dépasser. Le même verrou protège chaque changement d'un plan : une séance ajoutée, un écart proposé
 * par un coach et une décision ne s'effacent pas l'un l'autre. Les refus (limite atteinte, plan introuvable) sont traduits (messages/*.json, « plan ») :
 * le générateur et « Mes plans » les affichent dans la langue de la page. Les plans sont gardés en français, et montrés
 * dans la langue de la page (planDansLaLangue, lib/domain/plans-enregistres.ts).
 */

import { randomUUID } from 'node:crypto';
import { duration } from '@/lib/domain/activite-fusion';
import { lundiDePlacement } from '@/lib/domain/calendrier-plan';
import {
  ECART_ALLURE_MAX,
  decide,
  intervals,
  jourCivil,
  type PlanFusion,
  type SeanceFusion,
} from '@/lib/domain/entrainement-fusion';
import { genererPlan, validerParametres, type ParametresPlan, type PlanGenere } from '@/lib/domain/plan';
import {
  LIMITE_PLANS_PAR_COMPTE,
  MENTION_COPIE,
  titreDuPlan,
  type PlanEnregistre,
} from '@/lib/domain/plans-enregistres';
import { dateDuJour } from '@/lib/domain/validation';
import { textesMesPlans } from '@/lib/i18n/textes/mes-plans';
import { lisiblesParCoach, suiviEnCours } from './acces-coach';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type { PlanStocke } from './modele';

/** Séances à répétitions sur un plan, au plus. */
const LIMITE_SEANCES_STRUCTUREES = 40;

/** Le même plan, sans la date où la personne l'a placé dans son calendrier. */
function horsCalendrier(plan: PlanGenere): PlanGenere {
  const copie = { ...plan };
  delete copie.debut;
  return copie;
}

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
    plan: { ...genererPlan(parametres), version: 1 },
  };
  await stockageDe(options).transaction(async (d) => {
    await d.usagers.verrouiller(usagerId);
    await verifierLimite(d, usagerId);
    await d.plans.inserer({
      ...enregistre,
      usagerId,
      affectationId: (await suiviEnCours(d, usagerId))?.id ?? null,
    });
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
    await d.usagers.verrouiller(usagerId);
    const cible = await d.plans.parIdDe(usagerId, planId);
    if (!cible) throw ErreurMetier.traduite('plan.notFound');
    const plan: PlanGenere = {
      ...genererPlan(parametres),
      version: versionDe(cible.plan) + 1,
      seancesStructurees: cible.plan.seancesStructurees ?? [],
      proposition: null,
      ...(cible.plan.debut ? { debut: cible.plan.debut } : {}),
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
    if (!source) throw ErreurMetier.traduite('plan.notFound');
    await verifierLimite(d, usagerId);
    const copie: PlanStocke = {
      id: randomUUID(),
      usagerId,
      creeLe: maintenant.toISOString(),
      titre: `${source.titre}${MENTION_COPIE.fr}`,
      // Au calendrier, ses séances doubleraient celles de l'original.
      plan: { ...horsCalendrier(structuredClone(source.plan)), proposition: null },
      affectationId: (await suiviEnCours(d, usagerId))?.id ?? null,
    };
    await d.plans.inserer(copie);
    return versPlan(copie);
  });
}

/**
 * Place un plan de la personne dans son calendrier à partir du lundi de cette date, l'y déplace, ou l'en retire (null).
 * Ses séances ne changent pas : la version reste la même, et l'écart proposé par un coach attend toujours sa décision.
 */
export async function placerPlanDe(
  usagerId: string,
  planId: string,
  date: string | null,
  options?: OptionsStockage,
): Promise<PlanEnregistre> {
  const debut = date === null ? null : lundiDePlacement(date, maintenantDe(options));
  if (date !== null && debut === null) throw new ErreurMetier(textesMesPlans.fr.calendrier.dateInvalide);
  return stockageDe(options).transaction(async (d) => {
    await d.usagers.verrouiller(usagerId);
    const cible = await d.plans.parIdDe(usagerId, planId);
    if (!cible) throw ErreurMetier.traduite('plan.notFound');
    const plan: PlanGenere = { ...cible.plan };
    if (debut === null) delete plan.debut;
    else plan.debut = debut;
    await d.plans.modifier(cible.id, { titre: cible.titre, plan });
    return versPlan({ ...cible, plan });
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
    throw ErreurMetier.traduite('plan.sessions.dateOrPace');
  }
  const count = Number(champs.count);
  const metres = Number(champs.metres);
  const recoverySeconds = Number(champs.recoverySeconds);
  let blocks;
  try {
    blocks = intervals({ count, metres, recoverySeconds, targetSecKm });
  } catch {
    throw ErreurMetier.traduite('plan.sessions.blocks');
  }
  return stockageDe(options).transaction(async (d) => {
    await d.usagers.verrouiller(usagerId);
    const cible = await d.plans.parIdDe(usagerId, planId);
    if (!cible) throw ErreurMetier.traduite('plan.notFound');
    const sessions = [...(cible.plan.seancesStructurees ?? [])];
    if (sessions.length >= LIMITE_SEANCES_STRUCTUREES) {
      throw ErreurMetier.traduite('plan.sessions.limit', { max: LIMITE_SEANCES_STRUCTUREES });
    }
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
  if (!Number.isFinite(deltaSecKm) || deltaSecKm === 0 || Math.abs(deltaSecKm) > ECART_ALLURE_MAX) {
    throw ErreurMetier.traduite('plan.sessions.delta', { max: ECART_ALLURE_MAX });
  }
  await stockageDe(options).transaction(async (d) => {
    if ((await d.coachs.parUsager(coachId)) === null) throw ErreurMetier.traduite('coaching.notCoach');
    const affectation = await d.affectations.parId(affectationId);
    if (!affectation || affectation.coachId !== coachId || affectation.statut !== 'active') {
      throw ErreurMetier.traduite('coaching.program.notActive');
    }
    await d.usagers.verrouiller(affectation.athleteId);
    // Même ordre compte → affectation que la décision d'alerte ; la fin de suivi prend la ligne du lien.
    const courante = await d.affectations.parId(affectation.id, { verrouiller: true });
    if (
      !courante ||
      courante.coachId !== coachId ||
      courante.athleteId !== affectation.athleteId ||
      courante.statut !== 'active'
    )
      throw ErreurMetier.traduite('coaching.program.notActive');
    if ((await d.coachs.parUsager(coachId)) === null) throw ErreurMetier.traduite('coaching.notCoach');
    const cible = await d.plans.parIdDe(courante.athleteId, planId);
    if (!cible || (await lisiblesParCoach(d, courante, 'plans', [cible])).length === 0)
      throw ErreurMetier.traduite('plan.notFound');
    if ((cible.plan.seancesStructurees ?? []).length === 0) {
      throw ErreurMetier.traduite('plan.sessions.none');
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
    await d.usagers.verrouiller(usagerId);
    const cible = await d.plans.parIdDe(usagerId, planId);
    if (!cible) throw ErreurMetier.traduite('plan.notFound');
    const proposition = cible.plan.proposition;
    if (!proposition || proposition.statut !== 'proposee') throw ErreurMetier.traduite('plan.sessions.noProposal');
    let suivant: PlanFusion;
    try {
      suivant = decide(
        fusionDe(cible.id, cible.plan),
        { planId: cible.id, version: proposition.version, deltaSecKm: proposition.deltaSecKm },
        accept,
        today,
      );
    } catch {
      throw ErreurMetier.traduite('plan.sessions.outdated');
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

/** Plans d’une personne suivie, lus par son coach pendant un suivi actif. */
export async function plansPourCoach(
  coachId: string,
  affectationId: string,
  options?: OptionsStockage,
): Promise<PlanEnregistre[]> {
  return stockageDe(options).lire(async (d) => {
    if ((await d.coachs.parUsager(coachId)) === null) return [];
    const affectation = await d.affectations.parId(affectationId);
    if (!affectation || affectation.coachId !== coachId || affectation.statut !== 'active') return [];
    const plans = await lisiblesParCoach(d, affectation, 'plans', await d.plans.de(affectation.athleteId));
    // La date où la personne a placé son plan reste à elle : l'accord de partage ne la nomme pas.
    return plans
      .map((plan) => versPlan({ ...plan, plan: horsCalendrier(plan.plan) }))
      .sort((a, b) => b.creeLe.localeCompare(a.creeLe));
  });
}
