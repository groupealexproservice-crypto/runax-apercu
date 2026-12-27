/**
 * Bilans de récupération : un par jour et par personne, saisi par elle. Le jour est celui de Montréal, lu par le
 * serveur. Le compte est verrouillé pendant l'écriture : un bilan ne peut pas survivre à la suppression du compte.
 *
 * Accord « recuperation » (migration 0019), à la version actuelle du texte : sans lui, aucun bilan n'est gardé, aucune
 * alerte de santé n'est calculée et le coach ne lit rien. Avec lui, le coach ne lit que la durée du sommeil
 * (bilansPourCoach), jamais la fatigue, la qualité du sommeil ni la note. La personne relit toujours ses bilans gardés.
 */
import { coachSuitAthlete, dateDuSuivi, suiviActifDe } from './acces-coach';
import { accordEnCours, type Consentement } from '@/lib/domain/consentements';
import { CODES_ALERTE_SANTE, type CodeAlerte } from '@/lib/domain/pilotage';
import type { BilanRecuperation } from '@/lib/domain/recuperation';
import { dateDuJour } from '@/lib/domain/validation';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type { BilanRecuperationStocke, ConsentementStocke, MessageCoachStocke } from './modele';

export function versBilan(bilan: BilanRecuperationStocke): BilanRecuperation {
  return {
    date: bilan.dateBilan,
    fatigue: bilan.fatigue,
    sommeilMin: bilan.sommeilMin,
    qualiteSommeil: bilan.qualiteSommeil,
    note: bilan.note,
  };
}

/** Accord de récupération à la version actuelle : sa date délimite aussi la période autorisée. */
export async function accordRecuperationEnCours(d: Depots, usagerId: string): Promise<ConsentementStocke | null> {
  return accordEnCours(await d.consentements.de(usagerId), 'recuperation');
}

/** L'accord « recuperation » est-il en cours, à la version actuelle du texte ? */
export async function recuperationPermise(d: Depots, usagerId: string): Promise<boolean> {
  return (await accordRecuperationEnCours(d, usagerId)) !== null;
}

function estAlerteSante(code: CodeAlerte | null): boolean {
  return code !== null && CODES_ALERTE_SANTE.includes(code);
}

/**
 * Saisi pendant l'accord en cours, et non sous une version précédente : seul ce qui l'a été sert aux alertes de santé et
 * à ce que le coach lit. À date égale, la réponse est oui : l'accord n'est donné qu'une fois l'heure passée après toute
 * donnée plus ancienne (refuserSiDonneesPosterieures, consentements.ts).
 */
export function saisiSousAccord(accord: Consentement, instant: string): boolean {
  const debut = Date.parse(accord.accordeLe);
  const saisie = Date.parse(instant);
  return Number.isFinite(debut) && Number.isFinite(saisie) && saisie >= debut;
}

/**
 * L'accord en cours en suit-il un autre, d'une version précédente ou retiré ? Les notes de sorties d'avant ne servent
 * alors plus aux alertes. Au tout premier accord, elles servent, comme son texte le dit.
 */
export async function accordRenouvele(d: Depots, usagerId: string): Promise<boolean> {
  return (await d.consentements.de(usagerId)).filter((c) => c.type === 'recuperation').length > 1;
}

/** Une alerte ou un message automatique de santé ancien ne redevient pas visible au réaccord. */
export function deriveSanteVisible(accord: Consentement | null, code: CodeAlerte | null, creeLe: string): boolean {
  if (!estAlerteSante(code)) return true;
  if (!accord) return false;
  return saisiSousAccord(accord, creeLe);
}

/**
 * Ce que le coach lit d'un fil : les messages écrits à la main, et les messages automatiques de santé seulement pendant
 * son suivi, s'ils datent de ce suivi et de l'accord en cours. Après la fin du suivi, il ne lit plus aucun de ceux-là.
 */
export async function filtreMessagesDuCoach(
  d: Depots,
  coachId: string,
  athleteId: string,
): Promise<(message: Pick<MessageCoachStocke, 'alerteCode' | 'creeLe'>) => boolean> {
  const suivi = await suiviActifDe(d, coachId, athleteId);
  const accord = suivi && (await accordRecuperationEnCours(d, athleteId));
  return ({ alerteCode, creeLe }) =>
    !estAlerteSante(alerteCode) ||
    (suivi !== null && dateDuSuivi(suivi, creeLe) && deriveSanteVisible(accord, alerteCode, creeLe));
}

export async function bilansDe(usagerId: string, options?: OptionsStockage): Promise<BilanRecuperation[]> {
  return (await stockageDe(options).lire((d) => d.bilansRecuperation.deAthlete(usagerId))).map(versBilan);
}

/**
 * Ce que le coach lit des bilans d'une personne qu'il suit : la date et la durée du sommeil, pour la moyenne. Rien sans
 * l'accord « recuperation », ni rien de ce qui a été saisi avant l'accord en cours.
 */
export async function bilansPourCoach(
  coachId: string,
  athleteId: string,
  options?: OptionsStockage,
): Promise<BilanRecuperation[]> {
  return stockageDe(options).lire(async (d) => {
    if (!(await coachSuitAthlete(d, coachId, athleteId))) return [];
    const accord = await accordRecuperationEnCours(d, athleteId);
    if (!accord) return [];
    const bilans = (await d.bilansRecuperation.deAthlete(athleteId)).filter((b) => saisiSousAccord(accord, b.saisiLe));
    return bilans.map((bilan) => ({
      date: bilan.dateBilan,
      fatigue: null,
      sommeilMin: bilan.sommeilMin,
      qualiteSommeil: null,
      note: null,
    }));
  });
}

/** Enregistre le bilan du jour. Un second envoi le même jour remplace le premier. Refusé sans l'accord. */
export async function enregistrerBilanDuJour(
  usagerId: string,
  valeur: Omit<BilanRecuperation, 'date'>,
  options?: OptionsStockage,
): Promise<void> {
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    if (!(await d.usagers.verrouiller(usagerId))) throw ErreurMetier.traduite('account.errors.accountNotFound');
    if (!(await recuperationPermise(d, usagerId))) throw ErreurMetier.traduite('recovery.consentRequired');
    await d.bilansRecuperation.enregistrer({
      athleteId: usagerId,
      dateBilan: dateDuJour(maintenant),
      ...valeur,
      saisiLe: maintenant.toISOString(),
    });
  });
}
