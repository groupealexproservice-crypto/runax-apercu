/**
 * Échéance des entrées du journal : ce qui POURRAIT expirer, et le point de départ signé qui permettrait de le prouver. La
 * règle est celle de conservation.ts ; s'y ajoute ce qui tient à une suite d'entrées : le geste entier, et l'ancre.
 *
 * Simulation seulement. Rien ici n'efface, et aucune commande ni tâche de l'application n'appelle ce fichier. La durée est une
 * hypothèse technique, à valider (docs/operations/sec-p0b-support-et-conservation.md). Au moindre doute, tout est gardé.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Ancre } from './ancres';
import { DUREE_HYPOTHESE_JOURS, joursEcoules, motifsDeGarder, type CopieVue } from './conservation';
import { defautsDeSuite, rangDeCle, trousseau, type ClesRevocations, type EntreeRevocation } from './journal';

/** Dernière entrée retirée d'un journal raccourci. La suite s'y raccroche. */
export interface Depart {
  numero: number;
  empreinte: string;
  le: string;
  etabliLe: string;
  signature: string;
}

const signature = (cles: ClesRevocations, d: Omit<Depart, 'signature'>) =>
  createHmac('sha256', cles.signature)
    .update(JSON.stringify(['runax:revocations-depart:v1', d.numero, d.empreinte, d.le, d.etabliLe]))
    .digest();

export function departValide(cles: ClesRevocations, depart: Depart): boolean {
  const lue = Buffer.from(depart.signature, 'hex');
  return trousseau(cles).some((c) => {
    const attendue = signature(c, depart);
    return lue.length === attendue.length && timingSafeEqual(lue, attendue);
  });
}

/** Une copie de la base, où qu'elle soit : fournisseur, stockage externe, poste, clone. Elle reste dans la liste. */
export interface CopieRestaurable {
  nom: string;
  /** Dernier numéro de son journal ; null : inconnu. */
  tete: number | null;
  priseLe: string;
  /** Fin établie : après, plus personne ne peut la restaurer. Null : inconnue, elle compte sans limite. */
  finRestaurabilite: string | null;
  horsSite: boolean;
}

export interface SituationJournal {
  entrees: readonly EntreeRevocation[];
  /** Entrées qui attendent encore en base. */
  enAttente: number;
  copies: readonly CopieRestaurable[];
  /** Une personne atteste que la liste contient toutes les copies, fournisseur et postes compris. */
  inventaireAtteste: boolean;
  /** Sauvegardes arrêtées : les dernières copies sont gardées plus longtemps que leur durée ordinaire. */
  sauvegardesInterrompues: boolean;
  /** Une personne qualifiée a écrit que ces preuves ne servent plus. */
  finaliteJuridiqueLevee: boolean;
  /** Reprise, enquête ou obligation en cours : raison écrite. */
  gel: string | null;
  /** Ancre gardée dans les réglages : elle doit rester dans le journal, et être récente. */
  ancre: Ancre | null;
  maintenant: Date;
  dureeJours?: number;
  margeJours?: number;
}

export interface Echeance {
  /** Dernier numéro qui pourrait expirer ; 0 : tout est gardé. */
  jusqua: number;
  /** Pourquoi tout est gardé, ou ce qui retient la suite. */
  motifs: string[];
}

export function calculerEcheance(cles: ClesRevocations, s: SituationJournal): Echeance {
  const maintenant = s.maintenant.getTime();
  const parNumero = new Map(s.entrees.map((e) => [e.numero, e]));
  const { ancre } = s;
  const designee = ancre === null ? undefined : parNumero.get(ancre.numero);
  /** Illisible si le journal de la copie est inconnu, ou s'il contient une entrée écrite après elle. */
  const priseDe = ({ tete, priseLe }: CopieRestaurable) => {
    const prise = Date.parse(priseLe);
    if (tete === 0) return prise;
    const derniere = tete === null ? undefined : parNumero.get(tete);
    return derniere && Date.parse(derniere.le) <= prise ? prise : Number.NaN;
  };
  const copies = s.copies.map((c) => ({ ...c, prise: priseDe(c) }));
  const communes = {
    maintenant,
    dureeJours: s.dureeJours,
    margeJours: s.margeJours,
    ancre: ancre && {
      ageMs: maintenant - Date.parse(designee?.le ?? ''),
      authentifiee: designee?.empreinte === ancre.empreinte && designee.le === ancre.le,
    },
    suiteVerifiee: defautsDeSuite(cles, s.entrees).length === 0,
    // Une clé absente rend déjà la suite invérifiable.
    clesPresentes: true,
    inventaireAtteste: s.inventaireAtteste,
    sauvegardesInterrompues: s.sauvegardesInterrompues,
    repriseEnCours: s.gel !== null,
    finaliteJuridiqueLevee: s.finaliteJuridiqueLevee,
    preuvesEnAttente: s.enAttente !== 0,
  };
  const motifsDe = (e: EntreeRevocation | undefined) =>
    motifsDeGarder({
      ...communes,
      retraitLe: Date.parse(e?.le ?? ''),
      copies: copies.map(({ nom, tete, prise, finRestaurabilite, horsSite }): CopieVue => {
        const fin = finRestaurabilite === null ? null : Date.parse(finRestaurabilite);
        return { nom, prise, fin, horsSite, anterieure: !(e && tete !== null && tete >= e.numero) };
      }),
    });

  // Les dates ne reculent pas d'une entrée à l'autre : la dernière dit si l'une d'elles est future.
  const doutes = motifsDe(s.entrees.at(-1)).filter((m) => m.portee === 'journal');
  if (doutes.length > 0 || ancre === null) return { jusqua: 0, motifs: doutes.map((m) => m.raison) };

  let jusqua = 0;
  for (const e of s.entrees) {
    // L'entrée que l'ancre désigne reste : sans elle, l'ancre ne prouverait plus rien.
    if (e.numero >= ancre.numero || motifsDe(e).length > 0) break;
    // Un geste ne se coupe pas en deux.
    if (e.numero === e.finLot) jusqua = e.numero;
  }
  const suivante = parNumero.get(jusqua + 1);
  const duree = s.dureeJours ?? DUREE_HYPOTHESE_JOURS;
  const agee = suivante && joursEcoules(Date.parse(suivante.le), maintenant) > duree;
  return { jusqua, motifs: agee ? ['entrées âgées retenues par une copie, l’ancre ou leur lot'] : [] };
}

/** Le journal tel qu'il serait après l'échéance. Ne modifie rien : rend de nouveaux objets. */
export function simulerEcheance(
  cles: ClesRevocations,
  entrees: readonly EntreeRevocation[],
  { jusqua }: Echeance,
  maintenant: Date,
): { depart: Depart | null; gardees: EntreeRevocation[]; clesAGarder: number } {
  const derniere = entrees.find((e) => e.numero === jusqua);
  const gardees = entrees.filter((e) => e.numero > jusqua);
  let depart: Depart | null = null;
  if (derniere) {
    const { numero, empreinte, le } = derniere;
    const corps = { numero, empreinte, le, etabliLe: maintenant.toISOString() };
    depart = { ...corps, signature: signature(cles, corps).toString('hex') };
  }
  // Une clé remplacée sert tant qu'une entrée gardée en dépend.
  return { depart, gardees, clesAGarder: Math.max(0, ...gardees.map((e) => rangDeCle(cles, e))) };
}
