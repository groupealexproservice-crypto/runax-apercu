/**
 * Rapports du laboratoire : figés le jour où la personne les crée, puis montrés à son coach un par un, si elle le veut.
 *
 * Le coach lit dans une seule transaction : son rôle, le suivi en cours, l'absence de blocage, le partage ouvert pour ce
 * suivi, puis le contenu. Un retrait est donc avant ou après sa lecture, jamais au milieu. Il ne reçoit ni la note, ni la
 * fréquence cardiaque, ni une sortie venue de Strava : la note a sa colonne, le reste n'entre pas dans un rapport.
 */
import { randomUUID } from 'node:crypto';
import { peutPartager } from '@/lib/domain/sorties';
import { dateDuJour } from '@/lib/domain/validation';
import { composerRapport, lireRapport, type ContenuRapport, type DemandeRapport } from '@/lib/performance-lab/rapports';
import { RAPPORTS_MAX } from '@/lib/performance-lab/rapports-bornes';
import { fermerPartagesRapports, suiviActifDe, suiviEnCours } from './acces-coach';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import { versJournal } from './journal';
import type { AffectationStockee } from './modele';
import type { LabRapportStocke } from './modele-decrit';

export interface ResumeRapport {
  id: string;
  titre: string;
  debut: string;
  fin: string;
  creeLe: string;
}

export interface MonRapport extends ResumeRapport {
  /** Depuis quand le coach actuel peut le lire ; null s'il ne le peut pas. */
  partageLe: string | null;
}

export interface MonRapportComplet extends MonRapport {
  note: string;
  /** Null si le contenu gardé ne se lit plus : la page le dit, elle n'invente rien. */
  contenu: ContenuRapport | null;
}

export interface RapportPourCoach extends ResumeRapport {
  affectationId: string;
  athletePseudo: string;
  contenu: ContenuRapport | null;
}

const resume = ({ id, titre, debut, fin, creeLe }: LabRapportStocke): ResumeRapport => ({
  id,
  titre,
  debut,
  fin,
  creeLe,
});

const parDateDecroissante = (a: LabRapportStocke, b: LabRapportStocke) =>
  b.creeLe.localeCompare(a.creeLe) || a.id.localeCompare(b.id);

async function separes(d: Depots, a: string, b: string): Promise<boolean> {
  return (await d.blocages.existe(a, b)) || (await d.blocages.existe(b, a));
}

/** Compose le rapport avec le journal tel qu'il est maintenant, puis le garde. Rend son identifiant. */
export async function creerRapport(
  usagerId: string,
  demande: DemandeRapport,
  options?: OptionsStockage,
): Promise<string> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).transaction(async (d) => {
    // La limite se compte sous le verrou du compte : deux demandes en même temps ne la dépassent pas.
    if (!(await d.usagers.verrouiller(usagerId))) throw ErreurMetier.traduite('account.errors.accountNotFound');
    if ((await d.labRapports.compter({ usagerId })) >= RAPPORTS_MAX) {
      throw ErreurMetier.traduite('lab.reportLimit', { max: RAPPORTS_MAX });
    }
    // Strava sort avant la recherche des doublons : une sortie autorisée n'est jamais écartée au profit de la sienne.
    const sorties = versJournal((await d.sorties.deAuteur(usagerId)).filter(({ origine }) => peutPartager(origine)));
    const tests = await d.labTests.liste({ usagerId });
    const contenu = composerRapport(demande, sorties, tests, dateDuJour(maintenant));
    const id = randomUUID();
    await d.labRapports.inserer({
      id,
      usagerId,
      titre: demande.titre,
      note: demande.note,
      debut: contenu.blocs.apres.debut,
      fin: contenu.blocs.apres.fin,
      contenu,
      creeLe: maintenant.toISOString(),
    });
    return id;
  });
}

export async function rapportsDe(usagerId: string, options?: OptionsStockage): Promise<MonRapport[]> {
  return stockageDe(options).lire(async (d) => {
    const suivi = await suiviEnCours(d, usagerId);
    const ouverts = suivi ? await d.labRapportsPartages.liste({ affectationId: suivi.id, retireLe: null }) : [];
    return (await d.labRapports.liste({ usagerId })).sort(parDateDecroissante).map((rapport) => ({
      ...resume(rapport),
      partageLe: ouverts.find(({ rapportId }) => rapportId === rapport.id)?.accordeLe ?? null,
    }));
  });
}

/** Un rapport, pour la personne à qui il est. */
export async function rapportDe(
  usagerId: string,
  rapportId: string,
  options?: OptionsStockage,
): Promise<MonRapportComplet | null> {
  return stockageDe(options).lire(async (d) => {
    const rapport = await d.labRapports.trouver({ id: rapportId, usagerId });
    if (!rapport) return null;
    const suivi = await suiviEnCours(d, usagerId);
    const partage = suivi
      ? await d.labRapportsPartages.trouver({ rapportId, affectationId: suivi.id, retireLe: null })
      : null;
    return {
      ...resume(rapport),
      note: rapport.note,
      contenu: lireRapport(rapport.contenu),
      partageLe: partage?.accordeLe ?? null,
    };
  });
}

/** Le rapport de cette personne, verrouillé. Introuvable s'il est à une autre. */
async function rapportVerrouille(d: Depots, usagerId: string, rapportId: string): Promise<void> {
  const rapport = await d.labRapports.trouver({ id: rapportId, usagerId }, { verrouiller: true });
  if (!rapport) throw ErreurMetier.traduite('lab.reportNotFound');
}

/** Efface le rapport et ses partages. Le coach qui le lisait ne le trouve plus. */
export async function supprimerRapport(usagerId: string, rapportId: string, options?: OptionsStockage): Promise<void> {
  const instant = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    await rapportVerrouille(d, usagerId, rapportId);
    await fermerPartagesRapports(d, { rapportId }, instant);
    await d.labRapports.supprimer({ id: rapportId });
  });
}

/**
 * Montre un rapport au coach de ce suivi, et de lui seul. L'identifiant du suivi vient de la page : si le coach a changé
 * entre-temps, rien n'est partagé.
 */
export async function partagerRapport(
  usagerId: string,
  rapportId: string,
  affectationId: string,
  options?: OptionsStockage,
): Promise<void> {
  const accordeLe = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    // Même verrou que la fin du suivi et que le blocage : un partage ne s'écrit pas après eux.
    const suivi = await d.affectations.parId(affectationId, { verrouiller: true });
    if (!suivi || suivi.athleteId !== usagerId || suivi.statut !== 'active') {
      throw ErreurMetier.traduite('coaching.followUpNotFound');
    }
    if (await separes(d, usagerId, suivi.coachId)) throw ErreurMetier.traduite('lab.reportShareBlocked');
    await rapportVerrouille(d, usagerId, rapportId);
    if (await d.labRapportsPartages.trouver({ rapportId, affectationId, retireLe: null })) return;
    await fermerPartagesRapports(d, { rapportId }, accordeLe);
    await d.labRapportsPartages.inserer({
      id: randomUUID(),
      usagerId,
      rapportId,
      affectationId,
      accordeLe,
      retireLe: null,
    });
  });
}

/** Reprend un rapport au coach, aussitôt. Sans effet s'il n'est pas partagé. */
export async function retirerPartageRapport(
  usagerId: string,
  rapportId: string,
  options?: OptionsStockage,
): Promise<void> {
  const instant = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    await rapportVerrouille(d, usagerId, rapportId);
    await fermerPartagesRapports(d, { rapportId }, instant);
  });
}

/** Suivi en cours où ce coach peut lire des rapports ; null aussi quand l'un des deux a bloqué l'autre. */
async function suiviLisible(d: Depots, coachId: string, athleteId: string): Promise<AffectationStockee | null> {
  const suivi = await suiviActifDe(d, coachId, athleteId);
  return suivi && !(await separes(d, coachId, athleteId)) ? suivi : null;
}

/** Rapports que la personne de ce suivi montre à son coach, du plus récent au plus ancien. */
export async function rapportsPourCoach(
  coachId: string,
  affectationId: string,
  options?: OptionsStockage,
): Promise<ResumeRapport[]> {
  return stockageDe(options).lire(async (d) => {
    const athleteId = (await d.affectations.parId(affectationId))?.athleteId;
    const suivi = athleteId === undefined ? null : await suiviLisible(d, coachId, athleteId);
    if (!athleteId || suivi?.id !== affectationId) return [];
    const partages = await d.labRapportsPartages.liste({ affectationId, retireLe: null });
    if (partages.length === 0) return [];
    const rapports = await d.labRapports.liste({ usagerId: athleteId, id: partages.map((p) => p.rapportId) });
    return rapports.sort(parDateDecroissante).map(resume);
  });
}

/** Un rapport partagé, pour le coach du suivi en cours. Null dans tous les autres cas, sans dire lequel. */
export async function rapportPourCoach(
  coachId: string,
  rapportId: string,
  options?: OptionsStockage,
): Promise<RapportPourCoach | null> {
  return stockageDe(options).lire(async (d) => {
    const rapport = await d.labRapports.trouver({ id: rapportId });
    const suivi = rapport ? await suiviLisible(d, coachId, rapport.usagerId) : null;
    if (!rapport || !suivi) return null;
    if (!(await d.labRapportsPartages.trouver({ rapportId, affectationId: suivi.id, retireLe: null }))) return null;
    const athlete = await d.usagers.parId(rapport.usagerId);
    if (!athlete) return null;
    return {
      ...resume(rapport),
      affectationId: suivi.id,
      athletePseudo: athlete.pseudo,
      contenu: lireRapport(rapport.contenu),
    };
  });
}
