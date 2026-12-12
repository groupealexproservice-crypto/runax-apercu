import { config } from '@/lib/config';
import type { ContenuPage } from './types';

export const athleteEtCoach: ContenuPage = {
  href: '/athlete-et-coach',
  parent: { href: '/', titre: 'Accueil' },
  kicker: 'RUNAX',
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
        "Une partie des contenus d'apprentissage est accessible sans compte. L'abonnement de 35 $ CA HT par mois n'est pas encore activé : le paiement n'est pas en service.",
      ],
    },
    {
      titre: 'Puis-je utiliser RUNAX sur mon téléphone ?',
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
        'La politique de confidentialité décrit les données recueillies et leur usage. Ce texte est un modèle à faire valider par un juriste avant publication.',
      ],
    },
  ],
};

export const contact: ContenuPage = {
  href: '/contact',
  kicker: 'Contact',
  titre: 'Écrire à RUNAX',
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

export const legal: ContenuPage[] = [
  {
    href: '/legal/confidentialite',
    parent: { href: '/plan-du-site', titre: 'Plan du site' },
    kicker: 'Légal',
    titre: 'Politique de confidentialité',
    lead: 'Quelles données, pourquoi, combien de temps, et quels sont vos droits.',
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
          "Aucun compte membre n'est ouvert à ce stade. Le site ne recueille que les données que vous transmettez volontairement, et les témoins nécessaires à son fonctionnement.",
          "Les fichiers GPX, TCX et FIT importés dans l'outil Importer une sortie sont analysés dans votre navigateur. Ils ne sont pas envoyés à RUNAX.",
        ],
      },
      {
        titre: 'Témoins',
        paragraphes: [
          "Seuls les témoins nécessaires sont utilisés. Aucun outil de mesure d'audience ni de publicité n'est installé. Votre choix est mémorisé dans votre navigateur.",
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
    lead: "Les règles d'accès au site et à l'abonnement, en attendant leur version définitive.",
    etiquette: { variante: 'confirm', texte: avisModele },
    sections: [
      {
        titre: 'Objet',
        paragraphes: ["Ces conditions encadrent l'accès au site RUNAX et à ses contenus."],
      },
      {
        titre: 'Abonnement',
        paragraphes: [
          "L'abonnement mensuel est proposé à 35 $ CA HT par mois, taxes en sus (TPS et TVQ au Québec). Il n'est pas encore activé. Les conditions de résiliation seront publiées avant l'ouverture des paiements.",
        ],
      },
      {
        titre: 'Contenus',
        paragraphes: [
          "Les contenus sont informatifs. Ils ne remplacent ni un coach, ni un professionnel de la santé. Les plans sont des exemples tant qu'ils ne sont pas validés.",
        ],
      },
      {
        titre: 'Propriété intellectuelle',
        paragraphes: [
          'Les contenus RUNAX appartiennent à RUNAX. Les éléments de tiers sont listés sur la page des licences.',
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
        paragraphes: ['Le logo RUNAX est un fichier fourni, utilisé sans modification.'],
      },
      {
        titre: 'Polices',
        paragraphes: ['Barlow Condensed et Inter, distribuées sous licence SIL Open Font License 1.1.'],
      },
      {
        titre: 'Images et vidéos',
        paragraphes: [
          "Aucune photo ni vidéo de tiers n'est utilisée actuellement. Les emplacements de médias sont marqués « Photo à fournir » ou « Vidéo RUNAX à produire ».",
        ],
      },
    ],
  },
];
