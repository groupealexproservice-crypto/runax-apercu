/**
 * Partenaires des challenges collectifs (docs/partenaires.md) : marques et accords, ce qui s'affiche avec un challenge,
 * lots, codes, espace partenaire, et demandes reçues par le formulaire public. Les tirages sont dans ./concours.ts.
 *
 * Une marque ne s'affiche qu'avec un accord signé et un partenariat approuvé. Son espace ne montre que des sommes, rien
 * sous SEUIL_PUBLIC personnes, et jamais un nom, une adresse, une sortie ou une donnée de santé.
 */
import { randomUUID } from 'node:crypto';
import type { ActionAudit, TypeCibleAudit } from '@/lib/domain/audit';
import { semainesDeCampagne, type SemaineCampagne } from '@/lib/domain/campagnes';
import type { Vue } from '@/lib/domain/communaute';
import { normaliserPseudo } from '@/lib/domain/comptes';
import { lireReglesConcours, TIRAGE_FINAL, type ReglesConcours } from '@/lib/domain/concours';
import { jourDans } from '@/lib/domain/fuseaux';
import {
  ACCORD_DEMANDE,
  chiffreAgrege,
  manquesDuPartenariat,
  phaseAvantage,
  validerAccord,
  validerAvantage,
  validerDemande,
  validerLot,
  validerMarque,
  validerPartenariat,
  validerUtilisations,
  type AccesAvantage,
  type ManquePartenariat,
  type PhaseAvantage,
  type SaisieAccord,
  type SaisieAvantage,
  type SaisieDemande,
  type SaisieLot,
  type SaisieMarque,
  type SaisiePartenariat,
} from '@/lib/domain/partenaires';
import { dateDuJour, type Resultat } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { exigerEquipe } from './acces-equipe';
import { noterEvenement } from './audit';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type {
  AvantageStocke,
  CampagneStockee,
  DemandePartenariatStockee,
  LotStocke,
  MarqueStockee,
  PartenariatStocke,
} from './modele-decrit';

const MARQUE_INTROUVABLE = 'Cette marque est introuvable : rouvrez la liste.';
const PARTENARIAT_INTROUVABLE = 'Ce partenariat est introuvable : rouvrez la fiche.';
const CONCOURS_OUVERT = 'Le concours de ce challenge est ouvert : ses lots ne changent plus.';

function valide<T>(validation: Resultat<T>): T {
  if (!validation.ok) throw new ErreurMetier(validation.erreurs[0]?.message ?? 'Saisie incomplète.');
  return validation.valeur;
}

async function marqueVerrouillee(d: Depots, id: string): Promise<MarqueStockee> {
  const marque = await d.marques.trouver({ id }, { verrouiller: true });
  if (!marque) throw new ErreurMetier(MARQUE_INTROUVABLE);
  return marque;
}

/** La marque se verrouille avant son partenariat : un accord ne se termine pas pendant une approbation. */
async function partenariatVerrouille(
  d: Depots,
  id: string,
): Promise<{ marque: MarqueStockee; partenariat: PartenariatStocke }> {
  const lu = await d.partenariats.trouver({ id });
  if (!lu) throw new ErreurMetier(PARTENARIAT_INTROUVABLE);
  const marque = await marqueVerrouillee(d, lu.marqueId);
  const partenariat = await d.partenariats.trouver({ id }, { verrouiller: true });
  if (!partenariat) throw new ErreurMetier(PARTENARIAT_INTROUVABLE);
  return { marque, partenariat };
}

function tracer(
  d: Depots,
  action: ActionAudit,
  acteurId: string,
  cibleType: TypeCibleAudit,
  cibleId: string,
  maintenant: Date,
) {
  return noterEvenement(d, { action, acteurId, acteurRole: 'administrateur', cibleType, cibleId }, maintenant);
}

// Marques et accords : gestes de l'équipe.

/** Fiche d'une marque, à l'étude tant qu'aucun accord n'est signé. */
export async function creerMarque(
  vue: Vue,
  saisie: SaisieMarque,
  { demonstration = false }: { demonstration?: boolean },
  options?: OptionsStockage,
): Promise<string> {
  exigerEquipe(vue);
  const valeur = valide(validerMarque(saisie));
  const instant = maintenantDe(options).toISOString();
  const id = randomUUID();
  await stockageDe(options).transaction((d) =>
    d.marques.inserer({
      id,
      ...valeur,
      statut: 'prospect',
      demonstration,
      accordLe: null,
      accordReference: null,
      termineeLe: null,
      creeLe: instant,
      modifieLe: instant,
    }),
  );
  return id;
}

export async function modifierMarque(
  vue: Vue,
  marqueId: string,
  saisie: SaisieMarque,
  options?: OptionsStockage,
): Promise<void> {
  exigerEquipe(vue);
  const valeur = valide(validerMarque(saisie));
  const modifieLe = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    await marqueVerrouillee(d, marqueId);
    await d.marques.modifier({ id: marqueId }, { ...valeur, modifieLe });
  });
}

/** Note un accord signé, ou son renouvellement. Le document reste chez l'équipe : seule sa référence est gardée. */
export async function signerAccord(
  vue: Vue,
  marqueId: string,
  saisie: SaisieAccord,
  options?: OptionsStockage,
): Promise<void> {
  const acteurId = exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  const accord = valide(validerAccord(saisie, dateDuJour(maintenant)));
  await stockageDe(options).transaction(async (d) => {
    await marqueVerrouillee(d, marqueId);
    await d.marques.modifier(
      { id: marqueId },
      { ...accord, statut: 'active', termineeLe: null, modifieLe: maintenant.toISOString() },
    );
    await tracer(d, 'marque.signer', acteurId, 'marque', marqueId, maintenant);
  });
}

/** Fin d'un accord : la marque quitte les pages publiques et ses accès se ferment. */
export async function terminerAccord(vue: Vue, marqueId: string, options?: OptionsStockage): Promise<void> {
  const acteurId = exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  const instant = maintenant.toISOString();
  await stockageDe(options).transaction(async (d) => {
    const marque = await marqueVerrouillee(d, marqueId);
    if (marque.statut !== 'active') throw new ErreurMetier('Cette marque n’a pas d’accord en cours.');
    await d.marques.modifier({ id: marqueId }, { statut: 'terminee', termineeLe: instant, modifieLe: instant });
    await d.marqueAcces.supprimer({ marqueId });
    await tracer(d, 'marque.terminer', acteurId, 'marque', marqueId, maintenant);
  });
}

/** Ouvre l'espace d'une marque à un compte du site, désigné par son pseudo entier. */
export async function ouvrirAcces(
  vue: Vue,
  marqueId: string,
  pseudo: string,
  options?: OptionsStockage,
): Promise<void> {
  const acteurId = exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    const marque = await marqueVerrouillee(d, marqueId);
    if (marque.statut !== 'active') throw new ErreurMetier('Un accès s’ouvre après un accord signé.');
    const usager = await d.usagers.parPseudoNormalise(normaliserPseudo(pseudo));
    if (!usager) throw new ErreurMetier('Aucun compte ne porte ce pseudo : écrivez-le en entier.');
    if (usager.courrielVerifieLe === null) throw new ErreurMetier('Ce compte n’a pas confirmé son adresse courriel.');
    const ouvert = await d.marqueAcces.insererSiNouveau({
      marqueId,
      usagerId: usager.id,
      ouvertLe: maintenant.toISOString(),
      ouvertParId: acteurId,
    });
    if (!ouvert) throw new ErreurMetier('Ce compte a déjà accès à cette marque.');
    await tracer(d, 'marque.ouvrir-acces', acteurId, 'marque', marqueId, maintenant);
  });
}

export async function fermerAcces(
  vue: Vue,
  marqueId: string,
  usagerId: string,
  options?: OptionsStockage,
): Promise<void> {
  const acteurId = exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    const fermes = await d.marqueAcces.supprimer({ marqueId, usagerId });
    if (fermes === 0) throw new ErreurMetier('Cet accès est déjà fermé.');
    await tracer(d, 'marque.fermer-acces', acteurId, 'marque', marqueId, maintenant);
  });
}

// Partenariats : une marque et un challenge.

/** Un exemple ne se relie qu'à un exemple : aucune vraie page ne nomme une marque inventée, ni l'inverse. */
export async function proposerPartenariat(
  vue: Vue,
  marqueId: string,
  campagneId: string,
  options?: OptionsStockage,
): Promise<string> {
  exigerEquipe(vue);
  const instant = maintenantDe(options).toISOString();
  const id = randomUUID();
  await stockageDe(options).transaction(async (d) => {
    const marque = await marqueVerrouillee(d, marqueId);
    const campagne = await d.campagnes.trouver({ id: campagneId });
    if (!campagne) throw new ErreurMetier('Ce challenge est introuvable : rouvrez la fiche.');
    if (marque.demonstration !== campagne.demonstration) {
      throw new ErreurMetier('Une marque d’exemple va avec un challenge d’exemple, une vraie marque avec un vrai.');
    }
    const nouveau = await d.partenariats.insererSiNouveau({
      id,
      marqueId,
      campagneId,
      statut: 'propose',
      texteFr: '',
      texteEn: '',
      brief: '',
      approuveLe: null,
      creeLe: instant,
      modifieLe: instant,
    });
    if (!nouveau) throw new ErreurMetier('Cette marque et ce challenge sont déjà reliés.');
  });
  return id;
}

const NOMS_MANQUES: Record<ManquePartenariat, string> = {
  accord: 'accord signé',
  texteFr: 'texte français',
  texteEn: 'texte anglais',
};

export function nomsDesManques(manques: readonly ManquePartenariat[]): string {
  return new Intl.ListFormat('fr-CA', { type: 'conjunction' }).format(manques.map((manque) => NOMS_MANQUES[manque]));
}

export async function modifierPartenariat(
  vue: Vue,
  partenariatId: string,
  saisie: SaisiePartenariat,
  options?: OptionsStockage,
): Promise<void> {
  exigerEquipe(vue);
  const valeur = valide(validerPartenariat(saisie));
  const modifieLe = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    const { partenariat } = await partenariatVerrouille(d, partenariatId);
    const vides = manquesDuPartenariat({ statut: 'active' }, valeur);
    if (partenariat.statut === 'approuve' && vides.length > 0) {
      throw new ErreurMetier(`Un partenariat approuvé garde ses textes. Il manque : ${nomsDesManques(vides)}.`);
    }
    await d.partenariats.modifier({ id: partenariatId }, { ...valeur, modifieLe });
  });
}

/** Rend le partenariat visible sur la page du challenge, dès que celui-ci est publié. */
export async function approuverPartenariat(vue: Vue, partenariatId: string, options?: OptionsStockage): Promise<void> {
  const acteurId = exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  const instant = maintenant.toISOString();
  await stockageDe(options).transaction(async (d) => {
    const { marque, partenariat } = await partenariatVerrouille(d, partenariatId);
    if (partenariat.statut === 'approuve') throw new ErreurMetier('Ce partenariat est déjà approuvé.');
    const manques = manquesDuPartenariat(marque, partenariat);
    if (manques.length > 0) {
      throw new ErreurMetier(`Avant d’approuver, il manque : ${nomsDesManques(manques)}.`);
    }
    await d.partenariats.modifier(
      { id: partenariatId },
      { statut: 'approuve', approuveLe: instant, modifieLe: instant },
    );
    await tracer(d, 'partenariat.approuver', acteurId, 'partenariat', partenariatId, maintenant);
  });
}

/** Retire le partenariat des pages : son texte, ses lots et ses codes ne se lisent plus. */
export async function retirerPartenariat(vue: Vue, partenariatId: string, options?: OptionsStockage): Promise<void> {
  const acteurId = exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    const { partenariat } = await partenariatVerrouille(d, partenariatId);
    if (partenariat.statut === 'retire') throw new ErreurMetier('Ce partenariat est déjà retiré.');
    await d.partenariats.modifier(
      { id: partenariatId },
      { statut: 'retire', approuveLe: null, modifieLe: maintenant.toISOString() },
    );
    await tracer(d, 'partenariat.retirer', acteurId, 'partenariat', partenariatId, maintenant);
  });
}

// Lots et codes.

async function exigerLotsModifiables(d: Depots, campagneId: string): Promise<void> {
  // Même verrou que l'ouverture d'un concours et que ses tirages (./concours.ts).
  const concours = await d.concours.trouver({ campagneId }, { verrouiller: true });
  if (concours && concours.ouvertLe !== null) throw new ErreurMetier(CONCOURS_OUVERT);
}

/** Vrai si l'un de ces champs change : la confirmation portait sur ce qui était écrit. */
function change<T extends object>(avant: T, apres: Partial<T>): boolean {
  return (Object.keys(apres) as (keyof T)[]).some((champ) => avant[champ] !== apres[champ]);
}

const NON_CONFIRME = { confirmeLe: null, confirmePar: null } as const;

/** Ajoute un lot, ou corrige celui dont l'identifiant est donné. Le corriger retire sa confirmation. */
export async function enregistrerLot(
  vue: Vue,
  partenariatId: string,
  lotId: string | null,
  saisie: SaisieLot,
  options?: OptionsStockage,
): Promise<string> {
  exigerEquipe(vue);
  const modifieLe = maintenantDe(options).toISOString();
  return stockageDe(options).transaction(async (d) => {
    const { partenariat } = await partenariatVerrouille(d, partenariatId);
    const campagne = await d.campagnes.trouver({ id: partenariat.campagneId });
    if (!campagne) throw new ErreurMetier(PARTENARIAT_INTROUVABLE);
    const valeur = valide(validerLot(saisie, semainesDeCampagne(campagne.debut, campagne.fin).length));
    await exigerLotsModifiables(d, campagne.id);
    if (lotId === null) {
      const id = randomUUID();
      await d.lots.inserer({ id, partenariatId, ...valeur, ...NON_CONFIRME, creeLe: modifieLe, modifieLe });
      return id;
    }
    const avant = await d.lots.trouver({ id: lotId, partenariatId }, { verrouiller: true });
    if (!avant) throw new ErreurMetier('Ce lot est introuvable : rouvrez la fiche.');
    if (change(avant, valeur)) await d.lots.modifier({ id: lotId }, { ...valeur, ...NON_CONFIRME, modifieLe });
    return lotId;
  });
}

export async function supprimerLot(vue: Vue, lotId: string, options?: OptionsStockage): Promise<void> {
  exigerEquipe(vue);
  await stockageDe(options).transaction(async (d) => {
    const lot = await d.lots.trouver({ id: lotId });
    if (!lot) throw new ErreurMetier('Ce lot est introuvable : rouvrez la fiche.');
    const { partenariat } = await partenariatVerrouille(d, lot.partenariatId);
    await exigerLotsModifiables(d, partenariat.campagneId);
    await d.lots.supprimer({ id: lotId });
  });
}

/** Ajoute un code, ou corrige celui dont l'identifiant est donné. Le corriger retire sa confirmation. */
export async function enregistrerAvantage(
  vue: Vue,
  partenariatId: string,
  avantageId: string | null,
  saisie: SaisieAvantage,
  options?: OptionsStockage,
): Promise<string> {
  exigerEquipe(vue);
  const valeur = valide(validerAvantage(saisie));
  const modifieLe = maintenantDe(options).toISOString();
  return stockageDe(options).transaction(async (d) => {
    await partenariatVerrouille(d, partenariatId);
    if (avantageId === null) {
      const id = randomUUID();
      await d.avantages.inserer({
        id,
        partenariatId,
        ...valeur,
        ...NON_CONFIRME,
        utilisations: null,
        utilisationsLe: null,
        creeLe: modifieLe,
        modifieLe,
      });
      return id;
    }
    const avant = await d.avantages.trouver({ id: avantageId, partenariatId }, { verrouiller: true });
    if (!avant) throw new ErreurMetier('Ce code est introuvable : rouvrez la fiche.');
    if (change(avant, valeur)) {
      await d.avantages.modifier({ id: avantageId }, { ...valeur, ...NON_CONFIRME, modifieLe });
    }
    return avantageId;
  });
}

export async function supprimerAvantage(vue: Vue, avantageId: string, options?: OptionsStockage): Promise<void> {
  exigerEquipe(vue);
  await stockageDe(options).transaction(async (d) => {
    const retires = await d.avantages.supprimer({ id: avantageId });
    if (retires === 0) throw new ErreurMetier('Ce code est introuvable : rouvrez la fiche.');
  });
}

/** Qui agit sur un lot ou un code : l'équipe, ou un compte à qui la marque est ouverte. Toute autre personne ignore qu'il existe. */
async function auteurDuGeste(d: Depots, vue: Vue, partenariatId: string | undefined): Promise<'marque' | 'equipe'> {
  const introuvable = ErreurMetier.traduite('partners.notFound');
  if (vue.usagerId === null || partenariatId === undefined) throw introuvable;
  if (vue.estAdmin) return 'equipe';
  const marqueId = (await d.partenariats.trouver({ id: partenariatId }))?.marqueId;
  if (marqueId === undefined || !(await d.marqueAcces.trouver({ marqueId, usagerId: vue.usagerId }))) throw introuvable;
  return 'marque';
}

/** La marque confirme qu'un lot ou un code est disponible ; l'équipe aussi, d'après un écrit de la marque. */
export async function confirmer(
  vue: Vue,
  { type, id, confirme }: { type: 'lot' | 'avantage'; id: string; confirme: boolean },
  options?: OptionsStockage,
): Promise<void> {
  const instant = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    const partenariatId =
      type === 'lot'
        ? (await d.lots.trouver({ id }, { verrouiller: true }))?.partenariatId
        : (await d.avantages.trouver({ id }, { verrouiller: true }))?.partenariatId;
    const confirmePar = await auteurDuGeste(d, vue, partenariatId);
    const champs = confirme ? { confirmeLe: instant, confirmePar } : NON_CONFIRME;
    if (type === 'lot') await d.lots.modifier({ id }, champs);
    else await d.avantages.modifier({ id }, champs);
  });
}

/** Nombre d'utilisations d'un code, tel que la marque le donne : le site ne le mesure pas. */
export async function noterUtilisations(
  vue: Vue,
  avantageId: string,
  brut: string,
  options?: OptionsStockage,
): Promise<void> {
  const utilisationsLe = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    const avantage = await d.avantages.trouver({ id: avantageId }, { verrouiller: true });
    await auteurDuGeste(d, vue, avantage?.partenariatId);
    const utilisations = validerUtilisations(brut);
    if (utilisations === null) throw ErreurMetier.traduite('partners.usesInvalid');
    await d.avantages.modifier({ id: avantageId }, { utilisations, utilisationsLe });
  });
}

// Ce que lisent le public et les personnes inscrites.

export interface PartenairePublic {
  id: string;
  nom: string;
  site: string | null;
  demonstration: boolean;
  texteFr: string;
  texteEn: string;
}

export interface LotPublic {
  id: string;
  marque: string;
  semaine: number;
  titreFr: string;
  titreEn: string;
  detailsFr: string;
  detailsEn: string;
  quantite: number;
  valeurCents: number | null;
}

export interface OffrePublique {
  id: string;
  marque: string;
  titreFr: string;
  titreEn: string;
  conditionsFr: string;
  conditionsEn: string;
  debut: string;
  fin: string;
  phase: PhaseAvantage;
  acces: AccesAvantage;
  /** Le code, pour une personne inscrite qui l'a demandé ; null pour toute autre. */
  code: string | null;
  /** La personne connectée peut le demander maintenant. */
  peutLire: boolean;
}

/** Lots dans l'ordre des tirages : les semaines, puis le final. */
function parTirage(lots: readonly LotStocke[]): LotStocke[] {
  const rang = ({ semaine }: LotStocke) => (semaine === TIRAGE_FINAL ? Infinity : semaine);
  return [...lots].sort((a, b) => (rang(a) === rang(b) ? 0 : rang(a) - rang(b)));
}

export interface PartenairesDuChallenge {
  partenaires: PartenairePublic[];
  avantages: OffrePublique[];
  /** Lots d'un concours ouvert, ou d'un exemple sans rien à gagner ; vide sinon. */
  lots: LotPublic[];
  regles: ReglesConcours | null;
}

const RIEN: PartenairesDuChallenge = { partenaires: [], avantages: [], lots: [], regles: null };

interface PartenariatVisible {
  marque: MarqueStockee;
  partenariat: PartenariatStocke;
}

/** Partenariats approuvés d'une marque à l'accord signé, dans l'ordre où ils ont été proposés. */
export async function partenariatsVisibles(d: Depots, campagneId: string): Promise<PartenariatVisible[]> {
  const partenariats = await d.partenariats.liste({ campagneId, statut: 'approuve' });
  const marques = await d.marques.liste({ id: partenariats.map((p) => p.marqueId), statut: 'active' });
  return partenariats.flatMap((partenariat) => {
    const marque = marques.find((m) => m.id === partenariat.marqueId);
    return marque ? [{ marque, partenariat }] : [];
  });
}

/** Ce qu'il manque à une personne pour lire un code ouvert ; null si rien. */
async function obstacle(
  d: Depots,
  { acces }: { acces: AccesAvantage },
  campagneId: string,
  usagerId: string,
): Promise<'inscription' | 'sortie' | null> {
  const inscription = await d.campagneInscriptions.trouver({ campagneId, usagerId, statut: 'active' });
  if (!inscription) return 'inscription';
  if (acces === 'inscrits') return null;
  const comptees = await d.campagneContributions.compter({ campagneId, usagerId, statut: 'comptee' });
  return comptees > 0 ? null : 'sortie';
}

/** Partenaires d'un challenge, avec ses codes et, s'il y a lieu, ses lots. Un brouillon ne se lit que par l'équipe. */
export async function partenairesDuChallenge(
  campagneId: string,
  vue: Vue,
  options?: OptionsStockage,
): Promise<PartenairesDuChallenge> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).lire(async (d) => {
    const campagne = await d.campagnes.trouver({ id: campagneId });
    if (!campagne || (campagne.statut === 'brouillon' && !vue.estAdmin)) return RIEN;
    const visibles = await partenariatsVisibles(d, campagneId);
    const nomDe = new Map(visibles.map(({ marque, partenariat }) => [partenariat.id, marque.nom]));
    const partenariatId = [...nomDe.keys()];
    const concours = await d.concours.trouver({ campagneId });
    const avecLots = campagne.demonstration || (concours?.ouvertLe ?? null) !== null;
    const lots = avecLots ? (await d.lots.liste({ partenariatId })).filter((lot) => lot.confirmeLe !== null) : [];
    const jour = jourDans(maintenant, campagne.fuseau);
    const avantages: OffrePublique[] = [];
    for (const avantage of await d.avantages.liste({ partenariatId })) {
      if (avantage.confirmeLe === null) continue;
      const phase = phaseAvantage(avantage, jour);
      const libre =
        vue.usagerId !== null && phase === 'ouvert' && (await obstacle(d, avantage, campagneId, vue.usagerId)) === null;
      const lu =
        libre && (await d.codesRemis.trouver({ avantageId: avantage.id, usagerId: vue.usagerId as string })) !== null;
      avantages.push({
        id: avantage.id,
        marque: nomDe.get(avantage.partenariatId) ?? '',
        titreFr: avantage.titreFr,
        titreEn: avantage.titreEn,
        conditionsFr: avantage.conditionsFr,
        conditionsEn: avantage.conditionsEn,
        debut: avantage.debut,
        fin: avantage.fin,
        phase,
        acces: avantage.acces,
        code: lu ? avantage.code : null,
        peutLire: libre && !lu,
      });
    }
    return {
      partenaires: visibles.map(({ marque, partenariat }) => ({
        id: marque.id,
        nom: marque.nom,
        site: marque.site,
        demonstration: marque.demonstration,
        texteFr: partenariat.texteFr,
        texteEn: partenariat.texteEn,
      })),
      avantages,
      lots: parTirage(lots).map((lot) => ({
        id: lot.id,
        marque: nomDe.get(lot.partenariatId) ?? '',
        semaine: lot.semaine,
        titreFr: lot.titreFr,
        titreEn: lot.titreEn,
        detailsFr: lot.detailsFr,
        detailsEn: lot.detailsEn,
        quantite: lot.quantite,
        valeurCents: lot.valeurCents,
      })),
      regles: lots.length > 0 && concours ? lireReglesConcours(concours.regles) : null,
    };
  });
}

/** Donne un code à une personne inscrite, et le note une fois : la marque lit ensuite un nombre, jamais qui. */
export async function lireCode(usagerId: string, avantageId: string, options?: OptionsStockage): Promise<string> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).transaction(async (d) => {
    const introuvable = ErreurMetier.traduite('partners.notFound');
    const avantage = await d.avantages.trouver({ id: avantageId });
    if (!avantage || avantage.confirmeLe === null) throw introuvable;
    const partenariat = await d.partenariats.trouver({ id: avantage.partenariatId, statut: 'approuve' });
    const marque = partenariat && (await d.marques.trouver({ id: partenariat.marqueId, statut: 'active' }));
    const campagne = partenariat && (await d.campagnes.trouver({ id: partenariat.campagneId }));
    if (!marque || !campagne || campagne.statut === 'brouillon') throw introuvable;
    const phase = phaseAvantage(avantage, jourDans(maintenant, campagne.fuseau));
    const manque = await obstacle(d, avantage, campagne.id, usagerId);
    if (manque === 'inscription') throw ErreurMetier.traduite('partners.codeNeedsEnrolment');
    if (phase === 'a-venir') throw ErreurMetier.traduite('partners.codeNotOpen');
    if (phase === 'fini') throw ErreurMetier.traduite('partners.codeOver');
    if (manque === 'sortie') throw ErreurMetier.traduite('partners.codeNeedsRun');
    await d.codesRemis.insererSiNouveau({ avantageId, usagerId, remisLe: maintenant.toISOString() });
    return avantage.code;
  });
}

export interface MarquePublique {
  id: string;
  nom: string;
  site: string | null;
  presentationFr: string;
  presentationEn: string;
  challenges: { slug: string; titreFr: string; titreEn: string }[];
}

/** Marques qui soutiennent un challenge publié. Une marque d'exemple n'y figure jamais : ce n'est pas un partenaire. */
export async function pagePartenaires(options?: OptionsStockage): Promise<{ marques: MarquePublique[] }> {
  return stockageDe(options).lire(async (d) => {
    const marques = await d.marques.liste({ statut: 'active', demonstration: false });
    const partenariats = await d.partenariats.liste({ marqueId: marques.map((m) => m.id), statut: 'approuve' });
    const campagnes = await d.campagnes.liste({
      id: partenariats.map((p) => p.campagneId),
      statut: ['publiee', 'archivee'],
    });
    return {
      marques: marques.flatMap(({ id, nom, site, presentationFr, presentationEn }) => {
        const siens = partenariats.filter((p) => p.marqueId === id).map((p) => p.campagneId);
        const challenges = campagnes
          .filter((c) => siens.includes(c.id))
          .map(({ slug, titreFr, titreEn }) => ({ slug, titreFr, titreEn }));
        return challenges.length > 0 ? [{ id, nom, site, presentationFr, presentationEn, challenges }] : [];
      }),
    };
  });
}

// Espace partenaire : des sommes, jamais une personne.

/** Null : moins de SEUIL_PUBLIC personnes. */
export interface ChiffresPartenaire {
  inscrits: number | null;
  /** Personnes inscrites avec au moins une sortie comptée. */
  actifs: number | null;
  sorties: number | null;
  metres: number | null;
}

export interface PartenariatDeMarque {
  id: string;
  statut: PartenariatStocke['statut'];
  texteFr: string;
  texteEn: string;
  brief: string;
  challenge: {
    slug: string;
    titreFr: string;
    titreEn: string;
    debut: string;
    fin: string;
    publie: boolean;
  };
  chiffres: ChiffresPartenaire;
  /** Semaines closes : personnes qui les ont validées. */
  semaines: { numero: number; debut: string; fin: string; validees: number | null }[];
  lots: LotStocke[];
  avantages: (AvantageStocke & { phase: PhaseAvantage; remis: number | null })[];
}

export interface EspaceDeMarque {
  id: string;
  nom: string;
  site: string | null;
  demonstration: boolean;
  accordLe: string;
  partenariats: PartenariatDeMarque[];
}

async function chiffresDe(d: Depots, campagneId: string): Promise<ChiffresPartenaire> {
  const inscrits = await d.campagneInscriptions.compter({ campagneId, statut: 'active' });
  const personnes = await d.campagneContributions.grouper('usagerId', 'metres', { campagneId, statut: 'comptee' });
  const actifs = chiffreAgrege(personnes.length);
  const compteur = actifs === null ? null : await d.campagneCompteurs.trouver({ campagneId });
  return {
    inscrits: chiffreAgrege(inscrits),
    actifs,
    sorties: compteur?.activites ?? null,
    metres: compteur?.metres ?? null,
  };
}

async function partenariatDeMarque(
  d: Depots,
  partenariat: PartenariatStocke,
  campagne: CampagneStockee,
  maintenant: Date,
): Promise<PartenariatDeMarque> {
  const jour = jourDans(maintenant, campagne.fuseau);
  const avantages: PartenariatDeMarque['avantages'] = [];
  for (const avantage of await d.avantages.liste({ partenariatId: partenariat.id })) {
    const remis = chiffreAgrege(await d.codesRemis.compter({ avantageId: avantage.id }));
    avantages.push({ ...avantage, phase: phaseAvantage(avantage, jour), remis });
  }
  const semaines = await d.campagnePeriodes.liste({ campagneId: campagne.id, etat: 'close' });
  return {
    id: partenariat.id,
    statut: partenariat.statut,
    texteFr: partenariat.texteFr,
    texteEn: partenariat.texteEn,
    brief: partenariat.brief,
    challenge: {
      slug: campagne.slug,
      titreFr: campagne.titreFr,
      titreEn: campagne.titreEn,
      debut: campagne.debut,
      fin: campagne.fin,
      publie: campagne.statut !== 'brouillon',
    },
    chiffres: await chiffresDe(d, campagne.id),
    semaines: semaines.map(({ numero, debut, fin, admissibles }) => ({
      numero,
      debut,
      fin,
      validees: chiffreAgrege(admissibles ?? 0),
    })),
    lots: parTirage(await d.lots.liste({ partenariatId: partenariat.id })),
    avantages,
  };
}

/** Marques ouvertes à ce compte ; vide sans accès, ou une fois l'accord terminé. */
export async function espacePartenaire(usagerId: string, options?: OptionsStockage): Promise<EspaceDeMarque[]> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).lire(async (d) => {
    const acces = await d.marqueAcces.liste({ usagerId });
    const marques = await d.marques.liste({ id: acces.map((a) => a.marqueId), statut: 'active' });
    const espaces: EspaceDeMarque[] = [];
    for (const { id, nom, site, demonstration, accordLe } of marques) {
      const partenariats: PartenariatDeMarque[] = [];
      for (const partenariat of await d.partenariats.liste({ marqueId: id })) {
        const campagne = await d.campagnes.trouver({ id: partenariat.campagneId });
        if (campagne) partenariats.push(await partenariatDeMarque(d, partenariat, campagne, maintenant));
      }
      espaces.push({ id, nom, site, demonstration, accordLe: accordLe ?? '', partenariats });
    }
    return espaces;
  });
}

// Pages de l'équipe.

export interface LigneMarque extends MarqueStockee {
  challenges: string[];
  acces: number;
}

export async function marquesPourEquipe(
  vue: Vue,
  options?: OptionsStockage,
): Promise<{ marques: LigneMarque[]; demandes: DemandePartenariatStockee[] }> {
  exigerEquipe(vue);
  return stockageDe(options).lire(async (d) => {
    const partenariats = await d.partenariats.liste();
    const campagnes = await d.campagnes.liste({ id: partenariats.map((p) => p.campagneId) });
    const acces = await d.marqueAcces.liste();
    return {
      marques: (await d.marques.liste()).map((marque) => ({
        ...marque,
        challenges: partenariats
          .filter((p) => p.marqueId === marque.id && p.statut !== 'retire')
          .flatMap((p) => campagnes.find((c) => c.id === p.campagneId)?.titreFr ?? []),
        acces: acces.filter((a) => a.marqueId === marque.id).length,
      })),
      demandes: await d.demandesPartenariat.liste({}, { recentes: true }),
    };
  });
}

export interface FichePartenariat extends PartenariatStocke {
  campagne: Pick<CampagneStockee, 'id' | 'slug' | 'titreFr' | 'statut' | 'debut' | 'fin'>;
  semaines: SemaineCampagne[];
  manques: ManquePartenariat[];
  lots: LotStocke[];
  avantages: (AvantageStocke & { remis: number })[];
}

export interface FicheMarque extends MarqueStockee {
  acces: { usagerId: string; pseudo: string; ouvertLe: string }[];
  partenariats: FichePartenariat[];
  /** Challenges qu'on peut encore relier à cette marque. */
  campagnesLibres: { id: string; titreFr: string; statut: CampagneStockee['statut'] }[];
}

export async function marquePourEquipe(
  vue: Vue,
  marqueId: string,
  options?: OptionsStockage,
): Promise<FicheMarque | null> {
  exigerEquipe(vue);
  return stockageDe(options).lire(async (d) => {
    const marque = await d.marques.trouver({ id: marqueId });
    if (!marque) return null;
    const acces = await d.marqueAcces.liste({ marqueId });
    const comptes = await d.usagers.parIds(acces.map((a) => a.usagerId));
    const campagnes = await d.campagnes.liste();
    const partenariats: FichePartenariat[] = [];
    for (const partenariat of await d.partenariats.liste({ marqueId })) {
      const campagne = campagnes.find((c) => c.id === partenariat.campagneId);
      if (!campagne) continue;
      const { id, slug, titreFr, statut, debut, fin } = campagne;
      const avantages: FichePartenariat['avantages'] = [];
      for (const avantage of await d.avantages.liste({ partenariatId: partenariat.id })) {
        avantages.push({ ...avantage, remis: await d.codesRemis.compter({ avantageId: avantage.id }) });
      }
      partenariats.push({
        ...partenariat,
        campagne: { id, slug, titreFr, statut, debut, fin },
        semaines: semainesDeCampagne(debut, fin),
        manques: manquesDuPartenariat(marque, partenariat),
        lots: parTirage(await d.lots.liste({ partenariatId: partenariat.id })),
        avantages,
      });
    }
    return {
      ...marque,
      acces: acces.map(({ usagerId, ouvertLe }) => ({
        usagerId,
        pseudo: comptes.find((c) => c.id === usagerId)?.pseudo ?? '',
        ouvertLe,
      })),
      partenariats,
      campagnesLibres: campagnes
        .filter(
          (c) =>
            c.statut !== 'archivee' &&
            c.demonstration === marque.demonstration &&
            !partenariats.some((p) => p.campagneId === c.id),
        )
        .map(({ id, titreFr, statut }) => ({ id, titreFr, statut })),
    };
  });
}

// Demandes reçues par le formulaire public.

/** Garde une demande, avec la version de l'accord lu. Aucun courriel ne part : l'équipe la lit dans l'administration. */
export async function envoyerDemande(
  saisie: SaisieDemande,
  langue: Locale,
  options?: OptionsStockage,
): Promise<string> {
  const valeur = valide(validerDemande(saisie));
  const id = randomUUID();
  await stockageDe(options).transaction((d) =>
    d.demandesPartenariat.inserer({
      id,
      ...valeur,
      langue,
      accordVersion: ACCORD_DEMANDE.version,
      statut: 'nouvelle',
      recueLe: maintenantDe(options).toISOString(),
      traiteeLe: null,
    }),
  );
  return id;
}

const DEMANDE_INTROUVABLE = 'Cette demande est introuvable : rouvrez la liste.';

export async function traiterDemande(vue: Vue, id: string, options?: OptionsStockage): Promise<void> {
  exigerEquipe(vue);
  const traiteeLe = maintenantDe(options).toISOString();
  const traitees = await stockageDe(options).transaction((d) =>
    d.demandesPartenariat.modifier({ id, statut: 'nouvelle' }, { statut: 'traitee', traiteeLe }),
  );
  if (traitees === 0) throw new ErreurMetier(DEMANDE_INTROUVABLE);
}

/** Supprime une demande, à la demande de la personne ou une fois répondu. */
export async function supprimerDemande(vue: Vue, id: string, options?: OptionsStockage): Promise<void> {
  const acteurId = exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    if ((await d.demandesPartenariat.supprimer({ id })) === 0) throw new ErreurMetier(DEMANDE_INTROUVABLE);
    await tracer(d, 'demande.supprimer', acteurId, 'demande', id, maintenant);
  });
}

// Export d'un compte.

export async function partenairesPourExport(d: Depots, usagerId: string): Promise<Record<string, unknown>> {
  const acces = await d.marqueAcces.liste({ usagerId });
  const lus = await d.codesRemis.liste({ usagerId });
  const avantages = await d.avantages.liste({ id: lus.map((code) => code.avantageId) });
  const partenariats = await d.partenariats.liste({ id: avantages.map((a) => a.partenariatId) });
  const marques = await d.marques.liste({
    id: [...acces.map((a) => a.marqueId), ...partenariats.map((p) => p.marqueId)],
  });
  const nomDe = (marqueId: string | undefined) => marques.find((m) => m.id === marqueId)?.nom ?? null;
  const tires = await d.gagnants.liste({ usagerId });
  const tirages = await d.tirages.liste({ id: tires.map((g) => g.tirageId) });
  const campagnes = await d.campagnes.liste({ id: tirages.map((t) => t.campagneId) });
  const lots = await d.lots.liste({ id: tires.map((g) => g.lotId) });
  return {
    acces: acces.map(({ marqueId, ouvertLe }) => ({ marque: nomDe(marqueId), ouvertLe })),
    codesLus: lus.map(({ avantageId, remisLe }) => {
      const avantage = avantages.find((a) => a.id === avantageId);
      const partenariat = partenariats.find((p) => p.id === avantage?.partenariatId);
      return { marque: nomDe(partenariat?.marqueId), offre: avantage?.titreFr ?? null, luLe: remisLe };
    }),
    // Un essai de l'équipe ne donne aucun lot, et personne n'en est prévenu.
    tirages: tires.map((tire) => {
      const tirage = tirages.find((t) => t.id === tire.tirageId);
      return {
        challenge: campagnes.find((c) => c.id === tirage?.campagneId)?.titreFr ?? null,
        semaine: tirage?.semaine === 0 ? 'tirage final' : (tirage?.semaine ?? null),
        nature: tirage?.nature === 'reel' ? 'réel' : 'essai de l’équipe',
        lot: lots.find((l) => l.id === tire.lotId)?.titreFr ?? null,
        etat: tire.statut,
        faitLe: tirage?.faitLe ?? null,
      };
    }),
  };
}
