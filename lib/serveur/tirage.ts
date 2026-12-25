/**
 * Ordre d'un tirage au sort (docs/partenaires.md). Chaque personne reçoit sha256(graine|challenge|semaine|personne) ;
 * l'ordre croissant de ces empreintes est l'ordre du tirage. La graine vient du hasard du serveur et se garde : qui la
 * connaît, avec la liste, refait le même ordre. Retirer une personne ne change pas l'ordre des autres.
 */
import { createHash, randomBytes } from 'node:crypto';

const empreinte = (texte: string) => createHash('sha256').update(texte, 'utf8').digest('hex');

export function nouvelleGraine(): string {
  return randomBytes(32).toString('hex');
}

export interface CleDeTirage {
  graine: string;
  campagneId: string;
  semaine: number;
}

/** Place d'une personne : une empreinte, à comparer à celles des autres. */
export function placeDe({ graine, campagneId, semaine }: CleDeTirage, usagerId: string): string {
  return empreinte(`${graine}|${campagneId}|${semaine}|${usagerId}`);
}

export function ordreDuTirage(cle: CleDeTirage, personnes: readonly string[]): string[] {
  return personnes
    .map((usagerId) => ({ usagerId, place: placeDe(cle, usagerId) }))
    .sort((a, b) => (a.place < b.place ? -1 : 1))
    .map(({ usagerId }) => usagerId);
}

/** Empreinte d'une liste, quel que soit son ordre : elle prouve qu'elle n'a pas changé, sans la recopier. */
export function empreinteDeListe(personnes: readonly string[]): string {
  return empreinte([...personnes].sort().join('\n'));
}
