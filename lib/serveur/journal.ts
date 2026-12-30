/**
 * Journal personnel : sorties saisies ou importées, partage consenti. Chaque fonction vérifie que la sortie
 * appartient bien à la personne désignée par l'appelant.
 */

import { jourDebutDuSuivi, lisiblesParCoach, partagesDuSuivi, suiviActifDe, suiviEnCours } from './acces-coach';
import { accordRecuperationEnCours } from './recuperation';
import { randomUUID } from 'node:crypto';
import { chargeSeance } from '@/lib/domain/charge';
import { estConnecteur } from '@/lib/domain/connecteurs';
import { accordEnCours, frequencesGardables, type Frequences } from '@/lib/domain/consentements';
import { dejaAuJournal, estEmpreinteFichier, rapprocherSorties } from '@/lib/domain/doublons';
import { ensembleDe, JOURS_ENSEMBLE, type EnsembleAthlete } from '@/lib/domain/ensemble-coach';
import { toursSansFrequence, type ToursStockes } from '@/lib/domain/tours';
import { passagesConcordants, type PassagesStockes } from '@/lib/domain/passages';
import {
  indicateurs,
  libelleType,
  peutPartager,
  usageIaAutorise,
  type DepartSortie,
  type OrigineSortie,
  type SortieValidee,
  type SportSortie,
  type TerrainSortie,
} from '@/lib/domain/sorties';
import type { DessinSortie } from '@/lib/domain/trace-stockee';
import { ajouterJoursIso, dateDuJour } from '@/lib/domain/validation';
import { comparerBlocs, type ChoixPeriodes, type ComparaisonBlocs } from '@/lib/performance-lab/blocs';
import { noterEvenement } from './audit';
import { actualiserContributions } from './contributions';
import { ErreurConflit, maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type { AccordsNotes, AffectationStockee, SortieStockee } from './modele';
import { exigerAdresseConfirmee } from './securite-compte';
import { noterRevocation, objetSeanceLab } from './revocations/noter';

export type Partage = 'prive' | 'membres';

export interface OptionsCreationSortie extends OptionsStockage {
  /** Refuse une sortie déjà au journal, à coup sûr (dejaAuJournal). */
  refuserDoublon?: boolean;
  /** Heure de départ et fuseau donnés par la source, déjà contrôlés (departGardable). */
  depart?: DepartSortie;
}

/** Chiffres d'un fichier, gardés seulement s'ils étaient dans le fichier. */
export interface DetailsImport {
  cadenceMoyenne: number | null;
  empreinteFichier: string | null;
  tours: ToursStockes | null;
  passages?: PassagesStockes | null;
}

export interface SortieDetail {
  id: string;
  date: string;
  type: string;
  typeLibelle: string;
  sport: SportSortie;
  terrain: TerrainSortie | null;
  debutLe: string | null;
  fuseau: string | null;
  distincte: boolean;
  titre: string;
  distanceM: number;
  dureeS: number;
  deniveleM: number | null;
  notes: string;
  /** Fréquence cardiaque : vue de l'autrice seulement (ce journal n'est jamais montré à quelqu'un d'autre). */
  fcMoyenne: number | null;
  fcMax: number | null;
  cadenceMoyenne: number | null;
  tours: ToursStockes | null;
  passages: PassagesStockes | null;
  ressenti: string;
  rpe: number | null;
  /** Sortie répétée où cet effort a été noté (rapprocherSorties) ; null s'il est noté sur celle-ci, ou s'il manque. */
  effortDe: string | null;
  traceGps: SortieStockee['traceGps'];
  traceMasquee: boolean;
  charge: number | null;
  origine: OrigineSortie;
  partage: Partage;
  partageLe: string | null;
  masquee: boolean;
  allure: string;
  vitesseKmh: number | null;
  nbBravos: number;
  nbCommentaires: number;
}

/** Une sortie lue avec tout son journal : elle dit laquelle elle répète, pour que chaque total la compte une fois. */
export interface SortieJournal extends SortieDetail {
  doublonDe: string | null;
}

function versDetail(s: SortieStockee & { effortDe?: string | null }): SortieDetail {
  const ind = indicateurs(s.distanceM, s.dureeS);
  return {
    id: s.id,
    date: s.date,
    type: s.type,
    typeLibelle: libelleType(s.type),
    sport: s.sport,
    terrain: s.terrain,
    debutLe: s.debutLe,
    fuseau: s.fuseau,
    distincte: s.distincte,
    titre: s.titre,
    distanceM: s.distanceM,
    dureeS: s.dureeS,
    deniveleM: s.deniveleM,
    notes: s.notes,
    fcMoyenne: s.fcMoyenne,
    fcMax: s.fcMax,
    cadenceMoyenne: s.cadenceMoyenne ?? null,
    tours: s.tours ?? null,
    passages: s.passages ?? null,
    ressenti: s.ressenti,
    rpe: s.rpe,
    effortDe: s.effortDe ?? null,
    traceGps: s.traceGps ?? null,
    traceMasquee: s.traceMasquee === true,
    charge: chargeSeance(s.rpe, s.dureeS),
    origine: s.origine,
    partage: s.partage,
    partageLe: s.partageLe,
    masquee: s.masquee,
    allure: ind.allure,
    vitesseKmh: ind.vitesseKmh,
    nbBravos: s.bravos.length,
    // Suspendu par une reprise, un commentaire ne compte pour personne ici : ni la personne, ni son coach, ni l'équipe.
    nbCommentaires: s.commentaires.filter((c) => c.suspenduLe === null).length,
  };
}

/**
 * Ce qu'un coach ou l'équipe peut lire d'une sortie : ni fréquence cardiaque, ni ressenti, ni notes, ni heure de départ
 * (elle dirait quand la personne sort de chez elle, et où elle se trouve).
 */
function pourAutrui<T extends SortieDetail>(vue: T): T {
  return {
    ...vue,
    fcMoyenne: null,
    fcMax: null,
    tours: toursSansFrequence(vue.tours),
    ressenti: '',
    notes: '',
    debutLe: null,
    fuseau: null,
  };
}

/** Le journal d'une personne, du plus récent au plus ancien. Les doublons se cherchent parmi les sorties données. */
export function versJournal(sorties: SortieStockee[]): SortieJournal[] {
  return rapprocherSorties(sorties)
    .sort(parDateDecroissante)
    .map((sortie) => ({ ...versDetail(sortie), doublonDe: sortie.doublonDe }));
}

/**
 * Journal destiné aux calculs IA : une sortie d'origine exclue ne peut jamais
 * installer son identifiant comme doublon d'une sortie autorisée. Les deux
 * ensembles sont dédoublonnés indépendamment ; les lignes exclues sont gardées
 * uniquement pour permettre aux moteurs de compter leurs exclusions, et doivent
 * être filtrées par usageIaAutorise avant toute lecture sportive.
 * Le journal personnel et ses règles de présentation restent inchangés.
 */
export function versJournalPourIa(sorties: SortieStockee[]): SortieJournal[] {
  const autorisees = sorties.filter((s) => usageIaAutorise(s.origine));
  const exclues = sorties.filter((s) => !usageIaAutorise(s.origine));
  return [...versJournal(autorisees), ...versJournal(exclues)];
}

function parDateDecroissante(a: SortieStockee, b: SortieStockee): number {
  return b.date.localeCompare(a.date) || b.creeLe.localeCompare(a.creeLe);
}

/** La sortie de cette personne, verrouillée jusqu'à la fin de la transaction. Introuvable si elle est à une autre. */
async function sortieDeUsager(d: Depots, usagerId: string, sortieId: string): Promise<SortieStockee> {
  const sortie = await d.sorties.parId(sortieId, { verrouiller: true });
  if (!sortie || sortie.auteurId !== usagerId) throw ErreurMetier.traduite('run.save.notFound');
  return sortie;
}

export async function journalDe(usagerId: string, options?: OptionsStockage): Promise<SortieJournal[]> {
  return versJournal(await stockageDe(options).lire((d) => d.sorties.deAuteur(usagerId)));
}

/** Une seule lecture propriétaire : journal historique intact et projection minimale pour le nouveau bilan.
 *  Exclure Strava avant de rechercher les doublons pour ne pas écarter une activité autorisée. */
export async function journalEtActivitesChargeDe(usagerId: string, options?: OptionsStockage) {
  const sorties = await stockageDe(options).lire((d) => d.sorties.deAuteur(usagerId));
  const autorisees = rapprocherSorties(sorties.filter((s) => usageIaAutorise(s.origine)));
  return {
    journal: versJournal(sorties),
    activitesCharge: autorisees.map((s) => ({
      date: s.date,
      sport: s.sport,
      distanceM: s.distanceM,
      dureeS: s.dureeS,
      rpe: s.rpe,
      doublonDe: s.doublonDe,
    })),
  };
}

/** La sortie telle qu'elle est écrite, pour la modifier : un effort repris d'une autre n'y entre pas. */
export async function sortieDeJournal(
  usagerId: string,
  sortieId: string,
  options?: OptionsStockage,
): Promise<SortieDetail | null> {
  const sortie = await stockageDe(options).lire((d) => d.sorties.parId(sortieId));
  return sortie && sortie.auteurId === usagerId ? versDetail(sortie) : null;
}

export interface SortieLue {
  sortie: SortieDetail;
  proprietaire: boolean;
}

/** Les sorties de cette personne que son coach peut lire. Jamais celles de Strava. */
async function lisiblesPourCoach(
  d: Depots,
  suivi: AffectationStockee,
  sorties: readonly SortieStockee[],
): Promise<SortieStockee[]> {
  return lisiblesParCoach(
    d,
    suivi,
    'journal',
    sorties.filter((sortie) => sortie.origine !== 'strava'),
  );
}

/** Une sortie sans effort peut en reprendre un d'une sortie répétée : il faut alors lire tout le journal. */
async function aRapprocher(d: Depots, sortie: SortieStockee): Promise<SortieStockee[]> {
  return sortie.rpe === null ? d.sorties.deAuteur(sortie.auteurId) : [sortie];
}

/** Le détail d'une sortie lue parmi celles-ci ; null si elle n'y est pas. */
function detailParmi(sorties: readonly SortieStockee[], sortieId: string): SortieDetail | null {
  const sortie = rapprocherSorties(sorties).find((s) => s.id === sortieId);
  return sortie ? versDetail(sortie) : null;
}

/**
 * Lecture d'une sortie et de son dessin. L'athlète propriétaire lit la sienne. Le coach d'une
 * affectation active lit les sorties hors origine Strava. Un administrateur lit une sortie partagée,
 * ou une sortie privée seulement si un signalement ouvert la vise. Chaque lecture d'administrateur
 * est inscrite au journal d'audit. Ce qui reste réservé à l'athlète : pourAutrui.
 */
export async function sortiePourLecteur(
  lecteur: { id: string; estAdmin: boolean },
  sortieId: string,
  options?: OptionsStockage,
): Promise<SortieLue | null> {
  const stockage = stockageDe(options);
  const sortie = await stockage.lire((d) => d.sorties.parId(sortieId));
  if (!sortie) return null;
  if (sortie.auteurId === lecteur.id) {
    const sienne = detailParmi(await stockage.lire((d) => aRapprocher(d, sortie)), sortie.id);
    return sienne && { sortie: sienne, proprietaire: true };
  }
  const suivie = await stockage.lire(async (d) => {
    const suivi = await suiviActifDe(d, lecteur.id, sortie.auteurId);
    return suivi && { detail: detailParmi(await lisiblesPourCoach(d, suivi, await aRapprocher(d, sortie)), sortie.id) };
  });
  if (suivie) return suivie.detail && { sortie: pourAutrui(suivie.detail), proprietaire: false };
  if (!lecteur.estAdmin) return null;
  const signalee = await stockage.lire(async (d) =>
    (await d.signalements.sortiesSignalees([sortie.id])).has(sortie.id),
  );
  if (sortie.partage !== 'membres' && !signalee) return null;
  await stockage.transaction((d) =>
    noterEvenement(d, {
      action: 'trace.lire',
      acteurId: lecteur.id,
      acteurRole: 'administrateur',
      cibleType: 'sortie',
      cibleId: sortie.id,
    }),
  );
  // L'équipe lit la séance et son dessin ; l'effort noté reste à la personne et à son coach.
  const lue = { ...pourAutrui(versDetail(sortie)), rpe: null, effortDe: null, charge: null };
  return { sortie: lue, proprietaire: false };
}

/** Journal d'un athlète, lu par son coach assigné, sans ce qui reste réservé à l'athlète (pourAutrui). */
export async function journalPourCoach(
  coachId: string,
  athleteId: string,
  options?: OptionsStockage,
): Promise<SortieJournal[] | null> {
  return stockageDe(options).lire(async (d) => {
    const suivi = await suiviActifDe(d, coachId, athleteId);
    if (!suivi) return null;
    return versJournal(await lisiblesPourCoach(d, suivi, await d.sorties.deAuteur(athleteId))).map(pourAutrui);
  });
}

export interface EnsembleSuivi extends EnsembleAthlete {
  pseudo: string;
  /** Sa course visée, si elle est à venir et que le coach peut la lire. */
  course: { date: string; distanceM: number } | null;
}

/**
 * Tous les athlètes suivis par ce coach, par suivi actif, en une seule lecture. Chaque ligne suit les règles de
 * journalPourCoach et de coursePourCoach, et ne rend qu'un pseudo et des totaux : ni titre, ni note, ni fréquence cardiaque.
 */
export async function ensemblePourCoach(
  coachId: string,
  options?: OptionsStockage,
): Promise<Map<string, EnsembleSuivi>> {
  const aujourdhui = dateDuJour(maintenantDe(options));
  return stockageDe(options).lire(async (d) => {
    const lignes = new Map<string, EnsembleSuivi>();
    if (!(await d.coachs.parUsager(coachId))) return lignes;
    for (const suivi of await d.affectations.deCoach(coachId)) {
      if (suivi.statut !== 'active') continue;
      const { athleteId } = suivi;
      const recentes = await d.sorties.deAuteurDepuis(athleteId, ajouterJoursIso(aujourdhui, -JOURS_ENSEMBLE));
      const toutLeJournal = (await partagesDuSuivi(d, suivi)).includes('journal');
      const course = await d.labCourses.trouver({ usagerId: athleteId });
      const lisible = course ? (await lisiblesParCoach(d, suivi, 'objectif', [course]))[0] : undefined;
      lignes.set(suivi.id, {
        pseudo: (await d.usagers.parId(athleteId))?.pseudo ?? '',
        ...ensembleDe(
          versJournal(await lisiblesPourCoach(d, suivi, recentes)),
          aujourdhui,
          toutLeJournal ? null : jourDebutDuSuivi(suivi),
        ),
        course: lisible && lisible.date >= aujourdhui ? { date: lisible.date, distanceM: lisible.distanceM } : null,
      });
    }
    return lignes;
  });
}

/**
 * Deux périodes d'un athlète, comparées pour le coach de ce suivi, sous les règles de journalPourCoach. La réponse ne porte
 * qu'un pseudo et des sommes : aucune sortie, aucun titre, aucune fréquence cardiaque. Null sans suivi en cours.
 */
export async function periodesPourCoach(
  coachId: string,
  affectationId: string,
  choix: ChoixPeriodes | null,
  options?: OptionsStockage,
): Promise<{ pseudo: string; blocs: ComparaisonBlocs | null } | null> {
  return stockageDe(options).lire(async (d) => {
    const athleteId = (await d.affectations.parId(affectationId))?.athleteId;
    const suivi = athleteId === undefined ? null : await suiviActifDe(d, coachId, athleteId);
    if (!athleteId || suivi?.id !== affectationId) return null;
    const lisibles = versJournal(await lisiblesPourCoach(d, suivi, await d.sorties.deAuteur(athleteId)));
    const depuis = (await partagesDuSuivi(d, suivi)).includes('journal') ? null : jourDebutDuSuivi(suivi);
    return {
      pseudo: (await d.usagers.parId(athleteId))?.pseudo ?? '',
      blocs: choix && comparerBlocs(lisibles, choix, dateDuJour(maintenantDe(options)), depuis),
    };
  });
}

/** Suivi et accord en cours à la création d'une sortie. */
export async function origineDeSortie(
  d: Depots,
  usagerId: string,
): Promise<{ affectationId: string | null; accordsNotes: AccordsNotes }> {
  const accordId = (await accordRecuperationEnCours(d, usagerId))?.id ?? null;
  return {
    affectationId: (await suiviEnCours(d, usagerId))?.id ?? null,
    accordsNotes: { ressenti: accordId, notes: accordId },
  };
}

/** Une sortie privée qui n'a que ce que dit sa saisie : rien de ce qu'un fichier ou un connecteur peut ajouter. */
export function sortieNeuve(
  auteurId: string,
  valeur: SortieValidee,
  origine: OrigineSortie,
  instant: Date,
): SortieStockee {
  const maintenant = instant.toISOString();
  return {
    id: randomUUID(),
    auteurId,
    ...valeur,
    debutLe: null,
    fuseau: null,
    fcMoyenne: null,
    fcMax: null,
    cadenceMoyenne: null,
    empreinteFichier: null,
    tours: null,
    passages: null,
    traceGps: null,
    traceMasquee: false,
    origine,
    sourceExterne: null,
    identifiantExterne: null,
    versionSource: null,
    chiffresCorriges: false,
    distincte: false,
    partage: 'prive',
    partageLe: null,
    bravos: [],
    commentaires: [],
    masquee: false,
    creeLe: maintenant,
    modifieLe: maintenant,
  };
}

/**
 * Crée une sortie privée. La fréquence cardiaque d'un fichier importé n'est gardée qu'avec l'accord « sante » en
 * cours, relu dans la transaction après le verrou du compte : sans accord, elle est ignorée sans message (le
 * formulaire ne l'envoie pas). Le verrou sérialise cette lecture avec le retrait de l'accord. Le dessin du tracé
 * arrive déjà fait, sans coordonnées : les positions ne quittent pas le navigateur (lib/domain/trace-stockee.ts).
 */
export async function creerSortie(
  usagerId: string,
  valeur: SortieValidee,
  origine: OrigineSortie,
  options?: OptionsCreationSortie,
  frequences?: Frequences,
  dessin?: DessinSortie,
  details?: DetailsImport,
): Promise<string> {
  const instant = maintenantDe(options);
  const neuve = sortieNeuve(usagerId, valeur, origine, instant);
  const depart = options?.depart ?? { debutLe: null, fuseau: null };
  await stockageDe(options).transaction(async (d) => {
    if (!(await d.usagers.verrouiller(usagerId, { sansCle: true }))) {
      throw ErreurMetier.traduite('account.errors.accountNotFound');
    }
    const empreinte =
      origine === 'fichier' && details?.empreinteFichier && estEmpreinteFichier(details.empreinteFichier)
        ? details.empreinteFichier
        : null;
    if (options?.refuserDoublon) {
      const existantes = await d.sorties.deAuteur(usagerId);
      if (
        dejaAuJournal(existantes, {
          date: valeur.date,
          distanceM: valeur.distanceM,
          dureeS: valeur.dureeS,
          empreinteFichier: empreinte,
          debutLe: depart.debutLe,
        })
      ) {
        throw ErreurMetier.traduite('run.import.duplicate');
      }
    }
    const accordSante = accordEnCours(await d.consentements.de(usagerId), 'sante');
    let fc: Frequences = { fcMoyenne: null, fcMax: null };
    if (origine === 'fichier' && frequences && (frequences.fcMoyenne !== null || frequences.fcMax !== null)) {
      if (accordSante) {
        fc = frequencesGardables(frequences.fcMoyenne, frequences.fcMax);
      }
    }
    const cadence =
      origine === 'fichier' &&
      details?.cadenceMoyenne !== null &&
      details?.cadenceMoyenne !== undefined &&
      Number.isFinite(details.cadenceMoyenne) &&
      Math.round(details.cadenceMoyenne) >= 20 &&
      Math.round(details.cadenceMoyenne) <= 300
        ? Math.round(details.cadenceMoyenne)
        : null;
    const toursBruts = origine === 'fichier' ? (details?.tours ?? null) : null;
    const tours =
      toursBruts && toursBruts.items.length > 0 ? (accordSante ? toursBruts : toursSansFrequence(toursBruts)) : null;
    const passages =
      origine === 'fichier' ? passagesConcordants(details?.passages ?? null, valeur.distanceM, valeur.dureeS) : null;
    try {
      await d.sorties.inserer({
        ...neuve,
        ...(await origineDeSortie(d, usagerId)),
        ...depart,
        ...fc,
        cadenceMoyenne: cadence,
        empreinteFichier: empreinte,
        tours,
        passages,
        traceGps: dessin?.trace ?? null,
        traceMasquee: dessin !== undefined && dessin.trace === null && dessin.masquee,
      });
    } catch (erreur) {
      if (erreur instanceof ErreurConflit && options?.refuserDoublon) {
        throw ErreurMetier.traduite('run.import.duplicate');
      }
      throw erreur;
    }
    await actualiserContributions(d, usagerId, instant);
  });
  return neuve.id;
}

/** Ce qu'un connecteur mesure ou sait d'une sortie. Le reste (titre, type de séance, notes…) est à la personne. */
const CHIFFRES_SOURCE = ['date', 'sport', 'terrain', 'distanceM', 'dureeS', 'deniveleM'] as const;

export async function modifierSortie(
  usagerId: string,
  sortieId: string,
  valeur: SortieValidee,
  options?: OptionsStockage,
): Promise<void> {
  const instant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    await d.usagers.verrouiller(usagerId, { sansCle: true });
    const sortie = await sortieDeUsager(d, usagerId, sortieId);
    // Une date corrigée à la main l'emporte sur l'heure de départ donnée par le fichier.
    const memeJour = sortie.date === valeur.date;
    const accordId = (await accordRecuperationEnCours(d, usagerId))?.id ?? null;
    // Un texte inchangé garde l'accord sous lequel il a été écrit : corriger la distance ne le rajeunit pas.
    const accordDe = (champ: 'ressenti' | 'notes') =>
      sortie[champ] === valeur[champ] ? (sortie.accordsNotes?.[champ] ?? null) : accordId;
    await d.sorties.modifier(sortie.id, {
      date: valeur.date,
      debutLe: memeJour ? sortie.debutLe : null,
      fuseau: memeJour ? sortie.fuseau : null,
      type: valeur.type,
      sport: valeur.sport,
      terrain: valeur.terrain,
      titre: valeur.titre,
      distanceM: valeur.distanceM,
      dureeS: valeur.dureeS,
      deniveleM: valeur.deniveleM,
      notes: valeur.notes,
      ressenti: valeur.ressenti,
      rpe: valeur.rpe,
      versionSource: sortie.versionSource,
      // Corrigés par la personne, ces chiffres ne changent plus quand le connecteur en envoie d'autres.
      chiffresCorriges:
        sortie.chiffresCorriges ||
        (sortie.sourceExterne !== null && CHIFFRES_SOURCE.some((champ) => sortie[champ] !== valeur[champ])),
      modifieLe: instant.toISOString(),
      accordsNotes: { ressenti: accordDe('ressenti'), notes: accordDe('notes') },
    });
    if (sortie.distanceM !== valeur.distanceM || sortie.dureeS !== valeur.dureeS) {
      await d.sorties.definirPassages(sortie.id, null);
    }
    await actualiserContributions(d, usagerId, instant);
  });
}

/**
 * La personne dit que cette sortie n'en répète pas une autre (deux courses de même longueur le même jour), ou revient
 * sur cette réponse. Les challenges collectifs en tiennent compte aussitôt.
 */
export async function definirSortieDistincte(
  usagerId: string,
  sortieId: string,
  distincte: boolean,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    await d.usagers.verrouiller(usagerId, { sansCle: true });
    const sortie = await sortieDeUsager(d, usagerId, sortieId);
    await d.sorties.definirDistincte(sortie.id, distincte);
    await actualiserContributions(d, usagerId, maintenantDe(options));
  });
}

/** Efface le dessin seulement. La sortie et ses chiffres restent. */
export async function supprimerTrace(usagerId: string, sortieId: string, options?: OptionsStockage): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const sortie = await sortieDeUsager(d, usagerId, sortieId);
    await d.sorties.definirTrace(sortie.id, null);
  });
}

/**
 * Retire une sortie et ses réactions. Les signalements qui la visaient, ou visaient un de ses commentaires, sont marqués
 * comme sans objet : l'équipe ne voit plus le contenu. L'appelant remet ensuite les challenges à jour.
 */
export async function retirerSortie(d: Depots, sortie: SortieStockee): Promise<void> {
  // Une copie plus ancienne la montrerait encore aux membres.
  if (sortie.partage !== 'prive') noterRevocation(d, { type: 'sortie', compteId: sortie.auteurId, objetId: sortie.id });
  // Ni au coach pour qui elle avait été choisie.
  if ((await d.labSelection.liste({ usagerId: sortie.auteurId, sortieId: sortie.id })).length > 0) {
    noterRevocation(d, { type: 'partage', compteId: sortie.auteurId, objetId: objetSeanceLab(sortie.id) });
  }
  await d.sorties.supprimer(sortie.id);
  await d.signalements.marquerCiblesSupprimees({
    sorties: [sortie.id],
    commentaires: sortie.commentaires.map((c) => c.id),
  });
}

/** Supprime une sortie à la demande de la personne. Venue d'un connecteur, elle ne reviendra pas. */
export async function supprimerSortie(usagerId: string, sortieId: string, options?: OptionsStockage): Promise<void> {
  const instant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    await d.usagers.verrouiller(usagerId, { sansCle: true });
    const sortie = await sortieDeUsager(d, usagerId, sortieId);
    await retirerSortie(d, sortie);
    if (estConnecteur(sortie.sourceExterne) && sortie.identifiantExterne !== null) {
      await d.sortiesEcartees.enregistrer({
        usagerId,
        fournisseur: sortie.sourceExterne,
        identifiant: sortie.identifiantExterne,
        par: 'personne',
        ecarteeLe: instant.toISOString(),
      });
    }
    await actualiserContributions(d, usagerId, instant);
  });
}

/**
 * Partage avec les membres : exige la case de consentement, et refuse les sorties qui ne peuvent pas être partagées
 * (origine Strava). Retirer la sortie du fil ne supprime rien : elle reste dans le journal, et ses réactions
 * ne sont plus visibles tant qu'elle n'est pas repartagée.
 */
export async function definirPartage(
  usagerId: string,
  sortieId: string,
  partage: Partage,
  consenti: boolean,
  options?: OptionsStockage,
): Promise<void> {
  const instant = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    const sortie = await sortieDeUsager(d, usagerId, sortieId);
    if (partage === 'prive') {
      if (sortie.partage !== 'prive') noterRevocation(d, { type: 'sortie', compteId: usagerId, objetId: sortie.id });
      await d.sorties.definirPartage(sortie.id, 'prive', null);
      return;
    }
    if (!consenti) {
      throw ErreurMetier.traduite('run.share.consent');
    }
    if (!peutPartager(sortie.origine)) {
      throw ErreurMetier.traduite('run.share.notAllowed');
    }
    await exigerAdresseConfirmee(d, usagerId);
    if (sortie.partage !== 'membres') {
      await d.sorties.definirPartage(sortie.id, 'membres', instant);
    }
  });
}
