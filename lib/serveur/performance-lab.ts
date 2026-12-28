/**
 * Services du Performance Lab. Le journal reste la seule source des séances.
 * Chaque écriture revérifie le compte, le coach et l'affectation active.
 */

import { duSuivi, instantDuSuivi, lisiblesParCoach, suiviActifDe, suiviEnCours } from './acces-coach';
import { randomUUID } from 'node:crypto';
import { assemblerLab, type SortieLab } from '@/lib/performance-lab/assemblage';
import { assemblerMoteurs, type MoteursLab } from '@/lib/performance-lab/moteurs';
import { rpeEleve } from '@/lib/domain/charge';
import { usageIaAutorise } from '@/lib/domain/sorties';
import { ajouterJoursIso } from '@/lib/domain/validation';
import { chargeFenetre } from '@/lib/intelligence/charge-interne';
import { choisirEffortPrediction } from '@/lib/intelligence/prediction-course';
import { joursEntre as joursCivilsEntre } from '@/lib/intelligence/dates';
import { seancesAutorisees } from '@/lib/intelligence/filtres';
import { planApplicable, validerTexteAvis } from '@/lib/performance-lab/coaching';
import type { LabV1 } from '@/lib/performance-lab/contrat';
import { adapterPerformanceLab, type LabAdapte } from '@/lib/science';
import { validerResultatTest } from '@/lib/performance-lab/essais';
import { passagesObjectif } from '@/lib/performance-lab/race';
import { dateDuJour, estDateIso } from '@/lib/domain/validation';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import { profilPourMoteurs } from './profil-moteurs';
import { versJournal, versJournalPourIa } from './journal';
import type { AffectationStockee, SortieStockee } from './modele';
import type {
  LabAvisStocke,
  LabCourseStockee,
  LabMesureStockee,
  LabPrevuStocke,
  LabProfilStocke,
  LabTestStocke,
} from './modele-decrit';

const REFUS = 'Accès refusé.';

function sortiesLab(sorties: ReturnType<typeof versJournal>): SortieLab[] {
  return sorties.map((s) => ({
    id: s.id,
    date: s.date,
    sport: s.sport,
    terrain: s.terrain,
    type: s.type,
    distanceM: s.distanceM,
    dureeS: s.dureeS,
    doublonDe: s.doublonDe,
    origine: s.origine,
  }));
}

async function avisPublieDe(d: Depots, athleteId: string): Promise<LabAvisStocke | null> {
  const avis = await d.labAvis.liste({ athleteId, statut: 'publie' });
  return (
    [...avis].sort(
      (a, b) => b.date.localeCompare(a.date) || b.creeLe.localeCompare(a.creeLe) || a.id.localeCompare(b.id),
    )[0] ?? null
  );
}

function joursEntre(debut: string, fin: string): number {
  const a = Date.parse(`${debut}T00:00:00.000Z`);
  const b = Date.parse(`${fin}T00:00:00.000Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) return 0;
  return Math.round((b - a) / 86_400_000) + 1;
}

/** Partage une même lecture du compte, des sorties et du jour civil entre les projections. */
async function lireJournalLabDe<T>(
  usagerId: string,
  options: OptionsStockage | undefined,
  lire: (d: Depots, sorties: SortieStockee[], aujourdhui: string) => Promise<T>,
): Promise<T> {
  const aujourdhui = dateDuJour(maintenantDe(options));
  return stockageDe(options).lire(async (d) => {
    const usager = await d.usagers.parId(usagerId);
    if (!usager) throw new ErreurMetier(REFUS);
    return lire(d, await d.sorties.deAuteur(usagerId), aujourdhui);
  });
}

/** Lectures P1 pour un athlète déjà identifié. Aucune donnée de santé n'entre ici. */
export function lireMoteursDe(usagerId: string, options?: OptionsStockage): Promise<MoteursLab> {
  return lireJournalLabDe(usagerId, options, (d, sorties, aujourdhui) =>
    lireMoteursDans(d, usagerId, versJournalPourIa(sorties), aujourdhui),
  );
}

export function lireMoteursEtContratDe(usagerId: string, options?: OptionsStockage): Promise<LabAdapte> {
  return lireJournalLabDe(usagerId, options, async (d, sorties, aujourdhui) => {
    const journal = versJournalPourIa(sorties);
    const moteurs = await lireMoteursDans(d, usagerId, journal, aujourdhui);
    return adapterPerformanceLab(moteurs, journal, aujourdhui);
  });
}

async function lireMoteursDans(
  d: Depots,
  usagerId: string,
  sorties: ReturnType<typeof versJournalPourIa>,
  aujourdhui: string,
): Promise<MoteursLab> {
  const autorisees = sorties.filter((s) => usageIaAutorise(s.origine) && s.date <= aujourdhui);
  const retenues = seancesAutorisees(
    autorisees.filter((s) => s.sport === 'course'),
    aujourdhui,
  );
  const course = await d.labCourses.trouver({ usagerId });
  const profil = await profilPourMoteurs(d, usagerId);
  const tests = await d.labTests.liste({ usagerId });
  const choix = choisirEffortPrediction(
    retenues.map((s) => ({
      distanceM: s.distanceM,
      dureeS: s.dureeS,
      date: s.date,
      origine: s.origine,
      doublonDe: s.doublonDe,
      sport: s.sport,
      deniveleM: s.deniveleM,
    })),
    tests.map((t) => ({
      protocole: t.protocole,
      date: t.date,
      distanceM: t.distanceM,
      dureeS: t.dureeS,
      valideHumain: t.valideHumain,
    })),
    aujourdhui,
  );
  const effort = choix
    ? {
        distanceM: choix.effort.distanceM,
        dureeS: choix.effort.dureeS,
        date: choix.effort.date,
        deniveleM: choix.effort.deniveleM,
      }
    : null;
  const veille = ajouterJoursIso(aujourdhui, -7);
  const quinzaine = ajouterJoursIso(aujourdhui, -14);
  const recentes = retenues.filter((s) => s.date > veille && s.date <= aujourdhui);
  const precedentes = retenues.filter((s) => s.date > quinzaine && s.date <= veille);
  const dates = retenues.map((s) => s.date).sort();
  // L'interruption de la prédiction suit exactement le filtre Intelligence et n'est pas l'âge de l'effort choisi.
  // Elle vaut zéro pour une course autorisée le jour même, contrairement au compteur inclusif joursJournal.
  const derniereDate = dates.at(-1);
  const joursSansSeance = derniereDate === undefined ? null : joursCivilsEntre(derniereDate, aujourdhui);
  return assemblerMoteurs({
    aujourdhui,
    effort,
    sourcePrediction: choix?.source,
    joursSansSeance,
    distanceCibleM: course?.distanceM ?? null,
    chargeRecente: chargeFenetre(recentes),
    chargePrecedente: chargeFenetre(precedentes),
    seancesRpeEleve: recentes.filter((s) => rpeEleve(s.rpe)).length,
    fatigueDeclaree: null,
    joursJournal: dates[0] ? joursEntre(dates[0], aujourdhui) : 0,
    ...profil,
    sorties: autorisees.map((s) => ({
      distanceM: s.distanceM,
      origine: s.origine,
      doublonDe: s.doublonDe,
      sport: s.sport,
    })),
    tests: tests.map((t) => ({
      protocole: t.protocole,
      date: t.date,
      distanceM: t.distanceM,
      dureeS: t.dureeS,
      valideHumain: t.valideHumain,
    })),
  });
}

export interface AtelierLab {
  prevus: LabPrevuStocke[];
  course: LabCourseStockee | null;
  tests: LabTestStocke[];
  selection: string[];
}

/** Ce que l’athlète a saisi dans le laboratoire, hors contrat LabV1. */
export async function atelierLabDe(usagerId: string, options?: OptionsStockage): Promise<AtelierLab> {
  return stockageDe(options).lire(async (d) => {
    const usager = await d.usagers.parId(usagerId);
    if (!usager) throw new ErreurMetier(REFUS);
    return atelierDans(d, usagerId);
  });
}

async function atelierDans(d: Depots, usagerId: string): Promise<AtelierLab> {
  const prevus = [...(await d.labPrevus.liste({ usagerId }))].sort(
    (a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id),
  );
  const tests = [...(await d.labTests.liste({ usagerId }))].sort(
    (a, b) => b.date.localeCompare(a.date) || b.saisiLe.localeCompare(a.saisiLe) || a.id.localeCompare(b.id),
  );
  return {
    prevus,
    course: await d.labCourses.trouver({ usagerId }),
    tests,
    selection: (await d.labSelection.liste({ usagerId })).map((ligne) => ligne.sortieId),
  };
}

/** Avis du coach pour un suivi actif, brouillons compris. Un autre compte ne lit rien. */
export async function avisLabPourCoach(
  coachId: string,
  athleteId: string,
  options?: OptionsStockage,
): Promise<LabAvisStocke[]> {
  return stockageDe(options).lire(async (d) => {
    const suivi = await suiviActifDe(d, coachId, athleteId);
    if (!suivi) return [];
    // Les brouillons d'un suivi précédent ne se publient plus : ils ne se lisent plus ici. L'export du coach les garde.
    const avis = (await d.labAvis.liste({ coachId, athleteId })).filter((a) => duSuivi(suivi, a));
    return avis.sort(
      (a, b) => b.date.localeCompare(a.date) || b.creeLe.localeCompare(a.creeLe) || a.id.localeCompare(b.id),
    );
  });
}

/** Contrat v1 pour un athlète déjà identifié. Les tests passent le stockage et la date. */
export function lireLabDe(usagerId: string, options?: OptionsStockage): Promise<LabV1> {
  return lireJournalLabDe(usagerId, options, (d, sorties, aujourdhui) =>
    lireLabDans(d, usagerId, versJournal(sorties), aujourdhui),
  );
}

async function lireLabDans(
  d: Depots,
  usagerId: string,
  sorties: ReturnType<typeof versJournal>,
  aujourdhui: string,
): Promise<LabV1> {
  const prevus = await d.labPrevus.liste({ usagerId });
  const course = await d.labCourses.trouver({ usagerId });
  const avis = await avisPublieDe(d, usagerId);
  return assemblerLab({
    aujourdhui,
    sorties: sortiesLab(sorties),
    prevus: prevus.map((p) => ({ date: p.date, dureeS: p.dureeS, distanceM: p.distanceM })),
    course: course ? { date: course.date, distanceM: course.distanceM, objectifS: course.objectifS } : null,
    avis: avis ? { texte: avis.texte, date: avis.date, statut: avis.statut } : null,
  });
}

/** Les cartes de performance et le laboratoire présentent le même état du journal. */
export function lireVuePerformanceDe(usagerId: string, options?: OptionsStockage) {
  return lireJournalLabDe(usagerId, options, async (d, brutes, aujourdhui) => {
    const sorties = versJournal(brutes);
    const lab = await lireLabDans(d, usagerId, sorties, aujourdhui);
    const moteurs = await lireMoteursDans(d, usagerId, versJournalPourIa(brutes), aujourdhui);
    const atelier = await atelierDans(d, usagerId);
    return { aujourdhui, sorties, lab, moteurs, atelier };
  });
}

export async function enregistrerProfilLab(
  usagerId: string,
  champs: { discipline: string | null; objectif: string | null },
  options?: OptionsStockage,
): Promise<LabProfilStocke> {
  const instant = maintenantDe(options).toISOString();
  return stockageDe(options).transaction(async (d) => {
    await d.usagers.verrouiller(usagerId);
    const actuel = await d.labProfils.trouver({ usagerId });
    const ligne: LabProfilStocke = {
      usagerId,
      version: (actuel?.version ?? 0) + 1,
      discipline: champs.discipline,
      objectif: champs.objectif,
      enregistreLe: instant,
    };
    await d.labProfils.enregistrer(ligne);
    return ligne;
  });
}

export async function enregistrerMesureLab(
  usagerId: string,
  champs: Omit<LabMesureStockee, 'id' | 'usagerId' | 'corrigeeLe' | 'supprimeeLe'>,
  options?: OptionsStockage,
): Promise<LabMesureStockee> {
  const maintenant = maintenantDe(options).toISOString();
  if (champs.mesureLe > maintenant) throw new ErreurMetier('Mesure datée dans le futur.');
  const ligne: LabMesureStockee = {
    id: randomUUID(),
    usagerId,
    ...champs,
    corrigeeLe: null,
    supprimeeLe: null,
  };
  await stockageDe(options).transaction(async (d) => {
    await d.usagers.verrouiller(usagerId);
    await d.labMesures.inserer(ligne);
  });
  return ligne;
}

export async function corrigerMesureLab(
  usagerId: string,
  mesureId: string,
  valeur: number,
  options?: OptionsStockage,
): Promise<void> {
  const instant = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    const mesure = await d.labMesures.trouver({ id: mesureId }, { verrouiller: true });
    if (!mesure || mesure.usagerId !== usagerId || mesure.supprimeeLe !== null) throw new ErreurMetier(REFUS);
    const corrigeeLe = instant < mesure.mesureLe ? mesure.mesureLe : instant;
    await d.labMesures.modifier({ id: mesureId }, { valeur, corrigeeLe });
  });
}

export async function supprimerMesureLab(usagerId: string, mesureId: string, options?: OptionsStockage): Promise<void> {
  const instant = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    const mesure = await d.labMesures.trouver({ id: mesureId }, { verrouiller: true });
    if (!mesure || mesure.usagerId !== usagerId || mesure.supprimeeLe !== null) throw new ErreurMetier(REFUS);
    await d.labMesures.modifier({ id: mesureId }, { supprimeeLe: instant });
  });
}

export async function enregistrerPrevuLab(
  usagerId: string,
  champs: { date: string; dureeS: number; distanceM: number | null },
  options?: OptionsStockage,
): Promise<LabPrevuStocke> {
  if (!estDateIso(champs.date) || champs.dureeS <= 0) throw new ErreurMetier('Séance prévue invalide.');
  const ligne: LabPrevuStocke = { id: randomUUID(), usagerId, ...champs };
  await stockageDe(options).transaction((d) => d.labPrevus.inserer(ligne));
  return ligne;
}

export async function enregistrerCourseLab(
  usagerId: string,
  champs: { date: string; distanceM: number; objectifS: number | null; resultatS: number | null },
  options?: OptionsStockage,
): Promise<LabCourseStockee> {
  if (!estDateIso(champs.date) || champs.distanceM <= 0) throw new ErreurMetier('Course invalide.');
  if (champs.resultatS !== null && champs.date > dateDuJour(maintenantDe(options))) {
    throw ErreurMetier.traduite('lab.futureDate');
  }
  const passages = passagesObjectif(champs.distanceM, champs.objectifS);
  const ligne: Omit<LabCourseStockee, 'affectationId'> = {
    usagerId,
    date: champs.date,
    distanceM: champs.distanceM,
    objectifS: champs.objectifS,
    resultatS: champs.resultatS,
    passages: passages ? { v: 1, nature: 'estimation', items: passages } : null,
  };
  return stockageDe(options).transaction(async (d) => {
    const course = { ...ligne, affectationId: (await suiviEnCours(d, usagerId))?.id ?? null };
    await d.labCourses.enregistrer(course);
    return course;
  });
}

export async function enregistrerTestLab(
  usagerId: string,
  brut: { protocole: string; contexte: string; date: string; distanceM: number; dureeS: number; valideHumain: boolean },
  options?: OptionsStockage,
): Promise<LabTestStocke> {
  const valide = validerResultatTest(brut);
  if (!valide) throw new ErreurMetier('Résultat de test invalide.');
  if (valide.date > dateDuJour(maintenantDe(options))) throw ErreurMetier.traduite('lab.futureDate');
  const ligne: Omit<LabTestStocke, 'affectationId'> = {
    id: randomUUID(),
    usagerId,
    ...valide,
    saisiLe: maintenantDe(options).toISOString(),
  };
  return stockageDe(options).transaction(async (d) => {
    const test = { ...ligne, affectationId: (await suiviEnCours(d, usagerId))?.id ?? null };
    await d.labTests.inserer(test);
    return test;
  });
}

/** L’athlète retire une séance prévue saisie par erreur. */
export async function retirerPrevuLab(usagerId: string, prevuId: string, options?: OptionsStockage): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    if ((await d.labPrevus.supprimer({ id: prevuId, usagerId })) === 0)
      throw ErreurMetier.traduite('lab.entryNotFound');
  });
}

/** L’athlète retire un de ses tests, validé ou non : il n’entre plus dans les lectures. */
export async function retirerTestLab(usagerId: string, testId: string, options?: OptionsStockage): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    if ((await d.labTests.supprimer({ id: testId, usagerId })) === 0) throw ErreurMetier.traduite('lab.entryNotFound');
  });
}

/** Course visée, lisible par le coach si elle a été saisie pendant son suivi, ou si l’athlète la partage. */
export async function coursePourCoach(
  coachId: string,
  athleteId: string,
  options?: OptionsStockage,
): Promise<LabCourseStockee | null> {
  return stockageDe(options).lire(async (d) => {
    const suivi = await suiviActifDe(d, coachId, athleteId);
    const course = suivi && (await d.labCourses.trouver({ usagerId: athleteId }));
    return course ? ((await lisiblesParCoach(d, suivi, 'objectif', [course]))[0] ?? null) : null;
  });
}

/** Tests saisis pendant ce suivi ; les plus anciens, seulement si l’athlète les partage. */
export async function testsPourCoach(
  coachId: string,
  athleteId: string,
  options?: OptionsStockage,
): Promise<LabTestStocke[]> {
  return stockageDe(options).lire(async (d) => {
    const suivi = await suiviActifDe(d, coachId, athleteId);
    if (!suivi) return [];
    return (await lisiblesParCoach(d, suivi, 'tests', await d.labTests.liste({ usagerId: athleteId }))).sort(
      (a, b) => b.date.localeCompare(a.date) || b.saisiLe.localeCompare(a.saisiLe) || a.id.localeCompare(b.id),
    );
  });
}

/**
 * Validation humaine d’un test. Seul le coach d’un suivi actif peut le faire.
 * Un test déjà validé reste validé. L’athlète ne se valide pas lui-même.
 */
export async function validerTestLab(
  coachId: string,
  athleteId: string,
  testId: string,
  options?: OptionsStockage,
): Promise<LabTestStocke> {
  if (coachId === athleteId) throw new ErreurMetier(REFUS);
  return stockageDe(options).transaction(async (d) => {
    const suivi = await verrouillerSuivi(d, coachId, athleteId);
    const test = await d.labTests.trouver({ id: testId }, { verrouiller: true });
    if (!test || test.usagerId !== athleteId) throw new ErreurMetier(REFUS);
    if ((await lisiblesParCoach(d, suivi, 'tests', [test])).length === 0) throw new ErreurMetier(REFUS);
    if (test.valideHumain) return test;
    await d.labTests.modifier({ id: testId }, { valideHumain: true });
    return { ...test, valideHumain: true };
  });
}

/** `affectationId` : le suivi affiché quand la personne a coché, ou null sans suivi. Un autre suivi en cours, refus. */
export async function definirSelectionLab(
  usagerId: string,
  sortieIds: readonly string[],
  affectationId: string | null,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    await d.usagers.verrouiller(usagerId);
    // Un formulaire ouvert avant un changement de coach partagerait ces séances avec le nouveau.
    if (((await suiviEnCours(d, usagerId))?.id ?? null) !== affectationId) {
      throw ErreurMetier.traduite('coaching.followUpNotFound');
    }
    const siennes = new Set((await d.sorties.deAuteur(usagerId)).map((s) => s.id));
    if (sortieIds.some((id) => !siennes.has(id))) throw new ErreurMetier(REFUS);
    await d.labSelection.supprimer({ usagerId });
    for (const sortieId of sortieIds) await d.labSelection.inserer({ usagerId, sortieId });
  });
}

/** Suivi actif, relu sous le verrou que prend aussi sa fin : une écriture ne passe pas après un suivi terminé. */
async function verrouillerSuivi(d: Depots, coachId: string, athleteId: string): Promise<AffectationStockee> {
  const suivi = await suiviActifDe(d, coachId, athleteId);
  const courant = suivi && (await d.affectations.parId(suivi.id, { verrouiller: true }));
  if (courant?.statut !== 'active' || !(await d.coachs.parUsager(coachId))) throw new ErreurMetier(REFUS);
  return courant;
}

export async function selectionPourCoach(
  coachId: string,
  athleteId: string,
  options?: OptionsStockage,
): Promise<Array<{ id: string; date: string; metres: number; dureeS: number }> | null> {
  return stockageDe(options).lire(async (d) => {
    const suivi = await suiviActifDe(d, coachId, athleteId);
    if (!suivi) return null;
    const ids = new Set((await d.labSelection.liste({ usagerId: athleteId })).map((s) => s.sortieId));
    // Même règle que journalPourCoach : Strava d'abord écarté, puis dédoublonnage sur ce que le coach peut lire. Une copie
    // que l'athlète n'a pas partagée ne fait pas disparaître la séance choisie : son absence la trahirait.
    const sorties = (await d.sorties.deAuteur(athleteId)).filter((s) => s.origine !== 'strava');
    const lisibles = new Set((await lisiblesParCoach(d, suivi, 'journal', sorties)).map((s) => s.id));
    return versJournal(sorties.filter((s) => ids.has(s.id) || lisibles.has(s.id)))
      .filter((s) => ids.has(s.id) && s.doublonDe === null)
      .map((s) => ({ id: s.id, date: s.date, metres: s.distanceM, dureeS: s.dureeS }));
  });
}

export async function proposerAvisLab(
  coachId: string,
  athleteId: string,
  texte: string,
  date: string,
  options?: OptionsStockage,
): Promise<LabAvisStocke> {
  const propre = validerTexteAvis(texte);
  if (!propre || !estDateIso(date) || coachId === athleteId) throw new ErreurMetier(REFUS);
  const maintenant = maintenantDe(options);
  return stockageDe(options).transaction(async (d) => {
    const suivi = await verrouillerSuivi(d, coachId, athleteId);
    const ligne: LabAvisStocke = {
      id: randomUUID(),
      athleteId,
      coachId,
      texte: propre,
      date,
      statut: 'brouillon',
      creeLe: instantDuSuivi(suivi, maintenant),
      publieLe: null,
      affectationId: suivi.id,
    };
    await d.labAvis.inserer(ligne);
    return ligne;
  });
}

export async function publierAvisLab(
  coachId: string,
  avisId: string,
  options?: OptionsStockage,
): Promise<LabAvisStocke> {
  const instant = maintenantDe(options).toISOString();
  return stockageDe(options).transaction(async (d) => {
    const lu = await d.labAvis.trouver({ id: avisId });
    if (!lu || lu.coachId !== coachId) throw new ErreurMetier(REFUS);
    const suivi = await verrouillerSuivi(d, coachId, lu.athleteId);
    const avis = await d.labAvis.trouver({ id: avisId }, { verrouiller: true });
    // Un brouillon d'un suivi précédent ne revient pas avec un nouvel accord de la même personne.
    if (!avis || !duSuivi(suivi, avis)) throw new ErreurMetier(REFUS);
    if (avis.statut === 'publie') return avis;
    const publie: LabAvisStocke = { ...avis, statut: 'publie', publieLe: instant };
    await d.labAvis.enregistrer(publie);
    return publie;
  });
}

/** Un écart de plan proposé par le coach ne s'applique qu'après acceptation explicite. */
export function appliquerSiValide(decision: 'acceptee' | 'refusee' | null): boolean {
  return planApplicable(decision);
}

export async function performanceLabPourExport(d: Depots, usagerId: string): Promise<Record<string, unknown>> {
  const mesures = (await d.labMesures.liste({ usagerId })).filter((m) => m.supprimeeLe === null);
  return {
    profil: await d.labProfils.trouver({ usagerId }),
    mesures,
    prevus: await d.labPrevus.liste({ usagerId }),
    course: await d.labCourses.trouver({ usagerId }),
    tests: await d.labTests.liste({ usagerId }),
    selection: await d.labSelection.liste({ usagerId }),
    avisRecus: (await d.labAvis.liste({ athleteId: usagerId })).filter((a) => a.statut === 'publie'),
    avisEcrits: await d.labAvis.liste({ coachId: usagerId }),
  };
}
