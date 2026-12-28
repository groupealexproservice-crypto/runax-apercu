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
}

/** Trois clés tirées d'une seule : aucune ne sert à deux usages. */
export function deriverCles(cle: Uint8Array): ClesRevocations {
  if (cle.byteLength !== 32) throw new Error('La clé du journal des révocations doit faire 32 octets.');
  const deriver = (usage: string) => Buffer.from(hkdfSync('sha256', cle, '', `runax:revocations:${usage}:v1`, 32));
  return {
    signature: deriver('signature'),
    chiffrement: deriver('chiffrement'),
    pseudonyme: deriver('pseudonyme'),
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

export function empreinteEntree(cles: ClesRevocations, e: Omit<EntreeRevocation, 'empreinte'>): string {
  return createHmac('sha256', cles.signature)
    .update(
      JSON.stringify(['runax:revocation:v1', e.numero, e.id, e.type, e.compte, e.objet, e.le, e.precedente, e.finLot]),
    )
    .digest('hex');
}

export function empreinteValide(cles: ClesRevocations, e: EntreeRevocation): boolean {
  const attendue = Buffer.from(empreinteEntree(cles, e), 'hex');
  const lue = Buffer.from(String(e.empreinte), 'hex');
  return lue.length === attendue.length && timingSafeEqual(lue, attendue);
}

/**
 * Défauts d'une suite, dans l'ordre donné : entrée altérée, trou, doublon, désordre, maillon rompu, date qui recule.
 * Une suite vide n'a pas de défaut : à l'appelant de savoir si elle devrait l'être.
 */
export function defautsDeSuite(cles: ClesRevocations, entrees: readonly EntreeRevocation[]): string[] {
  const defauts: string[] = [];
  const ids = new Set<string>();
  let precedente: EntreeRevocation | undefined;
  for (const e of entrees) {
    const attendu = (precedente?.numero ?? 0) + 1;
    if (!empreinteValide(cles, e)) defauts.push(`entrée ${e.numero} : altérée`);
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
