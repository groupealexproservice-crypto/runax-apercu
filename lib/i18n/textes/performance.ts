/**
 * Textes de la page Performance de Mon espace (#141), par langue. Même type dans les deux langues : un texte oublié ne
 * compile pas, et tests/unit/langues.test.ts vérifie la même forme, les mêmes marques « {nom} » et l'absence de reste
 * de français. Les nombres et les dates sont mis en forme par la page, dans la langue de la page. Repères
 * d'entraînement : rien n'est présenté comme un avis médical. Traduction à relire (docs/a-confirmer.md, point 7).
 */
import type { Locale } from '@/lib/i18n/locales';
import type { Formes } from '@/lib/i18n/remplir';
import { textesParLangue } from '@/lib/i18n/typographie';
import type { CodeSignal } from '@/lib/intelligence/risque';
import type { PROTOCOLE_30_MIN, PROTOCOLE_VITESSE_CRITIQUE, ProtocoleTest } from '@/lib/performance-lab/essais';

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
  chargeAbsente: string;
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
  monotonie: {
    'peu-de-jours': string;
    'sans-variation': string;
    calculee: string;
    'donnees-incompletes': string;
    'charge-incomplete': string;
  };
  /** Marques « {monotonie} » et « {contrainte} ». */
  monotonieValeurs: string;
  acwr: {
    'historique-court': string;
    'chronique-nulle': string;
    calcule: string;
    'donnees-incompletes': string;
    'charge-incomplete': string;
  };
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
  chargeRpeVide: string;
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
  labTitre: string;
  labLead: string;
  /** Marques « {km} » et « {precedent} ». */
  labSemaine: string;
  labSemaineSansPrecedent: string;
  labSeances: string;
  labAucuneSeance: string;
  /** Marques « {date} », « {km} » et « {temps} ». */
  labSeance: string;
  labPrevu: string;
  labAvis: string;
  labAucunAvis: string;
  /** Marques « {temps} », « {bas} », « {haut} » et « {confiance} ». */
  labPrediction: string;
  labPredictionAbsente: string;
  labSignaux: string;
  labAucunSignal: string;
  labMethodes: string;
  /** Mêmes phrases que la page Intelligence (tests/unit/lectures-lab.test.ts). */
  labSignal: Record<CodeSignal, string>;
  labFatigue: string;
  labMethode: {
    'riegel-1981': string;
    'charge-rpe': string;
    'monotonie-foster': string;
    'acwr-journal': string;
    'passages-allure-constante': string;
  };
  atelier: {
    titre: string;
    lead: string;
    prevuTitre: string;
    date: string;
    duree: string;
    km: string;
    kmTest: string;
    kmIndice: string;
    enregistrerPrevu: string;
    retirer: string;
    /** Nom complet du bouton, pour un lecteur d’écran. Marque « {saisie} ». */
    retirerSaisie: string;
    aucunPrevu: string;
    /** Marques « {date} », « {temps} » et « {km} ». */
    lignePrevu: string;
    lignePrevuSansKm: string;
    courseTitre: string;
    distance: string;
    objectif: string;
    resultat: string;
    enregistrerCourse: string;
    aucuneCourse: string;
    /** Marques « {date} », « {km} ». */
    ligneCourse: string;
    /** Marque « {temps} ». */
    courseObjectif: string;
    courseResultat: string;
    passagesTitre: string;
    passagesLead: string;
    passagesKm: string;
    passagesTemps: string;
    sansPassages: string;
    /** Marque « {delta} ». */
    resultatPlusLent: string;
    resultatPlusRapide: string;
    resultatEgal: string;
    testTitre: string;
    protocole: string;
    dureeTest: string;
    contexte: string;
    enregistrerTest: string;
    aucunTest: string;
    testNonValide: string;
    testValide: string;
    /** Marques « {date} », « {protocole} », « {km} » et « {temps} ». */
    ligneTest: string;
    protocoles: Record<ProtocoleTest | typeof PROTOCOLE_30_MIN | typeof PROTOCOLE_VITESSE_CRITIQUE, string>;
    partageTitre: string;
    partageLead: string;
    aucunPartage: string;
    sansCoach: string;
    enregistrerPartage: string;
    distancesCourse: { dix: string; semi: string; marathon: string };
  };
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
    chargeJauge:
      'Charge des 7 derniers jours : {charge}. Semaine précédente : {precedente}. Sommes enregistrées dans le journal.',
    chargeJaugeAria: 'Charge {charge} sur {plafond}',
    chargeAbsente: 'indisponible',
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
      'donnees-incompletes': 'Des charges quotidiennes sont absentes ou incomplètes. La monotonie n’est pas calculée.',
      'charge-incomplete': 'Une séance de la semaine n’a pas d’effort ressenti. La monotonie n’est pas calculée.',
      calculee: 'Monotonie et contrainte calculées sur les 7 charges quotidiennes notées.',
    },
    monotonieValeurs: 'Monotonie : {monotonie}. Contrainte : {contrainte}.',
    acwr: {
      'historique-court': 'Il faut 28 jours de journal avant de comparer la semaine à la moyenne.',
      'chronique-nulle': 'La charge des 28 jours est nulle. Le rapport n’est pas calculé.',
      'donnees-incompletes': 'Des charges quotidiennes sont absentes ou incomplètes. Le rapport n’est pas calculé.',
      'charge-incomplete': 'Une séance des 28 jours n’a pas d’effort ressenti. Le rapport n’est pas calculé.',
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
    chargeRpeVide: 'La courbe commence avec la première fenêtre dont toutes les séances ont un effort noté.',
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
      'Chaque ligne est une fenêtre de 7 jours. La charge est l’effort ressenti multiplié par les minutes. La distance est celle des courses ; une charge partielle ou indisponible est signalée.',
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
    labTitre: 'Laboratoire de performance',
    labLead:
      'Ces lectures viennent du journal dédoublonné. Une estimation n’est pas un chrono promis. Aucun signal ne remplace un avis médical.',
    labSemaine: 'Semaine en cours : {km} km. Même portion de la semaine précédente : {precedent} km.',
    labSemaineSansPrecedent: 'Semaine en cours : {km} km. La semaine précédente n’a pas encore de total comparable.',
    labSeances: 'Séances de la semaine',
    labAucuneSeance: 'Aucune séance de course cette semaine.',
    labSeance: '{date} · {km} km · {temps}',
    labPrevu: 'prévu {temps}',
    labAvis: 'Avis publié du coach : {texte}',
    labAucunAvis: 'Aucun avis publié.',
    labPrediction: 'Estimation sur la distance visée : {temps}, fourchette {bas} à {haut}. Confiance : {confiance}.',
    labPredictionAbsente: 'Pas encore d’effort pour estimer un chrono.',
    labSignaux: 'Signaux à regarder',
    labAucunSignal: 'Aucun signal inhabituel sur les données disponibles. L’absence de signal n’est pas une assurance.',
    labMethodes: 'Méthodes utilisées',
    labSignal: {
      'charge-hausse': 'La charge des 7 derniers jours dépasse de plus de 30 % celle des 7 jours d’avant.',
      'rpe-eleve': 'Au moins deux séances récentes ont un effort ressenti élevé.',
      'fatigue-declaree': 'Une fatigue forte a été déclarée. Ce n’est pas un avis médical.',
      'historique-court': 'Moins de 28 jours de journal. Les comparaisons de charge restent incomplètes.',
      'acwr-eleve':
        'Le rapport charge aiguë / charge chronique dépasse 1,5. Ce rapport n’est pas un prédicteur fiable de blessure.',
      'reprise-apres-interruption':
        'Dix jours ou plus sans séance de course enregistrée. Ce n’est pas un avis médical.',
      'monotonie-elevee':
        'La moyenne des charges quotidiennes des 7 derniers jours vaut au moins deux fois leur écart type : c’est une monotonie de 2 ou plus. Indicateur de régularité, pas de fatigue physiologique.',
      'allure-ralentie':
        'L’allure médiane des 7 derniers jours est plus lente de plus de 8 % que celle des 21 jours d’avant. Ce n’est pas un avis médical.',
    },
    labFatigue:
      'La fatigue déclarée n’est pas lue ici : c’est une donnée de santé. La page Intelligence la lit avec votre accord.',
    labMethode: {
      'riegel-1981': 'Prédiction de Riegel : estimation, avec fourchette. Ce n’est pas un chrono promis.',
      'charge-rpe': 'Charge de séance : effort ressenti multiplié par les minutes.',
      'monotonie-foster': 'Monotonie : régularité des charges sur 7 jours.',
      'acwr-journal': 'Rapport de charge : comparaison, pas un prédicteur de blessure.',
      'passages-allure-constante': 'Passages à allure constante : estimation, pas une mesure.',
    },
    atelier: {
      titre: 'Saisir le laboratoire',
      lead: 'Ces saisies restent les vôtres. Pendant un suivi, votre coach lit votre course visée, vos tests et les séances que vous cochez. Une estimation n’est pas un chrono promis. Un test n’entre dans les lectures qu’après une validation humaine.',
      prevuTitre: 'Séance prévue',
      date: 'Date',
      duree: 'Durée prévue',
      km: 'Distance prévue (km)',
      kmTest: 'Distance du test (km)',
      kmIndice: 'Facultatif. Laissez vide si la distance n’est pas encore fixée.',
      enregistrerPrevu: 'Enregistrer la séance prévue',
      retirer: 'Retirer',
      retirerSaisie: 'Retirer {saisie}',
      aucunPrevu: 'Aucune séance prévue enregistrée.',
      lignePrevu: '{date} · prévu {temps} · {km} km',
      lignePrevuSansKm: '{date} · prévu {temps}',
      courseTitre: 'Course visée',
      distance: 'Distance',
      objectif: 'Objectif de temps',
      resultat: 'Résultat saisi',
      enregistrerCourse: 'Enregistrer la course visée',
      aucuneCourse: 'Aucune course visée enregistrée.',
      ligneCourse: '{date} · {km} km',
      courseObjectif: 'Objectif : {temps}',
      courseResultat: 'Résultat saisi : {temps}',
      passagesTitre: 'Passages estimés',
      passagesLead: 'Passages à allure constante pour l’objectif. Ce sont des estimations, pas un chrono promis.',
      passagesKm: 'Kilomètre',
      passagesTemps: 'Temps cumulé',
      sansPassages: 'Ajoutez un objectif de temps pour voir les passages estimés.',
      resultatPlusLent: 'Le résultat saisi est {delta} plus lent que l’objectif.',
      resultatPlusRapide: 'Le résultat saisi est {delta} plus rapide que l’objectif.',
      resultatEgal: 'Le résultat saisi est égal à l’objectif.',
      testTitre: 'Résultat de test',
      protocole: 'Protocole',
      dureeTest: 'Durée du test',
      contexte: 'Contexte',
      enregistrerTest: 'Enregistrer le test',
      aucunTest: 'Aucun test enregistré.',
      testNonValide:
        'En attente de validation humaine : ce test n’entre pas dans les lectures. Un coach d’un suivi actif peut le valider.',
      testValide: 'Validé par une personne.',
      ligneTest: '{date} · {protocole} · {km} km · {temps}',
      protocoles: {
        '10km': '10 km',
        semi: 'Semi-marathon',
        marathon: 'Marathon',
        cooper: 'Test de Cooper',
        autre: 'Autre protocole',
        '30min': 'Test de 30 minutes',
        'vitesse-critique': 'Essai de vitesse critique',
      },
      partageTitre: 'Séances partagées avec le coach',
      partageLead:
        'Cochez les sorties que votre coach peut lire dans le laboratoire. Ce choix s’efface quand un nouveau suivi commence. Une sortie Strava n’est jamais montrée au coach.',
      aucunPartage: 'Aucune sortie à partager pour l’instant.',
      sansCoach: 'Le partage s’ouvre lorsqu’un suivi avec un coach est actif.',
      enregistrerPartage: 'Enregistrer le partage',
      distancesCourse: { dix: '10 km', semi: 'Semi-marathon', marathon: 'Marathon' },
    },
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
    chargeJauge: 'Load over the last 7 days: {charge}. Previous week: {precedente}. Logged totals.',
    chargeJaugeAria: 'Load {charge} out of {plafond}',
    chargeAbsente: 'unavailable',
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
      'donnees-incompletes': 'Daily loads are missing or incomplete. Monotony is not calculated.',
      'charge-incomplete': 'A session this week has no perceived effort. Monotony is not calculated.',
      calculee: 'Monotony and strain calculated from the 7 logged daily loads.',
    },
    monotonieValeurs: 'Monotony: {monotonie}. Strain: {contrainte}.',
    acwr: {
      'historique-court': 'At least 28 days of log are needed before comparing the week to the average.',
      'chronique-nulle': 'The 28-day load is zero. The ratio is not calculated.',
      'donnees-incompletes': 'Daily loads are missing or incomplete. The ratio is not calculated.',
      'charge-incomplete': 'A session in the last 28 days has no perceived effort. The ratio is not calculated.',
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
    chargeRpeVide: 'The line starts with the first window in which every session has a noted effort.',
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
      'Each row is a 7-day window. Load is perceived effort multiplied by minutes. Distance comes from runs; partial or unavailable load is labelled.',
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
    labTitre: 'Performance lab',
    labLead:
      'These readings come from the deduplicated log. An estimate is not a promised time. No signal replaces medical advice.',
    labSemaine: 'Current week: {km} km. Same portion of the previous week: {precedent} km.',
    labSemaineSansPrecedent: 'Current week: {km} km. The previous week has no comparable total yet.',
    labSeances: 'Sessions this week',
    labAucuneSeance: 'No run this week.',
    labSeance: '{date} · {km} km · {temps}',
    labPrevu: 'planned {temps}',
    labAvis: 'Published coach note: {texte}',
    labAucunAvis: 'No published note.',
    labPrediction: 'Estimate for the target distance: {temps}, range {bas} to {haut}. Confidence: {confiance}.',
    labPredictionAbsente: 'No effort yet to estimate a time.',
    labSignaux: 'Signals to review',
    labAucunSignal: 'No unusual signal in the available data. The absence of a signal is not an assurance.',
    labMethodes: 'Methods used',
    labSignal: {
      'charge-hausse': 'Load over the last 7 days is more than 30% above the previous 7 days.',
      'rpe-eleve': 'At least two recent sessions have a high perceived effort.',
      'fatigue-declaree': 'High fatigue was reported. This is not medical advice.',
      'historique-court': 'Fewer than 28 days of log. Load comparisons remain incomplete.',
      'acwr-eleve': 'The acute-to-chronic load ratio is above 1.5. This ratio is not a reliable injury predictor.',
      'reprise-apres-interruption': 'Ten days or more without a logged session. This is not medical advice.',
      'monotonie-elevee':
        'The average of the daily loads over the last 7 days is at least twice their standard deviation: a monotony of 2 or more. A regularity indicator, not physiological fatigue.',
      'allure-ralentie':
        'Median pace over the last 7 days is more than 8% slower than over the previous 21 days. This is not medical advice.',
    },
    labFatigue:
      'Reported fatigue is not read here: it is health data. The Intelligence page reads it with your consent.',
    labMethode: {
      'riegel-1981': 'Riegel prediction: an estimate, with a range. It is not a promised time.',
      'charge-rpe': 'Session load: perceived effort multiplied by minutes.',
      'monotonie-foster': 'Monotony: how even the loads are over 7 days.',
      'acwr-journal': 'Load ratio: a comparison, not an injury predictor.',
      'passages-allure-constante': 'Constant-pace splits: an estimate, not a measurement.',
    },
    atelier: {
      titre: 'Enter lab data',
      lead: 'These entries stay yours. During coaching, your coach can read your target race, your tests and the runs you tick. An estimate is not a promised time. A test enters the readings only after a person validates it.',
      prevuTitre: 'Planned session',
      date: 'Date',
      duree: 'Planned duration',
      km: 'Planned distance (km)',
      kmTest: 'Test distance (km)',
      kmIndice: 'Optional. Leave empty if the distance is not set yet.',
      enregistrerPrevu: 'Save the planned session',
      retirer: 'Remove',
      retirerSaisie: 'Remove {saisie}',
      aucunPrevu: 'No planned session saved.',
      lignePrevu: '{date} · planned {temps} · {km} km',
      lignePrevuSansKm: '{date} · planned {temps}',
      courseTitre: 'Target race',
      distance: 'Distance',
      objectif: 'Goal time',
      resultat: 'Logged result',
      enregistrerCourse: 'Save the target race',
      aucuneCourse: 'No target race saved.',
      ligneCourse: '{date} · {km} km',
      courseObjectif: 'Goal: {temps}',
      courseResultat: 'Logged result: {temps}',
      passagesTitre: 'Estimated splits',
      passagesLead: 'Constant-pace splits for the goal. These are estimates, not a promised time.',
      passagesKm: 'Kilometre',
      passagesTemps: 'Cumulative time',
      sansPassages: 'Add a goal time to see estimated splits.',
      resultatPlusLent: 'The logged result is {delta} slower than the goal.',
      resultatPlusRapide: 'The logged result is {delta} faster than the goal.',
      resultatEgal: 'The logged result matches the goal.',
      testTitre: 'Test result',
      protocole: 'Protocol',
      dureeTest: 'Test duration',
      contexte: 'Context',
      enregistrerTest: 'Save the test',
      aucunTest: 'No test saved.',
      testNonValide:
        'Waiting for a person to validate it: this test does not enter the readings. A coach on an active follow-up can validate it.',
      testValide: 'Validated by a person.',
      ligneTest: '{date} · {protocole} · {km} km · {temps}',
      protocoles: {
        '10km': '10 km',
        semi: 'Half marathon',
        marathon: 'Marathon',
        cooper: 'Cooper test',
        autre: 'Other protocol',
        '30min': '30-minute test',
        'vitesse-critique': 'Critical speed trial',
      },
      partageTitre: 'Sessions shared with the coach',
      partageLead:
        'Tick the runs your coach may read in the lab. This choice is cleared when new coaching starts. A Strava run is never shown to the coach.',
      aucunPartage: 'No run to share yet.',
      sansCoach: 'Sharing opens when coaching with a coach is active.',
      enregistrerPartage: 'Save sharing',
      distancesCourse: { dix: '10 km', semi: 'Half marathon', marathon: 'Marathon' },
    },
  },
});

/** Nom d'un protocole dans la langue de la page ; un code inconnu s'affiche tel quel. */
export function libelleProtocole(protocole: string, langue: Locale): string {
  const libelles: Readonly<Record<string, string>> = textesPerformance[langue].atelier.protocoles;
  return libelles[protocole] ?? protocole;
}
