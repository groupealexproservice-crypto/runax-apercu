/**
 * Textes de la page Intelligence de Mon espace. Même forme dans les deux langues.
 * Le coach déterministe n'est pas un professionnel de la santé.
 */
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
  recuperationTitre: string;
  recuperationVide: string;
  recuperationValeur: string;
  predictionTitre: string;
  predictionVide: string;
  predictionValeur: string;
  signauxTitre: string;
  aucunSignal: string;
  adaptationTitre: string;
  athleteTitre: string;
  athleteTexte: string;
  hubTitre: string;
  hubTexte: string;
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
}

export const textesIntelligence = textesParLangue<TextesIntelligence>({
  fr: {
    metaTitre: 'Intelligence',
    kicker: 'Moteurs BENEX',
    titre: 'Intelligence d’entraînement',
    lead: 'Lectures calculées à partir de votre journal autorisé. Aucune estimation n’est un avis médical.',
    fil: 'Intelligence',
    scoreTitre: 'Score de progression',
    scoreVide: 'Score indisponible : journal trop court ou donnée manquante. Aucun score artificiel n’est affiché.',
    scoreVideJournal: 'Score vide : aucune course autorisée sur 28 jours.',
    scoreValeur: 'Score estimé : {n}/100. Confiance : {confiance}.',
    chargeTitre: 'Charge des 7 derniers jours',
    chargeTexte: 'Charge : {charge}. État : {etat}. Une charge partielle n’entre pas dans les comparaisons.',
    recuperationTitre: 'Indice de récupération',
    recuperationVide: 'Indice indisponible : accord de récupération, bilan manquant ou bilan incomplet.',
    recuperationValeur: 'Indice estimé : {n}/100. Confiance : {confiance}.',
    predictionTitre: 'Estimation de course',
    predictionVide: 'Estimation indisponible : effort autorisé, distance cible ou fourchette manquante.',
    predictionValeur: 'Estimation : {estime} s, fourchette {bas}–{haut} s. Confiance : {confiance}.',
    signauxTitre: 'Signaux prudents',
    aucunSignal: 'Aucun signal inhabituel. L’absence de signal n’est pas une assurance.',
    adaptationTitre: 'Adaptation proposée',
    athleteTitre: 'Athlète numérique',
    athleteTexte: '{n} séances autorisées, {km} km connus. Représentation statistique, pas un double biologique.',
    hubTitre: 'Hub de données',
    hubTexte: '{n} séances lues, doublons : {doublons}, unités mètre et seconde, jour de Montréal.',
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
  },
  en: {
    metaTitre: 'Training intelligence',
    kicker: 'BENEX engines',
    titre: 'Training intelligence',
    lead: 'Readings calculated from your authorized log. No estimate is medical advice.',
    fil: 'Intelligence',
    scoreTitre: 'Progress score',
    scoreVide: 'Score unavailable: log too short or missing data. No artificial score is shown.',
    scoreVideJournal: 'Empty score: no authorized run over 28 days.',
    scoreValeur: 'Estimated score: {n}/100. Confidence: {confiance}.',
    chargeTitre: 'Load over the last 7 days',
    chargeTexte: 'Load: {charge}. State: {etat}. A partial load is not used in comparisons.',
    recuperationTitre: 'Recovery index',
    recuperationVide: 'Index unavailable: recovery consent, check-in missing or check-in incomplete.',
    recuperationValeur: 'Estimated index: {n}/100. Confidence: {confiance}.',
    predictionTitre: 'Race estimate',
    predictionVide: 'Estimate unavailable: authorized effort, target distance or range missing.',
    predictionValeur: 'Estimate: {estime} s, range {bas}–{haut} s. Confidence: {confiance}.',
    signauxTitre: 'Cautious signals',
    aucunSignal: 'No unusual signal. The absence of a signal is not an assurance.',
    adaptationTitre: 'Proposed adaptation',
    athleteTitre: 'Digital athlete',
    athleteTexte: '{n} authorized sessions, {km} km known. A statistical picture, not a biological twin.',
    hubTitre: 'Data hub',
    hubTexte: '{n} sessions read, duplicates: {doublons}, metre and second units, Montreal day.',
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
  },
});
