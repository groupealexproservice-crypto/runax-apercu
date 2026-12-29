import { SEUIL_PUBLIC } from '@/lib/domain/campagnes';
import { config } from '@/lib/config';
import { POLITIQUE_VERSION } from '@/lib/domain/comptes';
import { lignesConservation } from '@/lib/domain/conservation';
import { REGLES_COMMUNAUTE } from '@/lib/domain/moderation';
import { prixMensuel } from '@/lib/domain/taxes';
import { formaterDateLongue } from '@/lib/domain/validation';
import { MARQUE } from '@/lib/ecosysteme/marque';
import type { ContenuPage } from './types';

export const athleteEtCoach: ContenuPage = {
  href: '/athlete-et-coach',
  parent: { href: '/', titre: 'Accueil' },
  kicker: MARQUE,
  titre: 'Alexandre Ben Amor, athlète et coach',
  lead: 'Athlète et coach. Il a couru au niveau international sur piste, en particulier au 3 000 m steeple.',
  etiquette: { variante: 'confirm', texte: 'Palmarès à valider par le coach avant publication' },
  sections: [
    {
      titre: 'Palmarès',
      paragraphes: ['Éléments transmis par le coach, à vérifier avant toute publication finale.'],
      liste: [
        '5 fois champion de France',
        '12 fois champion de Tunisie',
        '2 participations aux championnats du monde, dont une finale',
        'Meilleure performance : 8:33.23 au 3 000 m steeple (Montbéliard, 1er juin 2016)',
        "Finaliste aux championnats d'Afrique",
      ],
    },
    {
      titre: 'Approche de coaching',
      paragraphes: [
        "Progressivité, respect du ressenti, plans adaptés à l'objectif de chacun.",
        "Les plans et les allures publiés sur ce site sont des exemples tant qu'ils ne sont pas validés par le coach. Le site l'indique sur chaque page concernée.",
      ],
    },
  ],
};

export const faq: ContenuPage = {
  href: '/faq',
  kicker: 'Aide',
  titre: 'Questions fréquentes',
  lead: 'Les réponses courtes aux questions les plus fréquentes.',
  sections: [
    {
      titre: 'Le site est-il gratuit ?',
      paragraphes: [
        `Une partie des contenus d'apprentissage est accessible sans compte. Le coaching humain, à ${prixMensuel('fr')} CA par mois avant taxes, n'est pas encore en vente : le paiement n'est pas en service.`,
      ],
    },
    {
      titre: `Puis-je utiliser ${MARQUE} sur mon téléphone ?`,
      paragraphes: [
        "Le site fonctionne dans le navigateur de votre téléphone. Aucune application n'est publiée dans l'App Store ni dans Google Play.",
      ],
    },
    {
      titre: 'Les plans sont-ils personnalisés ?',
      paragraphes: [
        'Les plans du générateur sont des exemples de structure. Ils ne tiennent pas compte de votre historique médical et doivent être validés par un entraîneur.',
      ],
    },
    {
      titre: 'Puis-je connecter ma montre ?',
      paragraphes: [
        "Pas encore. L'outil Importer une sortie lit les fichiers GPX, TCX ou FIT que vous exportez de votre montre. Les connexions directes à un compte de montre ne sont pas ouvertes.",
      ],
    },
    {
      titre: 'Que deviennent mes données ?',
      paragraphes: [
        'Vos sorties sont privées par défaut. Vous choisissez ce que vous partagez, vous pouvez exporter vos données et supprimer votre compte depuis Mon espace. La politique de confidentialité détaille le reste. Ce texte est un modèle à faire valider par un juriste avant publication.',
      ],
    },
  ],
};

export const contact: ContenuPage = {
  href: '/contact',
  kicker: 'Contact',
  titre: `Écrire à ${MARQUE}`,
  lead: "Le formulaire de contact n'est pas encore ouvert. En attendant, voici l'adresse de contact.",
  etiquette: { variante: 'neutral', texte: 'Formulaire bientôt disponible' },
  sections: [
    {
      titre: 'Adresse de contact',
      paragraphes: [
        config.contactEmail
          ? `Écrivez à ${config.contactEmail}. Réponse sous quelques jours ouvrables.`
          : "L'adresse de contact sera publiée après confirmation.",
      ],
    },
  ],
};

export const sortieMontreal: ContenuPage = {
  href: '/communaute/sortie-montreal',
  parent: { href: '/communaute', titre: 'Communauté' },
  kicker: 'Communauté · Sortie',
  titre: 'Sortie gratuite à Montréal',
  lead: 'Une sortie de course à pied en groupe, ouverte. Les détails pratiques restent à confirmer.',
  etiquette: { variante: 'confirm', texte: 'À confirmer' },
  sante: 'general',
  sections: [
    {
      titre: 'Ce qu’on sait',
      paragraphes: [
        'Une sortie de course à pied gratuite, en groupe, ouverte aux coureurs qui acceptent une allure de groupe.',
      ],
    },
    {
      titre: 'Ce qui reste à confirmer',
      paragraphes: ['Ces informations seront publiées ici dès qu’elles seront validées.'],
      liste: [
        'Le lieu de rendez-vous.',
        'Le jour et l’heure.',
        'Les distances et les allures par groupe.',
        "Les conditions d'inscription et le nombre de places.",
      ],
    },
    {
      titre: 'Avant de venir',
      paragraphes: [
        "Porter une tenue adaptée à la météo et prévoir de l'eau. Participation à vos propres risques, comme toute activité physique. En cas de doute sur votre santé, consultez un professionnel avant.",
      ],
    },
    {
      titre: 'Inscription',
      paragraphes: [
        "Aucune inscription n'est ouverte pour le moment. Cette page sera mise à jour dès que les informations seront confirmées.",
      ],
    },
  ],
};

const avisModele = 'Modèle à faire valider par un juriste avant publication.';
/** Date du texte que la personne accepte à l'inscription, et de nouveau quand il change. */
const versionEnVigueur = `Version du ${formaterDateLongue(POLITIQUE_VERSION)}.`;

export const legal: ContenuPage[] = [
  {
    href: '/legal/confidentialite',
    parent: { href: '/plan-du-site', titre: 'Plan du site' },
    kicker: 'Légal',
    titre: 'Politique de confidentialité',
    lead: `Quelles données, pourquoi, combien de temps, et quels sont vos droits. ${versionEnVigueur}`,
    etiquette: { variante: 'confirm', texte: avisModele },
    sections: [
      {
        titre: 'Responsable',
        paragraphes: [
          config.privacyOfficer.name && config.privacyOfficer.email
            ? `Responsable de la protection des renseignements personnels : ${config.privacyOfficer.name}, ${config.privacyOfficer.email}.`
            : 'Responsable de la protection des renseignements personnels : à désigner avant l’ouverture du site (variables PRIVACY_OFFICER_NAME et PRIVACY_OFFICER_EMAIL).',
        ],
      },
      {
        titre: 'Données recueillies',
        paragraphes: [
          'Pour créer un compte : un pseudo public, un courriel et un mot de passe. Le mot de passe n’est jamais conservé en clair : seule une empreinte calculée avec un algorithme de dérivation (scrypt) est gardée.',
          'Pour vérifier l’âge minimal, qui dépend du pays (de 13 à 16 ans) : votre pays ou votre région de résidence et votre date de naissance. Seuls le pays et l’âge minimal appliqué sont gardés ; la date de naissance n’est pas conservée.',
          'Votre courriel sert à vous connecter et à recevoir les messages liés à la sécurité de votre compte : lien de confirmation de l’adresse, lien pour choisir un nouveau mot de passe, avis de changement du mot de passe, lien pour confirmer une nouvelle adresse, avis envoyé à l’ancienne avec un lien pour la rétablir si ce n’était pas vous, et avis envoyé à l’adresse remplacée par un tel rétablissement. Vous choisissez leur langue (français ou anglais). À votre demande seulement, un courriel vous prévient aussi d’un changement, d’une annulation ou d’un rappel de sortie dans vos clubs, sans détail. Aucune lettre d’information ni publicité n’est envoyée.',
          'Si vous enregistrez des sorties : la date, le type, l’activité, le terrain, le titre, la distance, la durée, le dénivelé et les notes que vous saisissez. Une sortie est privée par défaut. Pour une sortie lue dans un fichier ou suivie en direct, l’heure de départ et le fuseau horaire de votre appareil sont gardés aussi, pour la compter au bon jour et repérer deux fois la même ; personne d’autre ne les voit.',
          'Si vous participez à la communauté : votre pseudo, votre présentation, le caractère public ou non de votre profil, les sorties que vous partagez, les bravos, vos commentaires et vos signalements.',
          'Si l’équipe masque un de vos contenus ou prend une mesure sur votre profil : la décision de modération (contenu ou mesure visés, règle appliquée, explication de l’équipe, dates), puis votre contestation éventuelle et la réponse de l’équipe. Pour une mesure sur le profil, la décision garde aussi le pseudo retiré, tant qu’elle est en vigueur, pour que personne ne le reprenne, et la présentation retirée, le temps de la contestation, pour pouvoir vous la rendre.',
          `Les fichiers GPX, TCX et FIT importés dans l’outil Importer une sortie sont analysés dans votre navigateur et ne sont jamais envoyés à ${MARQUE}. Avant le premier import, vous choisissez si leurs positions GPS peuvent servir au calcul (distance, allure par kilomètre, profil, tracé) ; sans votre accord, aucune position n’entre dans un calcul ni dans un affichage. Si vous enregistrez la sortie, sont gardés : la date et l’heure de départ, les chiffres de la séance (distance, durée, dénivelé, cadence, tours, temps par kilomètre) et une empreinte du fichier, qui sert seulement à repérer un doublon.`,
          `Données de santé : la fréquence cardiaque (moyenne et maximale) d’un fichier importé n’est gardée qu’avec votre accord exprès, donné dans Mon espace › Confidentialité et données. Sans cet accord, elle n’est jamais envoyée à ${MARQUE}. Vous pouvez retirer l’accord à tout moment : les valeurs gardées sont alors effacées.`,
          'Accords : chaque accord particulier (données de santé, bilans de récupération, avertissement de responsabilité du coaching) est gardé avec sa date et la version du texte lu, même après son retrait, pour en garder la preuve tant que le compte existe.',
          `Positions GPS : aucune latitude ni longitude n’est envoyée à ${MARQUE} ni enregistrée, que la sortie vienne d’un fichier ou du suivi en direct. Le suivi en direct ne demande votre position qu’après votre accord. Si vous enregistrez une sortie avec ses positions, votre navigateur en fait un dessin du tracé, sans coordonnées, sans les 200 premiers et derniers mètres et sans vos zones de confidentialité ; seul ce dessin est envoyé et gardé. Une trace de 600 m ou moins ne donne aucun dessin. La forme du dessin peut tout de même permettre à une personne qui connaît l’endroit de le reconnaître : vous pouvez le supprimer seul, sans supprimer la sortie.`,
          'Si vous êtes suivi par un coach : les messages échangés dans votre fil (auteur, texte, date). Les messages automatiques envoyés quand votre coach confirme une alerte sont marqués comme tels.',
          `Bilans de récupération : votre fatigue, votre sommeil et une note ne sont gardés qu’avec votre accord exprès « récupération », donné dans Mon espace. Une alerte de santé vient de ces bilans et de vos séances, ou de mots comme « douleur » dans le ressenti ou les notes d’une sortie. Sans cet accord, aucun bilan n’est gardé et aucune alerte de santé n’est calculée. Au retrait de l’accord, les bilans, les alertes de santé et les messages automatiques qui les citent sont effacés.`,
          'Charge d’entraînement : la charge de la semaine, des alertes (charge en hausse, effort élevé plusieurs fois, aucune séance en 7 jours) et des rappels, si vous en demandez, sont calculés automatiquement à partir des séances que vous notez. Ce sont des repères, pas un avis médical ; aucune décision n’est prise sans une personne.',
          'Récap de course : un mois ou une année de course, calculés à partir de votre journal à chaque ouverture, sans en garder de copie. Son image se dessine dans votre navigateur et ne nous est jamais envoyée ; si vous la partagez, elle va à l’application que vous choisissez. Les sorties importées de Strava ne figurent jamais sur cette image.',
          'Vos chaussures, si vous en décrivez : le nom de chaque paire, les kilomètres déjà courus et la paire portée à chaque sortie. Personne d’autre ne les voit.',
          'Un stage qui vous intéresse, si vous le signalez : l’équipe voit votre pseudo, votre adresse courriel, la langue de la page et la date.',
          'Profil de coureur : votre discipline, votre objectif, votre niveau et vos disponibilités servent à vous proposer des modules de l’Académie. Ce profil reste privé : votre coach ne le voit pas.',
          'Quiz de l’Académie : vos réponses, votre résultat et la date de chaque essai. Personne d’autre ne les voit, et vous pouvez les effacer.',
          'Clubs, challenges et événements : ce que vous créez (nom, description, dates, lieu et heure), vos adhésions, votre rôle et vos inscriptions. Il faut une adresse courriel confirmée pour en créer, et pour entrer dans un club. Dans un club : vos nouvelles, vos réponses aux sorties (oui, peut-être ou non), les invitations que vous créez, dont seule une empreinte du lien est gardée, et, si un responsable vous en retire, ce retrait et sa date. Qui est vraiment venu à une sortie n’est jamais relevé. Les classements et la régularité d’un club ne comptent que les sorties partagées, jamais les sorties importées de Strava.',
          'Notifications de vos clubs et de vos challenges : leur nature, leur date et ce dont elles parlent, sans aucun texte. Vous choisissez dans Mon espace celles que vous recevez. Un courriel ne les double que si vous le demandez, et ne donne aucun détail.',
          'Challenges collectifs, proposés par l’équipe : la date de votre inscription ou de votre départ, la version et la langue du règlement que vous avez lu, puis, pour chaque sortie de la période, si elle compte et pourquoi. Il faut une adresse courriel confirmée pour participer ; vous pouvez partir à tout moment. Les sorties importées de Strava n’y comptent jamais.',
          'Partenaires d’un challenge collectif : quand vous demandez un code offert par une marque, le site garde lequel et à quelle date. Si l’équipe ouvre à votre compte l’espace d’une marque, elle garde cet accès et sa date.',
          'Tirages au sort, pour un essai de l’équipe ou un concours : la liste des personnes qui ont validé la semaine est calculée, puis oubliée ; le site n’en garde que le nombre et une empreinte. Pour chaque personne tirée, il garde le lot et l’étape : à vérifier, vérifiée, lot accepté, lot remis, ou écartée avec la raison.',
          'Demande d’une marque, par la page Partenaires : l’entreprise, votre nom, votre adresse courriel, votre message, la langue et la version de l’accord que vous avez lu. Seule l’équipe la lit.',
          'Indicateurs de l’équipe : quelques nombres d’ensemble, calculés à chaque ouverture à partir des dates d’inscription, du journal, des semaines validées et des codes lus. Ils disent combien de comptes courent dès la première semaine, reviennent ou valident une semaine. Une proportion ne s’affiche qu’à partir de cinq comptes, aucun nombre ne dit de qui il s’agit, et rien n’en est gardé. Les activités importées de Strava n’y comptent jamais.',
          'Second facteur, si vous l’activez : le secret de votre application d’authentification, gardé sur le serveur, et vos codes de secours, gardés sous forme d’empreinte. Ils ne sont jamais montrés à l’équipe.',
        ],
      },
      {
        titre: 'Témoins et session',
        paragraphes: [
          'Un témoin de session (runax-session) garde votre connexion pendant 30 jours. Il est nécessaire au fonctionnement du compte ; il ne sert ni à la publicité ni à la mesure d’audience. Côté serveur, seule une empreinte de la session est conservée.',
          'Aucun outil de mesure d’audience ni de publicité n’est installé. Le bandeau de témoins vous permet de refuser les témoins non essentiels. Votre choix est mémorisé dans votre navigateur, avec sa date, pendant six mois ; il vous est ensuite redemandé.',
          `Pour que ${MARQUE} puisse s’installer comme une application et afficher une page quand la connexion manque, votre navigateur garde une copie de cette page hors ligne et des fichiers techniques du site (scripts, styles, polices). Ces fichiers sont les mêmes pour tout le monde et ne contiennent aucun renseignement sur vous : aucune page de votre espace ni de la communauté n’est gardée sur votre appareil. Vous pouvez les effacer en supprimant les données du site dans votre navigateur.`,
          `L’outil Importer une sortie garde aussi dans votre navigateur, à votre demande, votre choix pour les positions GPS et vos zones de confidentialité. Rien de cela n’est envoyé à ${MARQUE} ; vous pouvez l’effacer à tout moment depuis l’outil.`,
          `Le thème clair ou sombre que vous choisissez est gardé dans votre navigateur (runax-theme). Rien n’est envoyé à ${MARQUE}.`,
        ],
      },
      {
        titre: 'Qui voit quoi',
        paragraphes: [
          'Une sortie privée n’est visible que de vous. Une sortie partagée est visible des membres connectés, dans le fil de la communauté. Les personnes non connectées ne voient aucune sortie de membre.',
          `L’équipe ${MARQUE} ne consulte une sortie privée que lorsqu’elle fait l’objet d’un signalement ouvert. Une sortie ou un commentaire signalé peut être masqué par l’équipe. Sur un profil signalé, l’équipe peut remplacer le pseudo par un pseudo neutre ou retirer la présentation ; le reste du profil et les sorties ne changent pas.`,
          'Quand un contenu est masqué ou qu’une mesure est prise sur un profil, la personne visée lit dans Mon espace › Modération la règle appliquée et l’explication de l’équipe, et peut contester. La personne qui a signalé ne lui est jamais nommée ; elle voit seulement la suite donnée à son signalement, sans l’explication adressée à la personne visée.',
          'Vous pouvez bloquer un membre : il ne voit plus vos sorties, vos commentaires ni votre profil, et réciproquement.',
          `Un club choisit qui le voit : tout le monde, même sans compte, les membres du site, ou ses seuls membres. Une personne qui n’en est pas membre y lit son nom, sa présentation, le titre et le jour de ses prochaines sorties, et le nombre de ses membres à partir de ${SEUIL_PUBLIC}. Les membres du club voient en plus le lieu et l’heure des sorties, et, de chaque membre, son pseudo, son rôle, ses nouvelles, ses réponses « oui » ou « peut-être », et le nombre de semaines, sur les quatre dernières, où il a partagé une course. Son administration voit aussi qui en a été retiré. Une invitation montre le nom et la présentation du club à toute personne qui a le lien. La liste des clubs publics est proposée aux moteurs de recherche ; les pages des clubs ne le sont pas.`,
          `Le total d’un challenge collectif additionne les distances, y compris celles de vos sorties privées, sans nom ni tracé. Les sommes ne sont publiées qu’à partir de ${SEUIL_PUBLIC} participants. Aucune page ne montre qui participe, et l’équipe ne voit que des nombres, sauf le pseudo des personnes sorties à un tirage au sort.`,
          `Une marque qui soutient un challenge lit des totaux, à partir de ${SEUIL_PUBLIC} personnes : inscriptions, personnes actives, sorties, kilomètres, semaines validées et codes lus. Elle ne reçoit jamais un nom, un pseudo, une adresse, une sortie ni une donnée de santé. Sa mention sur la page du challenge est la même pour tout le monde.`,
          `Le dessin du tracé d’une sortie est visible de vous, et de votre coach pendant un suivi en cours. L’équipe ${MARQUE} ne peut l’ouvrir que pour une sortie partagée ou signalée, et chaque consultation est notée dans son journal. Il n’est jamais montré aux membres.`,
          'Un coach qui vous suit voit votre pseudo, ses programmes, les séances de votre journal (titre, date, distance, durée, allure, dénivelé, effort), vos plans enregistrés, vos tests chronométrés, votre course visée et les séances que vous cochez au laboratoire de performance, vos alertes d’entraînement (charge en hausse, effort élevé plusieurs fois, aucune séance en 7 jours), vos messages et le dessin du tracé ; la durée moyenne de votre sommeil et vos alertes de santé seulement avec l’accord « récupération ». Il ne voit ni votre courriel, ni votre fréquence cardiaque, ni vos notes, ni le détail de vos bilans, ni votre profil de coureur, ni vos sorties importées de Strava. Ce qu’il verra vous est dit avant d’accepter le suivi.',
          `L’équipe ${MARQUE} peut lire un fil entre athlète et coach ou y écrire en cas de besoin ; chaque lecture et chaque écriture est notée dans son journal, et ses messages s’affichent comme venant de l’équipe.`,
          `La fréquence cardiaque n’est visible que par vous, même sur une sortie partagée : ni les membres, ni les coachs, ni l’équipe ${MARQUE} ne la voient.`,
        ],
      },
      {
        titre: 'Export et suppression',
        paragraphes: [
          'Depuis Mon espace, vous pouvez télécharger vos données dans un fichier JSON, y compris l’historique de vos accords, la fréquence cardiaque gardée, vos bilans de récupération, vos messages, les clubs, challenges et événements que vous avez créés ou rejoints, vos nouvelles, vos invitations, vos réponses et vos notifications, votre participation aux challenges collectifs, les codes de partenaires que vous avez lus, vos accès à une marque, les tirages où votre compte est sorti, vos demandes d’intérêt pour un stage, vos essais de quiz de l’Académie, vos signalements avec la suite donnée et les décisions de modération qui visent vos contenus ou votre profil, avec le pseudo et la présentation retirés tant qu’ils sont gardés. L’export ne contient ni votre mot de passe ni l’empreinte de vos sessions, ni le nom des personnes qui ont signalé vos contenus.',
          'Vous pouvez modifier votre profil et vos sorties à tout moment. La suppression de votre compte retire vos sessions, vos sorties, leurs commentaires et bravos, vos chaussures, vos bilans, vos alertes, vos messages avec un coach, les challenges et les événements que vous avez créés, vos nouvelles, vos invitations, vos réponses aux sorties et vos notifications, les codes de partenaires que vous avez lus, vos accès à une marque, vos demandes d’intérêt pour un stage, vos essais de quiz, vos blocages, vos propres signalements, les décisions de modération qui visent vos contenus ou votre profil, l’historique de vos accords, ainsi que les liens et courriels en attente. Un club dont vous êtes responsable passe au membre du plus haut rôle, puis au plus ancien ; sans autre membre, il est supprimé. Les sorties que vous avez proposées à un club lui restent, sans lien avec vous. Dans un challenge collectif, vos kilomètres des semaines encore ouvertes quittent le total ; ceux des semaines closes restent dans une somme qui ne désigne personne. Votre place dans un tirage au sort reste, sans lien avec vous.',
        ],
      },
      {
        titre: 'Conservation',
        paragraphes: [
          'Chaque donnée n’est gardée que le temps nécessaire à son usage. Ce qui appartient à votre compte part avec lui ; le reste a une durée fixe, au terme de laquelle le serveur le supprime automatiquement. Une décision de modération reste en vigueur tant que le compte de son auteur existe, pour permettre la contestation et la réponse à une demande d’accès.',
        ],
        liste: lignesConservation(),
      },
      {
        titre: 'Après la suppression du compte',
        paragraphes: [
          'Les signalements que d’autres membres ont faits sur vos contenus sont gardés, sans ces contenus, jusqu’au terme de leur durée de conservation, pour la modération.',
          'Le journal de l’équipe garde la trace de la suppression, avec sa date et l’identifiant interne du compte, sans pseudo ni courriel, pour pouvoir prouver qu’elle a été faite.',
          'Vos données peuvent subsister dans les copies de sauvegarde chiffrées jusqu’à leur rotation. Si une copie est restaurée, la suppression de votre compte est appliquée de nouveau avant la remise en service.',
          'Aucune connexion à Strava n’est active. Si une telle connexion est ouverte, ses données ne seront ni partagées à d’autres membres ni utilisées par l’intelligence artificielle.',
        ],
      },
      {
        titre: 'Vos droits',
        paragraphes: [
          "Selon la Loi 25 du Québec, vous pouvez demander l'accès à vos renseignements, leur rectification, leur suppression, et retirer votre consentement, sous réserve des exigences légales.",
        ],
      },
      {
        titre: 'Hébergement',
        paragraphes: ['Le lieu d’hébergement sera précisé au moment de la mise en ligne.'],
      },
    ],
  },
  {
    href: '/legal/conditions',
    parent: { href: '/plan-du-site', titre: 'Plan du site' },
    kicker: 'Légal',
    titre: "Conditions d'utilisation",
    lead: `Les règles d'accès au site et à l'abonnement, en attendant leur version définitive. ${versionEnVigueur}`,
    etiquette: { variante: 'confirm', texte: avisModele },
    sections: [
      {
        titre: 'Objet',
        paragraphes: [`Ces conditions encadrent l'accès au site ${MARQUE} et à ses contenus.`],
      },
      {
        titre: 'Abonnement',
        paragraphes: [
          `Le coaching humain est proposé par abonnement, à ${prixMensuel('fr')} CA par mois, taxes en sus (TPS et TVQ au Québec). Il n'est pas encore en vente. Les conditions de résiliation seront publiées avant l'ouverture des paiements.`,
        ],
      },
      {
        titre: 'Contenus',
        paragraphes: [
          "Les contenus sont informatifs. Ils ne remplacent ni un coach, ni un professionnel de la santé. Les plans sont des exemples tant qu'ils ne sont pas validés.",
        ],
      },
      {
        titre: 'Challenges collectifs',
        paragraphes: [
          `Un challenge collectif est proposé par l'équipe ${MARQUE}. Son règlement, daté et numéroté, est publié sur sa page et s'ajoute à ces conditions ; une nouvelle version ne vaut que pour les sorties à venir. Participer est gratuit, et chaque personne reste juge de son effort.`,
          "Une marque peut soutenir un challenge : sa page la nomme, avec la mention d'un partenariat commercial. Un code est offert par la marque, aux conditions écrites à côté de lui. Un lot ne se gagne que si la page du challenge annonce un concours et ses règles ; une seule chance par personne et par tirage, quelle que soit la distance courue. Un challenge d'exemple ne fait rien gagner.",
        ],
      },
      {
        titre: 'Clubs et événements entre membres',
        paragraphes: [
          `Un club, un challenge entre membres ou un événement est créé par un membre, pas par l’équipe ${MARQUE}. La personne qui propose une sortie de club ou un événement répond de son lieu, de son déroulement, de sa sécurité et des autorisations nécessaires. Aucun droit d’entrée n’est encaissé sur le site.`,
          'L’encadrement d’un club peut retirer une nouvelle ; son administration donne les rôles et peut retirer une personne du club. La personne retirée en est prévenue ; elle ne peut pas revenir tant que ce retrait n’est pas levé. Quand la personne responsable part ou supprime son compte, le club passe au membre du plus haut rôle, puis au plus ancien ; sans autre membre, il est supprimé.',
        ],
      },
      {
        titre: 'Règles de la communauté',
        paragraphes: [
          'Les sorties partagées, les commentaires, les profils, les clubs et leurs nouvelles, les challenges et les événements respectent ces règles. Une décision de retrait cite toujours l’une d’elles.',
        ],
        liste: REGLES_COMMUNAUTE.map((r) => `${r.libelle} : ${r.description}`),
      },
      {
        titre: 'Signalement, retrait et contestation',
        paragraphes: [
          `Tout membre connecté peut signaler une sortie, un commentaire, un profil, un club, une nouvelle de club, un challenge ou un événement depuis la page concernée. Chaque signalement est examiné par une personne de l’équipe ${MARQUE} : aucun outil automatisé ne décide d’un retrait.`,
          'Si un contenu enfreint une règle, l’équipe le masque. Si un profil enfreint une règle par son pseudo ou sa présentation, l’équipe remplace le pseudo par un pseudo neutre, retire la présentation, ou les deux ; le pseudo retiré ne peut être repris par personne, y compris la personne visée, tant que la décision est en vigueur. La personne visée reçoit un courriel d’avis, sans détail, et lit dans Mon espace › Modération l’exposé des motifs : le contenu ou la mesure visés, la règle appliquée et l’explication de l’équipe. Le nom de la personne qui a signalé n’est jamais communiqué.',
          'La personne visée peut contester la décision une fois, gratuitement, depuis Mon espace, pendant six mois après la décision. Une personne de l’équipe réexamine le contenu ou le profil et répond sur la même page ; si la contestation est acceptée, le contenu est rétabli, ou le pseudo et la présentation d’origine sont rendus, sauf ceux que la personne a remplacés entre-temps. Si elle est rejetée, la présentation retirée est effacée.',
          `La personne qui a signalé suit l’état de son signalement dans Mon espace › Modération : en cours d’examen, contenu retiré ou mesure prise sur le profil, examiné sans retrait, ou décision levée après réexamen. Pour contester une décision de ne pas retirer un contenu, elle peut écrire à ${MARQUE} depuis la page de contact.`,
          'Ces voies internes ne privent personne de ses autres recours, notamment devant les tribunaux ou, dans l’Union européenne, auprès d’un organisme de règlement extrajudiciaire des litiges certifié.',
        ],
      },
      {
        titre: 'Propriété intellectuelle',
        paragraphes: [
          `Les contenus ${MARQUE} appartiennent à ${MARQUE}. Les éléments de tiers sont listés sur la page des licences.`,
        ],
      },
    ],
  },
  {
    href: '/legal/avertissement-sante',
    parent: { href: '/plan-du-site', titre: 'Plan du site' },
    kicker: 'Légal · Santé',
    titre: 'Avertissement santé',
    lead: "Les contenus de santé sont de l'information. Ils ne posent aucun diagnostic.",
    etiquette: { variante: 'confirm', texte: avisModele },
    sante: 'general',
    sections: [
      {
        titre: 'Information, non diagnostic',
        paragraphes: [
          'Les informations sur la santé, la prévention et la récupération sont générales. Elles ne remplacent ni un diagnostic, ni un traitement.',
        ],
      },
      {
        titre: 'Arrêtez et consultez',
        paragraphes: [
          "En cas de douleur, de blessure, d'essoufflement inhabituel, de malaise, de palpitations ou de tout signe inquiétant, arrêtez l'effort et consultez un professionnel de la santé.",
        ],
      },
      {
        titre: 'Consultez avant de commencer',
        paragraphes: [
          "Si vous avez une maladie cardiaque, respiratoire ou métabolique, si vous êtes enceinte, ou si vous reprenez le sport après une longue pause, demandez l'avis de votre médecin avant de suivre un plan.",
        ],
      },
    ],
  },
  {
    href: '/legal/licences',
    parent: { href: '/plan-du-site', titre: 'Plan du site' },
    kicker: 'Légal',
    titre: 'Licences et crédits',
    lead: 'Les éléments de tiers utilisés sur le site et leur licence.',
    sections: [
      {
        titre: 'Logo',
        paragraphes: [
          `Le logo ${MARQUE} est un fichier fourni. Ses tracés sont utilisés sans modification ; seule sa couleur suit le thème de la page. L'icône de l'application en reprend le symbole.`,
        ],
      },
      {
        titre: 'Polices',
        paragraphes: [
          'Barlow Condensed et Inter sont utilisées sous licence SIL Open Font License 1.1. Les avis originaux en anglais comprennent les mentions de droit d’auteur et le texte de la licence.',
          'Sources des fichiers : @fontsource/barlow-condensed (5.3.1) et @fontsource-variable/inter (5.3.2).',
        ],
        liens: [
          {
            href: '/licences/barlow-condensed-OFL-1.1.txt',
            texte: 'Barlow Condensed : avis original OFL 1.1 (anglais, fichier texte)',
            hrefLang: 'en',
          },
          {
            href: '/licences/inter-OFL-1.1.txt',
            texte: 'Inter : avis original OFL 1.1 (anglais, fichier texte)',
            hrefLang: 'en',
          },
        ],
      },
      {
        titre: 'Images et vidéos',
        paragraphes: [
          `Aucune photo ni vidéo de tiers n'est utilisée actuellement. Les emplacements de médias sont marqués « Photo à fournir » ou « Vidéo ${MARQUE} à produire ».`,
        ],
      },
    ],
  },
];
