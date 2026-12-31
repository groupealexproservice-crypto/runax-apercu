/**
 * Plans enregistrés : création, liste, lecture, modification, copie et suppression. Une personne ne voit,
 * ne modifie et ne supprime que ses plans.
 *
 * Chaque fonction accepte un stockage et une date pour les tests ; l'application utilise le stockage de l'instance.
 * La limite de plans par compte est vérifiée sous verrou de la ligne du compte : deux enregistrements simultanés
 * ne peuvent pas la dépasser. Le même verrou protège chaque changement d'un plan : une séance ajoutée, un écart proposé
 * par un coach, une décision et un retour ne s'effacent pas l'un l'autre. Chaque écart proposé garde sa raison et ce qu'il est
 * devenu (ajustements_allure) : l'athlète relit l'historique et revient aux allures d'avant. Les refus (limite atteinte, plan introuvable) sont traduits (messages/*.json, « plan ») :
 * le générateur et « Mes plans » les affichent dans la langue de la page. Les plans sont gardés en français, et montrés
 * dans la langue de la page (planDansLaLangue, lib/domain/plans-enregistres.ts).
 */

import { randomUUID } from 'node:crypto';
import { duration } from '@/lib/domain/activite-fusion';
import { lundiDePlacement } from '@/lib/domain/calendrier-plan';
import {
  ECART_ALLURE_MAX,
  RAISON_ECART_MAX,
  decide,
  intervals,
  jourCivil,
  retablirAllures,
  seancesTouchees,
  type PlanFusion,
  type SeanceFusion,
  type SeanceTouchee,
} from '@/lib/domain/entrainement-fusion';
import { genererPlan, validerParametres, type ParametresPlan, type PlanGenere } from '@/lib/domain/plan';
import {
  LIMITE_PLANS_PAR_COMPTE,
  MENTION_COPIE,
  repereDuPlan,
  titreDuPlan,
  versionDuPlan,
  type AlluresDuPlan,
  type EcartPasse,
  type EmpechementAllure,
  type PlanEnregistre,
  type PlanPourCoach,
  type StatutAjustement,
} from '@/lib/domain/plans-enregistres';
import { dateDuJour } from '@/lib/domain/validation';
import { textesMesPlans } from '@/lib/i18n/textes/mes-plans';
import { duSuivi, lisiblesParCoach, suiviEnCours } from './acces-coach';
import { maintenantDe, pseudosDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type { AffectationStockee, PlanStocke } from './modele';
import type { AjustementAllureStocke } from './modele-decrit';
import { alerteEnAttente } from './pilotage';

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

function fusionDe(id: string, plan: PlanGenere): PlanFusion {
  return { id, version: versionDuPlan(plan), sessions: plan.seancesStructurees ?? [] };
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
      version: versionDuPlan(cible.plan) + 1,
      seancesStructurees: cible.plan.seancesStructurees ?? [],
      proposition: null,
      ...(cible.plan.debut ? { debut: cible.plan.debut } : {}),
    };
    await fermerProposition(d, cible.plan, { statut: 'perimee', decideeLe: maintenantDe(options).toISOString() });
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
  // Entiers seulement : Number('1000.5') et Number('1e3') passeraient intervals() sans être des mètres ou des secondes.
  const entier = (texte: string) => {
    const propre = texte.trim();
    if (!/^\d+$/.test(propre)) throw new RangeError('entier');
    return Number(propre);
  };
  let blocks;
  try {
    blocks = intervals({
      count: entier(champs.count),
      metres: entier(champs.metres),
      recoverySeconds: entier(champs.recoverySeconds),
      targetSecKm,
    });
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
      version: versionDuPlan(cible.plan) + 1,
      seancesStructurees: sessions,
      proposition: null,
    };
    await fermerProposition(d, cible.plan, { statut: 'perimee', decideeLe: maintenantDe(options).toISOString() });
    await d.plans.modifier(cible.id, { titre: cible.titre, plan });
    return versPlan({ ...cible, plan });
  });
}

/** Ce qu'un écart changerait aujourd'hui dans ce plan, ou null s'il rend une allure impossible. */
function changements(plan: PlanGenere, deltaSecKm: number, aujourdhui: string): SeanceTouchee[] | null {
  try {
    return seancesTouchees(plan.seancesStructurees ?? [], deltaSecKm, aujourdhui);
  } catch {
    return null;
  }
}

/** Ferme la proposition en attente d'un plan, avec ce qu'elle est devenue. D'avant l'historique, elle n'y laisse rien. */
async function fermerProposition(
  d: Depots,
  plan: PlanGenere,
  fin: Partial<AjustementAllureStocke> & { statut: StatutAjustement; decideeLe: string },
): Promise<void> {
  if (plan.proposition?.id) await d.ajustementsAllure.modifier({ id: plan.proposition.id }, fin);
}

/** Ce que le coach de ce suivi lit d'un plan : ni la date où la personne l'a placé, ni la proposition d'un autre suivi. */
function vuParCoach(plan: PlanGenere, suivi: AffectationStockee): PlanGenere {
  const lu = horsCalendrier(plan);
  const { proposition } = lu;
  const sienne = proposition?.coachId === suivi.coachId && (proposition.affectationId ?? suivi.id) === suivi.id;
  return proposition && !sienne ? { ...lu, proposition: null } : lu;
}

/** Le suivi actif de ce coach, sa ligne verrouillée après celle du compte de l'athlète. Refus clair sinon. */
export async function suiviDuCoach(d: Depots, coachId: string, affectationId: string): Promise<AffectationStockee> {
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
  return courante;
}

/**
 * Le coach propose un écart d’allure, avec sa raison. Rien n’est appliqué tant que l’athlète n’a pas décidé.
 * Seule une affectation active de ce coach autorise la proposition. Elle remplace celle qui attendait sur ce plan.
 */
export async function proposerAllure(
  coachId: string,
  affectationId: string,
  planId: string,
  ecart: { deltaSecKm: number; raison: string; vu: string },
  options?: OptionsStockage,
): Promise<void> {
  const { deltaSecKm } = ecart;
  const raison = ecart.raison.trim();
  if (!Number.isFinite(deltaSecKm) || deltaSecKm === 0 || Math.abs(deltaSecKm) > ECART_ALLURE_MAX) {
    throw ErreurMetier.traduite('plan.sessions.delta', { max: ECART_ALLURE_MAX });
  }
  if (raison === '' || [...raison].length > RAISON_ECART_MAX) {
    throw ErreurMetier.traduite('plan.sessions.reason', { max: RAISON_ECART_MAX });
  }
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    const courante = await suiviDuCoach(d, coachId, affectationId);
    const cible = await d.plans.parIdDe(courante.athleteId, planId);
    if (!cible || (await lisiblesParCoach(d, courante, 'plans', [cible])).length === 0)
      throw ErreurMetier.traduite('plan.notFound');
    if (ecart.vu !== repereDuPlan(vuParCoach(cible.plan, courante))) {
      throw ErreurMetier.traduite('plan.sessions.changed');
    }
    if ((cible.plan.seancesStructurees ?? []).length === 0) {
      throw ErreurMetier.traduite('plan.sessions.none');
    }
    const touchees = changements(cible.plan, deltaSecKm, dateDuJour(maintenant));
    if (touchees === null) throw ErreurMetier.traduite('plan.sessions.tooFast');
    if (touchees.length === 0) throw ErreurMetier.traduite('plan.sessions.noneAhead');
    if (deltaSecKm < 0 && (await alerteEnAttente(d, courante))) {
      throw ErreurMetier.traduite('plan.sessions.alertCoach');
    }
    const [id, creeLe, version] = [randomUUID(), maintenant.toISOString(), versionDuPlan(cible.plan)];
    await fermerProposition(d, cible.plan, { statut: 'remplacee', decideeLe: creeLe });
    await d.ajustementsAllure.inserer({
      id,
      usagerId: cible.usagerId,
      planId: cible.id,
      affectationId: courante.id,
      coachId,
      statut: 'proposee',
      deltaSecKm,
      raison,
      versionAvant: version,
      versionApres: null,
      seances: { v: 1, items: [] },
      proposeeLe: creeLe,
      decideeLe: null,
      annuleeLe: null,
      versionRetour: null,
    });
    const plan: PlanGenere = {
      ...cible.plan,
      version,
      proposition: { id, affectationId: courante.id, coachId, deltaSecKm, version, statut: 'proposee', creeLe },
    };
    await d.plans.modifier(cible.id, { titre: cible.titre, plan });
  });
}

/** Ce qui empêche l'athlète d'accepter cet écart, ou null. `suivi` : son suivi actif. */
function empechementDe(
  plan: PlanGenere,
  ligne: AjustementAllureStocke | null,
  suivi: AffectationStockee | null,
  alerte: boolean,
  aujourdhui: string,
): EmpechementAllure | null {
  if (!ligne?.raison) return 'noReason';
  if (suivi === null || !duSuivi(suivi, ligne)) return 'ended';
  const touchees = changements(plan, ligne.deltaSecKm, aujourdhui);
  if (touchees === null) return 'tooFast';
  if (touchees.length === 0) return 'noneAhead';
  return ligne.deltaSecKm < 0 && alerte ? 'alertAthlete' : null;
}

/** Suivi actif de l'athlète, sa ligne verrouillée après celle du compte : il ne peut plus finir avant la fin du geste. */
export async function suiviVerrouille(d: Depots, usagerId: string): Promise<AffectationStockee | null> {
  const suivi = await suiviEnCours(d, usagerId);
  const relu = suivi && (await d.affectations.parId(suivi.id, { verrouiller: true }));
  return relu?.statut === 'active' ? relu : null;
}

/** Le plan de la personne, sous le verrou de son compte, s'il est encore tel que la page le montrait. */
async function planVu(d: Depots, usagerId: string, planId: string, vu: string): Promise<PlanStocke> {
  await d.usagers.verrouiller(usagerId);
  const cible = await d.plans.parIdDe(usagerId, planId);
  if (!cible) throw ErreurMetier.traduite('plan.notFound');
  if (vu !== repereDuPlan(cible.plan)) throw ErreurMetier.traduite('plan.sessions.changed');
  return cible;
}

/**
 * L’athlète accepte ou refuse. Le refus laisse les allures intactes.
 * L’acceptation ne change que les séances prévues après aujourd’hui, au fuseau de Montréal, et garde leurs allures d’avant.
 */
export async function deciderAllure(
  usagerId: string,
  planId: string,
  decision: { accepter: boolean; vu: string },
  options?: OptionsStockage,
): Promise<PlanEnregistre> {
  const maintenant = maintenantDe(options);
  const aujourdhui = dateDuJour(maintenant);
  const decideeLe = maintenant.toISOString();
  return stockageDe(options).transaction(async (d) => {
    const cible = await planVu(d, usagerId, planId, decision.vu);
    const { proposition } = cible.plan;
    if (proposition?.statut !== 'proposee') throw ErreurMetier.traduite('plan.sessions.noProposal');
    if (decision.accepter) {
      const ligne = proposition.id ? await d.ajustementsAllure.trouver({ id: proposition.id }) : null;
      const suivi = await suiviVerrouille(d, usagerId);
      const alerte = suivi !== null && (await alerteEnAttente(d, suivi));
      const empechement = empechementDe(cible.plan, ligne, suivi, alerte, aujourdhui);
      if (empechement) throw ErreurMetier.traduite(`plan.sessions.${empechement}`);
    }
    let suivant: PlanFusion;
    try {
      suivant = decide(
        fusionDe(cible.id, cible.plan),
        { planId: cible.id, version: proposition.version, deltaSecKm: proposition.deltaSecKm },
        decision.accepter,
        aujourdhui,
      );
    } catch {
      throw ErreurMetier.traduite('plan.sessions.outdated');
    }
    await fermerProposition(
      d,
      cible.plan,
      decision.accepter
        ? {
            statut: 'acceptee',
            decideeLe,
            versionApres: suivant.version,
            seances: { v: 1, items: changements(cible.plan, proposition.deltaSecKm, aujourdhui) ?? [] },
          }
        : { statut: 'refusee', decideeLe },
    );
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

/** Le dernier écart accepté encore en vigueur, parmi ceux d'un plan, du plus récent au plus ancien. */
function enVigueur(ecarts: readonly AjustementAllureStocke[]): AjustementAllureStocke | null {
  return ecarts.find((ecart) => ecart.statut === 'acceptee' && ecart.annuleeLe === null) ?? null;
}

/**
 * L'athlète revient aux allures d'avant le dernier écart en vigueur, telles qu'elles étaient, aux seules séances encore à
 * venir. La version avance : l'historique garde l'écart et son retour. Revenir sur un ralentissement rend des allures plus
 * rapides : comme une proposition du coach, ce retour attend la décision d'une alerte ouverte.
 */
export async function revenirAllure(
  usagerId: string,
  planId: string,
  retour: { ajustementId: string; vu: string },
  options?: OptionsStockage,
): Promise<PlanEnregistre> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).transaction(async (d) => {
    const cible = await planVu(d, usagerId, planId, retour.vu);
    const dernier = enVigueur(await d.ajustementsAllure.liste({ planId: cible.id }, { recentes: true }));
    if (dernier?.id !== retour.ajustementId) throw ErreurMetier.traduite('plan.sessions.undoNotLast');
    const { sessions, rendues } = retablirAllures(
      cible.plan.seancesStructurees ?? [],
      dernier.seances.items,
      dateDuJour(maintenant),
    );
    if (rendues.length === 0) throw ErreurMetier.traduite('plan.sessions.undoNone');
    if (dernier.deltaSecKm > 0) {
      const suivi = await suiviVerrouille(d, usagerId);
      if (suivi && (await alerteEnAttente(d, suivi))) throw ErreurMetier.traduite('plan.sessions.alertAthlete');
    }
    const [version, annuleeLe] = [versionDuPlan(cible.plan) + 1, maintenant.toISOString()];
    await fermerProposition(d, cible.plan, { statut: 'perimee', decideeLe: annuleeLe });
    await d.ajustementsAllure.modifier({ id: dernier.id }, { annuleeLe, versionRetour: version });
    const plan: PlanGenere = { ...cible.plan, version, seancesStructurees: sessions, proposition: null };
    await d.plans.modifier(cible.id, { titre: cible.titre, plan });
    return versPlan({ ...cible, plan });
  });
}

/** Les allures de chaque plan de la personne : l'écart qui attend sa réponse, ce qu'il changerait, et l'historique. */
export async function alluresDe(usagerId: string, options?: OptionsStockage): Promise<AlluresDuPlan[]> {
  const aujourdhui = dateDuJour(maintenantDe(options));
  return stockageDe(options).lire(async (d) => {
    const plans = await d.plans.de(usagerId);
    const lignes = await d.ajustementsAllure.liste({ usagerId }, { recentes: true });
    const suivi = await suiviEnCours(d, usagerId);
    const alerte = suivi !== null && (await alerteEnAttente(d, suivi));
    const nomDe = await pseudosDe(
      d,
      lignes.flatMap(({ coachId }) => coachId ?? []),
      '',
    );
    const pseudoDe = ({ coachId }: AjustementAllureStocke) => (coachId === null ? null : nomDe(coachId) || null);
    return plans.map(({ id: planId, plan }): AlluresDuPlan => {
      const ecarts = lignes.filter((ligne) => ligne.planId === planId);
      const { proposition } = plan;
      const attente = ecarts.find(({ id }) => id === proposition?.id) ?? null;
      const dernier = enVigueur(ecarts);
      const retourDe = (ecart: AjustementAllureStocke): EcartPasse['retour'] => {
        if (ecart !== dernier) return null;
        const { rendues } = retablirAllures(plan.seancesStructurees ?? [], ecart.seances.items, aujourdhui);
        if (rendues.length === 0) return 'undoNone';
        return ecart.deltaSecKm > 0 && alerte ? 'alertAthlete' : 'possible';
      };
      return {
        planId,
        vu: repereDuPlan(plan),
        proposition: proposition
          ? {
              deltaSecKm: proposition.deltaSecKm,
              raison: attente?.raison ?? null,
              coachPseudo: attente && pseudoDe(attente),
              creeLe: proposition.creeLe,
              seances: changements(plan, proposition.deltaSecKm, aujourdhui) ?? [],
              empechement: empechementDe(plan, attente, suivi, alerte, aujourdhui),
            }
          : null,
        historique: ecarts.flatMap((ecart) =>
          ecart.statut === 'proposee' || ecart.decideeLe === null
            ? []
            : [
                {
                  id: ecart.id,
                  statut: ecart.statut,
                  deltaSecKm: ecart.deltaSecKm,
                  raison: ecart.raison,
                  coachPseudo: pseudoDe(ecart),
                  proposeeLe: ecart.proposeeLe,
                  decideeLe: ecart.decideeLe,
                  versionApres: ecart.versionApres,
                  seances: ecart.seances.items,
                  annuleeLe: ecart.annuleeLe,
                  versionRetour: ecart.versionRetour,
                  retour: retourDe(ecart),
                },
              ],
        ),
      };
    });
  });
}

/** Plans d’une personne suivie, lus par son coach pendant un suivi actif, avec les écarts proposés pendant ce suivi. */
export async function plansPourCoach(
  coachId: string,
  affectationId: string,
  options?: OptionsStockage,
): Promise<PlanPourCoach[]> {
  return stockageDe(options).lire(async (d) => {
    if ((await d.coachs.parUsager(coachId)) === null) return [];
    const affectation = await d.affectations.parId(affectationId);
    if (!affectation || affectation.coachId !== coachId || affectation.statut !== 'active') return [];
    const plans = await lisiblesParCoach(d, affectation, 'plans', await d.plans.de(affectation.athleteId));
    const ecarts = await d.ajustementsAllure.liste({ affectationId: affectation.id }, { recentes: true });
    // La date où la personne a placé son plan reste à elle : l'accord de partage ne la nomme pas.
    return plans
      .map((plan) => ({
        ...versPlan({ ...plan, plan: vuParCoach(plan.plan, affectation) }),
        ecarts: ecarts
          .filter(({ planId }) => planId === plan.id)
          .map(({ id, statut, deltaSecKm, raison, proposeeLe, decideeLe, annuleeLe }) => ({
            ...{ id, statut, deltaSecKm, raison },
            ...{ proposeeLe, decideeLe, annuleeLe },
          })),
      }))
      .sort((a, b) => b.creeLe.localeCompare(a.creeLe));
  });
}

/** Les plans de la personne pour son export, chacun avec les écarts d'allure qu'on lui a proposés. */
export async function plansPourExport(d: Depots, usagerId: string): Promise<Record<string, unknown>[]> {
  const ecarts = await d.ajustementsAllure.liste({ usagerId });
  return (await d.plans.de(usagerId)).map(({ id, creeLe, titre, plan }) => ({
    creeLe,
    titre,
    plan,
    ecartsAllure: ecarts
      .filter(({ planId }) => planId === id)
      .map((ecart) => ({
        affectationId: ecart.affectationId,
        statut: ecart.statut,
        deltaSecKm: ecart.deltaSecKm,
        raison: ecart.raison,
        versionAvant: ecart.versionAvant,
        versionApres: ecart.versionApres,
        seances: ecart.seances.items,
        proposeeLe: ecart.proposeeLe,
        decideeLe: ecart.decideeLe,
        annuleeLe: ecart.annuleeLe,
        versionRetour: ecart.versionRetour,
      })),
  }));
}

/** Les écarts qu'un coach a proposés, pour son export : ce qu'il a écrit et la réponse, sans les allures de l'athlète. */
export async function ecartsProposesPourExport(d: Depots, coachId: string): Promise<Record<string, unknown>[]> {
  return (await d.ajustementsAllure.liste({ coachId })).map((ecart) => ({
    affectationId: ecart.affectationId,
    deltaSecKm: ecart.deltaSecKm,
    raison: ecart.raison,
    statut: ecart.statut,
    proposeeLe: ecart.proposeeLe,
    decideeLe: ecart.decideeLe,
  }));
}
