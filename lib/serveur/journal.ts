/**
 * Journal personnel : sorties saisies ou importées, partage consenti. Chaque fonction vérifie que la sortie
 * appartient bien à la personne désignée par l'appelant.
 */

import { randomUUID } from 'node:crypto';
import { accordEnCours, frequencesGardables, type Frequences } from '@/lib/domain/consentements';
import { chargeSeance } from '@/lib/domain/charge';
import { estDoublon, estEmpreinteFichier } from '@/lib/domain/doublons';
import { toursSansFrequence, type ToursStockes } from '@/lib/domain/tours';
import { passagesConcordants, type PassagesStockes } from '@/lib/domain/passages';
import { indicateurs, libelleType, peutPartager, type OrigineSortie, type SortieValidee } from '@/lib/domain/sorties';
import { noterEvenement } from './audit';
import { ErreurConflit, maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import { tracePourStockage } from './trace-gps';
import type { SortieStockee } from './modele';
import { exigerAdresseConfirmee } from './securite-compte';

export type Partage = 'prive' | 'membres';

export interface OptionsCreationSortie extends OptionsStockage {
  refuserDoublon?: boolean;
  /** Suivi en direct : les points passent par le même rognage que l'import, sans devenir un fichier. */
  traceDirecte?: boolean;
}

/** Chiffres d'un fichier, gardés seulement s'ils étaient dans le fichier. */
export interface DetailsImport {
  cadenceMoyenne: number | null;
  empreinteFichier: string | null;
  tours: ToursStockes | null;
  passages?: PassagesStockes | null;
}

export interface SortieJournal {
  id: string;
  date: string;
  type: string;
  typeLibelle: string;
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

function versJournal(s: SortieStockee): SortieJournal {
  const ind = indicateurs(s.distanceM, s.dureeS);
  return {
    id: s.id,
    date: s.date,
    type: s.type,
    typeLibelle: libelleType(s.type),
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
    nbCommentaires: s.commentaires.length,
  };
}

function parDateDecroissante(a: SortieStockee, b: SortieStockee): number {
  return b.date.localeCompare(a.date) || b.creeLe.localeCompare(a.creeLe);
}

/** La sortie de cette personne, verrouillée jusqu'à la fin de la transaction. Introuvable si elle est à une autre. */
async function sortieDeUsager(d: Depots, usagerId: string, sortieId: string): Promise<SortieStockee> {
  const sortie = await d.sorties.parId(sortieId, { verrouiller: true });
  if (!sortie || sortie.auteurId !== usagerId) throw new ErreurMetier('Cette sortie est introuvable.');
  return sortie;
}

export async function journalDe(usagerId: string, options?: OptionsStockage): Promise<SortieJournal[]> {
  const sorties = await stockageDe(options).lire((d) => d.sorties.deAuteur(usagerId));
  return sorties.sort(parDateDecroissante).map(versJournal);
}

export async function sortieDeJournal(
  usagerId: string,
  sortieId: string,
  options?: OptionsStockage,
): Promise<SortieJournal | null> {
  const sortie = await stockageDe(options).lire((d) => d.sorties.parId(sortieId));
  return sortie && sortie.auteurId === usagerId ? versJournal(sortie) : null;
}

export interface SortieLue {
  sortie: SortieJournal;
  proprietaire: boolean;
}

/**
 * Lecture d'une sortie et de son dessin. L'athlète propriétaire lit la sienne. Le coach d'une
 * affectation active lit les sorties hors origine Strava. Un administrateur lit une sortie partagée,
 * ou une sortie privée seulement si un signalement ouvert la vise. Chaque lecture d'administrateur
 * est inscrite au journal d'audit. La fréquence cardiaque reste réservée à l'athlète.
 */
export async function sortiePourLecteur(
  lecteur: { id: string; estAdmin: boolean },
  sortieId: string,
  options?: OptionsStockage,
): Promise<SortieLue | null> {
  const stockage = stockageDe(options);
  const sortie = await stockage.lire((d) => d.sorties.parId(sortieId));
  if (!sortie) return null;
  if (sortie.auteurId === lecteur.id) return { sortie: versJournal(sortie), proprietaire: true };
  const affecte = await stockage.lire(async (d) =>
    (await d.affectations.deAthlete(sortie.auteurId)).some(
      (affectation) => affectation.coachId === lecteur.id && affectation.statut === 'active',
    ),
  );
  if (affecte) {
    if (sortie.origine === 'strava') return null;
    const vue = versJournal(sortie);
    return {
      sortie: { ...vue, fcMoyenne: null, fcMax: null, tours: toursSansFrequence(vue.tours), ressenti: '', notes: '' },
      proprietaire: false,
    };
  }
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
  const vue = versJournal(sortie);
  return {
    sortie: { ...vue, fcMoyenne: null, fcMax: null, tours: toursSansFrequence(vue.tours), ressenti: '', notes: '' },
    proprietaire: false,
  };
}

/** Journal d'un athlète, lu par son coach assigné. Sans fréquence cardiaque. */
export async function journalPourCoach(
  coachId: string,
  athleteId: string,
  options?: OptionsStockage,
): Promise<SortieJournal[] | null> {
  const stockage = stockageDe(options);
  const affecte = await stockage.lire(async (d) =>
    (await d.affectations.deAthlete(athleteId)).some(
      (affectation) => affectation.coachId === coachId && affectation.statut === 'active',
    ),
  );
  if (!affecte) return null;
  const sorties = (await stockage.lire((d) => d.sorties.deAuteur(athleteId))).filter(
    (sortie) => sortie.origine !== 'strava',
  );
  return sorties.sort(parDateDecroissante).map((sortie) => {
    const vue = versJournal(sortie);
    return { ...vue, fcMoyenne: null, fcMax: null, tours: toursSansFrequence(vue.tours), ressenti: '', notes: '' };
  });
}

/**
 * Crée une sortie privée. La fréquence cardiaque d'un fichier importé n'est gardée qu'avec l'accord « sante » en
 * cours, relu dans la transaction après le verrou du compte : sans accord, elle est ignorée sans message (le
 * formulaire ne l'envoie pas). Le verrou sérialise cette lecture avec le retrait de l'accord.
 */
export async function creerSortie(
  usagerId: string,
  valeur: SortieValidee,
  origine: OrigineSortie,
  options?: OptionsCreationSortie,
  frequences?: Frequences,
  pointsBruts?: readonly { lat: number; lon: number }[],
  details?: DetailsImport,
): Promise<string> {
  const id = randomUUID();
  const maintenant = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    if (!(await d.usagers.verrouiller(usagerId))) throw new ErreurMetier('Compte introuvable.');
    const empreinte =
      origine === 'fichier' && details?.empreinteFichier && estEmpreinteFichier(details.empreinteFichier)
        ? details.empreinteFichier
        : null;
    if (options?.refuserDoublon) {
      const existantes = await d.sorties.deAuteur(usagerId);
      if (
        estDoublon(existantes, {
          date: valeur.date,
          distanceM: valeur.distanceM,
          dureeS: valeur.dureeS,
          empreinteFichier: empreinte,
        })
      ) {
        throw new ErreurMetier('Cette sortie est déjà dans le journal.');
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
    const traceAutorisee = origine === 'fichier' || options?.traceDirecte === true;
    const traceGps = traceAutorisee && pointsBruts ? tracePourStockage(pointsBruts) : null;
    try {
      await d.sorties.inserer({
        id,
        auteurId: usagerId,
        date: valeur.date,
        type: valeur.type,
        titre: valeur.titre,
        distanceM: valeur.distanceM,
        dureeS: valeur.dureeS,
        deniveleM: valeur.deniveleM,
        notes: valeur.notes,
        ressenti: valeur.ressenti,
        rpe: valeur.rpe,
        ...fc,
        cadenceMoyenne: cadence,
        empreinteFichier: empreinte,
        tours,
        passages,
        traceGps,
        traceMasquee: traceAutorisee && Boolean(pointsBruts && pointsBruts.length >= 2) && traceGps === null,
        origine,
        partage: 'prive',
        partageLe: null,
        bravos: [],
        commentaires: [],
        masquee: false,
        creeLe: maintenant,
        modifieLe: maintenant,
      });
    } catch (erreur) {
      if (erreur instanceof ErreurConflit && options?.refuserDoublon) {
        throw new ErreurMetier('Cette sortie est déjà dans le journal.');
      }
      throw erreur;
    }
  });
  return id;
}

export async function modifierSortie(
  usagerId: string,
  sortieId: string,
  valeur: SortieValidee,
  options?: OptionsStockage,
): Promise<void> {
  const modifieLe = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    const sortie = await sortieDeUsager(d, usagerId, sortieId);
    await d.sorties.modifier(sortie.id, {
      date: valeur.date,
      type: valeur.type,
      titre: valeur.titre,
      distanceM: valeur.distanceM,
      dureeS: valeur.dureeS,
      deniveleM: valeur.deniveleM,
      notes: valeur.notes,
      ressenti: valeur.ressenti,
      rpe: valeur.rpe,
      modifieLe,
    });
    if (sortie.distanceM !== valeur.distanceM || sortie.dureeS !== valeur.dureeS) {
      await d.sorties.definirPassages(sortie.id, null);
    }
  });
}

/**
 * Supprime la sortie et ses réactions. Les signalements qui la visaient, ou visaient un de ses commentaires,
 * sont marqués comme sans objet : l'équipe ne voit plus le contenu.
 */
/** Efface le dessin seulement. La sortie et ses chiffres restent. */
export async function supprimerTrace(usagerId: string, sortieId: string, options?: OptionsStockage): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const sortie = await sortieDeUsager(d, usagerId, sortieId);
    await d.sorties.definirTrace(sortie.id, null);
  });
}

export async function supprimerSortie(usagerId: string, sortieId: string, options?: OptionsStockage): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const sortie = await sortieDeUsager(d, usagerId, sortieId);
    await d.sorties.supprimer(sortie.id);
    await d.signalements.marquerCiblesSupprimees({
      sorties: [sortie.id],
      commentaires: sortie.commentaires.map((c) => c.id),
    });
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
      await d.sorties.definirPartage(sortie.id, 'prive', null);
      return;
    }
    if (!consenti) {
      throw new ErreurMetier('Cochez la case pour confirmer le partage de cette sortie avec les membres.');
    }
    if (!peutPartager(sortie.origine)) {
      throw new ErreurMetier('Cette sortie ne peut pas être partagée avec les membres.');
    }
    await exigerAdresseConfirmee(d, usagerId);
    if (sortie.partage !== 'membres') {
      await d.sorties.definirPartage(sortie.id, 'membres', instant);
    }
  });
}
