/**
 * Onboarding, charge et messagerie Athlète ↔ Coach.
 * Le coach assigné voit le profil et les alertes de charge. Il ne voit ni la fréquence cardiaque ni la position.
 */

import { randomUUID } from 'node:crypto';
import { deciderProgression } from '@/lib/domain/academie';
import { alertesFatigue, type AlerteFatigue } from '@/lib/domain/charge';
import { peutEcrireFil, peutLireFil, validerMessage } from '@/lib/domain/messages-coach';
import type { OnboardingValide } from '@/lib/domain/onboarding';
import { chargeRecente, type SeanceSuivie } from '@/lib/domain/fenetres';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type { MessageCoachStocke, ProfilCoureurStocke } from './modele';

export async function profilCoureurDe(
  usagerId: string,
  options?: OptionsStockage,
): Promise<ProfilCoureurStocke | null> {
  return stockageDe(options).lire((d) => d.profils.de(usagerId));
}

export async function enregistrerOnboarding(
  usagerId: string,
  valeur: OnboardingValide,
  options?: OptionsStockage,
): Promise<void> {
  const misAJourLe = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    if (!(await d.usagers.verrouiller(usagerId))) throw new ErreurMetier('Compte introuvable.');
    const actuel = await d.profils.de(usagerId);
    await d.profils.enregistrer({
      usagerId,
      ...valeur,
      modulesTermines: actuel?.modulesTermines ?? '',
      misAJourLe,
    });
  });
}

/** Marque un module d'académie comme lu. La décision refuse un module hors profil ou non pratiqué. */
export async function enregistrerProgressionAcademie(
  usagerId: string,
  moduleId: string,
  options?: OptionsStockage,
): Promise<void> {
  const misAJourLe = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    if (!(await d.usagers.verrouiller(usagerId))) throw new ErreurMetier('Compte introuvable.');
    const profil = await d.profils.de(usagerId);
    const sorties = await d.sorties.deAuteur(usagerId);
    const decision = deciderProgression({
      modulesTermines: profil?.modulesTermines ?? '',
      moduleId,
      profil: profil ? { discipline: profil.discipline, niveau: profil.niveau } : null,
      aUneSeanceAvecRpe: sorties.some((sortie) => sortie.rpe !== null),
    });
    if (!decision.ok || !profil) {
      throw new ErreurMetier(
        decision.ok ? 'Enregistrez votre profil de coureur.' : (decision.erreurs[0]?.message ?? 'Progression refusée.'),
      );
    }
    if (decision.valeur === (profil.modulesTermines ?? '')) return;
    await d.profils.enregistrer({ ...profil, modulesTermines: decision.valeur, misAJourLe });
  });
}

export interface SuiviAthlete {
  athleteId: string;
  profil: ProfilCoureurStocke | null;
  alertes: AlerteFatigue[];
  charge7: number;
}

/** Profil et alertes des athlètes dont l'affectation avec ce coach est active. */
export async function suiviDesAthletes(
  coachId: string,
  aujourdhui: string,
  options?: OptionsStockage,
): Promise<SuiviAthlete[]> {
  return stockageDe(options).lire(async (d) => {
    const actives = (await d.affectations.deCoach(coachId)).filter((a) => a.statut === 'active');
    const profils = await d.profils.dePlusieurs(actives.map((a) => a.athleteId));
    const profilDe = new Map(profils.map((p) => [p.usagerId, p]));
    const suivis: SuiviAthlete[] = [];
    for (const affectation of actives) {
      const sorties = (await d.sorties.deAuteur(affectation.athleteId)).filter((s) => s.origine !== 'strava');
      const seances: SeanceSuivie[] = sorties.map((s) => ({
        date: s.date,
        distanceM: s.distanceM,
        dureeS: s.dureeS,
        rpe: s.rpe,
      }));
      suivis.push({
        athleteId: affectation.athleteId,
        profil: profilDe.get(affectation.athleteId) ?? null,
        alertes: alertesFatigue(
          seances.map((s) => ({ date: s.date, rpe: s.rpe, dureeS: s.dureeS })),
          aujourdhui,
        ),
        charge7: chargeRecente(seances, aujourdhui),
      });
    }
    return suivis;
  });
}

export interface FilCoach {
  athleteId: string;
  coachId: string;
  affectationId: string;
  messages: MessageCoachStocke[];
  ecriture: boolean;
}

/** L'affectation en cours prime sur un ancien rattachement du même couple. */
function affectationRetenue<T extends { statut: string }>(candidats: T[]): T | undefined {
  return candidats.find((a) => a.statut === 'active') ?? candidats[0];
}

/** Lecture après accord (suivi en cours ou terminé). Écriture seulement pendant le suivi. */
function droitsDuFil(statuts: readonly string[]): { active: boolean; lisible: boolean } {
  const active = statuts.includes('active');
  return { active, lisible: active || statuts.includes('terminee') };
}

/** Une ligne par correspondant : le suivi en cours, sinon le dernier suivi terminé. */
function filsLisibles<T extends { statut: string }>(affectations: T[], cle: (affectation: T) => string): T[] {
  const parCle = new Map<string, T[]>();
  for (const affectation of affectations) {
    const id = cle(affectation);
    const liste = parCle.get(id) ?? [];
    liste.push(affectation);
    parCle.set(id, liste);
  }
  const retenues: T[] = [];
  for (const liste of parCle.values()) {
    const retenue = liste.find((a) => a.statut === 'active') ?? liste.find((a) => a.statut === 'terminee');
    if (retenue) retenues.push(retenue);
  }
  return retenues;
}

async function paireDe(
  d: Depots,
  lecteurId: string,
  correspondantId: string,
): Promise<{
  athleteId: string;
  coachId: string;
  affectationId: string;
  active: boolean;
  lisible: boolean;
} | null> {
  const commeAthlete = (await d.affectations.deAthlete(lecteurId)).filter((a) => a.coachId === correspondantId);
  const retenueAthlete = affectationRetenue(commeAthlete);
  if (retenueAthlete) {
    return {
      athleteId: lecteurId,
      coachId: correspondantId,
      affectationId: retenueAthlete.id,
      ...droitsDuFil(commeAthlete.map((a) => a.statut)),
    };
  }
  const commeCoach = (await d.affectations.deCoach(lecteurId)).filter((a) => a.athleteId === correspondantId);
  const retenueCoach = affectationRetenue(commeCoach);
  if (retenueCoach) {
    return {
      athleteId: correspondantId,
      coachId: lecteurId,
      affectationId: retenueCoach.id,
      ...droitsDuFil(commeCoach.map((a) => a.statut)),
    };
  }
  return null;
}

async function filDePaire(
  d: Depots,
  lecteurId: string,
  athleteId: string,
  coachId: string,
  estAdmin: boolean,
  active: boolean,
): Promise<FilCoach | null> {
  if (!peutLireFil(lecteurId, athleteId, coachId, estAdmin)) return null;
  const affectation = affectationRetenue(
    (await d.affectations.deAthlete(athleteId)).filter((candidate) => candidate.coachId === coachId),
  );
  if (!affectation) return null;
  return {
    athleteId,
    coachId,
    affectationId: affectation.id,
    messages: await d.messagesCoach.duFil(athleteId, coachId),
    ecriture: peutEcrireFil(lecteurId, athleteId, coachId, estAdmin, active),
  };
}

export async function filPour(
  lecteurId: string,
  correspondantId: string,
  estAdmin: boolean,
  options?: OptionsStockage,
): Promise<FilCoach | null> {
  return stockageDe(options).lire(async (d) => {
    const paire = await paireDe(d, lecteurId, correspondantId);
    // Sans accord, le fil reste fermé. Un suivi terminé reste lisible. L'équipe autorisée peut toujours le lire.
    if (!paire || (!estAdmin && !paire.lisible)) return null;
    return filDePaire(d, lecteurId, paire.athleteId, paire.coachId, estAdmin, paire.active);
  });
}

/** Fil désigné par l'administration. L'affectation doit exister. */
export async function filPourEquipe(
  lecteurId: string,
  athleteId: string,
  coachId: string,
  estAdmin: boolean,
  options?: OptionsStockage,
): Promise<FilCoach | null> {
  return stockageDe(options).lire(async (d) => {
    const affectations = (await d.affectations.deAthlete(athleteId)).filter((a) => a.coachId === coachId);
    const droits = droitsDuFil(affectations.map((a) => a.statut));
    if (affectations.length === 0 || (!estAdmin && !droits.lisible)) return null;
    return filDePaire(d, lecteurId, athleteId, coachId, estAdmin, droits.active);
  });
}

export interface Correspondant {
  id: string;
  pseudo: string;
  role: 'coach' | 'athlete';
  /** Suivi terminé : le fil se lit, il ne reçoit plus de message. */
  clos: boolean;
}

export async function correspondantsDe(usagerId: string, options?: OptionsStockage): Promise<Correspondant[]> {
  return stockageDe(options).lire(async (d) => {
    const commeAthlete = filsLisibles(await d.affectations.deAthlete(usagerId), (a) => a.coachId);
    const commeCoach = filsLisibles(await d.affectations.deCoach(usagerId), (a) => a.athleteId);
    const ids = [...commeAthlete.map((a) => a.coachId), ...commeCoach.map((a) => a.athleteId)];
    const usagers = await d.usagers.parIds(ids);
    const pseudoDe = new Map(usagers.map((u) => [u.id, u.pseudo]));
    return [
      ...commeAthlete.map((a) => ({
        id: a.coachId,
        pseudo: pseudoDe.get(a.coachId) ?? 'Coach',
        role: 'coach' as const,
        clos: a.statut !== 'active',
      })),
      ...commeCoach.map((a) => ({
        id: a.athleteId,
        pseudo: pseudoDe.get(a.athleteId) ?? 'Athlète',
        role: 'athlete' as const,
        clos: a.statut !== 'active',
      })),
    ];
  });
}

export async function envoyerMessage(
  lecteurId: string,
  correspondantId: string,
  estAdmin: boolean,
  brut: string,
  options?: OptionsStockage,
  paireDesignee?: { athleteId: string; coachId: string },
): Promise<void> {
  const validation = validerMessage(brut);
  if (!validation.ok) throw new ErreurMetier(validation.erreurs[0]?.message ?? 'Message refusé.');
  const creeLe = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    if (paireDesignee) {
      const affectation = affectationRetenue(
        (await d.affectations.deAthlete(paireDesignee.athleteId)).filter((a) => a.coachId === paireDesignee.coachId),
      );
      if (
        !affectation ||
        !peutEcrireFil(
          lecteurId,
          paireDesignee.athleteId,
          paireDesignee.coachId,
          estAdmin,
          affectation.statut === 'active',
        )
      ) {
        throw new ErreurMetier('Ce fil ne vous est pas ouvert.');
      }
      await d.messagesCoach.inserer({
        id: randomUUID(),
        athleteId: paireDesignee.athleteId,
        coachId: paireDesignee.coachId,
        auteurId: lecteurId,
        texte: validation.valeur,
        creeLe,
      });
      return;
    }
    const paire = await paireDe(d, lecteurId, correspondantId);
    if (!paire || !peutEcrireFil(lecteurId, paire.athleteId, paire.coachId, estAdmin, paire.active)) {
      throw new ErreurMetier('Ce fil ne vous est pas ouvert.');
    }
    await d.messagesCoach.inserer({
      id: randomUUID(),
      athleteId: paire.athleteId,
      coachId: paire.coachId,
      auteurId: lecteurId,
      texte: validation.valeur,
      creeLe,
    });
  });
}

export interface FilRecent {
  athleteId: string;
  coachId: string;
  auteurId: string;
  creeLe: string;
}

/** Administration : dates et identifiants des derniers messages, sans le texte. */
export async function filsRecents(limite: number, options?: OptionsStockage): Promise<FilRecent[]> {
  return stockageDe(options).lire(async (d) => {
    const messages = await d.messagesCoach.recents(limite);
    return messages.map((m) => ({
      athleteId: m.athleteId,
      coachId: m.coachId,
      auteurId: m.auteurId,
      creeLe: m.creeLe,
    }));
  });
}
