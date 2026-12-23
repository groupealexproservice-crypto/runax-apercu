/**
 * Textes des messages entre athlète et coach (#141) : la liste des fils, un fil et son formulaire, par langue. Même
 * type dans les deux langues ; tests/unit/langues.test.ts vérifie la même forme et les mêmes marques. Les messages
 * eux-mêmes sont montrés tels qu'écrits ; un message automatique est dit dans la langue de la page
 * (lib/domain/messages-coach.ts). Les réponses du formulaire sont dans messages/*.json (« coaching.thread »).
 */
import { textesParLangue } from '@/lib/i18n/typographie';

interface TextesMessagesCoach {
  liste: {
    metaTitre: string;
    kicker: string;
    titre: string;
    lead: string;
    fil: string;
    entrainementTitre: string;
    entrainementTexte: string;
    ouvrirPlan: string;
    creerPlan: string;
    espaceCoach: string;
    aucunFilCoach: string;
    aucunFilAthlete: string;
    suiviTermine: string;
    coach: string;
    athlete: string;
  };
  fil: {
    metaTitre: string;
    kicker: string;
    /** Marque « {pseudo} » : la personne à qui l'on écrit. */
    titre: string;
    lead: string;
    fil: string;
    aucunMessage: string;
    vous: string;
    coach: string;
    athlete: string;
    automatique: string;
    brouillon: string;
    modifierProgramme: string;
    lectureSeule: string;
    tousLesFils: string;
  };
  formulaire: { message: string; envoyer: string; envoi: string };
}

export const textesMessagesCoach = textesParLangue<TextesMessagesCoach>({
  fr: {
    liste: {
      metaTitre: 'Messages',
      kicker: 'Messages',
      titre: 'Coach PRO',
      lead: 'Un fil n’est ouvert qu’entre un athlète et le coach qui lui est assigné. Personne d’autre ne le lit, sauf l’équipe autorisée, et chacune de ses lectures est inscrite au journal.',
      fil: 'Messages',
      entrainementTitre: 'Entraînement',
      entrainementTexte:
        'Le plan de 4 à 24 semaines, le calculateur d’allures et la comparaison prévu / réalisé restent sous votre décision. Une proposition d’allure du coach ne s’applique que si vous l’acceptez.',
      ouvrirPlan: 'Ouvrir le plan',
      creerPlan: 'Créer un plan',
      espaceCoach: 'Espace coach',
      aucunFilCoach: 'Aucun fil ouvert pour l’instant. Un fil apparaît quand un suivi est actif.',
      aucunFilAthlete: 'Aucun fil pour l’instant. Un fil s’ouvre quand un suivi avec un coach est actif.',
      suiviTermine: 'Suivi terminé',
      coach: 'Coach',
      athlete: 'Athlète',
    },
    fil: {
      metaTitre: 'Fil',
      kicker: 'Message direct',
      titre: 'Fil avec {pseudo}',
      lead: 'Seules les personnes de cette affectation, ou l’équipe autorisée, lisent ces messages.',
      fil: 'Fil',
      aucunMessage: 'Aucun message pour l’instant.',
      vous: 'Vous',
      coach: 'Coach',
      athlete: 'Athlète',
      automatique: 'Message automatique',
      brouillon:
        'Brouillon d’ajustement. Rien n’est envoyé tant que vous n’écrivez pas, et aucun programme n’est publié.',
      modifierProgramme: 'Modifier le programme',
      lectureSeule: 'Ce fil est en lecture : l’affectation n’est plus active.',
      tousLesFils: 'Tous les fils',
    },
    formulaire: { message: 'Message', envoyer: 'Envoyer', envoi: 'Envoi…' },
  },
  en: {
    liste: {
      metaTitre: 'Messages',
      kicker: 'Messages',
      titre: 'Coach PRO',
      lead: 'A thread is only open between an athlete and the coach assigned to them. Nobody else reads it, except the authorised team, and each of its reads is logged.',
      fil: 'Messages',
      entrainementTitre: 'Training',
      entrainementTexte:
        'The 4 to 24-week plan, the pace calculator and the planned / done comparison stay your decision. A pace suggested by the coach only applies if you accept it.',
      ouvrirPlan: 'Open the plan',
      creerPlan: 'Create a plan',
      espaceCoach: 'Coach area',
      aucunFilCoach: 'No open thread yet. A thread appears when a coaching is active.',
      aucunFilAthlete: 'No thread yet. A thread opens when a coaching with a coach is active.',
      suiviTermine: 'Coaching ended',
      coach: 'Coach',
      athlete: 'Athlete',
    },
    fil: {
      metaTitre: 'Thread',
      kicker: 'Direct message',
      titre: 'Thread with {pseudo}',
      lead: 'Only the people in this assignment, or the authorised team, read these messages.',
      fil: 'Thread',
      aucunMessage: 'No message yet.',
      vous: 'You',
      coach: 'Coach',
      athlete: 'Athlete',
      automatique: 'Automatic message',
      brouillon: 'Adjustment draft. Nothing is sent until you write, and no program is published.',
      modifierProgramme: 'Edit the program',
      lectureSeule: 'This thread is read-only: the assignment is no longer active.',
      tousLesFils: 'All threads',
    },
    formulaire: { message: 'Message', envoyer: 'Send', envoi: 'Sending…' },
  },
});
