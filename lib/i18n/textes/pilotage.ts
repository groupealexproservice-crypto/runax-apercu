/**
 * Textes du poste de pilotage de Mon espace (#141), par langue. Même type dans les deux langues ; tests/unit/
 * langues.test.ts vérifie la même forme et les mêmes marques. Une alerte est dite dans la langue de la page
 * (libelleAlerte, lib/domain/pilotage.ts) ; les réponses des formulaires sont dans messages/*.json
 * (« coaching.reminder »). Repères d'entraînement, jamais un diagnostic.
 */
import type { Formes } from '@/lib/i18n/remplir';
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
  insuffisantTexte: Formes;
  completerRpe: string;
  alertesTitre: string;
  aucuneAlerte: string;
  attenteCoach: string;
  sansCoach: string;
  /** Alertes de tout le journal, que la personne seule voit. */
  journalTitre: string;
  journalNote: string;
  suiviTitre: string;
  suiviNote: string;
  alertesNote: string;
  rappelsTitre: string;
  rappelActif: string;
  delai: string;
  /** Marques « {min} » et « {max} ». */
  delaiIndice: string;
  enregistrer: string;
  aucunRappel: string;
  marquerLu: string;
}

export const textesPilotage = textesParLangue<TextesPilotage>({
  fr: {
    metaTitre: 'Poste de pilotage',
    kicker: 'Poste de pilotage',
    titre: 'Ce que le journal permet de dire',
    lead: 'Synthèse, alertes et rappels sont calculés sur les séances notées. Aucun modèle externe n’est appelé. Aucun programme n’est modifié tout seul.',
    fil: 'Poste de pilotage',
    syntheseTitre: 'Synthèse des 7 derniers jours',
    synthese: '{n} séances avec un effort ressenti. Charge : {charge} points.',
    insuffisant: 'Données insuffisantes.',
    insuffisantTexte: {
      un: '{n} séance avec un effort ressenti. Il en faut deux pour calculer une synthèse.',
      plusieurs: '{n} séances avec un effort ressenti. Il en faut deux pour calculer une synthèse.',
    },
    completerRpe: 'Compléter l’effort ressenti',
    alertesTitre: 'Alertes',
    aucuneAlerte: 'Aucune alerte ouverte sur cette fenêtre.',
    attenteCoach: 'En attente de votre coach.',
    sansCoach: 'Suivi terminé : personne ne la valide.',
    journalTitre: 'Sur tout votre journal',
    journalNote: 'Personne d’autre que vous ne voit ces alertes, même avec un coach.',
    suiviTitre: 'Sur votre suivi avec un coach',
    suiviNote:
      'Calculées seulement sur ce que vous avez saisi pendant ce suivi. Elles peuvent donc différer de celles de votre journal.',
    alertesNote: 'Une alerte validée, ajustée ou ignorée ne change pas le programme. Le coach décide.',
    rappelsTitre: 'Rappels',
    rappelActif: 'Me rappeler si je n’ai pas noté de séance',
    delai: 'Délai en jours',
    delaiIndice: 'De {min} à {max} jours.',
    enregistrer: 'Enregistrer le rappel',
    aucunRappel: 'Aucun rappel en attente.',
    marquerLu: 'Marquer comme lu',
  },
  en: {
    metaTitre: 'Training dashboard',
    kicker: 'Training dashboard',
    titre: 'What the log can tell',
    lead: 'Summary, alerts and reminders are calculated from the logged sessions. No external model is called. No program changes on its own.',
    fil: 'Training dashboard',
    syntheseTitre: 'Summary of the last 7 days',
    synthese: '{n} sessions with a perceived effort. Load: {charge} points.',
    insuffisant: 'Not enough data.',
    insuffisantTexte: {
      un: '{n} session with a perceived effort. Two are needed to calculate a summary.',
      plusieurs: '{n} sessions with a perceived effort. Two are needed to calculate a summary.',
    },
    completerRpe: 'Add the perceived effort',
    alertesTitre: 'Alerts',
    aucuneAlerte: 'No open alert in this window.',
    attenteCoach: 'Waiting for your coach.',
    sansCoach: 'Coaching ended: nobody reviews it.',
    journalTitre: 'From your whole log',
    journalNote: 'Nobody but you can see these alerts, even with a coach.',
    suiviTitre: 'From your coaching',
    suiviNote: 'Calculated only from what you logged during this coaching. They can differ from those of your log.',
    alertesNote: 'An alert that is confirmed, adjusted or dismissed does not change the program. The coach decides.',
    rappelsTitre: 'Reminders',
    rappelActif: 'Remind me if I have not logged a session',
    delai: 'Delay in days',
    delaiIndice: 'From {min} to {max} days.',
    enregistrer: 'Save the reminder',
    aucunRappel: 'No pending reminder.',
    marquerLu: 'Mark as read',
  },
});
