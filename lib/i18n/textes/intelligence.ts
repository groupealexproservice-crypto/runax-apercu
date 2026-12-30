/**
 * Textes de la page Intelligence de Mon espace. Même forme dans les deux langues.
 * Le coach déterministe n'est pas un professionnel de la santé.
 */
import { MARQUE } from '@/lib/ecosysteme/marque';
import type { Formes } from '@/lib/i18n/remplir';
import type { NatureSortie } from '@/lib/intelligence/contrat';
import { textesParLangue } from '@/lib/i18n/typographie';

interface TextesIntelligence {
  metaTitre: string;
  kicker: string;
  titre: string;
  lead: string;
  fil: string;
  /** Ce qu'est un chiffre : le mot affiché près de lui, et son sens dans la légende de la page. */
  naturesTitre: string;
  natures: Record<NatureSortie | 'regle', { mot: string; sens: string }>;
  scoreTitre: string;
  scoreVide: string;
  scoreVideJournal: string;
  scoreValeur: string;
  chargeTitre: string;
  chargeTexte: string;
  scoreComposantes: string;
  scoreComposanteAbsente: string;
  recuperationTitre: string;
  recuperationVide: string;
  recuperationSansMesure: string;
  recuperationValeur: string;
  recuperationDateBilan: string;
  recuperationFacteurs: string;
  predictionTitre: string;
  predictionSansCible: string;
  predictionLienCible: string;
  predictionSansEffort: string;
  predictionManque: string;
  predictionEffort: string;
  predictionCible: string;
  predictionDenivele: string;
  predictionTerrains: string;
  terrainInconnu: string;
  predictionValeur: string;
  predictionSourceTest: string;
  predictionSourceJournal: string;
  signauxTitre: string;
  aucunSignal: string;
  signauxNonVerifies: string;
  allureIndisponible: string;
  predictionAbsents: string;
  hubAbsents: string;
  adaptationTitre: string;
  athleteTitre: string;
  athleteVide: string;
  athleteTexte: Formes;
  athleteVolumes: string;
  athleteAllureAbsente: string;
  athleteProfil: string;
  athleteTest: string;
  athleteSansTest: string;
  athleteAbsents: string;
  hubTitre: string;
  hubTexte: Formes;
  hubVide: string;
  hubTotal: string;
  hubTotalInconnu: string;
  hubDates: string;
  hubSources: string;
  strava: string;
  coachTitre: string;
  coachLead: string;
  question: string;
  envoyer: string;
  connexion: string;
  enregistree: string;
  memoireTitre: string;
  memoireVide: string;
  effacer: string;
  fournisseur: string;
  limites: string;
  inacheve: string;
  jourLu: string;
  scoreManque: string;
  scoreLimite: string;
  adaptationRien: string;
  athleteLimite: string;
  /** Titres des explications repliées : un par moteur, jamais deux fois le même. */
  details: { score: string; prediction: string; adaptation: string; athlete: string; hub: string };
  noms: {
    source: string;
    periode: string;
    methode: string;
    incertitude: string;
    hypotheses: string;
    derniereCourse: string;
    charge: string;
    prevues: string;
    fatigue: string;
    raisons: string;
  };
  sourceJournal: string;
  periodeCourses: Formes;
  periodeDates: string;
  scoreMethode: string;
  predictionMethode: string;
  predictionMarge: string;
  adaptationJours: Formes;
  adaptationCourseDuJour: string;
  adaptationCourseAbsente: string;
  adaptationCharges: string;
  adaptationChargeInconnue: string;
  adaptationPrevues: Formes;
  adaptationFatigue: string;
  adaptationFatigueAbsente: string;
  adaptationMethode: string;
  athleteMethode: string;
  hubMethode: string;
}

export const textesIntelligence = textesParLangue<TextesIntelligence>({
  fr: {
    metaTitre: 'Intelligence',
    kicker: `Moteurs ${MARQUE}`,
    titre: 'Intelligence d’entraînement',
    lead: 'Lectures calculées à partir de votre journal autorisé. Aucune estimation n’est un avis médical.',
    fil: 'Intelligence',
    naturesTitre: 'Observé, estimé, recommandé, règle : que veulent dire ces mots ?',
    natures: {
      observee: {
        mot: 'Observé',
        sens: 'Noté, déclaré ou mesuré par un test, puis compté tel quel. Une erreur de saisie y reste.',
      },
      estimee: {
        mot: 'Estimé',
        sens: 'Calculé par une formule ou un classement à partir de ce qui est observé. Cela peut être faux.',
      },
      recommandation: { mot: 'Recommandé', sens: 'Proposé par une règle. Rien ne change sans vous.' },
      regle: {
        mot: 'Règle',
        sens: 'Nombre fixé d’avance, le même pour tout le monde : formule publiée ou choix du produit.',
      },
    },
    scoreTitre: 'Score de progression',
    scoreVide: 'Score indisponible : journal trop court ou donnée manquante. Aucun score artificiel n’est affiché.',
    scoreVideJournal: 'Score vide : aucune course autorisée sur 28 jours.',
    scoreValeur: 'Score estimé : {n}/100. Confiance : {confiance}.',
    chargeTitre: 'Charge des 7 derniers jours',
    chargeTexte:
      'Charge estimée : {charge}. État : {etat}. Une journée sans saisie ne prouve pas un repos. Une charge partielle n’entre pas dans les comparaisons.',
    recuperationTitre: 'Indice de récupération',
    recuperationVide: 'Indice indisponible : accord de récupération, bilan manquant ou bilan incomplet.',
    scoreComposantes:
      'Composantes : régularité {regularite}, progression {progression}, performance {performance}, endurance {endurance}, qualité {qualite}, tolérance {tolerance}.',
    scoreComposanteAbsente: 'indisponible',
    recuperationSansMesure: 'Indice indisponible : le dernier bilan n’a ni fatigue, ni sommeil, ni qualité de sommeil.',
    recuperationValeur: 'Indice estimé : {n}/100. Confiance : {confiance}.',
    recuperationDateBilan:
      'Bilan lu : {date}. La charge récente compte aussi quand elle est connue. Ce n’est pas une mesure physiologique du jour.',
    recuperationFacteurs: 'Facteurs lus : {facteurs}',
    predictionTitre: 'Estimation de course',
    predictionSansCible: 'Estimation indisponible : aucune course visée n’est enregistrée.',
    predictionLienCible: 'Indiquer une course visée',
    predictionSansEffort: 'Estimation indisponible : aucune course du journal ne convient.',
    predictionManque: 'Il faut une course d’au moins 1 500 m, courue entre 2:30 et 12:00 par km.',
    predictionEffort: '{distance} km en {temps}, le {date}.',
    predictionCible: 'Distance visée : {distance} km.',
    predictionDenivele: 'Dénivelé noté : {n} m, absent du calcul.',
    predictionTerrains: 'Terrain de l’effort : {effort}. Terrain de la course visée : {vise}.',
    terrainInconnu: 'inconnu',
    predictionValeur:
      'Estimation pour {distance} km : {estime}, fourchette de {bas} à {haut}. Confiance : {confiance}.',
    predictionSourceTest: 'Source : dernier test validé par une personne.',
    predictionSourceJournal: 'Source : meilleure sortie comparable du journal autorisé.',
    signauxTitre: 'Signaux prudents',
    aucunSignal: 'Aucun signal inhabituel. L’absence de signal n’est pas une assurance.',
    signauxNonVerifies: 'Quels signaux n’ont pas pu être vérifiés, et pourquoi ?',
    allureIndisponible: 'Comparaison d’allure indisponible : pas assez de sorties récentes et de référence.',
    predictionAbsents: 'Météo, terrain et dénivelé ne sont pas dans le calcul. Ce n’est pas un chrono promis.',
    hubAbsents: 'Aucune montre n’est reliée directement, et l’historique des corrections n’est pas gardé.',
    adaptationTitre: 'Adaptation proposée',
    athleteTitre: 'Athlète numérique',
    athleteVide: 'Aucune course autorisée dans le journal : le portrait reste vide.',
    athleteTexte: {
      un: '{n} séance autorisée, {km} km connus. Représentation statistique, pas un double biologique.',
      plusieurs: '{n} séances autorisées, {km} km connus. Représentation statistique, pas un double biologique.',
    },
    athleteVolumes: 'Sur 7 jours : {km7} km. Sur 28 jours : {km28} km. Allure médiane sur 28 jours : {allure}.',
    athleteAllureAbsente: 'indisponible',
    athleteProfil: 'Discipline : {discipline}. Objectif : {objectif}.',
    athleteTest: 'Dernier test validé : {protocole}, {date}.',
    athleteSansTest: 'Aucun test validé par une personne.',
    athleteAbsents:
      'Du profil, seuls la discipline et l’objectif sont lus : ni le volume visé, ni les disponibilités, ni l’historique.',
    hubTitre: 'Hub de données',
    hubTexte: {
      un: '{n} séance lue, toutes activités comprises. Doublons écartés des totaux : {doublons}.',
      plusieurs: '{n} séances lues, toutes activités comprises. Doublons écartés des totaux : {doublons}.',
    },
    hubVide: 'Aucun total : le journal est vide.',
    hubTotal: 'Total : {km} km, {duree}.',
    hubTotalInconnu: 'Total indisponible : une distance ou une durée manque.',
    hubDates: 'Première sortie : {premiere}. Dernière sortie : {derniere}.',
    hubSources: 'Sources : saisie {saisie}, fichier {fichier}, autre {autre}.',
    strava: 'Sorties Strava exclues de ces calculs : {n}.',
    coachTitre: 'Coach déterministe',
    coachLead:
      'Posez une question sur le volume, la dernière sortie, une estimation, la récupération, le score, les signaux ou le plan. Aucun modèle externe n’est branché.',
    question: 'Votre question',
    envoyer: 'Demander',
    connexion: 'Connectez-vous pour interroger le coach.',
    enregistree: 'Réponse enregistrée dans votre mémoire, que vous pouvez effacer.',
    memoireTitre: 'Mémoire du coach',
    memoireVide: 'Aucune question enregistrée.',
    effacer: 'Effacer la mémoire',
    fournisseur: 'Fournisseur actif : règles internes. Aucun service d’intelligence artificielle externe n’est appelé.',
    limites: 'Les données Strava, la fréquence cardiaque et les bilans sans accord ne sont pas utilisés.',
    inacheve: 'Aucun de ces moteurs n’est terminé. Une lecture partielle n’est pas une décision automatique.',
    jourLu: 'Lecture du {date}, à l’heure de Montréal.',
    scoreManque:
      'Il faut au moins trois courses sur 28 jours, dont une avant et une pendant les 14 derniers jours, et un effort ressenti noté à chacune.',
    scoreLimite:
      'Le score décrit surtout la régularité du journal. Il ne mesure ni la vitesse, ni la forme, ni la santé.',
    adaptationRien: 'Proposition seulement : rien n’est modifié dans votre plan.',
    athleteLimite: 'Le niveau ne tient compte ni de l’âge, ni du terrain, ni du dénivelé. Ce n’est pas un classement.',
    details: {
      score: 'D’où vient ce score ?',
      prediction: 'D’où vient cette estimation ?',
      adaptation: 'Pourquoi cette proposition ?',
      athlete: 'Comment ce portrait est-il calculé ?',
      hub: 'Que lit le hub ?',
    },
    noms: {
      source: 'Données lues',
      periode: 'Période',
      methode: 'Méthode',
      incertitude: 'Incertitude',
      hypotheses: 'Hypothèses',
      derniereCourse: 'Dernière course',
      charge: 'Charge',
      prevues: 'Séances prévues sans course',
      fatigue: 'Fatigue du jour',
      raisons: 'Ce qui a compté',
    },
    sourceJournal: 'Votre journal : saisies, fichiers et suivi en direct. Les sorties Strava ne sont pas lues.',
    periodeCourses: {
      un: '{n} course, du {debut} au {fin}.',
      plusieurs: '{n} courses, du {debut} au {fin}.',
    },
    periodeDates: 'Du {debut} au {fin}.',
    scoreMethode:
      'Version {version}. Six composantes pondérées : régularité {regularite} %, progression {progression} %, performance {performance} %, endurance {endurance} %, qualité {qualite} %, tolérance {tolerance} %. Ces poids sont un choix du produit, pas un résultat d’étude.',
    predictionMethode:
      'Version {version}. Formule de Riegel (1981) : le temps couru, multiplié par le rapport des distances à la puissance 1,06.',
    predictionMarge: 'Plus ou moins {marge} %. Cette largeur est un choix du produit, pas un intervalle statistique.',
    adaptationJours: { un: 'Il y a {n} jour.', plusieurs: 'Il y a {n} jours.' },
    adaptationCourseDuJour: 'Aujourd’hui.',
    adaptationCourseAbsente: 'Aucune course lue.',
    adaptationCharges: '{recente} sur les 7 derniers jours, {precedente} sur les 7 jours d’avant.',
    adaptationChargeInconnue: 'inconnue',
    adaptationPrevues: {
      un: '{n} sur les 14 derniers jours.',
      plusieurs: '{n} sur les 14 derniers jours.',
    },
    adaptationFatigue: '{n} sur 5, déclarée aujourd’hui.',
    adaptationFatigueAbsente: 'Non lue : pas de bilan aujourd’hui, ou pas d’accord.',
    adaptationMethode:
      'Version {version}. La première règle vraie l’emporte : dix jours ou plus sans course ; fatigue de 4 ou 5 ; charge en hausse de plus de 30 % ; deux séances prévues sans course. Ces seuils sont un choix du produit.',
    athleteMethode:
      'Version {version}. Sommes des distances et allure médiane. Niveau : moins de trois courses, indéterminé ; moins de 20 km, ou plus lent que 6:30 par km, début de pratique ; 60 km ou plus, à 4:30 par km ou plus vite, pratique avancée ; sinon, pratique régulière. Ces bornes sont un choix du produit.',
    hubMethode:
      'Version {version}. Mètres et secondes, jour civil de Montréal. Deux sorties du même jour, à 50 m et 60 s près, comptent pour une. Une sortie datée de demain compte à partir de sa date.',
  },
  en: {
    metaTitre: 'Training intelligence',
    kicker: `${MARQUE} engines`,
    titre: 'Training intelligence',
    lead: 'Readings calculated from your authorized log. No estimate is medical advice.',
    fil: 'Intelligence',
    naturesTitre: 'Observed, estimated, recommended, rule: what do these words mean?',
    natures: {
      observee: {
        mot: 'Observed',
        sens: 'Logged, reported or measured by a test, then counted as is. An entry error stays in it.',
      },
      estimee: {
        mot: 'Estimated',
        sens: 'Calculated by a formula or a classification from what was observed. It can be wrong.',
      },
      recommandation: { mot: 'Recommended', sens: 'Suggested by a rule. Nothing changes without you.' },
      regle: {
        mot: 'Rule',
        sens: 'A number set in advance, the same for everyone: a published formula or a product choice.',
      },
    },
    scoreTitre: 'Progress score',
    scoreVide: 'Score unavailable: log too short or missing data. No artificial score is shown.',
    scoreVideJournal: 'Empty score: no authorized run over 28 days.',
    scoreValeur: 'Estimated score: {n}/100. Confidence: {confiance}.',
    chargeTitre: 'Load over the last 7 days',
    chargeTexte:
      'Estimated load: {charge}. State: {etat}. A day without logs does not establish a rest day. A partial load is not used in comparisons.',
    recuperationTitre: 'Recovery index',
    recuperationVide: 'Index unavailable: recovery consent, check-in missing or check-in incomplete.',
    scoreComposantes:
      'Components: regularity {regularite}, progression {progression}, performance {performance}, endurance {endurance}, quality {qualite}, tolerance {tolerance}.',
    scoreComposanteAbsente: 'unavailable',
    recuperationSansMesure: 'Index unavailable: the latest check-in has no fatigue, sleep, or sleep quality.',
    recuperationValeur: 'Estimated index: {n}/100. Confidence: {confiance}.',
    recuperationDateBilan:
      'Check-in read: {date}. Recent load also counts when it is known. This is not a physiological measurement today.',
    recuperationFacteurs: 'Factors read: {facteurs}',
    predictionTitre: 'Race estimate',
    predictionSansCible: 'Estimate unavailable: no target race is recorded.',
    predictionLienCible: 'Set a target race',
    predictionSansEffort: 'Estimate unavailable: no run in the log qualifies.',
    predictionManque: 'It takes a run of at least 1,500 m, at a pace of 2:30 to 12:00 per km.',
    predictionEffort: '{distance} km in {temps}, on {date}.',
    predictionCible: 'Target distance: {distance} km.',
    predictionDenivele: 'Elevation logged: {n} m, not in the calculation.',
    predictionTerrains: 'Terrain of the effort: {effort}. Target race terrain: {vise}.',
    terrainInconnu: 'unknown',
    predictionValeur: 'Estimate for {distance} km: {estime}, range {bas} to {haut}. Confidence: {confiance}.',
    predictionSourceTest: 'Source: latest test validated by a person.',
    predictionSourceJournal: 'Source: best comparable run in the authorized log.',
    signauxTitre: 'Cautious signals',
    aucunSignal: 'No unusual signal. The absence of a signal is not an assurance.',
    signauxNonVerifies: 'Which signals could not be checked, and why?',
    allureIndisponible: 'Pace comparison unavailable: not enough recent and reference runs.',
    predictionAbsents: 'Weather, terrain and elevation are not in the calculation. This is not a promised time.',
    hubAbsents: 'No watch is connected directly, and the history of corrections is not kept.',
    adaptationTitre: 'Proposed adaptation',
    athleteTitre: 'Digital athlete',
    athleteVide: 'No authorized run in the log: the picture stays empty.',
    athleteTexte: {
      un: '{n} authorized session, {km} km known. A statistical picture, not a biological twin.',
      plusieurs: '{n} authorized sessions, {km} km known. A statistical picture, not a biological twin.',
    },
    athleteVolumes: 'Over 7 days: {km7} km. Over 28 days: {km28} km. Median pace over 28 days: {allure}.',
    athleteAllureAbsente: 'unavailable',
    athleteProfil: 'Discipline: {discipline}. Goal: {objectif}.',
    athleteTest: 'Latest validated test: {protocole}, {date}.',
    athleteSansTest: 'No test validated by a person.',
    athleteAbsents:
      'From the profile, only the discipline and the goal are read: not the target volume, the availability or the history.',
    hubTitre: 'Data hub',
    hubTexte: {
      un: '{n} session read, all activities included. Duplicates left out of the totals: {doublons}.',
      plusieurs: '{n} sessions read, all activities included. Duplicates left out of the totals: {doublons}.',
    },
    hubVide: 'No total: the log is empty.',
    hubTotal: 'Total: {km} km, {duree}.',
    hubTotalInconnu: 'Total unavailable: a distance or a duration is missing.',
    hubDates: 'First session: {premiere}. Latest session: {derniere}.',
    hubSources: 'Sources: manual {saisie}, file {fichier}, other {autre}.',
    strava: 'Strava runs excluded from these calculations: {n}.',
    coachTitre: 'Deterministic coach',
    coachLead:
      'Ask about volume, the last run, an estimate, recovery, the score, signals or the plan. No external model is connected.',
    question: 'Your question',
    envoyer: 'Ask',
    connexion: 'Sign in to ask the coach.',
    enregistree: 'Answer saved in your memory, which you can erase.',
    memoireTitre: 'Coach memory',
    memoireVide: 'No question saved.',
    effacer: 'Erase memory',
    fournisseur: 'Active provider: internal rules. No external artificial-intelligence service is called.',
    limites: 'Strava data, heart rate and check-ins without consent are not used.',
    inacheve: 'None of these engines is finished. A partial reading is not an automatic decision.',
    jourLu: 'Reading for {date}, Montreal time.',
    scoreManque:
      'It takes at least three runs over 28 days, with one before and one during the last 14 days, and a perceived effort recorded for each.',
    scoreLimite:
      'The score mostly describes how regular the log is. It measures neither speed, nor fitness, nor health.',
    adaptationRien: 'A proposal only: nothing in your plan is changed.',
    athleteLimite: 'The level ignores age, terrain and elevation. It is not a ranking.',
    details: {
      score: 'Where does this score come from?',
      prediction: 'Where does this estimate come from?',
      adaptation: 'Why this proposal?',
      athlete: 'How is this picture calculated?',
      hub: 'What does the hub read?',
    },
    noms: {
      source: 'Data read',
      periode: 'Period',
      methode: 'Method',
      incertitude: 'Uncertainty',
      hypotheses: 'Assumptions',
      derniereCourse: 'Last run',
      charge: 'Load',
      prevues: 'Planned sessions without a run',
      fatigue: 'Fatigue today',
      raisons: 'What counted',
    },
    sourceJournal: 'Your log: manual entries, files and live tracking. Strava runs are not read.',
    periodeCourses: {
      un: '{n} run, from {debut} to {fin}.',
      plusieurs: '{n} runs, from {debut} to {fin}.',
    },
    periodeDates: 'From {debut} to {fin}.',
    scoreMethode:
      'Version {version}. Six weighted components: regularity {regularite}%, progression {progression}%, performance {performance}%, endurance {endurance}%, quality {qualite}%, tolerance {tolerance}%. These weights are a product choice, not a research result.',
    predictionMethode:
      'Version {version}. Riegel formula (1981): the time run, multiplied by the ratio of the distances to the power of 1.06.',
    predictionMarge: 'Plus or minus {marge}%. This width is a product choice, not a statistical interval.',
    adaptationJours: { un: '{n} day ago.', plusieurs: '{n} days ago.' },
    adaptationCourseDuJour: 'Today.',
    adaptationCourseAbsente: 'No run read.',
    adaptationCharges: '{recente} over the last 7 days, {precedente} over the 7 days before.',
    adaptationChargeInconnue: 'unknown',
    adaptationPrevues: {
      un: '{n} over the last 14 days.',
      plusieurs: '{n} over the last 14 days.',
    },
    adaptationFatigue: '{n} out of 5, reported today.',
    adaptationFatigueAbsente: 'Not read: no check-in today, or no consent.',
    adaptationMethode:
      'Version {version}. The first rule that holds wins: ten days or more without a run; fatigue of 4 or 5; load up by more than 30%; two planned sessions without a run. These thresholds are a product choice.',
    athleteMethode:
      'Version {version}. Sums of distances and median pace. Level: fewer than three runs, undetermined; under 20 km, or slower than 6:30 per km, early practice; 60 km or more, at 4:30 per km or faster, advanced practice; otherwise, regular practice. These limits are a product choice.',
    hubMethode:
      'Version {version}. Metres and seconds, Montreal civil day. Two sessions on the same day, within 50 m and 60 s, count as one. A session dated tomorrow counts from its date.',
  },
});
