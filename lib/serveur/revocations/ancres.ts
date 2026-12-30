/**
 * Ancre écrite dans le journal du serveur à chaque battement : où en était le journal, et quand. Une fin effacée au
 * témoin se voit en la comparant. Elle ne désigne personne.
 */
export interface Ancre {
  numero: number;
  empreinte: string;
  le: string;
}

/**
 * Âge au-delà duquel une ancre ne prouve plus que le journal est à jour : un jour, et deux heures pour la relever. C'est
 * aussi l'alerte des sauvegardes. Hypothèse, à valider (docs/operations/sec-p0b-gardiens-de-cles.md).
 */
export const AGE_MAX_ANCRE_MS = 26 * 60 * 60 * 1000;

/**
 * `ageMs` : âge de l'entrée signée que l'ancre désigne, jamais celui du texte de l'ancre. Négatif ou illisible : l'horloge
 * a reculé, ou l'ancre vient d'ailleurs. Un doute ferme, comme une ancre périmée.
 */
export function fraicheurAncre(ageMs: number, ageMaxMs = AGE_MAX_ANCRE_MS): 'fraiche' | 'perimee' | 'douteuse' {
  if (!(ageMs >= 0)) return 'douteuse';
  return ageMs <= ageMaxMs ? 'fraiche' : 'perimee';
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
