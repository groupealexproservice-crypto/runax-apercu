/**
 * Textes de la page Intelligence de Mon espace. Même forme dans les deux langues.
 * Le coach déterministe n'est pas un professionnel de la santé.
 */
import { MARQUE } from '@/lib/ecosysteme/marque';
import { textesParLangue } from '@/lib/i18n/typographie';

interface TextesIntelligence {
  metaTitre: string;
  kicker: string;
  titre: string;
  lead: string;
  fil: string;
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
  predictionVide: string;
  predictionValeur: string;
  predictionSourceTest: string;
  predictionSourceJournal: string;
  signauxTitre: string;
  aucunSignal: string;
  allureIndisponible: string;
  predictionAbsents: string;
  hubAbsents: string;
  adaptationTitre: string;
  athleteTitre: string;
  athleteTexte: string;
  athleteProfil: string;
  athleteTest: string;
  athleteSansTest: string;
  athleteAbsents: string;
  hubTitre: string;
  hubTexte: string;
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
}

export const textesIntelligence = textesParLangue<TextesIntelligence>({
  fr: {
    metaTitre: 'Intelligence',
    kicker: `Moteurs ${MARQUE}`,
    titre: 'Intelligence d’entraînement',
    lead: 'Lectures calculées à partir de votre journal autorisé. Aucune estimation n’est un avis médical.',
    fil: 'Intelligence',
    scoreTitre: 'Score de progression',
    scoreVide: 'Score indisponible : journal trop court ou donnée manquante. Aucun score artificiel n’est affiché.',
    scoreVideJournal: 'Score vide : aucune course autorisée sur 28 jours.',
    scoreValeur: 'Score estimé : {n}/100. Confiance : {confiance}.',
    chargeTitre: 'Charge des 7 derniers jours',
    chargeTexte:
      'Charge enregistrée : {charge}. État : {etat}. Une journée sans saisie ne prouve pas un repos. Une charge partielle n’entre pas dans les comparaisons.',
    recuperationTitre: 'Indice de récupération',
    recuperationVide: 'Indice indisponible : accord de récupération, bilan manquant ou bilan incomplet.',
    scoreComposantes:
      'Composantes : régularité {regularite}, progression {progression}, performance {performance}, endurance {endurance}, qualité {qualite}, tolérance {tolerance}.',
    scoreComposanteAbsente: 'indisponible',
    recuperationSansMesure: 'Indice indisponible : le dernier bilan n’a ni fatigue, ni sommeil, ni qualité de sommeil.',
    recuperationValeur: 'Indice estimé : {n}/100. Confiance : {confiance}.',
    recuperationDateBilan:
      'Estimation fondée sur le bilan du {date} et la charge récente si disponible, pas une mesure physiologique du jour.',
    recuperationFacteurs: 'Facteurs lus : {facteurs}',
    predictionTitre: 'Estimation de course',
    predictionVide: 'Estimation indisponible : effort autorisé, distance cible ou fourchette manquante.',
    predictionValeur:
      'Estimation pour {distance} km : {estime}, fourchette de {bas} à {haut}. Confiance : {confiance}.',
    predictionSourceTest: 'Source : dernier test validé par une personne.',
    predictionSourceJournal: 'Source : meilleure sortie comparable du journal autorisé.',
    signauxTitre: 'Signaux prudents',
    aucunSignal: 'Aucun signal inhabituel. L’absence de signal n’est pas une assurance.',
    allureIndisponible: 'Comparaison d’allure indisponible : pas assez de sorties récentes et de référence.',
    predictionAbsents: 'Conditions de compétition, dénivelé intégré et physiologie : indisponibles.',
    hubAbsents: 'Synchronisation montre, permissions fournisseur et historisation des corrections : indisponibles.',
    adaptationTitre: 'Adaptation proposée',
    athleteTitre: 'Athlète numérique',
    athleteTexte: '{n} séances autorisées, {km} km connus. Représentation statistique, pas un double biologique.',
    athleteProfil: 'Discipline : {discipline}. Objectif : {objectif}.',
    athleteTest: 'Dernier test validé : {protocole}, {date}.',
    athleteSansTest: 'Aucun test validé par une personne.',
    athleteAbsents: 'Habitudes, contraintes et préférences : indisponibles.',
    hubTitre: 'Hub de données',
    hubTexte: '{n} séances lues, doublons : {doublons}, unités mètre et seconde, jour de Montréal.',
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
  },
  en: {
    metaTitre: 'Training intelligence',
    kicker: `${MARQUE} engines`,
    titre: 'Training intelligence',
    lead: 'Readings calculated from your authorized log. No estimate is medical advice.',
    fil: 'Intelligence',
    scoreTitre: 'Progress score',
    scoreVide: 'Score unavailable: log too short or missing data. No artificial score is shown.',
    scoreVideJournal: 'Empty score: no authorized run over 28 days.',
    scoreValeur: 'Estimated score: {n}/100. Confidence: {confiance}.',
    chargeTitre: 'Load over the last 7 days',
    chargeTexte:
      'Logged load: {charge}. State: {etat}. A day without logs does not establish a rest day. A partial load is not used in comparisons.',
    recuperationTitre: 'Recovery index',
    recuperationVide: 'Index unavailable: recovery consent, check-in missing or check-in incomplete.',
    scoreComposantes:
      'Components: regularity {regularite}, progression {progression}, performance {performance}, endurance {endurance}, quality {qualite}, tolerance {tolerance}.',
    scoreComposanteAbsente: 'unavailable',
    recuperationSansMesure: 'Index unavailable: the latest check-in has no fatigue, sleep, or sleep quality.',
    recuperationValeur: 'Estimated index: {n}/100. Confidence: {confiance}.',
    recuperationDateBilan:
      'Estimate based on the {date} check-in and recent load when available, not a physiological measurement today.',
    recuperationFacteurs: 'Factors read: {facteurs}',
    predictionTitre: 'Race estimate',
    predictionVide: 'Estimate unavailable: authorized effort, target distance or range missing.',
    predictionValeur: 'Estimate for {distance} km: {estime}, range {bas} to {haut}. Confidence: {confiance}.',
    predictionSourceTest: 'Source: latest test validated by a person.',
    predictionSourceJournal: 'Source: best comparable run in the authorized log.',
    signauxTitre: 'Cautious signals',
    aucunSignal: 'No unusual signal. The absence of a signal is not an assurance.',
    allureIndisponible: 'Pace comparison unavailable: not enough recent and reference runs.',
    predictionAbsents: 'Race conditions, integrated elevation, and physiology: unavailable.',
    hubAbsents: 'Watch sync, provider permissions, and correction history: unavailable.',
    adaptationTitre: 'Proposed adaptation',
    athleteTitre: 'Digital athlete',
    athleteTexte: '{n} authorized sessions, {km} km known. A statistical picture, not a biological twin.',
    athleteProfil: 'Discipline: {discipline}. Goal: {objectif}.',
    athleteTest: 'Latest validated test: {protocole}, {date}.',
    athleteSansTest: 'No test validated by a person.',
    athleteAbsents: 'Habits, constraints, and preferences: unavailable.',
    hubTitre: 'Data hub',
    hubTexte: '{n} sessions read, duplicates: {doublons}, metre and second units, Montreal day.',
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
  },
});
