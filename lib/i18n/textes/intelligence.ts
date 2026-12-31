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
  scoreValeur: string;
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
  athleteProfil: string;
  athleteSansProfil: string;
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
  inacheve: string;
}

export const textesIntelligence = textesParLangue<TextesIntelligence>({
  fr: {
    metaTitre: 'Intelligence',
    kicker: 'Moteurs BENEX',
    titre: 'Intelligence d’entraînement',
    lead: 'Lectures calculées à partir de votre journal autorisé. Aucune estimation n’est un avis médical.',
    fil: 'Intelligence',
    scoreTitre: 'Score de progression',
    scoreVide: 'Pas encore assez de séances autorisées pour un score.',
    scoreValeur: 'Score estimé : {n}/100. Confiance : {confiance}.',
    recuperationTitre: 'Indice de récupération',
    recuperationVide: 'Indice indisponible : accord de récupération ou bilan manquant.',
    recuperationValeur: 'Indice estimé : {n}/100. Confiance : {confiance}.',
    predictionTitre: 'Estimation de course',
    predictionVide: 'Pas encore d’effort autorisé pour une estimation.',
    predictionValeur: 'Estimation : {estime} s, fourchette {bas}–{haut} s. Confiance : {confiance}.',
    signauxTitre: 'Signaux prudents',
    aucunSignal: 'Aucun signal inhabituel. L’absence de signal n’est pas une assurance.',
    adaptationTitre: 'Adaptation proposée',
    athleteTitre: 'Athlète numérique',
    athleteTexte: '{n} séances autorisées, {km} km connus. Représentation statistique, pas un double biologique.',
    athleteProfil: 'Profil du laboratoire : {discipline} · {objectif}.',
    athleteSansProfil: 'Aucun profil de laboratoire n’est encore enregistré.',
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
    inacheve: 'Aucun de ces moteurs n’est terminé. Une lecture partielle n’est pas une décision automatique.',
  },
  en: {
    metaTitre: 'Training intelligence',
    kicker: 'BENEX engines',
    titre: 'Training intelligence',
    lead: 'Readings calculated from your authorized log. No estimate is medical advice.',
    fil: 'Intelligence',
    scoreTitre: 'Progress score',
    scoreVide: 'Not enough authorized sessions yet for a score.',
    scoreValeur: 'Estimated score: {n}/100. Confidence: {confiance}.',
    recuperationTitre: 'Recovery index',
    recuperationVide: 'Index unavailable: recovery consent or check-in missing.',
    recuperationValeur: 'Estimated index: {n}/100. Confidence: {confiance}.',
    predictionTitre: 'Race estimate',
    predictionVide: 'No authorized effort yet for an estimate.',
    predictionValeur: 'Estimate: {estime} s, range {bas}–{haut} s. Confidence: {confiance}.',
    signauxTitre: 'Cautious signals',
    aucunSignal: 'No unusual signal. The absence of a signal is not an assurance.',
    adaptationTitre: 'Proposed adaptation',
    athleteTitre: 'Digital athlete',
    athleteTexte: '{n} authorized sessions, {km} km known. A statistical picture, not a biological twin.',
    athleteProfil: 'Lab profile: {discipline} · {objectif}.',
    athleteSansProfil: 'No lab profile is saved yet.',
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
    inacheve: 'None of these engines is finished. A partial reading is not an automatic decision.',
  },
});
