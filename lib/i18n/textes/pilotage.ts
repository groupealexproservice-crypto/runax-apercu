/**
 * Textes du poste de pilotage de Mon espace (#141), par langue. Même type dans les deux langues ; tests/unit/
 * langues.test.ts vérifie la même forme et les mêmes marques. Une alerte est dite dans la langue de la page
 * (libelleAlerte, lib/domain/pilotage.ts) ; les réponses des formulaires sont dans messages/*.json
 * (« coaching.reminder »). Repères d'entraînement, jamais un diagnostic.
 */
import { textesParLangue } from '@/lib/i18n/typographie';

interface TextesPilotage {
  metaTitre: string;
  kicker: string;
  titre: string;
  lead: string;
  fil: string;
  syntheseTitre: string;
  /** Marques « {n} » et « {charge} ». */
  synthese: string;
  insuffisant: string;
  /** Marque « {n} ». */
  insuffisantTexte: string;
  completerRpe: string;
  alertesTitre: string;
  aucuneAlerte: string;
  attenteCoach: string;
  sansCoach: string;
  alertesNote: string;
  rappelsTitre: string;
  rappelActif: string;
  delai: string;
  enregistrer: string;
  aucunRappel: string;
  marquerLu: string;
  /** Marque « {n} » : nombre de jours. */
  motifRappel: string;
}

export const textesPilotage = textesParLangue<TextesPilotage>({
  fr: {
    metaTitre: 'Poste de pilotage',
    kicker: 'Poste de pilotage',
    titre: 'Ce que le journal permet de dire',
    lead: 'Synthèse, alertes et rappels sont calculés sur les séances notées. Aucun modèle externe n’est appelé. Aucun programme n’est modifié tout seul.',
    fil: 'Poste de pilotage',
    syntheseTitre: 'Synthèse des 7 derniers jours',
    synthese: '{n} séance(s) avec un effort ressenti. Charge : {charge} points.',
    insuffisant: 'Données insuffisantes.',
    insuffisantTexte: '{n} séance(s) avec un effort ressenti. Il en faut deux pour calculer une synthèse.',
    completerRpe: 'Compléter l’effort ressenti',
    alertesTitre: 'Alertes',
    aucuneAlerte: 'Aucune alerte ouverte sur cette fenêtre.',
    attenteCoach: 'En attente de votre coach.',
    sansCoach: 'Détectée, sans coach actif : personne ne la valide.',
    alertesNote: 'Une alerte validée, ajustée ou ignorée ne change pas le programme. Le coach décide.',
    rappelsTitre: 'Rappels',
    rappelActif: 'Me rappeler si je n’ai pas noté de séance',
    delai: 'Délai en jours',
    enregistrer: 'Enregistrer le rappel',
    aucunRappel: 'Aucun rappel en attente.',
    marquerLu: 'Marquer comme lu',
    motifRappel: 'Aucune séance notée depuis {n} jours.',
  },
  en: {
    metaTitre: 'Training dashboard',
    kicker: 'Training dashboard',
    titre: 'What the log can tell',
    lead: 'Summary, alerts and reminders are calculated from the logged sessions. No external model is called. No program changes on its own.',
    fil: 'Training dashboard',
    syntheseTitre: 'Summary of the last 7 days',
    synthese: '{n} session(s) with a perceived effort. Load: {charge} points.',
    insuffisant: 'Not enough data.',
    insuffisantTexte: '{n} session(s) with a perceived effort. Two are needed to calculate a summary.',
    completerRpe: 'Add the perceived effort',
    alertesTitre: 'Alerts',
    aucuneAlerte: 'No open alert in this window.',
    attenteCoach: 'Waiting for your coach.',
    sansCoach: 'Detected, with no active coach: nobody reviews it.',
    alertesNote: 'An alert that is confirmed, adjusted or dismissed does not change the program. The coach decides.',
    rappelsTitre: 'Reminders',
    rappelActif: 'Remind me if I have not logged a session',
    delai: 'Delay in days',
    enregistrer: 'Save the reminder',
    aucunRappel: 'No pending reminder.',
    marquerLu: 'Mark as read',
    motifRappel: 'No session logged for {n} days.',
  },
});
