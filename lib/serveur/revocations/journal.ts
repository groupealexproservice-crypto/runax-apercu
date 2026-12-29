/**
 * Journal numéroté des révocations (SEC-P0-B) : entrées, empreintes et contrôle de la suite.
 * Conception, garanties et limites : docs/operations/sec-p0b-journal-revocations.md.
 *
 * Une entrée ne dit jamais de qui elle parle : compte et objet sont des empreintes sous clé (HMAC-SHA-256). Elle ne
 * contient aucune mesure, aucun texte libre, aucun nom. Avec la clé et une base, on retrouve le compte ; sans elle, non.
 */
import { createHmac, hkdfSync, timingSafeEqual } from 'node:crypto';
import type { RevocationStockee, TypeRevocation } from '../modele-decrit';

/** Entrée telle que le témoin la garde : la ligne de la base, sans l'heure de sa remise. */
export type EntreeRevocation = Omit<RevocationStockee, 'temoinLe'>;

export interface ClesRevocations {
  signature: Buffer;
  chiffrement: Buffer;
  pseudonyme: Buffer;
  /** Clés remplacées, de la plus récente à la plus ancienne : elles relisent, elles n'écrivent plus. */
  precedentes?: readonly ClesRevocations[];
}

/** La clé courante, puis celles qu'elle a remplacées. */
export const trousseau = (cles: ClesRevocations): readonly ClesRevocations[] => [cles, ...(cles.precedentes ?? [])];

/** Trois clés tirées d'une seule : aucune ne sert à deux usages. */
export function deriverCles(cle: Uint8Array, precedentes: readonly Uint8Array[] = []): ClesRevocations {
  if (cle.byteLength !== 32) throw new Error('La clé du journal des révocations doit faire 32 octets.');
  const deriver = (usage: string) => Buffer.from(hkdfSync('sha256', cle, '', `runax:revocations:${usage}:v1`, 32));
  return {
    signature: deriver('signature'),
    chiffrement: deriver('chiffrement'),
    pseudonyme: deriver('pseudonyme'),
    precedentes: precedentes.map((ancienne) => deriverCles(ancienne)),
  };
}

/**
 * Empreinte d'un identifiant interne, propre à sa sorte et à son entrée (`sel` : l'identifiant de l'entrée). Deux entrées
 * de la même personne ne se ressemblent pas : la base seule ne permet pas de rassembler son histoire.
 */
export function pseudonyme(
  cles: ClesRevocations,
  sorte: 'compte' | Exclude<TypeRevocation, 'compte'>,
  id: string,
  sel: string,
) {
  return createHmac('sha256', cles.pseudonyme).update(`${sorte}\0${sel}\0${id}`).digest('hex');
}

/** Cette empreinte désigne-t-elle cet identifiant, avec la clé courante ou une clé remplacée ? */
export const designe = (
  cles: ClesRevocations,
  sorte: Parameters<typeof pseudonyme>[1],
  id: string,
  sel: string,
  empreinte: string,
) => trousseau(cles).some((c) => pseudonyme(c, sorte, id, sel) === empreinte);

export function empreinteEntree(cles: ClesRevocations, e: Omit<EntreeRevocation, 'empreinte'>): string {
  return createHmac('sha256', cles.signature)
    .update(
      JSON.stringify(['runax:revocation:v1', e.numero, e.id, e.type, e.compte, e.objet, e.le, e.precedente, e.finLot]),
    )
    .digest('hex');
}

/** Rang de la clé qui a signé cette entrée : 0 pour la clé courante, -1 si aucune clé connue ne l'a signée. */
export function rangDeCle(cles: ClesRevocations, e: EntreeRevocation): number {
  const lue = Buffer.from(String(e.empreinte), 'hex');
  return trousseau(cles).findIndex((c) => {
    const attendue = Buffer.from(empreinteEntree(c, e), 'hex');
    return lue.length === attendue.length && timingSafeEqual(lue, attendue);
  });
}

/** Signée, et pas par une clé plus ancienne que l'entrée d'avant : une clé remplacée, même volée, n'ajoute plus rien. */
export function suiteSignee(cles: ClesRevocations, avant: EntreeRevocation | null, e: EntreeRevocation): boolean {
  const rang = rangDeCle(cles, e);
  return rang >= 0 && (avant === null || rang <= rangDeCle(cles, avant));
}

/**
 * Défauts d'une suite, dans l'ordre donné : entrée altérée, trou, doublon, désordre, maillon rompu, date qui recule.
 * Une suite vide n'a pas de défaut : à l'appelant de savoir si elle devrait l'être.
 */
export function defautsDeSuite(
  cles: ClesRevocations,
  entrees: readonly EntreeRevocation[],
  /** Journal raccourci : la dernière entrée retirée, déjà vérifiée par l'appelant (echeance.ts). */
  depart: Pick<EntreeRevocation, 'numero' | 'empreinte' | 'le'> | null = null,
): string[] {
  const defauts: string[] = [];
  const ids = new Set<string>();
  let precedente = depart ?? undefined;
  let rangAvant = Infinity;
  for (const e of entrees) {
    const attendu = (precedente?.numero ?? 0) + 1;
    const rang = rangDeCle(cles, e);
    if (rang < 0) defauts.push(`entrée ${e.numero} : altérée`);
    else if (rang > rangAvant) defauts.push(`entrée ${e.numero} : signée par une clé déjà remplacée`);
    if (rang >= 0) rangAvant = Math.min(rang, rangAvant);
    if (e.numero > attendu) defauts.push(`entrées ${attendu} à ${e.numero - 1} : manquantes`);
    else if (e.numero < attendu) defauts.push(`entrée ${e.numero} : répétée ou en désordre`);
    else if (e.precedente !== (precedente?.empreinte ?? '')) defauts.push(`entrée ${e.numero} : maillon rompu`);
    if ((e.numero === 1) !== (e.type === 'ouverture')) defauts.push(`entrée ${e.numero} : ouverture mal placée`);
    if (e.finLot < e.numero) defauts.push(`entrée ${e.numero} : lot incohérent`);
    if (ids.has(e.id)) defauts.push(`entrée ${e.numero} : identifiant répété`);
    if (precedente && e.le < precedente.le) defauts.push(`entrée ${e.numero} : date antérieure à la précédente`);
    ids.add(e.id);
    precedente = e;
  }
  return defauts;
}
