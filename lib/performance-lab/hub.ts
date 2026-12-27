/**
 * Lecture du hub de données sportives. Le journal reste la seule source des séances.
 * Les unités canoniques sont le mètre et la seconde. Le jour civil suit America/Montreal.
 */

export interface LectureHub {
  uniteDistance: 'm';
  uniteDuree: 's';
  fuseau: 'America/Montreal';
  seances: number;
  doublons: number;
  sources: { saisie: number; fichier: number; autre: number };
}

export function lireHub(sorties: readonly { origine: string; doublonDe: string | null }[]): LectureHub {
  const autorisees = sorties.filter((sortie) => sortie.origine !== 'strava');
  const sources = { saisie: 0, fichier: 0, autre: 0 };
  let doublons = 0;
  for (const sortie of autorisees) {
    if (sortie.doublonDe !== null) doublons += 1;
    if (sortie.origine === 'saisie') sources.saisie += 1;
    else if (sortie.origine === 'fichier') sources.fichier += 1;
    else sources.autre += 1;
  }
  return {
    uniteDistance: 'm',
    uniteDuree: 's',
    fuseau: 'America/Montreal',
    seances: autorisees.length,
    doublons,
    sources,
  };
}
