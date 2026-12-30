/**
 * Ce que le témoin prouve sur une copie restaurée. Une réponse « incomplète » laisse tout fermé ; une réponse
 * « complète » n'ouvre rien : aucun code ne lève une quarantaine.
 */
import type { Stockage } from '../depots/types';
import type { RevocationStockee } from '../modele-decrit';
import { compteDe } from './effets';
import { defautsDeSuite, designe, type ClesRevocations, type EntreeRevocation } from './journal';
import { fraicheurAncre, type Ancre } from './ancres';
import { departValide, type Depart } from './echeance';
import type { LectureTemoin } from './temoin';

export interface VerdictPreuve {
  complete: boolean;
  /** Ce qui empêche de conclure, sans aucun identifiant de compte. */
  motifs: string[];
  /** Tout retrait fait jusqu'à cet instant est connu ; après, on ne sait pas. Null : rien n'est prouvé. */
  prouveJusquA: string | null;
  /** Entrées postérieures à la copie. Vide si rien n'est prouvé. */
  depuisLaCopie: EntreeRevocation[];
}

/** L'entrée signée que l'ancre désigne est-elle là, à la même date ? */
function defautAncre(parNumero: ReadonlyMap<number, EntreeRevocation>, ancre: Ancre): string | null {
  const entree = parNumero.get(ancre.numero);
  if (entree?.empreinte !== ancre.empreinte) return `ancre ${ancre.numero} : non retrouvée`;
  return entree.le === ancre.le ? null : `ancre ${ancre.numero} : date changée`;
}

const finPerdue = (temoin: LectureTemoin) => temoin.confirme > (temoin.entrees.at(-1)?.numero ?? 0);

/** Ce qu'une copie du témoin prouve à elle seule, sans la base. */
export interface VerdictCopie {
  /** Un seul motif, et la copie ne prouve rien. */
  motifs: string[];
  /** Date signée de la dernière ancre retrouvée. Null : copie en défaut, ou aucune ancre fournie. */
  prouveJusquA: string | null;
  /** 'douteuse' : une date du futur, donc une horloge fausse. Null quand rien n'est prouvé. */
  fraicheur: 'fraiche' | 'perimee' | 'douteuse' | null;
  /** Entrées qui suivent l'ancre : connues, peut-être pas toutes. */
  apresLAncre: number;
}

export function evaluerCopie(
  temoin: LectureTemoin,
  ancres: readonly Ancre[],
  cles: ClesRevocations,
  maintenant: Date,
  ageMaxAncreMs?: number,
): VerdictCopie {
  const parNumero = new Map(temoin.entrees.map((e) => [e.numero, e]));
  const fin = temoin.entrees.at(-1);
  const motifs = [
    ...temoin.illisibles.map((n) => `entrée ${n} : illisible`),
    ...defautsDeSuite(cles, temoin.entrees),
    ...(finPerdue(temoin) ? ['dernières entrées confirmées disparues'] : []),
    ...(fin ? [] : ['copie vide']),
    ...ancres.flatMap((ancre) => defautAncre(parNumero, ancre) ?? []),
  ];
  const numero = Math.max(0, ...ancres.map((ancre) => ancre.numero));
  const prouvee = motifs.length === 0 ? parNumero.get(numero) : undefined;
  if (!fin || !prouvee) return { motifs, prouveJusquA: null, fraicheur: null, apresLAncre: 0 };
  const age = (entree: EntreeRevocation) => maintenant.getTime() - Date.parse(entree.le);
  return {
    motifs,
    prouveJusquA: prouvee.le,
    fraicheur: age(fin) >= 0 ? fraicheurAncre(age(prouvee), ageMaxAncreMs) : 'douteuse',
    apresLAncre: temoin.entrees.filter((e) => e.numero > numero).length,
  };
}

export async function evaluerPreuve(
  copie: Stockage,
  temoin: LectureTemoin,
  ancres: readonly Ancre[],
  cles: ClesRevocations,
  /** Instant où les écritures ont cessé, connu par un autre moyen que le journal. */
  coupureLe: string,
  /** Journal raccourci, en simulation seulement : aucune commande n'en fournit. */
  depart: Depart | null = null,
): Promise<VerdictPreuve> {
  const motifs = temoin.illisibles.map((n) => `entrée ${n} : illisible`);
  if (depart && !departValide(cles, depart)) motifs.push('point de départ altéré');
  motifs.push(...defautsDeSuite(cles, temoin.entrees, depart));
  if (temoin.entrees.length === 0) motifs.push('témoin vide');
  const parNumero = new Map(temoin.entrees.map((e) => [e.numero, e]));
  const retiree = (numero: number) => depart !== null && numero <= depart.numero;

  if (ancres.every((a) => retiree(a.numero)) || ancres.length === 0)
    motifs.push('aucune ancre : une fin effacée ne se verrait pas');
  for (const ancre of ancres) {
    if (retiree(ancre.numero)) continue;
    const defaut = defautAncre(parNumero, ancre);
    if (defaut) motifs.push(defaut);
    // Une horloge en avance daterait la preuve plus loin que ce qu'elle a vu.
    if (Date.parse(ancre.le) > Date.parse(coupureLe)) motifs.push(`ancre ${ancre.numero} : postérieure à la coupure`);
  }
  if (finPerdue(temoin)) motifs.push('dernières entrées confirmées disparues');
  const locales = await copie.lire((d) => d.revocations.liste());
  if (locales.length === 0) motifs.push('copie antérieure à l’ouverture du journal');
  // Elle seule sait ce qui a été retiré du journal : sans la dernière entrée retirée, des retraits lui manqueraient.
  if (depart && locales.find((l) => l.numero === depart.numero)?.empreinte !== depart.empreinte) {
    motifs.push('copie plus ancienne que le point de départ du journal');
  }
  // Une ligne que la copie attendait encore de remettre a pu changer de numéro ensuite : son identifiant la retrouve.
  const parId = new Map(temoin.entrees.map((e) => [e.id, e]));
  const retrouvee = (l: RevocationStockee) => {
    if (retiree(l.numero)) return true;
    if (l.temoinLe !== null) return parNumero.get(l.numero)?.empreinte === l.empreinte;
    const e = parId.get(l.id);
    return e?.type === l.type && e.compte === l.compte && e.objet === l.objet;
  };
  if (!locales.every(retrouvee)) {
    motifs.push('la copie et le témoin ne viennent pas du même journal');
  }
  const intact = motifs.length === 0;
  // La fin du témoin n'est prouvée que jusqu'à la dernière ancre ; au-delà, des entrées connues, mais peut-être pas toutes.
  const derniereAncre = [...ancres].sort((a, b) => a.numero - b.numero).at(-1);
  const prouveJusquA = intact ? (derniereAncre?.le ?? null) : null;
  if (!Number.isFinite(Date.parse(coupureLe))) motifs.push('instant de coupure invalide');
  else if (prouveJusquA !== null && Date.parse(prouveJusquA) < Date.parse(coupureLe)) {
    motifs.push('retraits inconnus entre la dernière ancre et la coupure');
  }
  const connues = new Set(locales.map((l) => l.id));
  return {
    complete: motifs.length === 0,
    motifs,
    prouveJusquA,
    depuisLaCopie: intact ? temoin.entrees.filter((e) => !connues.has(e.id)) : [],
  };
}

/** Accords « santé » et « récupération » dont le retrait est prouvé, par compte de la copie (fermerAcces, effacerSante). */
export async function retraitsProuvesPar(
  verdict: VerdictPreuve,
  copie: Stockage,
  cles: ClesRevocations,
): Promise<Map<string, Set<'sante' | 'recuperation'>>> {
  const retraits = new Map<string, Set<'sante' | 'recuperation'>>();
  for (const id of await copie.lire((d) => d.usagers.identifiants())) {
    for (const e of verdict.depuisLaCopie) {
      if (e.type !== 'sante' && e.type !== 'recuperation') continue;
      if (!designe(cles, 'compte', id, e.id, e.compte)) continue;
      retraits.set(id, (retraits.get(id) ?? new Set()).add(e.type));
    }
  }
  return retraits;
}

/** Comptes de la copie dont la suppression est prouvée : leur étape (suppressions) reste à passer. */
export async function suppressionsProuveesPar(
  verdict: VerdictPreuve,
  copie: Stockage,
  cles: ClesRevocations,
): Promise<number> {
  const suppressions = verdict.depuisLaCopie.filter((e) => e.type === 'compte');
  const comptes = await copie.lire((d) => Promise.all(suppressions.map((e) => compteDe(d, cles, e))));
  return new Set(comptes.filter((id) => id !== null)).size;
}
