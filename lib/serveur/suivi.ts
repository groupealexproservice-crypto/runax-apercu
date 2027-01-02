/**
 * Profil de coureur, progression de l'académie et messagerie Athlète ↔ Coach. Le journal lu par le coach est dans
 * journal.ts (journalPourCoach) ; les alertes, dans pilotage.ts.
 */

import { randomUUID } from 'node:crypto';
import { deciderProgression, moduleAutorise, moduleParId, moduleVisible, suiteDuModule } from '@/lib/domain/academie';
import { forfaitAcademieCourant } from '@/lib/domain/academie-droits';
import type { Vue } from '@/lib/domain/communaute';
import { auteurDuMessage, validerMessage, type AuteurMessage, MESSAGE_MAX } from '@/lib/domain/messages-coach';
import { nettoyerTexte } from '@/lib/domain/validation';
import { exigerEquipe } from './acces-equipe';
import { noterEvenement } from './audit';
import type { OnboardingValide } from '@/lib/domain/onboarding';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import { accordRecuperationEnCours, deriveSanteVisible, filtreMessagesDuCoach } from './recuperation';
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
    const forfait = forfaitAcademieCourant(usagerId);
    const decision = deciderProgression({
      modulesTermines: profil?.modulesTermines ?? '',
      moduleId,
      profil: vu,
      aUneSeanceAvecRpe,
      forfait,
    });
    if (!decision.ok || !profil) {
      // Le refus est dit dans la langue de la page : on retrouve sa raison plutôt que de garder le texte français.
      const choisi = moduleParId(moduleId);
      if (!choisi) throw ErreurMetier.traduite('academy.unknown');
      if (!moduleVisible(choisi, vu)) throw ErreurMetier.traduite('academy.notOffered');
      if (choisi && !moduleAutorise(choisi, forfait)) throw ErreurMetier.traduite('academy.needPlan');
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
  /** Pseudos des deux personnes : le titre du fil dit à qui l'on écrit. */
  pseudos: { athlete: string; coach: string };
  messages: MessageDuFil[];
  ecriture: boolean;
}

/** Suivi d'un couple dont le fil existe : en cours (il se lit et s'écrit), ou terminé (il se lit encore). */
interface Suivi {
  athleteId: string;
  coachId: string;
  affectationId: string;
  active: boolean;
}

/** Suivi fini après avoir été accepté. Une proposition arrêtée sans réponse porte le même statut, mais n'ouvre rien. */
function suiviFini(affectation: { statut: string; repondueLe: string | null }): boolean {
  return affectation.statut === 'terminee' && affectation.repondueLe !== null;
}

/** Suivi de ce couple, en cours d'abord. Null tant que l'athlète n'a rien accepté : le fil n'existe pas encore. */
async function suiviDe(d: Depots, athleteId: string, coachId: string): Promise<Suivi | null> {
  const affectations = (await d.affectations.deAthlete(athleteId)).filter((a) => a.coachId === coachId);
  const retenue = affectations.find((a) => a.statut === 'active') ?? affectations.find(suiviFini);
  return retenue ? { athleteId, coachId, affectationId: retenue.id, active: retenue.statut === 'active' } : null;
}

/** Suivi entre ces deux personnes, quel que soit le rôle de chacune. */
async function suiviEntre(d: Depots, lecteurId: string, correspondantId: string): Promise<Suivi | null> {
  const suivis = [await suiviDe(d, lecteurId, correspondantId), await suiviDe(d, correspondantId, lecteurId)];
  return suivis.find((suivi) => suivi?.active) ?? suivis.find((suivi) => suivi !== null) ?? null;
}

/** Messages que ce lecteur peut lire. L'athlète lit tout son historique ; l'équipe suit l'accord, et sa lecture est notée. */
async function filtreDuFil(
  d: Depots,
  { athleteId, coachId }: Suivi,
  lecteur: 'athlete' | 'coach' | 'equipe',
): Promise<(message: MessageCoachStocke) => boolean> {
  if (lecteur === 'athlete') return () => true;
  if (lecteur === 'coach') return filtreMessagesDuCoach(d, coachId, athleteId);
  const accord = await accordRecuperationEnCours(d, athleteId);
  return (m) => deriveSanteVisible(accord, m.alerteCode, m);
}

async function filDuSuivi(
  d: Depots,
  suivi: Suivi,
  ecriture: boolean,
  lecteur: 'athlete' | 'coach' | 'equipe',
): Promise<FilCoach> {
  const { athleteId, coachId, affectationId } = suivi;
  const lisible = await filtreDuFil(d, suivi, lecteur);
  const comptes = await d.usagers.parIds([athleteId, coachId]);
  const pseudoDe = (id: string) => comptes.find((compte) => compte.id === id)?.pseudo ?? '';
  return {
    athleteId,
    coachId,
    affectationId,
    pseudos: { athlete: pseudoDe(athleteId), coach: pseudoDe(coachId) },
    messages: (await d.messagesCoach.duFil(athleteId, coachId))
      .filter(lisible)
      .map((m) => ({ ...m, auteur: auteurDuMessage(m.auteurId, athleteId, coachId) })),
    ecriture,
  };
}

/** Une ligne par correspondant : le suivi en cours, sinon le dernier suivi terminé. */
function filsLisibles<T extends { statut: string; repondueLe: string | null }>(
  affectations: T[],
  cle: (affectation: T) => string,
): T[] {
  const parCle = new Map<string, T[]>();
  for (const affectation of affectations) {
    const id = cle(affectation);
    const liste = parCle.get(id) ?? [];
    liste.push(affectation);
    parCle.set(id, liste);
  }
  const retenues: T[] = [];
  for (const liste of parCle.values()) {
    const retenue = liste.find((a) => a.statut === 'active') ?? liste.find(suiviFini);
    if (retenue) retenues.push(retenue);
  }
  return retenues;
}

/** Lecture ou écriture d'un fil par l'équipe : inscrite au journal (migration 0019), sans aucun texte. */
async function noterAccesEquipe(
  d: Depots,
  action: 'fil.lire' | 'fil.ecrire',
  acteurId: string,
  suivi: Suivi,
  maintenant: Date,
): Promise<void> {
  await noterEvenement(
    d,
    {
      action,
      acteurId,
      acteurRole: 'administrateur',
      cibleType: 'fil',
      cibleId: suivi.affectationId,
      signalementId: null,
    },
    maintenant,
  );
}

/**
 * Fil ouvert par l'une des deux personnes. Le rôle d'équipe n'y change rien : un membre de l'équipe qui est aussi coach
 * suit la règle des coachs, et l'équipe passe par filPourEquipe.
 */
export async function filPour(
  lecteurId: string,
  correspondantId: string,
  options?: OptionsStockage,
): Promise<FilCoach | null> {
  return stockageDe(options).lire(async (d) => {
    const suivi = await suiviEntre(d, lecteurId, correspondantId);
    return suivi && filDuSuivi(d, suivi, suivi.active, suivi.athleteId === lecteurId ? 'athlete' : 'coach');
  });
}

/** Fil ouvert par l'équipe depuis l'administration : toujours inscrit au journal, même si elle en est le coach. */
export async function filPourEquipe(
  lecteurId: string,
  athleteId: string,
  coachId: string,
  estAdmin: boolean,
  options?: OptionsStockage,
): Promise<FilCoach | null> {
  if (!estAdmin) return null;
  const maintenant = maintenantDe(options);
  return stockageDe(options).transaction(async (d) => {
    const suivi = await suiviDe(d, athleteId, coachId);
    if (!suivi) return null;
    await noterAccesEquipe(d, 'fil.lire', lecteurId, suivi, maintenant);
    return filDuSuivi(d, suivi, true, 'equipe');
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

function texteValide(brut: string): string {
  const validation = validerMessage(brut);
  if (validation.ok) return validation.valeur;
  throw nettoyerTexte(brut, true) === ''
    ? ErreurMetier.traduite('coaching.thread.empty')
    : ErreurMetier.traduite('coaching.thread.tooLong', { max: MESSAGE_MAX });
}

/** Message de l'une des deux personnes, seulement pendant le suivi. */
export async function envoyerMessage(
  auteurId: string,
  correspondantId: string,
  brut: string,
  options?: OptionsStockage,
): Promise<void> {
  const texte = texteValide(brut);
  const creeLe = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    const suivi = await suiviEntre(d, auteurId, correspondantId);
    if (!suivi?.active) throw ErreurMetier.traduite('coaching.thread.closed');
    // Relu sous verrou, celui que prend aussi la fin du suivi : un suivi terminé entre-temps ferme le fil.
    const courante = await d.affectations.parId(suivi.affectationId, { verrouiller: true });
    if (courante?.statut !== 'active') throw ErreurMetier.traduite('coaching.thread.closed');
    const { athleteId, coachId } = suivi;
    await d.messagesCoach.inserer({
      id: randomUUID(),
      athleteId,
      coachId,
      auteurId,
      texte,
      creeLe,
      alerteCode: null,
      affectationId: suivi.affectationId,
    });
  });
}

/** Message de l'équipe, écrit depuis l'administration et inscrit au journal. */
export async function envoyerMessageEquipe(
  auteurId: string,
  { athleteId, coachId }: { athleteId: string; coachId: string },
  estAdmin: boolean,
  brut: string,
  options?: OptionsStockage,
): Promise<void> {
  const texte = texteValide(brut);
  const maintenant = maintenantDe(options);
  const creeLe = maintenant.toISOString();
  await stockageDe(options).transaction(async (d) => {
    const suivi = estAdmin ? await suiviDe(d, athleteId, coachId) : null;
    if (!suivi) throw ErreurMetier.traduite('coaching.thread.closed');
    await d.messagesCoach.inserer({
      id: randomUUID(),
      athleteId,
      coachId,
      auteurId,
      texte,
      creeLe,
      alerteCode: null,
      affectationId: suivi.active ? suivi.affectationId : null,
    });
    await noterAccesEquipe(d, 'fil.ecrire', auteurId, suivi, maintenant);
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
export async function filsRecents(vue: Vue, limite: number, options?: OptionsStockage): Promise<FilRecent[]> {
  exigerEquipe(vue);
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
