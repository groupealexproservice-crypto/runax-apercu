/**
 * Lectures et mémoire du coach. Session et droits revérifiés. Strava exclu avant tout calcul.
 */
import { randomUUID } from 'node:crypto';
import { accordEnCours } from '@/lib/domain/consentements';
import { usageIaAutorise } from '@/lib/domain/sorties';
import { seancesAutorisees } from '@/lib/intelligence/filtres';
import { dateDuJour } from '@/lib/domain/validation';
import { QUESTION_MAX, fournisseurCoach, repondreCoach, type ReponseCoach } from '@/lib/intelligence/coach';
import { compterSeancesManquees } from '@/lib/intelligence/adaptatif';
import {
  assemblerIntelligenceEtContrat,
  type InstantaneIntelligence,
  type IntelligenceEtContrat,
} from '@/lib/intelligence/moteur';
import type { Locale } from '@/lib/i18n/locales';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import { versJournalPourIa } from './journal';
import { autoriser } from './limitation';
import type { CoachEchangeStocke } from './modele-decrit';

const REFUS = 'Accès refusé.';
const MEMOIRE_MAX = 40;

export async function lireIntelligenceDe(usagerId: string, options?: OptionsStockage): Promise<InstantaneIntelligence> {
  return (await lireIntelligenceEtContratDe(usagerId, options)).instantane;
}

export async function lireIntelligenceEtContratDe(
  usagerId: string,
  options?: OptionsStockage,
): Promise<IntelligenceEtContrat> {
  const aujourdhui = dateDuJour(maintenantDe(options));
  return stockageDe(options).lire((d) => lireIntelligenceEtContratDans(d, usagerId, aujourdhui));
}

async function lireIntelligenceEtContratDans(
  d: Depots,
  usagerId: string,
  aujourdhui: string,
): Promise<IntelligenceEtContrat> {
  const usager = await d.usagers.parId(usagerId);
  if (!usager) throw new ErreurMetier(REFUS);
  const sorties = versJournalPourIa(await d.sorties.deAuteur(usagerId));
  const accords = await d.consentements.de(usagerId);
  const accord = accordEnCours(accords, 'recuperation') !== null;
  const bilans = accord
    ? (await d.bilansRecuperation.deAthlete(usagerId)).map((b) => ({
        date: b.dateBilan,
        fatigue: b.fatigue,
        sommeilMin: b.sommeilMin,
        qualiteSommeil: b.qualiteSommeil,
      }))
    : [];
  const profil = await d.labProfils.trouver({ usagerId });
  const tests = await d.labTests.liste({ usagerId });
  const course = await d.labCourses.trouver({ usagerId });
  const prevus = await d.labPrevus.liste({ usagerId });
  const datesJournal = seancesAutorisees(
    sorties.filter((s) => usageIaAutorise(s.origine)),
    aujourdhui,
  ).map((s) => s.date);
  return assemblerIntelligenceEtContrat({
    aujourdhui,
    sorties: sorties.map((s) => ({
      date: s.date,
      distanceM: s.distanceM,
      dureeS: s.dureeS,
      rpe: s.rpe,
      doublonDe: s.doublonDe,
      sport: s.sport,
      origine: s.origine,
      deniveleM: s.deniveleM,
    })),
    accordRecuperation: accord,
    bilans,
    distanceCibleM: course?.distanceM ?? null,
    discipline: profil?.discipline ?? null,
    objectif: profil?.objectif ?? null,
    versionProfil: profil?.version ?? null,
    tests: tests.map((t) => ({
      protocole: t.protocole,
      date: t.date,
      distanceM: t.distanceM,
      dureeS: t.dureeS,
      valideHumain: t.valideHumain,
    })),
    seancesManquees: compterSeancesManquees(prevus, datesJournal, aujourdhui),
  });
}

export async function memoireCoachDe(usagerId: string, options?: OptionsStockage): Promise<CoachEchangeStocke[]> {
  return stockageDe(options).lire(async (d) => {
    const usager = await d.usagers.parId(usagerId);
    if (!usager) throw new ErreurMetier(REFUS);
    const accord = accordEnCours(await d.consentements.de(usagerId), 'recuperation');
    const lignes = await d.coachEchanges.liste({ usagerId });
    // Ces intentions peuvent contenir des dérivées de récupération. Les échanges antérieurs
    // à l’accord en cours ne redeviennent pas visibles après un nouvel accord ; l’export reste intact.
    return lignes
      .filter(
        (ligne) =>
          !['recuperation', 'risque', 'plan'].includes(ligne.intention) ||
          (accord !== null && ligne.creeLe >= accord.accordeLe),
      )
      .sort((a, b) => b.creeLe.localeCompare(a.creeLe) || b.id.localeCompare(a.id));
  });
}

export async function poserQuestionCoach(
  usagerId: string,
  questionBrute: string,
  langue: Locale,
  options?: OptionsStockage,
): Promise<ReponseCoach> {
  const question = questionBrute.trim();
  if (question.length < 1 || [...question].length > QUESTION_MAX) {
    throw new ErreurMetier('La question doit contenir entre 1 et 400 caractères.');
  }
  if (!(await autoriser(`coach-ia:${usagerId}`, 20, 15 * 60 * 1000, options))) {
    throw new ErreurMetier('Trop de questions. Réessayez plus tard.');
  }
  const date = maintenantDe(options);
  // La lecture du droit et la réponse sont sous le même verrou que le retrait du consentement.
  return stockageDe(options).transaction(async (d) => {
    if (!(await d.usagers.verrouiller(usagerId))) throw new ErreurMetier(REFUS);
    const { instantane } = await lireIntelligenceEtContratDans(d, usagerId, dateDuJour(date));
    const reponse = repondreCoach(question, instantane, langue);
    await d.coachEchanges.inserer({
      id: randomUUID(),
      usagerId,
      question,
      reponse: reponse.texte.slice(0, 2000),
      intention: reponse.intention,
      creeLe: date.toISOString(),
    });
    const lignes = [...(await d.coachEchanges.liste({ usagerId }))].sort((a, b) => a.creeLe.localeCompare(b.creeLe));
    for (const trop of lignes.slice(0, Math.max(0, lignes.length - MEMOIRE_MAX))) {
      await d.coachEchanges.supprimer({ id: trop.id });
    }
    return reponse;
  });
}

export async function effacerMemoireCoach(usagerId: string, options?: OptionsStockage): Promise<number> {
  return stockageDe(options).transaction(async (d) => {
    const usager = await d.usagers.parId(usagerId, { verrouiller: true });
    if (!usager) throw new ErreurMetier(REFUS);
    const lignes = await d.coachEchanges.liste({ usagerId });
    let n = 0;
    for (const ligne of lignes) n += await d.coachEchanges.supprimer({ id: ligne.id });
    return n;
  });
}

export async function coachIaPourExport(
  d: { coachEchanges: { liste: (f: { usagerId: string }) => Promise<CoachEchangeStocke[]> } },
  usagerId: string,
): Promise<Record<string, unknown>> {
  const echanges = await d.coachEchanges.liste({ usagerId });
  return {
    fournisseur: fournisseurCoach(),
    echanges: echanges.map((e) => ({
      question: e.question,
      reponse: e.reponse,
      intention: e.intention,
      creeLe: e.creeLe,
    })),
  };
}
