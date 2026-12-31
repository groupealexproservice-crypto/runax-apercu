/**
 * Textes de Mon espace, cinquième partie : « Modération » (décisions de l'équipe sur les contenus de la personne, sa
 * contestation et la suite donnée à ses signalements), par langue. Même type dans les deux langues : un texte oublié ne
 * compile pas, et tests/unit/langues.test.ts vérifie qu'aucun n'est vide, que les marques « {nom} » et les balises
 * « <lien> » sont les mêmes et que le français reprend mot pour mot les textes d'avant la traduction.
 *
 * Les règles, les états d'une contestation et d'un signalement et la phrase sur la décision humaine sont dans
 * lib/domain/moderation.ts ; les raisons d'un signalement, dans lib/domain/communaute.ts ; les réponses de l'action,
 * dans messages/*.json (« moderation »). L'explication et la réponse de l'équipe, comme la contestation, sont montrées
 * telles qu'elles ont été écrites : l'administration, en français, dit à l'équipe quand la personne reçoit ses courriels
 * en anglais. Vocabulaire anglais des conditions publiées (lib/contenu/legal-en.ts) : « appeal », « report ».
 * Traduction à relire (docs/a-confirmer.md, point 7).
 */
import { MARQUE } from '@/lib/ecosysteme/marque';
import { textesParLangue } from '@/lib/i18n/typographie';

interface TextesModeration {
  metaTitre: string;
  titre: string;
  lead: string;
  fil: string;
  decisions: {
    titre: string;
    /** Balise « <lien> » : Mon profil. */
    intro: string;
    aucune: string;
    /** Marque « {date} ». */
    du: string;
    /** État de la décision, à la suite de sa date ; marque « {date} » pour une décision levée. */
    mesureEnVigueur: string;
    contenuMasque: string;
    mesureLevee: string;
    contenuRetabli: string;
    /** Marques « {ancien} » et « {nouveau} ». */
    pseudoRemplace: string;
    /** Le pseudo retiré n'est plus gardé ; marque « {nouveau} ». */
    pseudoRemplaceSansAncien: string;
    presentationGardee: string;
    presentationRetiree: string;
    regle: string;
    explication: string;
    /** Marque « {date} » : jour et heure de Montréal. */
    delai: string;
    /** Suite possible quand la décision n'a pas été contestée et ne peut plus l'être. */
    decisionLevee: string;
    decisionLeveeContenu: string;
    contenuSupprime: string;
    delaiPasse: string;
    /** Marque « {date} ». */
    contestation: string;
    profilRendu: string;
    /** Marque « {date} ». */
    reponse: string;
  };
  signalements: {
    titre: string;
    intro: string;
    aucun: string;
    legende: string;
    envoye: string;
    contenu: string;
    raison: string;
    suite: string;
    /** Date de la suite, après l'état ; marque « {date} ». */
    le: string;
  };
  formulaire: { resume: string; label: string; indice: string; enCours: string; bouton: string };
  /** Contenu visé par une décision ; marque « {titre} » : la sortie commentée. */
  contenu: {
    profil: string;
    sortieSupprimee: string;
    commentaireSupprime: string;
    commentaireSur: string;
    /** La sortie est devenue privée, ou un blocage la ferme : son titre ne se donne plus. */
    commentaireSurFermee: string;
    /** Suspendu par la reprise d'une sauvegarde : l'équipe n'en lit plus le texte. */
    commentaireSuspendu: string;
    club: string;
    challenge: string;
    evenement: string;
    publication: string;
    socialSupprime: string;
  };
  /** Nature du contenu signalé. */
  types: Record<'sortie' | 'commentaire' | 'membre' | 'club' | 'challenge' | 'evenement' | 'publication', string>;
}

export const textesModeration = textesParLangue<TextesModeration>({
  fr: {
    metaTitre: 'Modération',
    titre: 'Modération',
    lead: `Les décisions de l’équipe ${MARQUE} sur vos contenus, et la suite donnée à vos signalements.`,
    fil: 'Modération',
    decisions: {
      titre: 'Décisions sur vos contenus',
      intro:
        'Un contenu masqué n’est plus visible des autres membres, mais il n’est pas supprimé. Sur un profil, l’équipe peut remplacer le pseudo par un pseudo neutre ou retirer la présentation ; vous pouvez en choisir de nouveaux dans <lien>Mon profil</lien>. Vous ne voyez jamais qui a signalé votre contenu, ni quelle personne de l’équipe a décidé. Vous pouvez contester une décision pendant six mois : une personne de l’équipe la réexamine et vous répond ici. Vous gardez aussi la possibilité de vous adresser aux tribunaux ou, dans l’Union européenne, à un organisme certifié de règlement extrajudiciaire des litiges.',
      aucune: 'Aucune décision ne concerne vos contenus.',
      du: 'Décision du {date}',
      mesureEnVigueur: 'Mesure en vigueur sur votre profil',
      contenuMasque: 'Contenu masqué',
      mesureLevee: 'Mesure levée le {date}',
      contenuRetabli: 'Contenu rétabli le {date}',
      pseudoRemplace: 'Pseudo « {ancien} » remplacé par « {nouveau} ».',
      pseudoRemplaceSansAncien: 'Pseudo remplacé par « {nouveau} ».',
      presentationGardee: 'Présentation retirée du profil ; la voici, gardée le temps de la contestation :',
      presentationRetiree: 'Présentation retirée du profil.',
      regle: 'Règle appliquée :',
      explication: 'Explication de l’équipe :',
      delai: 'Vous pouvez contester cette décision jusqu’au {date} (heure de Montréal).',
      decisionLevee: 'La décision a été levée.',
      decisionLeveeContenu: 'La décision a été levée : le contenu est de nouveau visible.',
      contenuSupprime: 'Le contenu a été supprimé : il n’y a plus rien à contester.',
      delaiPasse: 'Le délai pour contester cette décision est passé.',
      contestation: 'Votre contestation du {date} :',
      profilRendu:
        'Ce qui avait été retiré vous a été rendu, sauf si vous l’aviez remplacé entre-temps : votre nouveau choix a été gardé, et votre ancien pseudo peut de nouveau être choisi dans Mon profil.',
      reponse: 'Réponse de l’équipe du {date} :',
    },
    signalements: {
      titre: 'Vos signalements',
      intro:
        'Pour protéger les personnes concernées, vous voyez la suite donnée à vos signalements, sans le nom de l’auteur ni l’explication qui lui est adressée.',
      aucun: 'Vous n’avez envoyé aucun signalement.',
      legende: 'Signalements envoyés, du plus récent au plus ancien',
      envoye: 'Envoyé le',
      contenu: 'Contenu',
      raison: 'Raison',
      suite: 'Suite donnée',
      le: '(le {date})',
    },
    formulaire: {
      resume: 'Contester cette décision',
      label: 'Pourquoi contestez-vous cette décision ?',
      indice: `Une personne de l’équipe ${MARQUE} réexamine le contenu et vous répond sur cette page. Vous ne pouvez contester qu’une fois.`,
      enCours: 'Envoi…',
      bouton: 'Envoyer la contestation',
    },
    contenu: {
      profil: 'Votre profil',
      sortieSupprimee: 'Sortie supprimée depuis la décision',
      commentaireSupprime: 'Commentaire supprimé depuis la décision',
      commentaireSur: 'Commentaire sur « {titre} »',
      commentaireSurFermee: 'Commentaire sur une sortie que vous ne pouvez plus ouvrir',
      commentaireSuspendu: 'Commentaire suspendu : son auteur ne l’a pas remis',
      club: 'Club « {titre} »',
      challenge: 'Challenge « {titre} »',
      evenement: 'Événement « {titre} »',
      publication: 'Nouvelle publiée dans « {titre} »',
      socialSupprime: 'Contenu supprimé depuis la décision',
    },
    types: {
      sortie: 'Une sortie',
      commentaire: 'Un commentaire',
      membre: 'Un profil',
      club: 'Un club',
      challenge: 'Un challenge',
      evenement: 'Un événement',
      publication: 'Une nouvelle publiée dans un club',
    },
  },
  en: {
    metaTitre: 'Moderation',
    titre: 'Moderation',
    lead: `Decisions by the ${MARQUE} team about your content, and what happened to your reports.`,
    fil: 'Moderation',
    decisions: {
      titre: 'Decisions about your content',
      intro:
        'Hidden content is no longer visible to other members, but it is not deleted. On a profile, the team can replace the username with a neutral username or remove the bio; you can choose new ones in <lien>My profile</lien>. You never see who reported your content, nor which person on the team decided. You can appeal a decision for six months: a person on the team re-examines it and answers you here. You can also turn to the courts or, in the European Union, to a certified out-of-court dispute settlement body.',
      aucune: 'No decision concerns your content.',
      du: 'Decision of {date}',
      mesureEnVigueur: 'Measure in effect on your profile',
      contenuMasque: 'Content hidden',
      mesureLevee: 'Measure lifted on {date}',
      contenuRetabli: 'Content restored on {date}',
      pseudoRemplace: 'Username “{ancien}” replaced with “{nouveau}”.',
      pseudoRemplaceSansAncien: 'Username replaced with “{nouveau}”.',
      presentationGardee: 'Bio removed from the profile; here it is, kept for the time allowed to appeal:',
      presentationRetiree: 'Bio removed from the profile.',
      regle: 'Rule applied:',
      explication: 'Explanation from the team:',
      delai: 'You can appeal this decision until {date} (Montréal time).',
      decisionLevee: 'The decision has been lifted.',
      decisionLeveeContenu: 'The decision has been lifted: the content is visible again.',
      contenuSupprime: 'The content has been deleted: there is nothing left to appeal.',
      delaiPasse: 'The time limit to appeal this decision has passed.',
      contestation: 'Your appeal of {date}:',
      profilRendu:
        'What had been removed was given back to you, unless you had replaced it in the meantime: your new choice was kept, and your previous username can be chosen again in My profile.',
      reponse: 'Answer from the team on {date}:',
    },
    signalements: {
      titre: 'Your reports',
      intro:
        'To protect the people concerned, you see what happened to your reports, without the name of the author or the explanation sent to them.',
      aucun: 'You have not sent any reports.',
      legende: 'Reports sent, most recent first',
      envoye: 'Sent on',
      contenu: 'Content',
      raison: 'Reason',
      suite: 'Outcome',
      le: '(on {date})',
    },
    formulaire: {
      resume: 'Appeal this decision',
      label: 'Why are you appealing this decision?',
      indice: `A person on the ${MARQUE} team re-examines the content and answers you on this page. You can appeal only once.`,
      enCours: 'Sending…',
      bouton: 'Send the appeal',
    },
    contenu: {
      profil: 'Your profile',
      sortieSupprimee: 'Run deleted since the decision',
      commentaireSupprime: 'Comment deleted since the decision',
      commentaireSur: 'Comment on “{titre}”',
      commentaireSurFermee: 'Comment on a run you can no longer open',
      commentaireSuspendu: 'Suspended comment: its author has not restored it',
      club: 'Club “{titre}”',
      challenge: 'Challenge “{titre}”',
      evenement: 'Event “{titre}”',
      publication: 'Post in “{titre}”',
      socialSupprime: 'Content deleted since the decision',
    },
    types: {
      sortie: 'A run',
      commentaire: 'A comment',
      membre: 'A profile',
      club: 'A club',
      challenge: 'A challenge',
      evenement: 'An event',
      publication: 'A post in a club',
    },
  },
});
