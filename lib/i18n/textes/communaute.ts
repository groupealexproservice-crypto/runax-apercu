/**
 * Textes de la rubrique Communauté, par langue : la page du fil (/communaute : en-tête, invitation, fil, pagination,
 * règles et sortie de groupe à Montréal), la page d'une sortie partagée (/communaute/sorties/[id]) et le profil d'un
 * membre (/communaute/membres/[pseudo]), avec leurs formulaires. Même type dans les deux langues : un texte oublié ne
 * compile pas, et tests/unit/langues.test.ts vérifie qu'aucun n'est vide, que les marques « {nom} » et les balises
 * « <lien> » sont les mêmes et que les listes ont la même longueur. Ce que les membres écrivent (titre, notes,
 * commentaire, pseudo, présentation) reste tel quel ; les réponses des actions sont dans messages/*.json
 * (« community »), les raisons d'un signalement dans lib/domain/communaute.ts. Vocabulaire anglais des pages déjà
 * traduites : « runs » et « log » dans l'interface, « kudos » comme dans la politique de confidentialité, « bio » et
 * « report » comme dans Mon espace. Traduction à relire (docs/a-confirmer.md, point 7).
 */
import { MARQUE } from '@/lib/ecosysteme/marque';
import { textesParLangue } from '@/lib/i18n/typographie';

const fr = {
  metaTitre: 'Communauté',
  description: `La communauté ${MARQUE} : des sorties que les membres choisissent de partager, des bravos et des commentaires. Rien n’est partagé sans accord.`,
  kicker: 'Communauté',
  titre: `La communauté ${MARQUE}`,
  lead: 'Les sorties que les membres choisissent de partager, avec des bravos et des commentaires.',
  membre: {
    ajouter: 'Ajouter une sortie',
    journal: 'Mon journal',
    clubs: 'Clubs',
    collectifs: 'Challenges collectifs',
    challenges: 'Challenges entre membres',
    evenements: 'Événements',
  },
  collectifs: {
    titre: 'Challenges collectifs',
    texte: 'Un total commun à atteindre ensemble : une sortie par semaine suffit pour participer, sans classement.',
    lien: 'Voir les challenges collectifs',
  },
  invitation: {
    texte:
      'Le fil est réservé aux membres connectés. Créez un compte pour partager vos sorties, ou connectez-vous pour voir celles des autres membres.',
    creer: 'Créer un compte',
    connecter: 'Se connecter',
  },
  filVide:
    'Aucune sortie partagée pour l’instant. Les sorties apparaissent ici lorsqu’un membre choisit de les partager.',
  carte: {
    /** Précède le pseudo de l'auteur, lien vers son profil : « par lea ». */
    par: 'par',
    bravos: { un: '{n} bravo', plusieurs: '{n} bravos' },
    commentaires: { un: '{n} commentaire', plusieurs: '{n} commentaires' },
  },
  pagination: {
    nom: 'Pages du fil',
    precedente: 'Page précédente',
    suivante: 'Page suivante',
    position: 'Page {page} sur {pages}',
  },
  regles: {
    titre: 'Règles de la communauté',
    liste: [
      'Partage privé par défaut : une sortie n’apparaît dans le fil que si vous la partagez, et vous pouvez la retirer à tout moment.',
      'Aucune position GPS n’est partagée. Seuls le titre, les chiffres et les notes de la sortie sont visibles.',
      `Vous pouvez bloquer un membre et signaler un contenu. L’équipe ${MARQUE} examine chaque signalement.`,
      'Les données importées depuis Strava ne sont jamais affichées à d’autres membres.',
    ],
  },
  montreal: {
    titre: 'Sortie de groupe à Montréal',
    texte: 'Une sortie de groupe ouverte et gratuite. Le lieu, le jour et l’heure sont encore à confirmer.',
    lien: 'Voir les détails à confirmer',
  },
  /** Page d'une sortie partagée. */
  sortie: {
    metaTitre: 'Sortie de la communauté',
    /** Marques « {pseudo} » et « {date} ». */
    lead: 'Par {pseudo} · {date}',
    masquee: `Cette sortie a été masquée par l’équipe ${MARQUE}. Elle n’est plus visible des autres membres.`,
    contester: 'Lire la décision et la contester',
    distance: 'Distance',
    duree: 'Durée',
    allure: 'Allure moyenne',
    denivele: 'Dénivelé positif',
    notes: 'Notes',
    reactions: 'Réactions',
    bravosRecus: { un: '{n} bravo reçu', plusieurs: '{n} bravos reçus' },
    direBravo: 'Dire bravo',
    /** Sans session ; balise « <lien> » : la connexion. */
    connexion: '<lien>Connectez-vous</lien> pour dire bravo ou commenter.',
    /** Marque « {n} » : nombre de commentaires. */
    commentaires: 'Commentaires ({n})',
    aucunCommentaire: 'Aucun commentaire pour l’instant.',
    masque: `Masqué par ${MARQUE}`,
    lireDecision: 'Lire la décision',
    suspendu: 'Suspendu',
    /** À son auteur seulement ; mène à Mon espace › Confidentialité. */
    remettreOuEffacer: 'Le remettre ou l’effacer',
    supprimer: 'Supprimer ce commentaire',
  },
  /** Profil d'un membre. */
  profil: {
    metaTitre: 'Profil de membre',
    kicker: 'Profil',
    sansPresentation: 'Pas encore de présentation.',
    /** Marque « {date} » : jour de Montréal. */
    membreDepuis: 'Membre depuis le {date}.',
    pagePublique: 'C’est votre page publique.',
    modifier: 'Modifier mon profil',
    sorties: 'Sorties partagées',
    aucuneSortie: 'Aucune sortie partagée pour l’instant.',
  },
  /** Bloquer un membre, depuis sa page ou celle d'une de ses sorties. */
  blocage: {
    titre: 'Signaler ou bloquer',
    /** Marque « {pseudo} ». */
    bouton: 'Bloquer {pseudo}',
    effet: 'Un membre bloqué ne voit plus vos sorties, vos commentaires ni votre profil, et réciproquement.',
    /** Avis montré sur le fil après un blocage ; balise « <lien> » : la liste des membres bloqués. */
    fait: 'Membre bloqué : vous ne voyez plus ses sorties, ses commentaires ni son profil, et réciproquement. Vous pouvez le débloquer dans <lien>Mon profil</lien>.',
  },
  /** Formulaire d'un commentaire. */
  commentaire: {
    label: 'Votre commentaire',
    /** Marque « {max} ». */
    indice: '{max} caractères au maximum. Restez respectueux : les commentaires blessants sont retirés.',
    enCours: 'Publication…',
    bouton: 'Publier le commentaire',
  },
  /** Formulaire d'un signalement ; un titre par type de contenu (lib/serveur/modele.ts, TypeCible). */
  signalement: {
    titres: {
      sortie: 'Signaler cette sortie',
      commentaire: 'Signaler ce commentaire',
      membre: 'Signaler ce profil',
      club: 'Signaler ce club',
      challenge: 'Signaler ce challenge',
      evenement: 'Signaler cet événement',
      publication: 'Signaler cette nouvelle',
    },
    raison: 'Raison du signalement',
    choisir: 'Choisissez une raison',
    precision: 'Précisions (obligatoires si « Autre raison »)',
    enCours: 'Envoi…',
    bouton: 'Envoyer le signalement',
  },
};

export type TextesCommunaute = typeof fr;

const en: TextesCommunaute = {
  metaTitre: 'Community',
  description: `The ${MARQUE} community: runs that members choose to share, with kudos and comments. Nothing is shared without consent.`,
  kicker: 'Community',
  titre: `The ${MARQUE} community`,
  lead: 'The runs that members choose to share, with kudos and comments.',
  membre: {
    ajouter: 'Add a run',
    journal: 'My log',
    clubs: 'Clubs',
    collectifs: 'Group challenges',
    challenges: 'Member challenges',
    evenements: 'Events',
  },
  collectifs: {
    titre: 'Group challenges',
    texte: 'A shared total to reach together: one run a week is enough to take part, with no ranking.',
    lien: 'See the group challenges',
  },
  invitation: {
    texte:
      'The feed is for signed-in members. Create an account to share your runs, or sign in to see the runs of other members.',
    creer: 'Create an account',
    connecter: 'Sign in',
  },
  filVide: 'No shared runs yet. Runs appear here when a member chooses to share them.',
  carte: {
    par: 'by',
    bravos: { un: '{n} kudos', plusieurs: '{n} kudos' },
    commentaires: { un: '{n} comment', plusieurs: '{n} comments' },
  },
  pagination: {
    nom: 'Feed pages',
    precedente: 'Previous page',
    suivante: 'Next page',
    position: 'Page {page} of {pages}',
  },
  regles: {
    titre: 'Community rules',
    liste: [
      'Private sharing by default: a run appears in the feed only if you share it, and you can remove it at any time.',
      'No GPS position is shared. Only the title, the figures and the notes of the run are visible.',
      `You can block a member and report content. The ${MARQUE} team reviews every report.`,
      'Data imported from Strava is never shown to other members.',
    ],
  },
  montreal: {
    titre: 'Group run in Montréal',
    texte: 'An open and free group run. The place, the day and the time are still to be confirmed.',
    lien: 'See the details to be confirmed',
  },
  sortie: {
    metaTitre: 'Community run',
    lead: 'By {pseudo} · {date}',
    masquee: `This run was hidden by the ${MARQUE} team. It is no longer visible to other members.`,
    contester: 'Read the decision and appeal it',
    distance: 'Distance',
    duree: 'Duration',
    allure: 'Average pace',
    denivele: 'Elevation gain',
    notes: 'Notes',
    reactions: 'Reactions',
    bravosRecus: { un: '{n} kudos received', plusieurs: '{n} kudos received' },
    direBravo: 'Give kudos',
    connexion: '<lien>Sign in</lien> to give kudos or comment.',
    commentaires: 'Comments ({n})',
    aucunCommentaire: 'No comments yet.',
    masque: `Hidden by ${MARQUE}`,
    lireDecision: 'Read the decision',
    suspendu: 'Suspended',
    remettreOuEffacer: 'Restore or erase it',
    supprimer: 'Delete this comment',
  },
  profil: {
    metaTitre: 'Member profile',
    kicker: 'Profile',
    sansPresentation: 'No bio yet.',
    membreDepuis: 'Member since {date}.',
    pagePublique: 'This is your public page.',
    modifier: 'Edit my profile',
    sorties: 'Shared runs',
    aucuneSortie: 'No shared runs yet.',
  },
  blocage: {
    titre: 'Report or block',
    bouton: 'Block {pseudo}',
    effet: 'A blocked member no longer sees your runs, comments or profile, and you no longer see theirs.',
    fait: 'Member blocked: you no longer see their runs, comments or profile, and they no longer see yours. You can unblock them in <lien>My profile</lien>.',
  },
  commentaire: {
    label: 'Your comment',
    indice: '{max} characters maximum. Be respectful: hurtful comments are removed.',
    enCours: 'Posting…',
    bouton: 'Post the comment',
  },
  signalement: {
    titres: {
      sortie: 'Report this run',
      commentaire: 'Report this comment',
      membre: 'Report this profile',
      club: 'Report this club',
      challenge: 'Report this challenge',
      evenement: 'Report this event',
      publication: 'Report this post',
    },
    raison: 'Reason for the report',
    choisir: 'Choose a reason',
    precision: 'Details (required if “Other reason”)',
    enCours: 'Sending…',
    bouton: 'Send the report',
  },
};

export const textesCommunaute = textesParLangue<TextesCommunaute>({ fr, en });
