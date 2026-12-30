/**
 * Ce que le Risk Monitor lit dans le journal. Intelligence et le laboratoire prennent leurs mesures ici : mêmes données,
 * mêmes signaux. La fatigue déclarée n’y est pas : c’est une donnée de santé, que seule Intelligence lit, avec l’accord.
 */

import { rpeEleve } from '@/lib/domain/charge';
import { allureRalentie } from '@/lib/performance-lab/signaux';
import { chargeFenetre, monotonieFoster, rapportChargeAigueChronique } from './charge-interne';
import { dansFenetre, joursAvant, joursEntre } from './dates';
import { expliquerFacteur, type CodeFacteur, type FacteurExplique } from './facteurs';
import { rpeValide } from './filtres';
import type { CodeSignal, EntreeSignaux } from './risque';

export interface SeanceRisque {
  date: string;
  distanceM: number;
  dureeS: number;
  rpe: number | null;
}

export type MesuresRisque = Required<Omit<EntreeSignaux, 'fatigueDeclaree'>>;

/** Un jour sans course autorisée enregistrée n’atteste pas un repos. */
function chargesQuotidiennes(seances: readonly SeanceRisque[], aujourdhui: string, jours: number): number[] | null {
  const charges: number[] = [];
  for (let index = 0; index < jours; index += 1) {
    const jour = joursAvant(aujourdhui, jours - 1 - index);
    const charge = chargeFenetre(seances.filter((s) => s.date === jour));
    if (charge === null) return null;
    charges.push(charge);
  }
  return charges;
}

/** `retenues` : courses autorisées, sans doublon ni date future (`seancesAutorisees`). Une mesure inconnue vaut `null`. */
export function mesurerRisque(retenues: readonly SeanceRisque[], aujourdhui: string): MesuresRisque {
  const depuis7 = joursAvant(aujourdhui, 7);
  const recentes = retenues.filter((s) => dansFenetre(s.date, depuis7, aujourdhui));
  const precedentes = retenues.filter((s) => dansFenetre(s.date, joursAvant(aujourdhui, 14), depuis7));
  const mois = retenues.filter((s) => dansFenetre(s.date, joursAvant(aujourdhui, 28), aujourdhui));
  const dates = retenues.map((s) => s.date).sort();
  const [premier, dernier] = [dates[0], dates.at(-1)];
  // Le premier jour noté compte. Les jours sans séance, eux, valent zéro pour une course du jour même.
  const joursJournal = premier === undefined ? 0 : (joursEntre(premier, aujourdhui) ?? 0) + 1;
  const chargeRecente = chargeFenetre(recentes);
  const charges7 = chargesQuotidiennes(recentes, aujourdhui, 7);
  // Le rapport exige une charge pour chaque journée, pas seulement la somme des séances.
  const charges28 = chargesQuotidiennes(mois, aujourdhui, 28);
  return {
    chargeRecente,
    chargePrecedente: chargeFenetre(precedentes),
    seancesRpeEleve: recentes.filter((s) => rpeEleve(s.rpe)).length,
    joursJournal,
    acwr: charges28 === null ? null : rapportChargeAigueChronique(chargeRecente, chargeFenetre(mois), joursJournal),
    joursSansSeance: dernier === undefined ? null : joursEntre(dernier, aujourdhui),
    monotonie: charges7 === null ? null : monotonieFoster(charges7),
    allureRalentie: allureRalentie(retenues, aujourdhui),
  };
}

/** Un signal que les données ne permettent pas de vérifier. Son absence dans la liste des signaux ne dit alors rien. */
export interface SignalNonCalcule {
  code: CodeSignal;
  motif: FacteurExplique;
}

/**
 * Les signaux que `signauxPrudents` ne pouvait pas donner, et pourquoi. « Aucun signal » et « pas de quoi vérifier » ne
 * se confondent plus. Aucun seuil propre : une mesure `null` n’est pas calculable, deux efforts élevés restent la règle.
 */
export function signauxNonCalcules(
  retenues: readonly SeanceRisque[],
  aujourdhui: string,
  fatigueDeclaree: number | null,
): SignalNonCalcule[] {
  const mesures = mesurerRisque(retenues, aujourdhui);
  const recentes = retenues.filter((s) => dansFenetre(s.date, joursAvant(aujourdhui, 7), aujourdhui));
  const sansEffort = recentes.filter((s) => !rpeValide(s.rpe)).length;
  const motifs: [CodeSignal, CodeFacteur | null][] = [
    [
      'charge-hausse',
      mesures.chargeRecente === null || mesures.chargePrecedente === null || mesures.chargePrecedente <= 0
        ? 'charge-non-comparable'
        : null,
    ],
    // Un effort non noté ne compte que s’il pouvait faire passer le seuil des deux séances.
    [
      'rpe-eleve',
      mesures.seancesRpeEleve < 2 && mesures.seancesRpeEleve + sansEffort >= 2 ? 'efforts-non-notes' : null,
    ],
    ['fatigue-declaree', fatigueDeclaree === null ? 'fatigue-non-declaree' : null],
    ['acwr-eleve', mesures.acwr === null ? 'charge-quotidienne-incomplete' : null],
    ['reprise-apres-interruption', mesures.joursSansSeance === null ? 'derniere-course-inconnue' : null],
    [
      'monotonie-elevee',
      mesures.monotonie !== null
        ? null
        : chargesQuotidiennes(recentes, aujourdhui, 7) === null
          ? 'charge-quotidienne-incomplete'
          : 'charges-identiques',
    ],
    ['allure-ralentie', mesures.allureRalentie === null ? 'allure-non-comparable' : null],
  ];
  return motifs.flatMap(([code, motif]) => (motif === null ? [] : [{ code, motif: expliquerFacteur(motif) }]));
}
