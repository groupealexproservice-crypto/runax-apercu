/**
 * Fichiers du Performance Lab pour un tableur : l'historique des mesures et les chiffres d'un rapport. Fonctions pures.
 * Chaque valeur garde sa nature et sa date ; ce que le Lab ne sait pas reste vide.
 */
import type { Locale } from '@/lib/i18n/locales';
import { textesLab } from '@/lib/i18n/textes/lab';
import type { Bloc } from './blocs';
import { versCsv, type CaseCsv } from './csv';
import { DESCRIPTIONS_INDICATEURS, INDICATEURS, nombreSeul, uniteDe, type Indicateur, type Mesure } from './mesures';
import type { ContenuRapport } from './rapports';
import { nomDeDistance } from './records';
import { formaterTemps } from './temps';
import { ajouterJoursIso, dateDuJour } from './validation';

const km = (metres: number) => Number((metres / 1000).toFixed(2));

/** Un nombre reste un nombre ; une allure s'écrit « 4:35 ». */
const valeurDe = (indicateur: Indicateur, valeur: number, langue: Locale): CaseCsv =>
  DESCRIPTIONS_INDICATEURS[indicateur].unite === 'allure' ? nombreSeul(indicateur, valeur, langue) : valeur;

export function csvDesMesures(mesures: readonly Mesure[], langue: Locale): string {
  const { csv, indicateurs, natures, mesures: t } = textesLab[langue];
  const colonnes = csv.mesures;
  const etat = ({ motifRetrait }: Mesure) =>
    motifRetrait === null ? csv.etats.enVigueur : motifRetrait === 'corrigee' ? csv.etats.corrigee : csv.etats.retiree;
  const rangees = INDICATEURS.flatMap((indicateur) =>
    mesures
      .filter((mesure) => mesure.indicateur === indicateur)
      .sort((a, b) => a.mesureLe.localeCompare(b.mesureLe) || a.creeLe.localeCompare(b.creeLe)),
  );
  return versCsv(
    [
      [
        colonnes.indicateur,
        colonnes.valeur,
        colonnes.unite,
        colonnes.nature,
        colonnes.source,
        colonnes.date,
        colonnes.methode,
        colonnes.par,
        colonnes.note,
        colonnes.etat,
        colonnes.enregistree,
      ],
      ...rangees.map((mesure): CaseCsv[] => [
        indicateurs[mesure.indicateur].nom,
        valeurDe(mesure.indicateur, mesure.valeur, langue),
        uniteDe(mesure.indicateur, langue),
        natures[mesure.nature].nom,
        t.sources[mesure.source],
        mesure.mesureLe,
        mesure.methode,
        mesure.realisePar,
        mesure.note,
        etat(mesure),
        dateDuJour(new Date(mesure.creeLe)),
      ]),
    ],
    langue,
  );
}

export function csvDuRapport({ blocs, semaines, temps, estimation, mesures }: ContenuRapport, langue: Locale): string {
  const { csv, blocs: tb, rapport: tr, indicateurs, natures } = textesLab[langue];
  const { rubriques, rapport: colonnes, duree } = csv;
  const duBloc = (rubrique: string, bloc: Bloc): CaseCsv[][] => {
    const ligne = (nom: string, valeur: CaseCsv, unite = ''): CaseCsv[] => [
      rubrique,
      nom,
      bloc.debut,
      bloc.fin,
      valeur,
      null,
      unite,
      null,
    ];
    return [
      ligne(tb.lignes.distance, km(bloc.distanceM), 'km'),
      ligne(tb.lignes.courses, bloc.courses),
      ligne(tb.lignes.dureeCourse, formaterTemps(bloc.dureeCourseS), duree),
      ligne(tb.lignes.plusLongue, km(bloc.plusLongueM), 'km'),
      ligne(tb.lignes.seances, bloc.seances),
      ligne(tb.lignes.duree, formaterTemps(bloc.dureeS), duree),
      ligne(tb.lignes.charge, bloc.charge),
      ligne(tb.lignes.jours, bloc.joursSansSeance),
      ...(['facile', 'soutenu', 'dur', 'inconnu'] as const).map((effort) =>
        ligne(tb.minutes[effort], bloc.minutes[effort], 'min'),
      ),
    ];
  };
  return versCsv(
    [
      [
        colonnes.rubrique,
        colonnes.ligne,
        colonnes.du,
        colonnes.au,
        colonnes.valeur,
        colonnes.haute,
        colonnes.unite,
        colonnes.nature,
      ],
      ...duBloc(rubriques.avant, blocs.avant),
      ...duBloc(rubriques.apres, blocs.apres),
      ...semaines.flatMap(({ debut, distanceM, courses, charge }): CaseCsv[][] => {
        const fin = ajouterJoursIso(debut, 6);
        return [
          [rubriques.semaine, tr.colonnes.distance, debut, fin, km(distanceM), null, 'km', null],
          [rubriques.semaine, tr.colonnes.courses, debut, fin, courses, null, null, null],
          [rubriques.semaine, tr.colonnes.charge, debut, fin, charge, null, null, null],
        ];
      }),
      ...temps.map(({ distance, dureeS, date, nature }): CaseCsv[] => [
        rubriques.temps,
        nomDeDistance(distance, langue),
        date,
        date,
        formaterTemps(dureeS),
        null,
        duree,
        natures[nature].nom,
      ]),
      ...(estimation?.temps ?? []).map(({ distance, temps: { basse, haute } }): CaseCsv[] => [
        rubriques.estimation,
        nomDeDistance(distance, langue),
        null,
        null,
        formaterTemps(basse),
        formaterTemps(haute),
        duree,
        natures.estimee.nom,
      ]),
      ...mesures.map(({ indicateur, nature, valeur, mesureLe }): CaseCsv[] => [
        rubriques.mesure,
        indicateurs[indicateur].nom,
        mesureLe,
        mesureLe,
        valeurDe(indicateur, valeur, langue),
        null,
        uniteDe(indicateur, langue),
        natures[nature].nom,
      ]),
    ],
    langue,
  );
}
