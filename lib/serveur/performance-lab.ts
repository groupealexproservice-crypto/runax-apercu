/**
 * Services du Performance Lab. Le journal reste la seule source des séances.
 * Chaque écriture revérifie le compte, le coach et l'affectation active.
 */

import { randomUUID } from 'node:crypto';
import { assemblerLab, type SortieLab } from '@/lib/performance-lab/assemblage';
import { assemblerMoteurs, type MoteursLab } from '@/lib/performance-lab/moteurs';
import { chargeSeance, RPE_ELEVE } from '@/lib/domain/charge';
import { ajouterJoursIso } from '@/lib/domain/validation';
import { planApplicable, validerTexteAvis } from '@/lib/performance-lab/coaching';
import type { LabV1 } from '@/lib/performance-lab/contrat';
import { validerResultatTest } from '@/lib/performance-lab/essais';
import { lireDisciplineLab, lireObjectifLab, provenanceMesureLab, typeMesureLab } from '@/lib/domain/saisie-lab';
import { passagesObjectif } from '@/lib/performance-lab/race';
import { dateDuJour, estDateIso } from '@/lib/domain/validation';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import { versJournal } from './journal';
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

/** Lectures P1 pour un athlète déjà identifié. Aucune donnée de santé n'entre ici. */
export async function lireMoteursDe(usagerId: string, options?: OptionsStockage): Promise<MoteursLab> {
  const aujourdhui = dateDuJour(maintenantDe(options));
  return stockageDe(options).lire(async (d) => {
    const usager = await d.usagers.parId(usagerId);
    if (!usager) throw new ErreurMetier(REFUS);
    const sorties = versJournal(await d.sorties.deAuteur(usagerId));
    const retenues = sorties.filter((s) => s.doublonDe === null && s.sport === 'course');
    const effort = retenues[0]
      ? { distanceM: retenues[0].distanceM, dureeS: retenues[0].dureeS, date: retenues[0].date }
      : null;
    const course = await d.labCourses.trouver({ usagerId });
    const profil = await d.labProfils.trouver({ usagerId });
    const tests = await d.labTests.liste({ usagerId });
    const veille = ajouterJoursIso(aujourdhui, -7);
    const quinzaine = ajouterJoursIso(aujourdhui, -14);
    const recentes = retenues.filter((s) => s.date > veille && s.date <= aujourdhui);
    const precedentes = retenues.filter((s) => s.date > quinzaine && s.date <= veille);
    const somme = (liste: typeof retenues) =>
      liste.reduce((total, s) => total + (chargeSeance(s.rpe, s.dureeS) ?? 0), 0);
    const dates = sorties.map((s) => s.date).sort();
    return assemblerMoteurs({
      aujourdhui,
      effort,
      distanceCibleM: course?.distanceM ?? 10_000,
      chargeRecente: recentes.some((s) => s.rpe !== null) ? somme(recentes) : null,
      chargePrecedente: precedentes.some((s) => s.rpe !== null) ? somme(precedentes) : null,
      seancesRpeEleve: recentes.filter((s) => s.rpe !== null && s.rpe >= RPE_ELEVE).length,
      fatigueDeclaree: null,
      joursJournal: dates[0] ? joursEntre(dates[0], aujourdhui) : 0,
      discipline: profil?.discipline ?? null,
      objectif: profil?.objectif ?? null,
      versionProfil: profil?.version ?? null,
      sorties: sorties.map((s) => ({ distanceM: s.distanceM, origine: s.origine, doublonDe: s.doublonDe })),
      tests: tests.map((t) => ({
        protocole: t.protocole,
        date: t.date,
        distanceM: t.distanceM,
        dureeS: t.dureeS,
        valideHumain: t.valideHumain,
      })),
    });
  });
}

export interface AtelierLab {
  profil: LabProfilStocke | null;
  prevus: LabPrevuStocke[];
  course: LabCourseStockee | null;
  tests: LabTestStocke[];
  mesures: LabMesureStockee[];
  selection: string[];
}

/** Ce que l’athlète a saisi dans le laboratoire, hors contrat LabV1. */
export async function atelierLabDe(usagerId: string, options?: OptionsStockage): Promise<AtelierLab> {
  return stockageDe(options).lire(async (d) => {
    const usager = await d.usagers.parId(usagerId);
    if (!usager) throw new ErreurMetier(REFUS);
    const prevus = [...(await d.labPrevus.liste({ usagerId }))].sort(
      (a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id),
    );
    const tests = [...(await d.labTests.liste({ usagerId }))].sort(
      (a, b) => b.date.localeCompare(a.date) || b.saisiLe.localeCompare(a.saisiLe) || a.id.localeCompare(b.id),
    );
    const mesures = [...(await d.labMesures.liste({ usagerId }))]
      .filter((mesure) => mesure.supprimeeLe === null)
      .sort((a, b) => b.mesureLe.localeCompare(a.mesureLe) || a.id.localeCompare(b.id));
    return {
      profil: (await d.labProfils.trouver({ usagerId })) ?? null,
      prevus,
      course: await d.labCourses.trouver({ usagerId }),
      tests,
      mesures,
      selection: (await d.labSelection.liste({ usagerId })).map((ligne) => ligne.sortieId),
    };
  });
}

/** Avis du coach pour un suivi actif, brouillons compris. Un autre compte ne lit rien. */
export async function avisLabPourCoach(
  coachId: string,
  athleteId: string,
  options?: OptionsStockage,
): Promise<LabAvisStocke[]> {
  return stockageDe(options).lire(async (d) => {
    if (!(await coachActif(d, coachId, athleteId))) return [];
    return [...(await d.labAvis.liste({ coachId, athleteId }))].sort(
      (a, b) => b.date.localeCompare(a.date) || b.creeLe.localeCompare(a.creeLe) || a.id.localeCompare(b.id),
    );
  });
}

/** Contrat v1 pour un athlète déjà identifié. Les tests passent le stockage et la date. */
export async function lireLabDe(usagerId: string, options?: OptionsStockage): Promise<LabV1> {
  const aujourdhui = dateDuJour(maintenantDe(options));
  return stockageDe(options).lire(async (d) => {
    const usager = await d.usagers.parId(usagerId);
    if (!usager) throw new ErreurMetier(REFUS);
    const sorties = versJournal(await d.sorties.deAuteur(usagerId));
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
  });
}

export async function enregistrerProfilLab(
  usagerId: string,
  champs: { discipline: string | null; objectif: string | null },
  options?: OptionsStockage,
): Promise<LabProfilStocke> {
  const discipline = champs.discipline === null ? null : lireDisciplineLab(champs.discipline);
  const objectif = champs.objectif === null ? null : lireObjectifLab(champs.objectif);
  if (discipline === undefined) throw new ErreurMetier('Choisissez une discipline connue, ou laissez le champ vide.');
  if (objectif === undefined) throw new ErreurMetier('L’objectif du laboratoire est trop long.');
  const instant = maintenantDe(options).toISOString();
  return stockageDe(options).transaction(async (d) => {
    await d.usagers.verrouiller(usagerId);
    const actuel = await d.labProfils.trouver({ usagerId });
    const ligne: LabProfilStocke = {
      usagerId,
      version: (actuel?.version ?? 0) + 1,
      discipline,
      objectif,
      enregistreLe: instant,
    };
    await d.labProfils.enregistrer(ligne);
    return ligne;
  });
}

/** Profil du laboratoire, lisible par le coach d’un suivi actif. */
export async function profilPourCoach(
  coachId: string,
  athleteId: string,
  options?: OptionsStockage,
): Promise<LabProfilStocke | null> {
  return stockageDe(options).lire(async (d) => {
    if (!(await coachActif(d, coachId, athleteId))) return null;
    return (await d.labProfils.trouver({ usagerId: athleteId })) ?? null;
  });
}

export async function enregistrerMesureLab(
  usagerId: string,
  champs: Omit<LabMesureStockee, 'id' | 'usagerId' | 'corrigeeLe' | 'supprimeeLe'>,
  options?: OptionsStockage,
): Promise<LabMesureStockee> {
  const maintenant = maintenantDe(options).toISOString();
  if (champs.mesureLe > maintenant) throw new ErreurMetier('Mesure datée dans le futur.');
  const type = typeMesureLab(champs.type);
  if (!type || champs.unite !== type.unite) throw new ErreurMetier('Choisissez une mesure connue.');
  if (!provenanceMesureLab(champs.provenance) && champs.provenance !== 'estimee') {
    throw new ErreurMetier('Indiquez si la mesure est déclarée ou mesurée.');
  }
  if (!Number.isFinite(champs.valeur) || champs.valeur <= 0) throw new ErreurMetier('Indiquez une valeur positive.');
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
    if (!Number.isFinite(valeur) || valeur <= 0) throw new ErreurMetier('Indiquez une valeur positive.');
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
  const passages = passagesObjectif(champs.distanceM, champs.objectifS);
  const ligne: LabCourseStockee = {
    usagerId,
    date: champs.date,
    distanceM: champs.distanceM,
    objectifS: champs.objectifS,
    resultatS: champs.resultatS,
    passages: passages ? { v: 1, nature: 'estimation', items: passages } : null,
  };
  await stockageDe(options).transaction((d) => d.labCourses.enregistrer(ligne));
  return ligne;
}

export async function enregistrerTestLab(
  usagerId: string,
  brut: { protocole: string; contexte: string; date: string; distanceM: number; dureeS: number; valideHumain: boolean },
  options?: OptionsStockage,
): Promise<LabTestStocke> {
  const valide = validerResultatTest(brut);
  if (!valide) throw new ErreurMetier('Résultat de test invalide.');
  const ligne: LabTestStocke = {
    id: randomUUID(),
    usagerId,
    ...valide,
    saisiLe: maintenantDe(options).toISOString(),
  };
  await stockageDe(options).transaction((d) => d.labTests.inserer(ligne));
  return ligne;
}

/** Course visée de l’athlète, lisible par le coach d’un suivi actif. */
export async function coursePourCoach(
  coachId: string,
  athleteId: string,
  options?: OptionsStockage,
): Promise<LabCourseStockee | null> {
  return stockageDe(options).lire(async (d) => {
    if (!(await coachActif(d, coachId, athleteId))) return null;
    return (await d.labCourses.trouver({ usagerId: athleteId })) ?? null;
  });
}

/** Mesures de l’athlète, lisibles seulement par le coach d’un suivi actif. */
export async function mesuresPourCoach(
  coachId: string,
  athleteId: string,
  options?: OptionsStockage,
): Promise<LabMesureStockee[]> {
  return stockageDe(options).lire(async (d) => {
    if (!(await coachActif(d, coachId, athleteId))) return [];
    return [...(await d.labMesures.liste({ usagerId: athleteId }))]
      .filter((mesure) => mesure.supprimeeLe === null)
      .sort((a, b) => b.mesureLe.localeCompare(a.mesureLe) || a.id.localeCompare(b.id));
  });
}

/** Séances prévues du jour, lisibles seulement par le coach d’un suivi actif. */
export async function prevusDuJourPourCoach(
  coachId: string,
  athleteId: string,
  options?: OptionsStockage,
): Promise<LabPrevuStocke[]> {
  const aujourdhui = dateDuJour(maintenantDe(options));
  return stockageDe(options).lire(async (d) => {
    if (!(await coachActif(d, coachId, athleteId))) return [];
    return [...(await d.labPrevus.liste({ usagerId: athleteId }))]
      .filter((prevu) => prevu.date === aujourdhui)
      .sort((a, b) => a.id.localeCompare(b.id));
  });
}

/** Tests saisis par l’athlète, visibles du coach d’un suivi actif. */
export async function testsPourCoach(
  coachId: string,
  athleteId: string,
  options?: OptionsStockage,
): Promise<LabTestStocke[]> {
  return stockageDe(options).lire(async (d) => {
    if (!(await coachActif(d, coachId, athleteId))) return [];
    return [...(await d.labTests.liste({ usagerId: athleteId }))].sort(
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
    if (!(await coachActif(d, coachId, athleteId))) throw new ErreurMetier(REFUS);
    const test = await d.labTests.trouver({ id: testId }, { verrouiller: true });
    if (!test || test.usagerId !== athleteId) throw new ErreurMetier(REFUS);
    if (test.valideHumain) return test;
    await d.labTests.modifier({ id: testId }, { valideHumain: true });
    return { ...test, valideHumain: true };
  });
}

export async function definirSelectionLab(
  usagerId: string,
  sortieIds: readonly string[],
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    await d.usagers.verrouiller(usagerId);
    const siennes = new Set((await d.sorties.deAuteur(usagerId)).map((s) => s.id));
    if (sortieIds.some((id) => !siennes.has(id))) throw new ErreurMetier(REFUS);
    await d.labSelection.supprimer({ usagerId });
    for (const sortieId of sortieIds) await d.labSelection.inserer({ usagerId, sortieId });
  });
}

async function coachActif(d: Depots, coachId: string, athleteId: string): Promise<boolean> {
  const coach = await d.coachs.parUsager(coachId);
  if (!coach) return false;
  return (await d.affectations.deAthlete(athleteId)).some((a) => a.coachId === coachId && a.statut === 'active');
}

export async function selectionPourCoach(
  coachId: string,
  athleteId: string,
  options?: OptionsStockage,
): Promise<Array<{ id: string; date: string; metres: number; dureeS: number }> | null> {
  return stockageDe(options).lire(async (d) => {
    if (!(await coachActif(d, coachId, athleteId))) return null;
    const ids = new Set((await d.labSelection.liste({ usagerId: athleteId })).map((s) => s.sortieId));
    // Même règle que journalPourCoach : Strava d'abord écarté, puis dédoublonnage sur le reste.
    const visibles = (await d.sorties.deAuteur(athleteId)).filter((s) => s.origine !== 'strava');
    return versJournal(visibles)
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
  const instant = maintenantDe(options).toISOString();
  return stockageDe(options).transaction(async (d) => {
    if (!(await coachActif(d, coachId, athleteId))) throw new ErreurMetier(REFUS);
    const ligne: LabAvisStocke = {
      id: randomUUID(),
      athleteId,
      coachId,
      texte: propre,
      date,
      statut: 'brouillon',
      creeLe: instant,
      publieLe: null,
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
    const avis = await d.labAvis.trouver({ id: avisId }, { verrouiller: true });
    if (!avis || avis.coachId !== coachId) throw new ErreurMetier(REFUS);
    if (!(await coachActif(d, coachId, avis.athleteId))) throw new ErreurMetier(REFUS);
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
