/**
 * Ancre écrite dans le journal du serveur à chaque battement : où en était le journal, et quand. Une fin effacée au
 * témoin se voit en la comparant. Elle ne désigne personne.
 */
export interface Ancre {
  numero: number;
  empreinte: string;
  le: string;
}

export const MARQUE_ANCRE = 'runax:revocations-ancre';
const LIGNE_ANCRE = new RegExp(
  `${MARQUE_ANCRE} numero=(\\d{1,10}) empreinte=([a-f0-9]{64}) le=(\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z)`,
);

export const ligneAncre = (a: Ancre) => `${MARQUE_ANCRE} numero=${a.numero} empreinte=${a.empreinte} le=${a.le}`;

export function lireAncres(texte: string): { ancres: Ancre[]; illisibles: number } {
  const ancres: Ancre[] = [];
  let illisibles = 0;
  for (const ligne of texte.split(/\r?\n/)) {
    if (!ligne.includes(MARQUE_ANCRE)) continue;
    const [, numero, empreinte, le] = LIGNE_ANCRE.exec(ligne) ?? [];
    if (numero && empreinte && le) ancres.push({ numero: Number(numero), empreinte, le });
    else illisibles += 1;
  }
  return { ancres, illisibles };
}
