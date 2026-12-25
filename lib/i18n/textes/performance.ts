/**
 * Textes de la page Performance de Mon espace (#141), par langue. Même type dans les deux langues : un texte oublié ne
 * compile pas, et tests/unit/langues.test.ts vérifie la même forme, les mêmes marques « {nom} » et l'absence de reste
 * de français. Les nombres et les dates sont mis en forme par la page, dans la langue de la page. Repères
 * d'entraînement : rien n'est présenté comme un avis médical. Traduction à relire (docs/a-confirmer.md, point 7).
 */
import type { Formes } from '@/lib/i18n/remplir';
import { textesParLangue } from '@/lib/i18n/typographie';

interface TextesPerformance {
  metaTitre: string;
  kicker: string;
  titre: string;
  lead: string;
  fil: string;
  vide: string;
  zonesACalibrer: string;
  historiqueEnCours: string;
  aucunRecordSaisi: string;
  /** Marque « {distance} ». */
  aucuneSortieDistance: string;
  ajouterSortie: string;
  ouvrirJournal: string;
  ouvrirRecaps: string;
  chronometre: string;
  periode: string;
  periodes: { jour: string; semaine: string; mois: string; annee: string };
  /** Marques « {n} », « {km} » et « {min} ». */
  aujourdhui: Formes;
  kmParJour: string;
  kmParSemaine: string;
  kmParMois: string;
  /** Marques « {charge} » et « {precedente} ». */
  chargeJauge: string;
  /** Marques « {charge} » et « {plafond} ». */
  chargeJaugeAria: string;
  reperes: string;
  chargeASurveiller: string;
  alertes: {
    /** Marques « {seances} » et « {rpe} ». */
    'rpe-eleve': string;
    /** Marques « {recente} » et « {precedente} ». */
    'charge-hausse': string;
  };
  tendance: {
    'insuffisant-avant': string;
    insuffisant: string;
    hausse: string;
    baisse: string;
    stable: string;
  };
  /** Marques « {km7} » et « {km28} ». */
  distances: string;
  monotonie: { 'peu-de-jours': string; 'sans-variation': string; calculee: string };
  /** Marques « {monotonie} » et « {contrainte} ». */
  monotonieValeurs: string;
  acwr: { 'historique-court': string; 'chronique-nulle': string; calcule: string };
  /** Marque « {valeur} ». */
  acwrValeur: string;
  zones: string;
  volumeAucun: string;
  remplirProfil: string;
  /** Marques « {vise} », « {fait} » et « {ecart} » (vide, ou « (+12 min) »). */
  volumeDeclare: string;
  /** Marques « {n} ». */
  horsFenetre: { futures: string; anciennes: string; aucune: string };
  kmParFenetre: string;
  /** Marque « {max} » : le plus grand total, en km. */
  kmParFenetreAria: string;
  chargeRpe: string;
  chargeRpeAria: string;
  repartitionType: string;
  /** Marques « {type} », « {n} » et « {km} ». */
  ligneType: Formes;
  recordsJournal: string;
  /** Marques « {km} » et « {titre} ». */
  plusLongueDistance: string;
  /** Marques « {temps} » et « {titre} ». */
  plusLongueDuree: string;
  /** Marques « {allure} » et « {titre} ». */
  allureRapide: string;
  aucuneAllure: string;
  journalVide: string;
  recordsDistance: string;
  /** Marques « {distance} », « {temps} », « {allure} » et « {titre} ». */
  recordDistance: string;
  /** Marque « {distance} ». */
  recordAbsent: string;
  tableauLibelle: string;
  tableauLegende: string;
  colonnes: { fin: string; seances: string; distance: string; duree: string; charge: string; sansEffort: string };
  intensite: string;
  bandes: { facile: string; modere: string; eleve: string; 'sans-rpe': string };
  /** Marques « {n} » et « {km} ». */
  ligneBande: Formes;
  /** Marque « {max} ». */
  histogrammeAria: string;
  /** Équivalent texte d'un graphique : marques « {cle} » et « {km} ». */
  barreTexte: string;
  /** Marques « {fin} » et « {charge} ». */
  pointCourbe: string;
  donneesGraphique: string;
}

export const textesPerformance = textesParLangue<TextesPerformance>({
  fr: {
    metaTitre: 'Performance',
    kicker: 'Performance',
    titre: 'Votre journal, lu par période',
    lead: 'Les kilomètres, les allures et les records viennent de vos courses à pied. La durée et la charge comptent toutes vos activités.',
    fil: 'Performance',
    vide: 'Aucune donnée pour l’instant. Volume, charge RPE et zones apparaîtront dès votre première séance enregistrée.',
    zonesACalibrer: 'Zones à calibrer avec votre coach',
    historiqueEnCours: 'Historique en cours (28 j requis)',
    aucunRecordSaisi: 'Aucun record saisi',
    aucuneSortieDistance: '{distance} : aucune course sur cette distance',
    ajouterSortie: 'Ajouter une sortie',
    ouvrirJournal: 'Ouvrir le journal',
    ouvrirRecaps: 'Ouvrir vos récaps',
    chronometre: 'Chronomètre et suivi',
    periode: 'Période',
    periodes: { jour: 'Jour', semaine: 'Semaine', mois: 'Mois', annee: 'Année' },
    aujourdhui: {
      un: 'Aujourd’hui : {n} sortie, {km} km, {min} min. Ces totaux viennent uniquement du journal.',
      plusieurs: 'Aujourd’hui : {n} sorties, {km} km, {min} min. Ces totaux viennent uniquement du journal.',
    },
    kmParJour: 'Kilomètres par jour',
    kmParSemaine: 'Kilomètres par semaine',
    kmParMois: 'Kilomètres par mois',
    chargeJauge: 'Charge des 7 derniers jours : {charge}. Semaine précédente : {precedente}.',
    chargeJaugeAria: 'Charge {charge} sur {plafond}',
    reperes:
      'Repères indicatifs d’entraînement, qui ne remplacent pas un avis médical. Ils ne changent rien à votre plan.',
    chargeASurveiller: 'Charge à surveiller',
    alertes: {
      'rpe-eleve': '{seances} séances à effort ressenti {rpe} ou plus sur 7 jours.',
      'charge-hausse': 'Charge des 7 derniers jours ({recente}) au-dessus de la semaine précédente ({precedente}).',
    },
    tendance: {
      'insuffisant-avant': 'Les 7 jours d’avant n’ont pas de charge notée. La comparaison attend une deuxième fenêtre.',
      insuffisant:
        'Pas encore de charge calculée sur deux fenêtres de 7 jours. Notez l’effort ressenti de vos séances.',
      hausse: 'La charge des 7 derniers jours dépasse de plus de 30 % celle des 7 jours d’avant.',
      baisse: 'La charge des 7 derniers jours est nettement sous celle des 7 jours d’avant.',
      stable: 'La charge des 7 derniers jours reste proche de celle des 7 jours d’avant.',
    },
    distances: 'Distance sur 7 jours : {km7} km. Sur 28 jours : {km28} km.',
    monotonie: {
      'peu-de-jours': 'Moins de 3 jours avec une charge notée. La monotonie n’est pas calculée.',
      'sans-variation': 'Les charges de la semaine ne varient pas. La monotonie n’est pas calculée.',
      calculee: 'Monotonie et contrainte calculées sur les 7 charges quotidiennes notées.',
    },
    monotonieValeurs: 'Monotonie : {monotonie}. Contrainte : {contrainte}.',
    acwr: {
      'historique-court': 'Il faut 28 jours de journal réel avant de comparer la semaine à la moyenne.',
      'chronique-nulle': 'La charge des 28 jours est nulle. Le rapport n’est pas calculé.',
      calcule: 'Semaine comparée à la semaine moyenne des 28 jours.',
    },
    acwrValeur: 'Rapport : {valeur}.',
    zones: 'Seuils à calibrer. Les zones ne sont pas calculées tant que les seuils ne sont pas posés.',
    volumeAucun: 'Aucun volume hebdomadaire n’est déclaré.',
    remplirProfil: 'Remplir le profil de coureur',
    volumeDeclare: 'Volume déclaré : {vise} min. Courses des 7 derniers jours : {fait} min{ecart}.',
    horsFenetre: {
      futures:
        'Des séances sont datées après aujourd’hui. Elles n’entrent pas encore dans les fenêtres affichées. Les totaux sont à zéro.',
      anciennes: 'Vos séances sont plus anciennes que les {n} fenêtres affichées. Les totaux sont à zéro.',
      aucune: 'Aucune séance n’entre dans les {n} fenêtres affichées. Les totaux sont à zéro.',
    },
    kmParFenetre: 'Kilomètres par fenêtre de 7 jours',
    kmParFenetreAria: 'Histogramme des kilomètres par fenêtre de sept jours. Maximum {max} km.',
    chargeRpe: 'Charge RPE',
    chargeRpeAria: 'Courbe de la charge par fenêtre de sept jours',
    repartitionType: 'Répartition par type',
    ligneType: { un: '{type} · {n} séance · {km} km', plusieurs: '{type} · {n} séances · {km} km' },
    recordsJournal: 'Records du journal',
    plusLongueDistance: 'Plus longue distance : {km} km, {titre}',
    plusLongueDuree: 'Plus longue durée : {temps}, {titre}',
    allureRapide: 'Allure la plus rapide, à partir de 1 km : {allure}, {titre}',
    aucuneAllure: 'Aucune course d’au moins 1 km pour une allure record.',
    journalVide: 'Aucun record : le journal ne contient aucune course.',
    recordsDistance: 'Records par distance',
    recordDistance: '{distance} : {temps} ({allure}), {titre}',
    recordAbsent: '{distance} : aucune course entre la distance et 2 % de plus',
    tableauLibelle: 'Tableau des fenêtres de 7 jours',
    tableauLegende:
      'Chaque ligne est une fenêtre de 7 jours. La charge est l’effort ressenti multiplié par les minutes. La distance est celle des courses ; les séances sans effort noté n’ajoutent pas de charge.',
    colonnes: {
      fin: 'Fin de fenêtre',
      seances: 'Séances',
      distance: 'Distance',
      duree: 'Durée',
      charge: 'Charge',
      sansEffort: 'Sans effort',
    },
    intensite: 'Intensité sur la période',
    bandes: {
      facile: 'Facile (1 à 4)',
      modere: 'Soutenu (5 à 7)',
      eleve: 'Très dur (8 à 10)',
      'sans-rpe': 'Sans effort noté',
    },
    ligneBande: { un: '{n} séance · {km} km', plusieurs: '{n} séances · {km} km' },
    histogrammeAria: 'Histogramme des kilomètres. Maximum {max} km.',
    barreTexte: '{cle} : {km} km',
    pointCourbe: '{fin} : charge {charge}',
    donneesGraphique: 'Données du graphique',
  },
  en: {
    metaTitre: 'Performance',
    kicker: 'Performance',
    titre: 'Your log, read by period',
    lead: 'Kilometres, paces and records come from your runs. Duration and load count all your activities.',
    fil: 'Performance',
    vide: 'No data yet. Volume, RPE load and zones will appear as soon as you log your first session.',
    zonesACalibrer: 'Zones to calibrate with your coach',
    historiqueEnCours: 'History building up (28 days needed)',
    aucunRecordSaisi: 'No record yet',
    aucuneSortieDistance: '{distance}: no run at this distance',
    ajouterSortie: 'Add a run',
    ouvrirJournal: 'Open the log',
    ouvrirRecaps: 'Open your recaps',
    chronometre: 'Stopwatch and tracking',
    periode: 'Period',
    periodes: { jour: 'Day', semaine: 'Week', mois: 'Month', annee: 'Year' },
    aujourdhui: {
      un: 'Today: {n} run, {km} km, {min} min. These totals come only from the log.',
      plusieurs: 'Today: {n} runs, {km} km, {min} min. These totals come only from the log.',
    },
    kmParJour: 'Kilometres per day',
    kmParSemaine: 'Kilometres per week',
    kmParMois: 'Kilometres per month',
    chargeJauge: 'Load over the last 7 days: {charge}. Previous week: {precedente}.',
    chargeJaugeAria: 'Load {charge} out of {plafond}',
    reperes: 'Indicative training markers, which do not replace medical advice. They change nothing in your plan.',
    chargeASurveiller: 'Load to watch',
    alertes: {
      'rpe-eleve': '{seances} sessions at perceived effort {rpe} or higher over 7 days.',
      'charge-hausse': 'Load over the last 7 days ({recente}) above the previous week ({precedente}).',
    },
    tendance: {
      'insuffisant-avant': 'The 7 days before have no logged load. The comparison waits for a second window.',
      insuffisant: 'No load calculated over two 7-day windows yet. Log the perceived effort of your sessions.',
      hausse: 'The load over the last 7 days is more than 30% above the 7 days before.',
      baisse: 'The load over the last 7 days is well below the 7 days before.',
      stable: 'The load over the last 7 days stays close to the 7 days before.',
    },
    distances: 'Distance over 7 days: {km7} km. Over 28 days: {km28} km.',
    monotonie: {
      'peu-de-jours': 'Fewer than 3 days with a logged load. Monotony is not calculated.',
      'sans-variation': 'The week’s loads do not vary. Monotony is not calculated.',
      calculee: 'Monotony and strain calculated from the 7 logged daily loads.',
    },
    monotonieValeurs: 'Monotony: {monotonie}. Strain: {contrainte}.',
    acwr: {
      'historique-court': 'It takes 28 days of real log before comparing the week to the average.',
      'chronique-nulle': 'The 28-day load is zero. The ratio is not calculated.',
      calcule: 'Week compared with the average week of the last 28 days.',
    },
    acwrValeur: 'Ratio: {valeur}.',
    zones: 'Thresholds to calibrate. Zones are not calculated until the thresholds are set.',
    volumeAucun: 'No weekly volume is declared.',
    remplirProfil: 'Fill in the runner profile',
    volumeDeclare: 'Declared volume: {vise} min. Runs over the last 7 days: {fait} min{ecart}.',
    horsFenetre: {
      futures: 'Some sessions are dated after today. They are not yet in the windows shown. The totals are zero.',
      anciennes: 'Your sessions are older than the {n} windows shown. The totals are zero.',
      aucune: 'No session falls in the {n} windows shown. The totals are zero.',
    },
    kmParFenetre: 'Kilometres per 7-day window',
    kmParFenetreAria: 'Bar chart of kilometres per seven-day window. Maximum {max} km.',
    chargeRpe: 'RPE load',
    chargeRpeAria: 'Line chart of the load per seven-day window',
    repartitionType: 'By type',
    ligneType: { un: '{type} · {n} session · {km} km', plusieurs: '{type} · {n} sessions · {km} km' },
    recordsJournal: 'Log records',
    plusLongueDistance: 'Longest distance: {km} km, {titre}',
    plusLongueDuree: 'Longest duration: {temps}, {titre}',
    allureRapide: 'Fastest pace, from 1 km: {allure}, {titre}',
    aucuneAllure: 'No run of at least 1 km for a pace record.',
    journalVide: 'No record: the log has no run.',
    recordsDistance: 'Records by distance',
    recordDistance: '{distance}: {temps} ({allure}), {titre}',
    recordAbsent: '{distance}: no run between the distance and 2% more',
    tableauLibelle: 'Table of 7-day windows',
    tableauLegende:
      'Each row is a 7-day window. Load is perceived effort multiplied by minutes. Distance comes from runs; sessions without an effort rating add no load.',
    colonnes: {
      fin: 'Window end',
      seances: 'Sessions',
      distance: 'Distance',
      duree: 'Duration',
      charge: 'Load',
      sansEffort: 'No effort rating',
    },
    intensite: 'Intensity over the period',
    bandes: {
      facile: 'Easy (1 to 4)',
      modere: 'Moderate (5 to 7)',
      eleve: 'Very hard (8 to 10)',
      'sans-rpe': 'No effort rating',
    },
    ligneBande: { un: '{n} session · {km} km', plusieurs: '{n} sessions · {km} km' },
    histogrammeAria: 'Bar chart of kilometres. Maximum {max} km.',
    barreTexte: '{cle}: {km} km',
    pointCourbe: '{fin}: load {charge}',
    donneesGraphique: 'Chart data',
  },
});
