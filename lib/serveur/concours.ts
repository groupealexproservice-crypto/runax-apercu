/**
 * Tirages d'un challenge collectif (docs/partenaires.md) : règles, validations, essais, et tirage réel tant que rien ne
 * manque. Un essai se lance à tout moment sur une semaine close ; il ne donne aucun lot. Le site ne prévient personne,
 * dans aucun des deux cas : l'équipe vérifie chaque personne, puis lui écrit elle-même.
 */
import { randomUUID } from 'node:crypto';
import { config } from '@/lib/config';
import type { ActionAudit, TypeCibleAudit } from '@/lib/domain/audit';
import { choixDePays, lireConfigurationAges } from '@/lib/domain/age';
import { semainesDeCampagne } from '@/lib/domain/campagnes';
import type { Vue } from '@/lib/domain/communaute';
import { normaliserCourriel } from '@/lib/domain/comptes';
import {
  attribuer,
  ecartPossible,
  lireReglesConcours,
  manquesDuConcours,
  REGLES_CONCOURS_PAR_DEFAUT,
  suitesDuGagnant,
  TIRAGE_FINAL,
  VALIDATIONS_CONCOURS,
  validerReglesConcours,
  type EtatDuConcours,
  type ManqueConcours,
  type NatureTirage,
  type RaisonEcart,
  type ReglesConcours,
  type SaisieConcours,
  type StatutGagnant,
  type ValidationConcours,
} from '@/lib/domain/concours';
import { jourDans } from '@/lib/domain/fuseaux';
import { REFERENCE_MAX } from '@/lib/domain/partenaires';
import { ajouterJoursIso, formaterDateLongue, nettoyerTexte } from '@/lib/domain/validation';
import { exigerEquipe } from './acces-equipe';
import { noterEvenement } from './audit';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type {
  CampagneStockee,
  ConcoursStocke,
  GagnantStocke,
  LotStocke,
  TirageStocke,
  ValidationConcoursStockee,
} from './modele-decrit';
import { empreinteDeListe, nouvelleGraine, ordreDuTirage, placeDe } from './tirage';

export interface OptionsConcours extends OptionsStockage {
  /** Réglage du déploiement ; par défaut RUNAX_CONCOURS_REELS. */
  concoursReels?: boolean;
  /** Adresses de l'équipe, qui ne participe à aucun tirage ; par défaut RUNAX_ADMIN_EMAILS. */
  administrateurs?: readonly string[];
  /** Graine imposée : essais seulement. */
  graine?: string;
}

const INTROUVABLE = 'Ce challenge est introuvable : rouvrez la liste.';
const TIRAGE_INTROUVABLE = 'Ce tirage est introuvable : rouvrez la page.';

const NOMS_MANQUES: Record<ManqueConcours, string> = {
  demonstration: 'un vrai challenge, celui-ci est un exemple',
  interrupteur: 'le réglage RUNAX_CONCOURS_REELS du serveur',
  publication: 'la publication du challenge',
  juridique: 'l’avis juridique',
  reglement: 'le règlement complet',
  territoires: 'la validation des territoires et de l’âge',
  lots: 'la confirmation écrite des lots',
  reclamations: 'la personne qui répond aux réclamations',
  renseignements: 'la validation des renseignements personnels',
  'aucun-territoire': 'au moins un territoire dans les règles',
  'aucun-lot': 'au moins un lot',
  'lot-non-confirme': 'la confirmation de chaque lot',
  accord: 'l’accord signé de chaque marque',
  partenariat: 'l’approbation de chaque partenariat',
};

export function nomDuManque(manque: ManqueConcours): string {
  return NOMS_MANQUES[manque];
}

const enListe = (manques: readonly ManqueConcours[]) =>
  new Intl.ListFormat('fr-CA', { type: 'conjunction' }).format(manques.map(nomDuManque));

/** Territoires proposés à l'inscription, les seuls qu'un compte puisse déclarer. */
export function codesDesTerritoires(): string[] {
  return choixDePays(lireConfigurationAges(process.env)).map((pays) => pays.code);
}

function tracer(
  d: Depots,
  action: ActionAudit,
  acteurId: string,
  [cibleType, cibleId]: [TypeCibleAudit, string],
  maintenant: Date,
) {
  return noterEvenement(d, { action, acteurId, acteurRole: 'administrateur', cibleType, cibleId }, maintenant);
}

/** Concours d'un challenge, verrouillé : règles, lots, ouverture et tirages passent l'un après l'autre. */
async function concoursVerrouille(
  d: Depots,
  campagneId: string,
  maintenant: Date,
): Promise<{ campagne: CampagneStockee; concours: ConcoursStocke; regles: ReglesConcours }> {
  const campagne = await d.campagnes.trouver({ id: campagneId });
  if (!campagne) throw new ErreurMetier(INTROUVABLE);
  await d.concours.insererSiNouveau({
    campagneId,
    regles: REGLES_CONCOURS_PAR_DEFAUT,
    ouvertLe: null,
    modifieLe: maintenant.toISOString(),
  });
  const concours = await d.concours.trouver({ campagneId }, { verrouiller: true });
  const regles = lireReglesConcours(concours?.regles);
  if (!concours || !regles)
    throw new ErreurMetier('Les règles de ce tirage sont illisibles : enregistrez-les de nouveau.');
  return { campagne, concours, regles };
}

/** Règles du tirage. Elles ne changent plus une fois un concours réel ouvert. */
export async function reglerConcours(
  vue: Vue,
  campagneId: string,
  saisie: SaisieConcours,
  options?: OptionsConcours,
): Promise<void> {
  exigerEquipe(vue);
  const modifieLe = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    const campagne = await d.campagnes.trouver({ id: campagneId });
    if (!campagne) throw new ErreurMetier(INTROUVABLE);
    const semaines = semainesDeCampagne(campagne.debut, campagne.fin).length;
    const validation = validerReglesConcours(saisie, semaines, codesDesTerritoires());
    if (!validation.ok) throw new ErreurMetier(validation.erreurs[0]?.message ?? 'Saisie incomplète.');
    const regles = validation.valeur;
    if (await d.concours.insererSiNouveau({ campagneId, regles, ouvertLe: null, modifieLe })) return;
    const avant = await d.concours.trouver({ campagneId }, { verrouiller: true });
    if (avant && avant.ouvertLe !== null)
      throw new ErreurMetier('Ce concours est ouvert : ses règles ne changent plus.');
    await d.concours.modifier({ campagneId }, { regles, modifieLe });
  });
}

/** Note une validation écrite, avec la référence de son document ; la noter de nouveau remplace la référence. */
export async function noterValidation(
  vue: Vue,
  campagneId: string,
  type: ValidationConcours,
  brute: string,
  options?: OptionsConcours,
): Promise<void> {
  const acteurId = exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  const reference = nettoyerTexte(brute, false);
  if (!VALIDATIONS_CONCOURS.includes(type)) throw new ErreurMetier('Choisissez une validation de la liste.');
  if (reference.length < 3 || reference.length > REFERENCE_MAX) {
    throw new ErreurMetier(`Écrivez la référence du document, de 3 à ${REFERENCE_MAX} caractères.`);
  }
  await stockageDe(options).transaction(async (d) => {
    if (!(await d.campagnes.trouver({ id: campagneId }))) throw new ErreurMetier(INTROUVABLE);
    await d.concoursValidations.enregistrer({
      campagneId,
      type,
      reference,
      valideeLe: maintenant.toISOString(),
      noteeParId: acteurId,
    });
    await tracer(d, 'concours.valider', acteurId, ['campagne', campagneId], maintenant);
  });
}

export async function retirerValidation(
  vue: Vue,
  campagneId: string,
  type: ValidationConcours,
  options?: OptionsConcours,
): Promise<void> {
  const acteurId = exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    if ((await d.concoursValidations.supprimer({ campagneId, type })) === 0) {
      throw new ErreurMetier('Cette validation est déjà retirée.');
    }
    await tracer(d, 'concours.valider', acteurId, ['campagne', campagneId], maintenant);
  });
}

// Lots et conditions d'un concours réel.

interface LotDuConcours extends LotStocke {
  marque: string;
  partenariatApprouve: boolean;
  accordSigne: boolean;
}

/** Lots de tous les partenariats non retirés, confirmés ou non, dans l'ordre où ils ont été écrits. */
async function lotsDuConcours(d: Depots, campagneId: string): Promise<LotDuConcours[]> {
  const partenariats = await d.partenariats.liste({ campagneId, statut: ['propose', 'approuve'] });
  const marques = await d.marques.liste({ id: partenariats.map((p) => p.marqueId) });
  return (await d.lots.liste({ partenariatId: partenariats.map((p) => p.id) })).flatMap((lot) => {
    const partenariat = partenariats.find((p) => p.id === lot.partenariatId);
    const marque = marques.find((m) => m.id === partenariat?.marqueId);
    if (!partenariat || !marque) return [];
    return [
      {
        ...lot,
        marque: marque.nom,
        partenariatApprouve: partenariat.statut === 'approuve',
        accordSigne: marque.statut === 'active',
      },
    ];
  });
}

async function manquesDe(
  d: Depots,
  campagne: CampagneStockee,
  regles: ReglesConcours,
  lots: readonly LotDuConcours[],
  options: OptionsConcours | undefined,
): Promise<ManqueConcours[]> {
  const etat: EtatDuConcours = {
    interrupteur: options?.concoursReels ?? config.concoursReels,
    demonstration: campagne.demonstration,
    publiee: campagne.statut !== 'brouillon',
    validations: (await d.concoursValidations.liste({ campagneId: campagne.id })).map((v) => v.type),
    territoires: regles.territoires,
    lots: lots.map((lot) => ({ ...lot, confirme: lot.confirmeLe !== null })),
  };
  return manquesDuConcours(etat);
}

/** Ouvre un concours réel : ses lots s'affichent, ses règles et ses lots se figent. Refusé tant qu'il manque un élément. */
export async function ouvrirConcours(vue: Vue, campagneId: string, options?: OptionsConcours): Promise<void> {
  const acteurId = exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    const { campagne, concours, regles } = await concoursVerrouille(d, campagneId, maintenant);
    if (concours.ouvertLe !== null) throw new ErreurMetier('Ce concours est déjà ouvert.');
    const manques = await manquesDe(d, campagne, regles, await lotsDuConcours(d, campagneId), options);
    if (manques.length > 0) throw new ErreurMetier(`Avant d’ouvrir ce concours, il manque : ${enListe(manques)}.`);
    const instant = maintenant.toISOString();
    await d.concours.modifier({ campagneId }, { ouvertLe: instant, modifieLe: instant });
    await tracer(d, 'concours.ouvrir', acteurId, ['campagne', campagneId], maintenant);
  });
}

// Qui participe.

/** Personnes qui ont déjà un lot dans un autre tirage du même challenge, selon la règle de non-cumul. */
async function dejaGagnants(
  d: Depots,
  tirage: { semaine: number; nature: NatureTirage },
  avant: readonly TirageStocke[],
  { exclusion }: ReglesConcours,
): Promise<Set<string>> {
  const compte = (semaine: number) =>
    semaine !== tirage.semaine &&
    (exclusion === 'une-fois' || (semaine !== TIRAGE_FINAL && tirage.semaine !== TIRAGE_FINAL));
  // Par semaine : le tirage réel ; à défaut, pour un essai, le dernier essai.
  const retenus = new Map<number, TirageStocke>();
  for (const t of avant) {
    if (!compte(t.semaine) || (t.nature === 'simulation' && tirage.nature === 'reel')) continue;
    if (retenus.get(t.semaine)?.nature !== 'reel') retenus.set(t.semaine, t);
  }
  const lignes = await d.gagnants.liste({ tirageId: [...retenus.values()].map((t) => t.id) });
  return new Set(lignes.flatMap((g) => (g.usagerId !== null && g.statut !== 'ecarte' ? [g.usagerId] : [])));
}

/**
 * Liste des personnes d'un tirage : semaine validée (ou nombre de semaines pour le final), toujours inscrites, d'un
 * territoire admis, sans lot par ailleurs ; ni équipe, ni coach, ni partenaire du challenge. Une ligne par personne.
 */
async function candidatsDe(
  d: Depots,
  campagne: CampagneStockee,
  tirage: { semaine: number; nature: NatureTirage },
  regles: ReglesConcours,
  avant: readonly TirageStocke[],
  options: OptionsConcours | undefined,
): Promise<string[]> {
  const semaines = await d.campagnePeriodes.liste({ campagneId: campagne.id, etat: 'close' });
  const periodeId = semaines
    .filter((s) => tirage.semaine === TIRAGE_FINAL || s.numero === tirage.semaine)
    .map((s) => s.id);
  const validees = new Map<string, number>();
  for (const { usagerId } of await d.campagneAdmissibilites.liste({ periodeId, admissible: true })) {
    validees.set(usagerId, (validees.get(usagerId) ?? 0) + 1);
  }
  const demandees = tirage.semaine === TIRAGE_FINAL ? regles.semainesFinal : 1;

  const inscrits = await d.campagneInscriptions.liste({ campagneId: campagne.id, statut: 'active' });
  const partenariats = await d.partenariats.liste({ campagneId: campagne.id });
  const ecartes = new Set([
    ...(await d.coachs.tous()).map((coach) => coach.usagerId),
    ...(await d.marqueAcces.liste({ marqueId: partenariats.map((p) => p.marqueId) })).map((a) => a.usagerId),
    ...(await dejaGagnants(d, tirage, avant, regles)),
  ]);
  const retenus = inscrits
    .map((inscription) => inscription.usagerId)
    .filter((id) => (validees.get(id) ?? 0) >= demandees && !ecartes.has(id));

  const equipe = options?.administrateurs ?? config.adminEmails;
  return (await d.usagers.parIds(retenus))
    .filter(
      (usager) =>
        !equipe.includes(normaliserCourriel(usager.courriel)) &&
        (regles.territoires.length === 0 || regles.territoires.includes(usager.pays ?? '')),
    )
    .map((usager) => usager.id);
}

// Tirages.

async function exigerSemainesCloses(d: Depots, campagne: CampagneStockee, semaine: number): Promise<void> {
  const semaines = await d.campagnePeriodes.liste({ campagneId: campagne.id });
  if (semaine === TIRAGE_FINAL) {
    if (semaines.length === 0 || semaines.some((s) => s.etat !== 'close')) {
      throw new ErreurMetier('Le tirage final attend que toutes les semaines soient closes.');
    }
    return;
  }
  const visee = semaines.find((s) => s.numero === semaine);
  if (!visee && semaine > semainesDeCampagne(campagne.debut, campagne.fin).length) {
    throw new ErreurMetier('Cette semaine est introuvable : rouvrez la page.');
  }
  if (visee?.etat !== 'close') throw new ErreurMetier('Cette semaine n’est pas encore close.');
}

async function tirer(
  d: Depots,
  campagne: CampagneStockee,
  regles: ReglesConcours,
  { semaine, nature }: { semaine: number; nature: NatureTirage },
  acteurId: string,
  options: OptionsConcours | undefined,
): Promise<string> {
  const lots = (await lotsDuConcours(d, campagne.id)).filter((lot) => lot.semaine === semaine);
  const semaines = semainesDeCampagne(campagne.debut, campagne.fin).length;
  if (lots.length === 0 && semaine <= semaines) throw new ErreurMetier('Ce tirage n’a encore aucun lot.');
  await exigerSemainesCloses(d, campagne, semaine);
  const maintenant = maintenantDe(options);
  const instant = maintenant.toISOString();
  const avant = await d.tirages.liste({ campagneId: campagne.id });
  const candidats = await candidatsDe(d, campagne, { semaine, nature }, regles, avant, options);
  const graine = (nature === 'simulation' ? options?.graine : undefined) ?? nouvelleGraine();
  const id = randomUUID();
  await d.tirages.inserer({
    id,
    campagneId: campagne.id,
    semaine,
    nature,
    graine,
    candidats: candidats.length,
    empreinte: empreinteDeListe(candidats),
    regles,
    faitLe: instant,
    faitParId: acteurId,
  });
  const ordre = ordreDuTirage({ graine, campagneId: campagne.id, semaine }, candidats);
  for (const { rang, usagerId, lotId } of attribuer(ordre, lots)) {
    await d.gagnants.inserer({
      tirageId: id,
      rang,
      usagerId,
      lotId,
      statut: 'tire',
      raison: null,
      repondreAvant: null,
      modifieLe: instant,
    });
  }
  const action = nature === 'reel' ? 'tirage.tirer' : 'tirage.simuler';
  await tracer(d, action, acteurId, ['tirage', id], maintenant);
  return id;
}

/** Essai : le même calcul qu'un tirage réel, sans aucun lot donné. Le dernier essai d'une semaine remplace l'autre. */
export async function simulerTirage(
  vue: Vue,
  campagneId: string,
  semaine: number,
  options?: OptionsConcours,
): Promise<string> {
  const acteurId = exigerEquipe(vue);
  return stockageDe(options).transaction(async (d) => {
    const { campagne, regles } = await concoursVerrouille(d, campagneId, maintenantDe(options));
    return tirer(d, campagne, regles, { semaine, nature: 'simulation' }, acteurId, options);
  });
}

/** Tirage réel : une fois par semaine, dans un concours ouvert, et seulement si rien ne manque à cet instant. */
export async function tirerAuSort(
  vue: Vue,
  campagneId: string,
  semaine: number,
  options?: OptionsConcours,
): Promise<string> {
  const acteurId = exigerEquipe(vue);
  return stockageDe(options).transaction(async (d) => {
    const { campagne, concours, regles } = await concoursVerrouille(d, campagneId, maintenantDe(options));
    if (concours.ouvertLe === null)
      throw new ErreurMetier('Ce concours n’est pas ouvert : seul un essai est possible.');
    const manques = await manquesDe(d, campagne, regles, await lotsDuConcours(d, campagneId), options);
    if (manques.length > 0) throw new ErreurMetier(`Avant de tirer au sort, il manque : ${enListe(manques)}.`);
    if (await d.tirages.trouver({ campagneId, semaine, nature: 'reel' })) {
      throw new ErreurMetier('Ce tirage est déjà fait : il ne se refait pas.');
    }
    return tirer(d, campagne, regles, { semaine, nature: 'reel' }, acteurId, options);
  });
}

/** Tirage verrouillé avec son concours, et la liste des personnes telle qu'elle se calcule maintenant. */
async function tirageRelu(d: Depots, tirage: TirageStocke, options: OptionsConcours | undefined) {
  const campagne = await d.campagnes.trouver({ id: tirage.campagneId });
  const regles = lireReglesConcours(tirage.regles);
  if (!campagne || !regles) throw new ErreurMetier(TIRAGE_INTROUVABLE);
  const tous = await d.tirages.liste({ campagneId: campagne.id });
  const avant = tous.slice(
    0,
    tous.findIndex((t) => t.id === tirage.id),
  );
  const candidats = await candidatsDe(d, campagne, tirage, regles, avant, options);
  return { campagne, regles, candidats, ordre: ordreDuTirage(tirage, candidats) };
}

export interface Verification {
  /** Même liste et mêmes personnes ; liste différente depuis ; ou même liste mais d'autres personnes. */
  etat: 'identique' | 'liste-changee' | 'different';
  candidats: number;
}

/** Refait le tirage depuis sa graine, sans rien écrire. */
export async function verifierTirage(vue: Vue, tirageId: string, options?: OptionsConcours): Promise<Verification> {
  exigerEquipe(vue);
  return stockageDe(options).lire(async (d) => {
    const tirage = await d.tirages.trouver({ id: tirageId });
    if (!tirage) throw new ErreurMetier(TIRAGE_INTROUVABLE);
    const { candidats, ordre } = await tirageRelu(d, tirage, options);
    if (empreinteDeListe(candidats) !== tirage.empreinte) return { etat: 'liste-changee', candidats: candidats.length };
    const gagnants = await parRang(d, tirageId);
    const memes = gagnants.every((gagnant, place) => gagnant.usagerId === ordre[place]);
    return { etat: memes ? 'identique' : 'different', candidats: candidats.length };
  });
}

async function parRang(d: Depots, tirageId: string): Promise<GagnantStocke[]> {
  return (await d.gagnants.liste({ tirageId })).sort((a, b) => a.rang - b.rang);
}

/** Personne suivante dans l'ordre : après la dernière déjà tirée, et sans jamais revenir à quelqu'un. */
function suivante(tirage: TirageStocke, ordre: readonly string[], gagnants: readonly GagnantStocke[]): string | null {
  const places = gagnants.flatMap((g) => (g.usagerId === null ? [] : [placeDe(tirage, g.usagerId)]));
  const derniere = places.sort().at(-1) ?? '';
  return ordre.find((usagerId) => placeDe(tirage, usagerId) > derniere) ?? null;
}

/**
 * Avance d'une étape la suite donnée à une personne tirée au sort. L'écarter donne son lot à la suivante ; renvoie le
 * rang de celle-ci, ou null si l'ordre est épuisé.
 */
export async function suivreGagnant(
  vue: Vue,
  tirageId: string,
  rang: number,
  { statut, raison }: { statut: StatutGagnant; raison: RaisonEcart | null },
  options?: OptionsConcours,
): Promise<{ remplacant: number | null }> {
  const acteurId = exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  const modifieLe = maintenant.toISOString();
  return stockageDe(options).transaction(async (d) => {
    const tirage = await d.tirages.trouver({ id: tirageId });
    if (!tirage) throw new ErreurMetier(TIRAGE_INTROUVABLE);
    await concoursVerrouille(d, tirage.campagneId, maintenant);
    const gagnants = await parRang(d, tirageId);
    const gagnant = gagnants.find((g) => g.rang === rang);
    if (!gagnant) throw new ErreurMetier('Cette personne est introuvable dans ce tirage : rouvrez la page.');
    if (!suitesDuGagnant(gagnant.statut).includes(statut)) {
      throw new ErreurMetier('Cette étape ne suit pas celle d’avant : rouvrez la page.');
    }
    const { campagne, regles, ordre } = await tirageRelu(d, tirage, options);
    const jour = jourDans(maintenant, campagne.fuseau);
    if (statut === 'ecarte') {
      if (raison === null || !ecartPossible(gagnant.statut, raison)) {
        throw new ErreurMetier('Choisissez une raison qui convient à cette étape.');
      }
      if (raison === 'sans-reponse' && gagnant.repondreAvant !== null && jour <= gagnant.repondreAvant) {
        throw new ErreurMetier(
          `Cette personne peut répondre jusqu’au ${formaterDateLongue(gagnant.repondreAvant)} compris.`,
        );
      }
    }
    const repondreAvant =
      statut === 'verifie' ? ajouterJoursIso(jour, regles.delaiReponseJours) : gagnant.repondreAvant;
    await d.gagnants.modifier(
      { tirageId, rang },
      { statut, raison: statut === 'ecarte' ? raison : null, repondreAvant, modifieLe },
    );
    await tracer(d, 'gagnant.suivre', acteurId, ['tirage', tirageId], maintenant);
    const remplacant = statut === 'ecarte' ? suivante(tirage, ordre, gagnants) : null;
    if (remplacant === null) return { remplacant: null };
    const place = Math.max(...gagnants.map((g) => g.rang)) + 1;
    await d.gagnants.inserer({
      tirageId,
      rang: place,
      usagerId: remplacant,
      lotId: gagnant.lotId,
      statut: 'tire',
      raison: null,
      repondreAvant: null,
      modifieLe,
    });
    return { remplacant: place };
  });
}

// Page de l'équipe.

export interface PersonneTiree {
  rang: number;
  /** Null une fois le compte supprimé. */
  pseudo: string | null;
  lot: string;
  statut: StatutGagnant;
  raison: RaisonEcart | null;
  repondreAvant: string | null;
  suites: readonly StatutGagnant[];
}

export interface TirageLu {
  id: string;
  faitLe: string;
  candidats: number;
  graine: string;
  empreinte: string;
  regles: ReglesConcours | null;
  personnes: PersonneTiree[];
  /** Lots que personne n'a : moins de personnes que de lots, ou ordre épuisé. */
  restants: { titre: string; quantite: number }[];
}

export interface TirageDuConcours {
  /** 0 pour le tirage final. */
  semaine: number;
  debut: string | null;
  fin: string | null;
  close: boolean;
  lots: { id: string; titreFr: string; marque: string; quantite: number; confirme: boolean }[];
  essai: TirageLu | null;
  reel: TirageLu | null;
}

export interface FicheConcours {
  campagne: Pick<CampagneStockee, 'id' | 'slug' | 'titreFr' | 'statut' | 'demonstration'>;
  regles: ReglesConcours;
  ouvertLe: string | null;
  validations: ValidationConcoursStockee[];
  manques: ManqueConcours[];
  /** Les semaines dans l'ordre, puis le tirage final. */
  tirages: TirageDuConcours[];
}

async function tirageLu(
  d: Depots,
  tirage: TirageStocke | undefined,
  lots: readonly LotStocke[],
): Promise<TirageLu | null> {
  if (!tirage) return null;
  const gagnants = await parRang(d, tirage.id);
  const comptes = await d.usagers.parIds(gagnants.flatMap((g) => g.usagerId ?? []));
  const titreDe = (lotId: string) => lots.find((lot) => lot.id === lotId)?.titreFr ?? '';
  const donnes = (lotId: string) => gagnants.filter((g) => g.lotId === lotId && g.statut !== 'ecarte').length;
  return {
    id: tirage.id,
    faitLe: tirage.faitLe,
    candidats: tirage.candidats,
    graine: tirage.graine,
    empreinte: tirage.empreinte,
    regles: lireReglesConcours(tirage.regles),
    personnes: gagnants.map((g) => ({
      rang: g.rang,
      pseudo: comptes.find((compte) => compte.id === g.usagerId)?.pseudo ?? null,
      lot: titreDe(g.lotId),
      statut: g.statut,
      raison: g.raison,
      repondreAvant: g.repondreAvant,
      suites: suitesDuGagnant(g.statut),
    })),
    restants: lots
      .map((lot) => ({ titre: lot.titreFr, quantite: lot.quantite - donnes(lot.id) }))
      .filter((lot) => lot.quantite > 0),
  };
}

export async function concoursPourEquipe(
  vue: Vue,
  campagneId: string,
  options?: OptionsConcours,
): Promise<FicheConcours | null> {
  exigerEquipe(vue);
  return stockageDe(options).lire(async (d) => {
    const campagne = await d.campagnes.trouver({ id: campagneId });
    if (!campagne) return null;
    const concours = await d.concours.trouver({ campagneId });
    const regles = lireReglesConcours(concours?.regles) ?? REGLES_CONCOURS_PAR_DEFAUT;
    const lots = await lotsDuConcours(d, campagneId);
    const faits = await d.tirages.liste({ campagneId });
    const periodes = await d.campagnePeriodes.liste({ campagneId });
    const semaines = semainesDeCampagne(campagne.debut, campagne.fin);
    const closes = periodes.filter((p) => p.etat === 'close').map((p) => p.numero);
    const tirages: TirageDuConcours[] = [];
    for (const { numero, debut, fin } of [...semaines, { numero: TIRAGE_FINAL, debut: null, fin: null }]) {
      const siens = lots.filter((lot) => lot.semaine === numero);
      const essais = faits.filter((t) => t.semaine === numero && t.nature === 'simulation');
      tirages.push({
        semaine: numero,
        debut,
        fin,
        close: numero === TIRAGE_FINAL ? closes.length === semaines.length : closes.includes(numero),
        lots: siens.map(({ id, titreFr, marque, quantite, confirmeLe }) => ({
          id,
          titreFr,
          marque,
          quantite,
          confirme: confirmeLe !== null,
        })),
        essai: await tirageLu(d, essais.at(-1), siens),
        reel: await tirageLu(
          d,
          faits.find((t) => t.semaine === numero && t.nature === 'reel'),
          siens,
        ),
      });
    }
    const { id, slug, titreFr, statut, demonstration } = campagne;
    return {
      campagne: { id, slug, titreFr, statut, demonstration },
      regles,
      ouvertLe: concours?.ouvertLe ?? null,
      validations: await d.concoursValidations.liste({ campagneId }),
      manques: await manquesDe(d, campagne, regles, lots, options),
      tirages,
    };
  });
}
