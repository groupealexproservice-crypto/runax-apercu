/**
 * Ce que le témoin prouve sur une copie restaurée. Une réponse « incomplète » laisse tout fermé ; une réponse
 * « complète » n'ouvre rien : aucun code ne lève une quarantaine.
 */
import type { Stockage } from '../depots/types';
import type { RevocationStockee } from '../modele-decrit';
import { compteDe } from './effets';
import { defautsDeSuite, designe, type ClesRevocations, type EntreeRevocation } from './journal';
import type { Ancre } from './ancres';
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
    if (parNumero.get(ancre.numero)?.empreinte !== ancre.empreinte)
      motifs.push(`ancre ${ancre.numero} : non retrouvée`);
    else if (parNumero.get(ancre.numero)?.le !== ancre.le) motifs.push(`ancre ${ancre.numero} : date changée`);
    // Une horloge en avance daterait la preuve plus loin que ce qu'elle a vu.
    if (Date.parse(ancre.le) > Date.parse(coupureLe)) motifs.push(`ancre ${ancre.numero} : postérieure à la coupure`);
  }
  if (temoin.confirme > (temoin.entrees.at(-1)?.numero ?? 0)) motifs.push('dernières entrées confirmées disparues');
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
