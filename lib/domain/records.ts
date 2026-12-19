/** Records lus uniquement dans le journal. Aucune valeur n’est estimée. */

export interface SortieRecord {
  titre: string;
  date: string;
  distanceM: number;
  dureeS: number;
  allure: string;
}

export interface RecordsJournal {
  distance: SortieRecord | null;
  duree: SortieRecord | null;
  allure: SortieRecord | null;
}

export function recordsDuJournal(sorties: readonly SortieRecord[]): RecordsJournal {
  let distance: SortieRecord | null = null;
  let duree: SortieRecord | null = null;
  let allure: SortieRecord | null = null;
  let meilleurRythme = Number.POSITIVE_INFINITY;
  for (const sortie of sorties) {
    if (!distance || sortie.distanceM > distance.distanceM) distance = sortie;
    if (!duree || sortie.dureeS > duree.dureeS) duree = sortie;
    if (sortie.distanceM >= 1000 && sortie.dureeS > 0) {
      const rythme = sortie.dureeS / (sortie.distanceM / 1000);
      if (rythme < meilleurRythme) {
        meilleurRythme = rythme;
        allure = sortie;
      }
    }
  }
  return { distance, duree, allure };
}
