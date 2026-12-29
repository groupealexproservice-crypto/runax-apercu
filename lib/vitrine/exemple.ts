/**
 * Semaine fictive des aperçus de l'accueil (components/vitrine), toujours annoncée comme un exemple. Les séances sont
 * celles du générateur de plan, et chaque total est calculé par les fonctions de Mon espace : un aperçu ne montre rien
 * que les vrais écrans n'afficheraient. Seules les distances sont choisies ici.
 */
import { lundiDeLaSemaine } from '@/lib/domain/calendrier-plan';
import { genererPlan, type Jour, type ParametresPlan, type SeancePlan } from '@/lib/domain/plan';
import { titreDuPlan } from '@/lib/domain/plans-enregistres';
import { indicateurs, type TypeSortie } from '@/lib/domain/sorties';
import { ajouterJoursIso } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';

const PARAMETRES: ParametresPlan = {
  discipline: 'route',
  objectif: '10km',
  niveau: 'intermediaire',
  semaines: 12,
  joursDisponibles: [1, 2, 4, 6],
  dureeDepartMin: 160,
};

/** Les trois premières séances de la semaine sont courues ; celle du dimanche reste à faire. */
const COURUES: readonly { jour: Jour; type: TypeSortie; distanceM: number }[] = [
  { jour: 1, type: 'tempo', distanceM: 5600 },
  { jour: 2, type: 'facile', distanceM: 5800 },
  { jour: 4, type: 'facile', distanceM: 5900 },
];

export interface SortieExemple {
  jour: Jour;
  date: string;
  type: TypeSortie;
  titre: string;
  distanceM: number;
  dureeS: number;
  allure: string;
}

export interface SemaineDExemple {
  /** Titre du plan, écrit comme dans « Mes plans ». */
  titrePlan: string;
  seances: readonly SeancePlan[];
  /** Le jour montré : le dimanche de la semaine passée, pour qu'aucune sortie ne soit datée du futur. */
  aujourdhui: string;
  seanceDuJour: SeancePlan;
  sorties: readonly SortieExemple[];
  distanceM: number;
  minutes: number;
  /** Volume déclaré dans le profil de coureur, d'où le plan part. */
  minutesVisees: number;
}

export function semaineDExemple(langue: Locale, date: string): SemaineDExemple {
  const semaine = genererPlan(PARAMETRES, langue).semaines[0]!;
  const lundi = ajouterJoursIso(lundiDeLaSemaine(date) ?? date, -7);
  const seanceDe = (jour: Jour) => semaine.seances.find((seance) => seance.jour === jour)!;
  const sorties = COURUES.map(({ jour, type, distanceM }) => {
    const seance = seanceDe(jour);
    const dureeS = seance.dureeMin * 60;
    return {
      jour,
      date: ajouterJoursIso(lundi, jour),
      type,
      titre: seance.titre,
      distanceM,
      dureeS,
      allure: indicateurs(distanceM, dureeS).allure,
    };
  });
  return {
    titrePlan: titreDuPlan(PARAMETRES, langue),
    seances: semaine.seances,
    aujourdhui: ajouterJoursIso(lundi, 6),
    seanceDuJour: seanceDe(6),
    sorties,
    distanceM: sorties.reduce((total, sortie) => total + sortie.distanceM, 0),
    minutes: Math.round(sorties.reduce((total, sortie) => total + sortie.dureeS, 0) / 60),
    minutesVisees: PARAMETRES.dureeDepartMin!,
  };
}
