/**
 * Performance Lab, côté serveur (docs/performance-lab.md) : mesures, météo des sorties, comparaisons gardées, rapports et
 * profil. Chaque fonction ne lit et n'écrit que ce qui appartient à la personne désignée par l'appelant.
 *
 * - Valeurs, notes et rapports sont chiffrés avant la base (./coffre.ts), chacun lié à sa ligne.
 * - Une mesure demande l'accord « performance-lab » ; la fréquence cardiaque des sorties ne sert aux comparaisons
 *   qu'avec ce même accord.
 * - Les sorties venues de Strava restent au journal : le Lab ne s'en sert pas (docs/conformite.md).
 */
import { randomUUID } from 'node:crypto';
import { blocsParDefaut, comparerBlocs, type ChoixBlocs } from '@/lib/domain/blocs';
import {
  comparerSorties,
  sortiesComparables,
  type ComparaisonSorties,
  type SortieComparee,
} from '@/lib/domain/comparateur';
import type { Vent } from '@/lib/domain/comparateur';
import { accordEnCours } from '@/lib/domain/consentements';
import {
  ecartsAVerifier,
  etatDesMesures,
  type CodeEcart,
  type EtatIndicateur,
  type Mesure,
  type MesureValidee,
} from '@/lib/domain/mesures';
import { allureImpossible, examinerJournal, type ExamenJournal } from '@/lib/domain/qualite-donnees';
import { recordsParDistance, type DistanceRecord } from '@/lib/domain/records';
import {
  composerRapport,
  estimationsDuJournal,
  lireRapport,
  type ContenuRapport,
  type DemandeRapport,
  type EstimationsDuJournal,
} from '@/lib/domain/rapports';
import { peutPartager } from '@/lib/domain/sorties';
import { dateDuJour } from '@/lib/domain/validation';
import { chiffrer, dechiffrer } from './coffre';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import { versJournal, type SortieJournal } from './journal';
import type { ComparaisonStockee, MesureStockee, RapportStocke } from './modele-decrit';

export const MESURES_MAX = 500;
export const COMPARAISONS_MAX = 200;
export const RAPPORTS_MAX = 100;

/** Une sortie du journal telle que le Lab la compare : avec sa météo, et sans fréquence cardiaque sans accord. */
export type SortieDuLab = SortieJournal & SortieComparee;

export async function accordDuLab(d: Depots, usagerId: string): Promise<boolean> {
  return accordEnCours(await d.consentements.de(usagerId), 'performance-lab') !== null;
}

/** Verrouille le compte : deux gestes d'une même personne passent l'un après l'autre. */
export async function verrouillerCompte(d: Depots, usagerId: string): Promise<void> {
  if (!(await d.usagers.verrouiller(usagerId, { sansCle: true }))) {
    throw ErreurMetier.traduite('account.errors.accountNotFound');
  }
}

export const introuvable = () => ErreurMetier.traduite('lab.save.notFound');

// ————————————————————————————————————————————— Mesures

type ContenuMesure = Pick<Mesure, 'valeur' | 'methode' | 'realisePar' | 'note'>;

export function versMesure({ usagerId: _, contenu, ...ligne }: MesureStockee): Mesure {
  return { ...ligne, ...(JSON.parse(dechiffrer(contenu, `mesures:${ligne.id}`)) as ContenuMesure) };
}

/** Ligne à garder pour une mesure, chiffrée. `testId` : le test d'où elle est tirée. */
export function versLigneDeMesure(
  usagerId: string,
  valide: MesureValidee,
  remplaceId: string | null,
  instant: string,
  testId: string | null = null,
): MesureStockee {
  const id = randomUUID();
  const { valeur, methode, realisePar, note, ...reste } = valide;
  return {
    id,
    usagerId,
    ...reste,
    contenu: chiffrer(JSON.stringify({ valeur, methode, realisePar, note }), `mesures:${id}`),
    remplaceId,
    retireeLe: null,
    motifRetrait: null,
    creeLe: instant,
    testId,
  };
}

export async function mesuresLues(d: Depots, usagerId: string): Promise<Mesure[]> {
  return (await d.mesures.liste({ usagerId }, { recentes: true })).map(versMesure);
}

/** Toutes les mesures de la personne, la dernière écrite d'abord, y compris celles qu'elle a corrigées ou retirées. */
export async function mesuresDe(usagerId: string, options?: OptionsStockage): Promise<Mesure[]> {
  return stockageDe(options).lire((d) => mesuresLues(d, usagerId));
}

/** Ajoute une mesure ; renvoie son identifiant. Le même envoi, reçu deux fois, n'en ajoute qu'une. */
export async function ajouterMesure(
  usagerId: string,
  valide: MesureValidee,
  options?: OptionsStockage,
): Promise<string> {
  const instant = maintenantDe(options).toISOString();
  return stockageDe(options).transaction(async (d) => {
    await verrouillerCompte(d, usagerId);
    if (!(await accordDuLab(d, usagerId))) throw ErreurMetier.traduite('lab.save.consent');
    const { indicateur, mesureLe, source } = valide;
    const existante = await d.mesures.trouver({ usagerId, indicateur, mesureLe, source, retireeLe: null });
    if (existante) {
      if (versMesure(existante).valeur === valide.valeur) return existante.id;
      throw ErreurMetier.traduite('lab.save.duplicate');
    }
    if ((await d.mesures.compter({ usagerId })) >= MESURES_MAX) {
      throw ErreurMetier.traduite('lab.save.tooMany', { max: MESURES_MAX });
    }
    const ligne = versLigneDeMesure(usagerId, valide, null, instant);
    await d.mesures.inserer(ligne);
    return ligne.id;
  });
}

async function mesureEnVigueur(d: Depots, usagerId: string, id: string): Promise<MesureStockee> {
  const ligne = await d.mesures.trouver({ id, usagerId, retireeLe: null });
  if (!ligne) throw introuvable();
  // Une mesure tirée d'un test suit ce test : c'est lui qu'on corrige.
  if (ligne.testId !== null) throw ErreurMetier.traduite('lab.save.fromTest');
  return ligne;
}

/**
 * Remplace une mesure : l'ancienne reste dans l'historique, marquée corrigée. Son indicateur ne change pas. Une
 * correction qui ne change rien n'ajoute rien à l'historique.
 */
export async function corrigerMesure(
  usagerId: string,
  id: string,
  valide: MesureValidee,
  options?: OptionsStockage,
): Promise<string> {
  const instant = maintenantDe(options).toISOString();
  return stockageDe(options).transaction(async (d) => {
    await verrouillerCompte(d, usagerId);
    if (!(await accordDuLab(d, usagerId))) throw ErreurMetier.traduite('lab.save.consent');
    const ancienne = await mesureEnVigueur(d, usagerId, id);
    if (ancienne.indicateur !== valide.indicateur) throw introuvable();
    const avant = versMesure(ancienne);
    if (Object.entries(valide).every(([champ, valeur]) => avant[champ as keyof MesureValidee] === valeur)) return id;
    await d.mesures.modifier({ id }, { retireeLe: instant, motifRetrait: 'corrigee' });
    const ligne = versLigneDeMesure(usagerId, valide, id, instant);
    if (!(await d.mesures.insererSiNouveau(ligne))) throw ErreurMetier.traduite('lab.save.duplicate');
    return ligne.id;
  });
}

/** Retire une mesure fausse : elle ne compte plus nulle part, et reste dans l'historique. */
export async function retirerMesure(usagerId: string, id: string, options?: OptionsStockage): Promise<void> {
  const instant = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    await verrouillerCompte(d, usagerId);
    await mesureEnVigueur(d, usagerId, id);
    await d.mesures.modifier({ id }, { retireeLe: instant, motifRetrait: 'erreur' });
  });
}

/** Efface une mesure pour de bon, en vigueur ou non. */
export async function effacerMesure(usagerId: string, id: string, options?: OptionsStockage): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    await verrouillerCompte(d, usagerId);
    const ligne = await d.mesures.trouver({ id, usagerId });
    if (!ligne) throw introuvable();
    if (ligne.testId !== null) throw ErreurMetier.traduite('lab.save.fromTest');
    await d.mesures.supprimer({ id });
  });
}

// ————————————————————————————————————————————— Sorties, météo et comparaisons

export interface ConditionsSortie {
  temperatureC: number | null;
  vent: Vent | null;
}

const SANS_CONDITIONS: ConditionsSortie = { temperatureC: null, vent: null };

/** Météo notée pour une sortie de la personne ; null si la sortie n'est pas à elle. */
export async function conditionsDe(
  usagerId: string,
  sortieId: string,
  options?: OptionsStockage,
): Promise<ConditionsSortie | null> {
  return stockageDe(options).lire(async (d) => {
    const sortie = await d.sorties.parId(sortieId);
    if (sortie?.auteurId !== usagerId) return null;
    const ligne = await d.conditionsSorties.trouver({ sortieId });
    return ligne ? { temperatureC: ligne.temperatureC, vent: ligne.vent } : SANS_CONDITIONS;
  });
}

export async function enregistrerConditions(
  usagerId: string,
  sortieId: string,
  { temperatureC, vent }: ConditionsSortie,
  options?: OptionsStockage,
): Promise<void> {
  const modifieLe = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    const sortie = await d.sorties.parId(sortieId, { verrouiller: true });
    if (sortie?.auteurId !== usagerId) throw ErreurMetier.traduite('run.save.notFound');
    if (temperatureC === null && vent === null) await d.conditionsSorties.supprimer({ sortieId });
    else await d.conditionsSorties.enregistrer({ sortieId, usagerId, temperatureC, vent, modifieLe });
  });
}

/**
 * Journal du Lab : les sorties de la personne, sauf celles venues de Strava, avec leur météo. `pourCoach` : sans aucune
 * fréquence cardiaque, que l'accord « sante » réserve à la personne.
 */
export async function sortiesDuLab(
  d: Depots,
  usagerId: string,
  { pourCoach = false } = {},
): Promise<{ accord: boolean; sorties: SortieDuLab[] }> {
  const accord = await accordDuLab(d, usagerId);
  const meteo = new Map((await d.conditionsSorties.liste({ usagerId })).map((ligne) => [ligne.sortieId, ligne]));
  const journal = versJournal((await d.sorties.deAuteur(usagerId)).filter((sortie) => peutPartager(sortie.origine)));
  const sorties = journal.map((sortie) => {
    const { temperatureC, vent } = meteo.get(sortie.id) ?? SANS_CONDITIONS;
    const frequences = accord && !pourCoach ? {} : { fcMoyenne: null, fcMax: null };
    return { ...sortie, ...frequences, temperatureC, vent };
  });
  return { accord, sorties };
}

/** Deux sorties de la personne, comparées ; null si l'une n'est pas à elle, n'existe plus ou vient de Strava. */
export async function comparaisonDe(
  usagerId: string,
  aId: string,
  bId: string,
  options?: OptionsStockage,
): Promise<ComparaisonSorties<SortieDuLab> | null> {
  const { sorties } = await stockageDe(options).lire((d) => sortiesDuLab(d, usagerId));
  const [a, b] = [aId, bId].map((id) => sorties.find((sortie) => sortie.id === id));
  return a && b ? comparerSorties(a, b) : null;
}

export interface ChoixDeSortie {
  sortie: SortieDuLab;
  /** Sorties qu'on peut mettre à côté d'elle. */
  comparables: ReturnType<typeof sortiesComparables<SortieDuLab>>;
}

/** Sorties à proposer : le journal, et ce qui se compare à la sortie choisie, si elle est à la personne. */
export async function choixPourComparer(
  usagerId: string,
  sortieId: string | null,
  options?: OptionsStockage,
): Promise<{ accord: boolean; sorties: SortieDuLab[]; choisie: ChoixDeSortie | null }> {
  const { accord, sorties } = await stockageDe(options).lire((d) => sortiesDuLab(d, usagerId));
  const sortie = sorties.find(({ id }) => id === sortieId);
  return { accord, sorties, choisie: sortie ? { sortie, comparables: sortiesComparables(sortie, sorties) } : null };
}

export interface ComparaisonGardee {
  id: string;
  note: string;
  creeLe: string;
  comparaison: ComparaisonSorties<SortieDuLab>;
}

const contexteNote = (id: string) => `comparaisons:${id}`;

/** Garde une paire de sorties avec une note ; la même paire, dans un ordre ou l'autre, ne se garde qu'une fois. */
export async function garderComparaison(
  usagerId: string,
  aId: string,
  bId: string,
  note: string,
  options?: OptionsStockage,
): Promise<string> {
  const creeLe = maintenantDe(options).toISOString();
  if (aId === bId) throw ErreurMetier.traduite('lab.save.sameRun');
  return stockageDe(options).transaction(async (d) => {
    await verrouillerCompte(d, usagerId);
    const [sortieAId, sortieBId] = aId < bId ? [aId, bId] : [bId, aId];
    for (const id of [sortieAId, sortieBId]) {
      const sortie = await d.sorties.parId(id);
      if (sortie?.auteurId !== usagerId || !peutPartager(sortie.origine)) {
        throw ErreurMetier.traduite('lab.save.runNotFound');
      }
    }
    const existante = await d.comparaisons.trouver({ sortieAId, sortieBId });
    if (existante) {
      await d.comparaisons.modifier({ id: existante.id }, { note: chiffrer(note, contexteNote(existante.id)) });
      return existante.id;
    }
    if ((await d.comparaisons.compter({ usagerId })) >= COMPARAISONS_MAX) {
      throw ErreurMetier.traduite('lab.save.tooMany', { max: COMPARAISONS_MAX });
    }
    const id = randomUUID();
    await d.comparaisons.inserer({
      id,
      usagerId,
      sortieAId,
      sortieBId,
      note: chiffrer(note, contexteNote(id)),
      creeLe,
    });
    return id;
  });
}

function versGardee(ligne: ComparaisonStockee, sorties: readonly SortieDuLab[]): ComparaisonGardee[] {
  const [a, b] = [ligne.sortieAId, ligne.sortieBId].map((id) => sorties.find((sortie) => sortie.id === id));
  if (!a || !b) return [];
  const note = dechiffrer(ligne.note, contexteNote(ligne.id));
  return [{ id: ligne.id, note, creeLe: ligne.creeLe, comparaison: comparerSorties(a, b) }];
}

export async function comparaisonsLues(
  d: Depots,
  usagerId: string,
  sorties: readonly SortieDuLab[],
): Promise<ComparaisonGardee[]> {
  const lignes = await d.comparaisons.liste({ usagerId }, { recentes: true });
  return lignes.flatMap((ligne) => versGardee(ligne, sorties));
}

/** Comparaisons gardées, la dernière d'abord. Les écarts suivent les sorties : en corriger une les change. */
export async function comparaisonsDe(usagerId: string, options?: OptionsStockage): Promise<ComparaisonGardee[]> {
  return stockageDe(options).lire(async (d) =>
    comparaisonsLues(d, usagerId, (await sortiesDuLab(d, usagerId)).sorties),
  );
}

export async function retirerComparaison(usagerId: string, id: string, options?: OptionsStockage): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    if ((await d.comparaisons.supprimer({ id, usagerId })) === 0) throw introuvable();
  });
}

/** Deux périodes du journal de la personne, côte à côte. */
export async function periodesDe(
  usagerId: string,
  choix: ChoixBlocs,
  options?: OptionsStockage,
): Promise<ReturnType<typeof comparerBlocs>> {
  const { sorties } = await stockageDe(options).lire((d) => sortiesDuLab(d, usagerId));
  return comparerBlocs(sorties, choix, dateDuJour(maintenantDe(options)));
}

// ————————————————————————————————————————————— Rapports

export interface RapportLu {
  id: string;
  debut: string;
  fin: string;
  creeLe: string;
  contenu: ContenuRapport;
}

const contexteRapport = (id: string) => `rapports:${id}`;

function versRapport({ id, debut, fin, creeLe, contenu }: RapportStocke): RapportLu {
  return { id, debut, fin, creeLe, contenu: lireRapport(dechiffrer(contenu, contexteRapport(id))) };
}

/** Compose un rapport d'après le journal et les mesures d'aujourd'hui, puis le fige. */
export async function creerRapport(
  usagerId: string,
  demande: DemandeRapport,
  options?: OptionsStockage,
): Promise<string> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).transaction(async (d) => {
    await verrouillerCompte(d, usagerId);
    if ((await d.rapports.compter({ usagerId })) >= RAPPORTS_MAX) {
      throw ErreurMetier.traduite('lab.save.tooMany', { max: RAPPORTS_MAX });
    }
    const { accord, sorties } = await sortiesDuLab(d, usagerId);
    const mesures = accord ? await mesuresLues(d, usagerId) : [];
    const contenu = composerRapport(demande, sorties, mesures, dateDuJour(maintenant));
    const id = randomUUID();
    await d.rapports.inserer({
      id,
      usagerId,
      debut: contenu.blocs.apres.debut,
      fin: contenu.blocs.apres.fin,
      sante: contenu.mesures.length > 0,
      contenu: chiffrer(JSON.stringify(contenu), contexteRapport(id)),
      creeLe: maintenant.toISOString(),
    });
    return id;
  });
}

export async function rapportsLus(d: Depots, usagerId: string): Promise<RapportLu[]> {
  return (await d.rapports.liste({ usagerId }, { recentes: true })).map(versRapport);
}

export async function rapportsDe(usagerId: string, options?: OptionsStockage): Promise<RapportLu[]> {
  return stockageDe(options).lire((d) => rapportsLus(d, usagerId));
}

export async function rapportDe(usagerId: string, id: string, options?: OptionsStockage): Promise<RapportLu | null> {
  return stockageDe(options).lire(async (d) => {
    const ligne = await d.rapports.trouver({ id, usagerId });
    return ligne ? versRapport(ligne) : null;
  });
}

export async function supprimerRapport(usagerId: string, id: string, options?: OptionsStockage): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    if ((await d.rapports.supprimer({ id, usagerId })) === 0) throw introuvable();
  });
}

// ————————————————————————————————————————————— Profil

export interface ProfilPerformance {
  accord: boolean;
  /** Les quatre dernières semaines finies, et les quatre d'avant. */
  blocs: ReturnType<typeof comparerBlocs>;
  temps: { id: DistanceRecord; sortie: SortieDuLab | null }[];
  estimation: EstimationsDuJournal | null;
  etats: EtatIndicateur[];
  ecarts: { code: CodeEcart; ids: string[] }[];
  examen: ExamenJournal;
  sorties: number;
}

/** Vue calculée à la lecture : une sortie ou une mesure corrigée la change aussitôt. */
export async function profilPerformance(usagerId: string, options?: OptionsStockage): Promise<ProfilPerformance> {
  const aujourdhui = dateDuJour(maintenantDe(options));
  const { accord, sorties, mesures } = await stockageDe(options).lire(async (d) => {
    const lues = await sortiesDuLab(d, usagerId);
    return { ...lues, mesures: lues.accord ? await mesuresLues(d, usagerId) : [] };
  });
  return { accord, ...composerProfil(sorties, mesures, aujourdhui) };
}

/** Le même profil, à partir de ce que le lecteur a le droit de voir. */
export function composerProfil(
  sorties: readonly SortieDuLab[],
  mesures: readonly Mesure[],
  aujourdhui: string,
): Omit<ProfilPerformance, 'accord'> {
  const etats = etatDesMesures(mesures);
  const fcMax = etats.find(({ indicateur }) => indicateur === 'fc-max');
  const plausibles = sorties.filter(({ distanceM, dureeS }) => !allureImpossible(distanceM, dureeS));
  return {
    blocs: comparerBlocs(sorties, blocsParDefaut(aujourdhui), aujourdhui),
    temps: recordsParDistance(plausibles).map(({ id, sortie }) => ({ id, sortie })),
    estimation: estimationsDuJournal(sorties, aujourdhui),
    etats,
    ecarts: ecartsAVerifier(mesures),
    examen: examinerJournal(sorties, (fcMax?.mesuree ?? fcMax?.declaree)?.valeur ?? null, aujourdhui),
    sorties: sorties.length,
  };
}

// ————————————————————————————————————————————— Export

/** Tout ce que le Lab garde d'une personne, déchiffré pour elle. */
export async function labPourExport(d: Depots, usagerId: string): Promise<Record<string, unknown>> {
  const dates = new Map((await d.sorties.deAuteur(usagerId)).map((sortie) => [sortie.id, sortie.date]));
  return {
    mesures: (await d.mesures.liste({ usagerId }))
      .map(versMesure)
      .map(({ id: _, remplaceId: __, ...mesure }) => mesure),
    conditionsDesSorties: (await d.conditionsSorties.liste({ usagerId })).map((ligne) => ({
      date: dates.get(ligne.sortieId) ?? null,
      temperatureC: ligne.temperatureC,
      vent: ligne.vent,
    })),
    comparaisons: (await d.comparaisons.liste({ usagerId })).map((ligne) => ({
      dates: [ligne.sortieAId, ligne.sortieBId].map((id) => dates.get(id) ?? '').sort(),
      note: dechiffrer(ligne.note, contexteNote(ligne.id)),
      creeLe: ligne.creeLe,
    })),
    rapports: (await d.rapports.liste({ usagerId })).map(versRapport).map(({ id: _, ...rapport }) => rapport),
  };
}
