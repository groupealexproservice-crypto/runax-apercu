/**
 * Onboarding, charge et messagerie Athlète ↔ Coach.
 * Le coach assigné voit le profil et les alertes de charge. Il ne voit ni la fréquence cardiaque ni la position.
 */

import { randomUUID } from 'node:crypto';
import { alertesFatigue, type AlerteFatigue } from '@/lib/domain/charge';
import { peutEcrireFil, peutLireFil, validerMessage } from '@/lib/domain/messages-coach';
import type { OnboardingValide } from '@/lib/domain/onboarding';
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
    if (!(await d.usagers.parId(usagerId))) throw new ErreurMetier('Compte introuvable.');
    await d.profils.enregistrer({ usagerId, ...valeur, misAJourLe });
  });
}

export interface SuiviAthlete {
  athleteId: string;
  profil: ProfilCoureurStocke | null;
  alertes: AlerteFatigue[];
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
      const sorties = await d.sorties.deAuteur(affectation.athleteId);
      suivis.push({
        athleteId: affectation.athleteId,
        profil: profilDe.get(affectation.athleteId) ?? null,
        alertes: alertesFatigue(
          sorties.map((s) => ({ date: s.date, rpe: s.rpe, dureeS: s.dureeS })),
          aujourdhui,
        ),
      });
    }
    return suivis;
  });
}

export interface FilCoach {
  athleteId: string;
  coachId: string;
  messages: MessageCoachStocke[];
  ecriture: boolean;
}

/** L'affectation en cours prime sur un ancien rattachement du même couple. */
function affectationRetenue<T extends { statut: string }>(candidats: T[]): T | undefined {
  return candidats.find((a) => a.statut === 'active') ?? candidats[0];
}

async function paireDe(
  d: Depots,
  lecteurId: string,
  correspondantId: string,
): Promise<{ athleteId: string; coachId: string; active: boolean } | null> {
  const commeAthlete = affectationRetenue(
    (await d.affectations.deAthlete(lecteurId)).filter((a) => a.coachId === correspondantId),
  );
  if (commeAthlete) {
    return { athleteId: lecteurId, coachId: correspondantId, active: commeAthlete.statut === 'active' };
  }
  const commeCoach = affectationRetenue(
    (await d.affectations.deCoach(lecteurId)).filter((a) => a.athleteId === correspondantId),
  );
  if (commeCoach) {
    return { athleteId: correspondantId, coachId: lecteurId, active: commeCoach.statut === 'active' };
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
  return {
    athleteId,
    coachId,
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
    // Sans accord de l'athlète, le fil n'existe pas pour les deux personnes. L'équipe autorisée peut encore le lire.
    if (!paire || (!estAdmin && !paire.active)) return null;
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
    const affectation = affectationRetenue(
      (await d.affectations.deAthlete(athleteId)).filter((a) => a.coachId === coachId),
    );
    if (!affectation || (!estAdmin && affectation.statut !== 'active')) return null;
    return filDePaire(d, lecteurId, athleteId, coachId, estAdmin, affectation.statut === 'active');
  });
}

export interface Correspondant {
  id: string;
  pseudo: string;
  role: 'coach' | 'athlete';
}

export async function correspondantsDe(usagerId: string, options?: OptionsStockage): Promise<Correspondant[]> {
  return stockageDe(options).lire(async (d) => {
    const commeAthlete = (await d.affectations.deAthlete(usagerId)).filter((a) => a.statut === 'active');
    const commeCoach = (await d.affectations.deCoach(usagerId)).filter((a) => a.statut === 'active');
    const ids = [...commeAthlete.map((a) => a.coachId), ...commeCoach.map((a) => a.athleteId)];
    const usagers = await d.usagers.parIds(ids);
    const pseudoDe = new Map(usagers.map((u) => [u.id, u.pseudo]));
    return [
      ...commeAthlete.map((a) => ({
        id: a.coachId,
        pseudo: pseudoDe.get(a.coachId) ?? 'Coach',
        role: 'coach' as const,
      })),
      ...commeCoach.map((a) => ({
        id: a.athleteId,
        pseudo: pseudoDe.get(a.athleteId) ?? 'Athlète',
        role: 'athlete' as const,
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
