/**
 * Profil de coureur, progression de l'académie et messagerie Athlète ↔ Coach. Le journal lu par le coach est dans
 * journal.ts (journalPourCoach) ; les alertes, dans pilotage.ts.
 */

import { randomUUID } from 'node:crypto';
import { deciderProgression, moduleParId, moduleVisible, suiteDuModule } from '@/lib/domain/academie';
import {
  auteurDuMessage,
  peutEcrireFil,
  peutLireFil,
  validerMessage,
  type AuteurMessage,
  MESSAGE_MAX,
} from '@/lib/domain/messages-coach';
import { nettoyerTexte } from '@/lib/domain/validation';
import { noterEvenement } from './audit';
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
    if (!(await d.usagers.verrouiller(usagerId))) throw ErreurMetier.traduite('runnerProfile.accountMissing');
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
    if (!(await d.usagers.verrouiller(usagerId))) throw ErreurMetier.traduite('academy.accountMissing');
    const profil = await d.profils.de(usagerId);
    const sorties = await d.sorties.deAuteur(usagerId);
    const vu = profil ? { discipline: profil.discipline, niveau: profil.niveau } : null;
    const aUneSeanceAvecRpe = sorties.some((sortie) => sortie.rpe !== null);
    const decision = deciderProgression({
      modulesTermines: profil?.modulesTermines ?? '',
      moduleId,
      profil: vu,
      aUneSeanceAvecRpe,
    });
    if (!decision.ok || !profil) {
      // Le refus est dit dans la langue de la page : on retrouve sa raison plutôt que de garder le texte français.
      const choisi = moduleParId(moduleId);
      if (!choisi) throw ErreurMetier.traduite('academy.unknown');
      if (!moduleVisible(choisi, vu)) throw ErreurMetier.traduite('academy.notOffered');
      const suite = suiteDuModule(choisi, vu, aUneSeanceAvecRpe);
      throw ErreurMetier.traduite(suite.manque === 'rpe' ? 'academy.needRpe' : 'academy.needProfile');
    }
    if (decision.valeur === (profil.modulesTermines ?? '')) return;
    await d.profils.enregistrer({ ...profil, modulesTermines: decision.valeur, misAJourLe });
  });
}

/** Message tel qu'un fil le montre : qui l'a écrit, vu du couple, et s'il est automatique. */
export interface MessageDuFil extends MessageCoachStocke {
  auteur: AuteurMessage;
}

export interface FilCoach {
  athleteId: string;
  coachId: string;
  affectationId: string;
  messages: MessageDuFil[];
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
    messages: (await d.messagesCoach.duFil(athleteId, coachId)).map((m) => ({
      ...m,
      auteur: auteurDuMessage(m.auteurId, athleteId, coachId),
    })),
    ecriture: peutEcrireFil(lecteurId, athleteId, coachId, estAdmin, active),
  };
}

/**
 * Lecture ou écriture d'un fil par l'équipe, hors du couple athlète et coach : inscrite au journal (migration 0019),
 * avec l'affectation pour cible et sans aucun texte.
 */
async function noterAccesEquipe(
  d: Depots,
  action: 'fil.lire' | 'fil.ecrire',
  lecteurId: string,
  fil: { athleteId: string; coachId: string; affectationId: string },
  maintenant: Date,
): Promise<void> {
  if (lecteurId === fil.athleteId || lecteurId === fil.coachId) return;
  await noterEvenement(
    d,
    {
      action,
      acteurId: lecteurId,
      acteurRole: 'administrateur',
      cibleType: 'fil',
      cibleId: fil.affectationId,
      signalementId: null,
    },
    maintenant,
  );
}

export async function filPour(
  lecteurId: string,
  correspondantId: string,
  estAdmin: boolean,
  options?: OptionsStockage,
): Promise<FilCoach | null> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).transaction(async (d) => {
    const paire = await paireDe(d, lecteurId, correspondantId);
    // Sans accord, le fil reste fermé. Un suivi terminé reste lisible. L'équipe autorisée peut toujours le lire.
    if (!paire || (!estAdmin && !paire.lisible)) return null;
    const fil = await filDePaire(d, lecteurId, paire.athleteId, paire.coachId, estAdmin, paire.active);
    if (fil) await noterAccesEquipe(d, 'fil.lire', lecteurId, fil, maintenant);
    return fil;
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
  const maintenant = maintenantDe(options);
  return stockageDe(options).transaction(async (d) => {
    const affectations = (await d.affectations.deAthlete(athleteId)).filter((a) => a.coachId === coachId);
    const droits = droitsDuFil(affectations.map((a) => a.statut));
    if (affectations.length === 0 || (!estAdmin && !droits.lisible)) return null;
    const fil = await filDePaire(d, lecteurId, athleteId, coachId, estAdmin, droits.active);
    if (fil) await noterAccesEquipe(d, 'fil.lire', lecteurId, fil, maintenant);
    return fil;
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
  if (!validation.ok) {
    throw nettoyerTexte(brut, true) === ''
      ? ErreurMetier.traduite('coaching.thread.empty')
      : ErreurMetier.traduite('coaching.thread.tooLong', { max: MESSAGE_MAX });
  }
  const maintenant = maintenantDe(options);
  const creeLe = maintenant.toISOString();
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
        throw ErreurMetier.traduite('coaching.thread.closed');
      }
      await d.messagesCoach.inserer({
        id: randomUUID(),
        athleteId: paireDesignee.athleteId,
        coachId: paireDesignee.coachId,
        auteurId: lecteurId,
        texte: validation.valeur,
        creeLe,
        alerteCode: null,
      });
      await noterAccesEquipe(
        d,
        'fil.ecrire',
        lecteurId,
        { ...paireDesignee, affectationId: affectation.id },
        maintenant,
      );
      return;
    }
    const paire = await paireDe(d, lecteurId, correspondantId);
    if (!paire || !peutEcrireFil(lecteurId, paire.athleteId, paire.coachId, estAdmin, paire.active)) {
      throw ErreurMetier.traduite('coaching.thread.closed');
    }
    await d.messagesCoach.inserer({
      id: randomUUID(),
      athleteId: paire.athleteId,
      coachId: paire.coachId,
      auteurId: lecteurId,
      texte: validation.valeur,
      creeLe,
      alerteCode: null,
    });
    await noterAccesEquipe(d, 'fil.ecrire', lecteurId, paire, maintenant);
  });
}

export interface FilRecent {
  athleteId: string;
  coachId: string;
  /** Pseudos de l'athlète et du coach, pour que l'équipe sache quel fil elle ouvre. */
  athlete: string;
  coach: string;
  auteurId: string;
  auteur: AuteurMessage;
  creeLe: string;
}

/** Administration : dates, pseudos des deux personnes et auteur des derniers messages, sans le texte. */
export async function filsRecents(limite: number, options?: OptionsStockage): Promise<FilRecent[]> {
  return stockageDe(options).lire(async (d) => {
    const messages = await d.messagesCoach.recents(limite);
    const comptes = new Map(
      (await d.usagers.parIds(messages.flatMap((m) => [m.athleteId, m.coachId]))).map((u) => [u.id, u.pseudo]),
    );
    return messages.map((m) => ({
      athleteId: m.athleteId,
      coachId: m.coachId,
      athlete: comptes.get(m.athleteId) ?? 'Compte supprimé',
      coach: comptes.get(m.coachId) ?? 'Compte supprimé',
      auteurId: m.auteurId,
      auteur: auteurDuMessage(m.auteurId, m.athleteId, m.coachId),
      creeLe: m.creeLe,
    }));
  });
}
