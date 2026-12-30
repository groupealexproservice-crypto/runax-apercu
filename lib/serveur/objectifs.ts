/**
 * Objectifs d'une personne : elle seule les lit et les change. Aucune lecture de coach, d'équipe ou de communauté ne passe
 * par ici.
 *
 * Le laboratoire de performance garde une seule course visée (lab_courses), que son propre formulaire écrit aussi, et
 * qu'un coach lit sous les accords du suivi. Les deux restent d'accord :
 * - à la lecture, une course visée que la liste n'a pas s'y montre déjà, sans rien écrire ;
 * - à chaque écriture, elle y entre pour de bon, puis la prochaine course A redevient la course visée.
 *
 * Verrous : le compte, la course visée, puis la sortie reliée. Les objectifs eux-mêmes ne s'écrivent que sous celui du
 * compte, champ par champ : une sortie supprimée au même moment retire son lien sans que l'écriture le remette.
 */
import { createHash, randomUUID } from 'node:crypto';
import { uneFois } from '@/lib/domain/comptage';
import {
  courseDuLaboratoire,
  memeCourse,
  nomObjectif,
  OBJECTIFS_MAX,
  peutEtreLeResultat,
  peutSeConclure,
  rangerObjectifs,
  repriseDuLaboratoire,
  type ChampsObjectif,
  type EtatObjectif,
  type Objectif,
} from '@/lib/domain/objectifs';
import type { Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesObjectifs, type RefusObjectif } from '@/lib/i18n/textes/objectifs';
import { passagesObjectif } from '@/lib/performance-lab/race';
import { lisiblesParCoach, suiviEnCours } from './acces-coach';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import { versJournal, type SortieJournal } from './journal';
import type { SortieStockee } from './modele';
import type { LabCourseStockee, ObjectifCourseStocke } from './modele-decrit';

/** Fuseau d'une course visée saisie dans le laboratoire, qui n'en demande pas : celui du site. */
const FUSEAU_DU_SITE = 'America/Montreal';

type Valeurs = Record<string, string | number>;

/** Refus attendu, lu dans la langue de la page (lib/i18n/textes/objectifs.ts). */
export class ErreurObjectif extends ErreurMetier {
  readonly refus: RefusObjectif;
  readonly #valeurs: (langue: Locale) => Valeurs;

  constructor(refus: RefusObjectif, valeurs: (langue: Locale) => Valeurs = () => ({})) {
    super(remplir(textesObjectifs.fr.refus[refus], valeurs('fr')));
    this.refus = refus;
    this.#valeurs = valeurs;
  }

  override dans(langue: Locale): string {
    return remplir(textesObjectifs[langue].refus[this.refus], this.#valeurs(langue));
  }
}

export interface ObjectifVu extends Objectif {
  /** Empreinte de ce qui est montré : un changement fait ailleurs la change, et l'envoi suivant est refusé. */
  version: string;
}

export interface ObjectifsDe {
  /** Dans l'ordre d'ajout. */
  objectifs: ObjectifVu[];
  /** Sorties du journal reliées à un objectif, par identifiant. */
  sorties: Record<string, SortieJournal>;
  /** Objectif qui est la course visée du laboratoire. */
  laboratoireId: string | null;
  /** Suivi en cours : le coach voit-il la course visée ? Null sans suivi. */
  coach: { voitLaCourse: boolean } | null;
}

function versionDe(o: Objectif): string {
  const contenu = [
    ...[o.nature, o.titre, o.date, o.fuseau, o.distanceM, o.priorite, o.objectifS, o.terrain, o.note],
    ...[o.etat, o.resultatS, o.sortieId],
  ];
  return createHash('sha256').update(JSON.stringify(contenu)).digest('hex').slice(0, 16);
}

function versObjectif({
  usagerId: _usagerId,
  creeLe: _creeLe,
  modifieLe: _modifieLe,
  ...objectif
}: ObjectifCourseStocke): ObjectifVu {
  return { ...objectif, version: versionDe(objectif) };
}

/**
 * Identifiant de la course visée quand elle entre dans la liste. Tiré d'elle seule, il est le même avant et après la
 * première écriture : une page ouverte entre-temps garde son adresse.
 */
function identifiantDeReprise(usagerId: string, course: LabCourseStockee, pris: ReadonlySet<string>): string {
  for (let essai = 0; ; essai += 1) {
    const source = `${usagerId}|${course.date}|${course.distanceM}|${essai}`;
    const id = createHash('sha256').update(source).digest('hex').slice(0, 32);
    if (!pris.has(id)) return id;
  }
}

/** Ce que la course visée ajoute ou change dans la liste, et l'objectif qu'elle représente. */
function reprise(usagerId: string, objectifs: ObjectifCourseStocke[], course: LabCourseStockee, maintenant: Date) {
  const { id, champs } = repriseDuLaboratoire(objectifs, course, FUSEAU_DU_SITE);
  if (id !== null) return { id, change: Object.keys(champs).length > 0 ? champs : null };
  const nouvelId = identifiantDeReprise(usagerId, course, new Set(objectifs.map((o) => o.id)));
  const creeLe = maintenant.toISOString();
  return { id: nouvelId, ajoute: { ...champs, id: nouvelId, usagerId, creeLe, modifieLe: creeLe } };
}

/** La liste telle que la personne la voit : la course visée y est, même si rien ne l'a encore écrite. */
async function lireObjectifs(d: Depots, usagerId: string, maintenant: Date) {
  const stockes = await d.objectifsCourse.liste({ usagerId });
  const course = await d.labCourses.trouver({ usagerId });
  if (!course) return { stockes, course, laboratoireId: null };
  const { id, ajoute, change } = reprise(usagerId, stockes, course, maintenant);
  return {
    stockes: ajoute ? [...stockes, ajoute] : stockes.map((o) => (o.id === id && change ? { ...o, ...change } : o)),
    course,
    laboratoireId: id,
  };
}

/** Objectifs prévus dont le jour n'est pas passé, dans le fuseau de chacun : pour le calendrier. */
export async function objectifsAVenir(d: Depots, usagerId: string, maintenant: Date): Promise<Objectif[]> {
  return rangerObjectifs((await lireObjectifs(d, usagerId, maintenant)).stockes, maintenant).aVenir;
}

/** Tous les objectifs d'une personne, tels que sa page les lit : pour son passeport de carrière. */
export async function objectifsPourCarriere(d: Depots, usagerId: string, maintenant: Date): Promise<Objectif[]> {
  return (await lireObjectifs(d, usagerId, maintenant)).stockes.map(versObjectif);
}

/** Le coach du suivi en cours voit-il la course visée ? Null sans suivi. */
async function coachVoitLaCourse(d: Depots, usagerId: string, course: LabCourseStockee | null) {
  const suivi = await suiviEnCours(d, usagerId);
  if (!suivi) return null;
  return course !== null && (await lisiblesParCoach(d, suivi, 'objectif', [course])).length > 0;
}

export async function objectifsDe(usagerId: string, options?: OptionsStockage): Promise<ObjectifsDe> {
  return stockageDe(options).lire(async (d) => {
    const { stockes, course, laboratoireId } = await lireObjectifs(d, usagerId, maintenantDe(options));
    const relies = new Set(stockes.flatMap((o) => o.sortieId ?? []));
    const journal = relies.size === 0 ? [] : versJournal(await d.sorties.deAuteur(usagerId));
    const voitLaCourse = await coachVoitLaCourse(d, usagerId, course);
    return {
      objectifs: stockes.map(versObjectif),
      sorties: Object.fromEntries(journal.filter((s) => relies.has(s.id)).map((s) => [s.id, s])),
      laboratoireId,
      coach: voitLaCourse === null ? null : { voitLaCourse },
    };
  });
}

/** Fait entrer la course visée dans la liste ; renvoie l'objectif qu'elle représente, null sans course visée. */
export async function reprendreLaCourseVisee(d: Depots, usagerId: string, maintenant: Date): Promise<string | null> {
  const course = await d.labCourses.trouver({ usagerId }, { verrouiller: true });
  if (!course) return null;
  const { id, ajoute, change } = reprise(usagerId, await d.objectifsCourse.liste({ usagerId }), course, maintenant);
  if (ajoute) await d.objectifsCourse.inserer(ajoute);
  if (change) await d.objectifsCourse.modifier({ id }, { ...change, modifieLe: maintenant.toISOString() });
  return id;
}

/**
 * Pose la prochaine course A comme course visée, ou la retire s'il n'y en a plus. Un coach ne voit pas une course de plus :
 * seule celle qu'il voyait déjà garde son lien avec le suivi, et une course posée ici n'en a aucun. L'athlète la montre
 * depuis la page du suivi. Seul un temps écrit y entre, jamais celui d'une sortie, qui peut venir de Strava.
 */
async function poserLaCourseVisee(d: Depots, usagerId: string, representee: string | null, maintenant: Date) {
  let dejaMontree = representee;
  for (;;) {
    const suivie = courseDuLaboratoire(await d.objectifsCourse.liste({ usagerId }), maintenant);
    const enPlace = await d.labCourses.trouver({ usagerId }, { verrouiller: true });
    if (suivie === null || suivie.distanceM === null) {
      if (enPlace) await d.labCourses.supprimer({ usagerId });
      return;
    }
    const { date, distanceM, objectifS, resultatS } = suivie;
    if (
      enPlace?.date === date &&
      enPlace.distanceM === distanceM &&
      enPlace.objectifS === objectifS &&
      enPlace.resultatS === resultatS
    ) {
      return;
    }
    const passages = passagesObjectif(distanceM, objectifS);
    const ligne: LabCourseStockee = {
      usagerId,
      date,
      distanceM,
      objectifS,
      resultatS,
      passages: passages ? { v: 1, nature: 'estimation', items: passages } : null,
      affectationId: enPlace && suivie.id === dejaMontree ? enPlace.affectationId : null,
    };
    if (enPlace) return d.labCourses.enregistrer(ligne);
    if (await d.labCourses.insererSiNouveau(ligne)) return;
    // Le laboratoire vient d'écrire la sienne : elle entre dans la liste, puis la prochaine course A se relit.
    dejaMontree = await reprendreLaCourseVisee(d, usagerId, maintenant);
  }
}

interface Ecriture {
  d: Depots;
  objectifs: ObjectifCourseStocke[];
  maintenant: Date;
  /** Change ces champs d'un objectif, et date le changement. */
  changer: (id: string, champs: Partial<Objectif>) => Promise<void>;
}

/** Une écriture sur la liste : sous le verrou du compte, course visée reprise avant et reposée après. */
async function ecrire<T>(
  usagerId: string,
  options: OptionsStockage | undefined,
  geste: (ecriture: Ecriture) => Promise<T>,
): Promise<T> {
  return stockageDe(options).transaction(async (d) => {
    if (!(await d.usagers.verrouiller(usagerId))) throw ErreurMetier.traduite('account.errors.accountNotFound');
    const maintenant = maintenantDe(options);
    const representee = await reprendreLaCourseVisee(d, usagerId, maintenant);
    const resultat = await geste({
      d,
      maintenant,
      objectifs: await d.objectifsCourse.liste({ usagerId }),
      changer: async (id, champs) => {
        await d.objectifsCourse.modifier({ id, usagerId }, { ...champs, modifieLe: maintenant.toISOString() });
      },
    });
    await poserLaCourseVisee(d, usagerId, representee, maintenant);
    return resultat;
  });
}

/** L'objectif de cette personne ; celui d'une autre est inconnu, comme un identifiant inventé. */
function trouver(objectifs: readonly ObjectifCourseStocke[], id: string): ObjectifCourseStocke {
  const objectif = objectifs.find((o) => o.id === id);
  if (!objectif) throw new ErreurObjectif('introuvable');
  return objectif;
}

const contient = (objectif: Objectif, champs: Partial<Objectif>) =>
  Object.entries(champs).every(([champ, valeur]) => objectif[champ as keyof Objectif] === valeur);

function refuserUneCourseEnDouble(objectifs: readonly Objectif[], champs: ChampsObjectif, sauf?: string): void {
  if (objectifs.some((o) => o.id !== sauf && memeCourse(o, champs))) throw new ErreurObjectif('dejaListe');
}

/** Ajoute un objectif et renvoie son identifiant. Le même envoi reçu deux fois n'en crée qu'un. */
export async function ajouterObjectif(
  usagerId: string,
  champs: ChampsObjectif,
  options?: OptionsStockage,
): Promise<string> {
  return ecrire(usagerId, options, async ({ d, objectifs, maintenant }) => {
    const pareil = objectifs.find((o) => o.etat === 'prevu' && contient(o, champs));
    if (pareil) return pareil.id;
    refuserUneCourseEnDouble(objectifs, champs);
    if (objectifs.length >= OBJECTIFS_MAX) throw new ErreurObjectif('tropNombreux', () => ({ max: OBJECTIFS_MAX }));
    const id = randomUUID();
    const creeLe = maintenant.toISOString();
    await d.objectifsCourse.inserer({
      ...champs,
      id,
      usagerId,
      etat: 'prevu',
      resultatS: null,
      sortieId: null,
      creeLe,
      modifieLe: creeLe,
    });
    return id;
  });
}

/** Refuse une sortie qui n'est pas de ce jour, ou qui est déjà le résultat d'une autre course. */
function exigerQueLaSortieConvienne(
  objectifs: readonly Objectif[],
  objectif: Objectif,
  sortie: Pick<SortieStockee, 'id' | 'date' | 'sport'>,
): void {
  if (!peutEtreLeResultat(objectif, sortie)) throw new ErreurObjectif('sortieIncompatible');
  if (objectif.nature !== 'course') return;
  const autre = objectifs.find((o) => o.id !== objectif.id && o.nature === 'course' && o.sortieId === sortie.id);
  if (autre) throw new ErreurObjectif('sortieReliee', (langue) => ({ nom: nomObjectif(autre, langue) }));
}

export async function modifierObjectif(
  usagerId: string,
  id: string,
  version: string,
  champs: ChampsObjectif,
  options?: OptionsStockage,
): Promise<void> {
  await ecrire(usagerId, options, async ({ d, objectifs, maintenant, changer }) => {
    const objectif = trouver(objectifs, id);
    if (contient(objectif, champs)) return;
    if (versionDe(objectif) !== version) throw new ErreurObjectif('change');
    refuserUneCourseEnDouble(objectifs, champs, id);
    if (objectif.etat === 'couru' && !peutSeConclure(champs, maintenant)) throw new ErreurObjectif('pasEncore');
    // Une sortie déjà reliée doit encore convenir à l'objectif corrigé.
    const sortie = objectif.sortieId && (await d.sorties.parId(objectif.sortieId, { verrouiller: true }));
    if (sortie) exigerQueLaSortieConvienne(objectifs, { ...objectif, ...champs }, sortie);
    await changer(id, champs);
  });
}

/** Termine un objectif : un temps écrit, une sortie du journal, les deux, ou ni l'un ni l'autre. */
export async function noterResultat(
  usagerId: string,
  id: string,
  version: string,
  { resultatS, sortieId }: Pick<Objectif, 'resultatS' | 'sortieId'>,
  options?: OptionsStockage,
): Promise<void> {
  await ecrire(usagerId, options, async ({ d, objectifs, maintenant, changer }) => {
    const objectif = trouver(objectifs, id);
    const champs = { etat: 'couru' as const, resultatS, sortieId };
    if (contient(objectif, champs)) return;
    if (versionDe(objectif) !== version) throw new ErreurObjectif('change');
    if (!peutSeConclure(objectif, maintenant)) throw new ErreurObjectif('pasEncore');
    if (sortieId !== null) {
      const sortie = await d.sorties.parId(sortieId, { verrouiller: true });
      if (!sortie || sortie.auteurId !== usagerId) throw new ErreurObjectif('sortieInconnue');
      exigerQueLaSortieConvienne(objectifs, objectif, sortie);
    }
    await changer(id, champs);
  });
}

const PASSAGES = {
  abandonner: { de: 'prevu', vers: 'abandonne' },
  reprendre: { de: 'abandonne', vers: 'prevu' },
  /** Retire le résultat : l'objectif redevient prévu. */
  rouvrir: { de: 'couru', vers: 'prevu' },
} as const satisfies Record<string, { de: EtatObjectif; vers: EtatObjectif }>;
export type PassageObjectif = keyof typeof PASSAGES;

/** Change l'état d'un objectif. Déjà fait, le geste ne change rien ; parti d'un autre état, il est refusé. */
export async function changerEtat(
  usagerId: string,
  id: string,
  passage: PassageObjectif,
  options?: OptionsStockage,
): Promise<void> {
  const { de, vers } = PASSAGES[passage];
  await ecrire(usagerId, options, async ({ objectifs, changer }) => {
    const objectif = trouver(objectifs, id);
    if (objectif.etat === vers) return;
    if (objectif.etat !== de) throw new ErreurObjectif(objectif.etat === 'couru' ? 'dejaTermine' : 'change');
    await changer(id, { etat: vers, resultatS: null, sortieId: null });
  });
}

export async function supprimerObjectif(usagerId: string, id: string, options?: OptionsStockage): Promise<void> {
  await ecrire(usagerId, options, async ({ d, objectifs }) => {
    trouver(objectifs, id);
    await d.objectifsCourse.supprimer({ id, usagerId });
  });
}

export interface FicheObjectif {
  objectif: ObjectifVu;
  sortie: SortieJournal | null;
  /** Sorties du journal qui peuvent en être le résultat, de la plus récente à la plus ancienne. */
  candidates: SortieJournal[];
  /** C'est la course visée du laboratoire. */
  suiviParLeLaboratoire: boolean;
  /** Le coach du suivi en cours en voit la date, la distance et les temps. */
  coachLaVoit: boolean;
}

/** Un but personnel accepte toute sortie : les plus récentes sont proposées. */
const SORTIES_PROPOSEES = 30;

/** Un objectif et de quoi le conclure ; null s'il n'est pas à cette personne. */
export async function objectifDe(
  usagerId: string,
  id: string,
  options?: OptionsStockage,
): Promise<FicheObjectif | null> {
  return stockageDe(options).lire(async (d) => {
    const { stockes, course, laboratoireId } = await lireObjectifs(d, usagerId, maintenantDe(options));
    const objectif = stockes.find((o) => o.id === id);
    if (!objectif) return null;
    const journal = versJournal(await d.sorties.deAuteur(usagerId));
    const prises = new Set(stockes.flatMap((o) => (o.id !== id && o.nature === 'course' && o.sortieId) || []));
    const sortie = journal.find((s) => s.id === objectif.sortieId) ?? null;
    const proposees = uneFois(journal)
      .filter((s) => peutEtreLeResultat(objectif, s) && !prises.has(s.id))
      .slice(0, SORTIES_PROPOSEES);
    return {
      objectif: versObjectif(objectif),
      sortie,
      // La sortie déjà reliée reste au choix, même ancienne ou reconnue depuis comme une copie.
      candidates: sortie && !proposees.some((s) => s.id === sortie.id) ? [sortie, ...proposees] : proposees,
      suiviParLeLaboratoire: laboratoireId === id,
      coachLaVoit: laboratoireId === id && (await coachVoitLaCourse(d, usagerId, course)) === true,
    };
  });
}

/** Ce qu'une sortie du journal conclut déjà, et les courses prévues ce jour-là qu'elle pourrait conclure. */
export async function objectifsDeLaSortie(
  usagerId: string,
  sortieId: string,
  options?: OptionsStockage,
): Promise<{ conclus: ObjectifVu[]; possibles: ObjectifVu[] }> {
  return stockageDe(options).lire(async (d) => {
    const maintenant = maintenantDe(options);
    const { stockes } = await lireObjectifs(d, usagerId, maintenant);
    const conclus = stockes.filter((o) => o.sortieId === sortieId);
    const attendues = stockes.filter(
      (o) => o.nature === 'course' && o.etat === 'prevu' && peutSeConclure(o, maintenant),
    );
    if (attendues.length === 0 || conclus.some((o) => o.nature === 'course')) {
      return { conclus: conclus.map(versObjectif), possibles: [] };
    }
    const sortie = uneFois(versJournal(await d.sorties.deAuteur(usagerId))).find((s) => s.id === sortieId);
    return {
      conclus: conclus.map(versObjectif),
      possibles: sortie ? attendues.filter((o) => peutEtreLeResultat(o, sortie)).map(versObjectif) : [],
    };
  });
}

/** Pour l'export du compte : la liste telle qu'elle est gardée. La course visée du laboratoire y a sa propre section. */
export async function objectifsPourExport(
  d: Depots,
  usagerId: string,
): Promise<Omit<ObjectifCourseStocke, 'usagerId'>[]> {
  return (await d.objectifsCourse.liste({ usagerId })).map(({ usagerId: _usagerId, ...objectif }) => objectif);
}
