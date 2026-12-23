import type { ContenuPage } from './types';

/** Section santé : information générale et auto-déclaration. Rien ici n'est un diagnostic. */
export const santeIndex: ContenuPage = {
  href: '/sante',
  kicker: 'Santé du coureur',
  titre: 'Santé du coureur',
  lead: 'Prévenir, récupérer, se renforcer. Des repères généraux, sans diagnostic.',
  etiquette: { variante: 'neutral', texte: 'Information générale' },
  sante: 'general',
  sections: [
    {
      titre: 'Information, pas diagnostic',
      paragraphes: [
        "Le contenu de cette section est de l'information générale. Il ne remplace ni un diagnostic, ni un traitement, ni l'avis d'un professionnel de la santé.",
        'En cas de douleur, de blessure ou de doute, consultez un médecin, un physiothérapeute ou un kinésithérapeute.',
      ],
    },
  ],
  cartes: [
    {
      href: '/sante/nutrition',
      titre: 'Nutrition sportive',
      texte: 'Repères sobres avant, pendant et après la course. Ce n’est pas un avis médical.',
    },
    {
      href: '/sante/prevenir-les-blessures',
      titre: 'Prévenir les blessures',
      texte: 'Ce que la recherche sait, ce qu’elle ignore, et des repères simples.',
    },
    {
      href: '/sante/recuperation-et-auto-massage',
      titre: 'Récupération et auto-massage',
      texte: 'Ce qui a les meilleures bases, et les limites des outils de détente.',
      etiquette: { variante: 'confirm', texte: 'À valider par un kinésithérapeute' },
    },
    {
      href: '/sante/mobilite',
      titre: 'Mobilité',
      texte: 'Des mouvements actifs, réguliers et confortables pour les hanches, les chevilles et le dos.',
    },
    {
      href: '/sante/renforcement',
      titre: 'Renforcement du coureur',
      texte: 'Gainage, fentes et mollets : une progression simple, deux fois par semaine.',
      etiquette: { variante: 'confirm', texte: 'À valider par un kinésithérapeute' },
    },
  ],
};

export const sante: ContenuPage[] = [
  {
    href: '/sante/nutrition',
    parent: { href: '/sante', titre: 'Santé du coureur' },
    kicker: 'Santé · Nutrition',
    titre: 'Nutrition sportive',
    lead: 'Des repères sobres pour manger et boire autour de la course. Ce n’est pas un plan personnalisé.',
    sante: 'general',
    sections: [
      {
        titre: 'Avant',
        paragraphes: [
          'Un repas habituel, digeste, pris assez tôt pour ne pas courir l’estomac lourd. L’eau suffit pour une sortie courte.',
        ],
      },
      {
        titre: 'Pendant',
        paragraphes: [
          'Au-delà d’environ une heure, beaucoup de coureurs boivent et prennent un apport simple. Les besoins varient d’une personne à l’autre : aucun produit n’est recommandé ici.',
        ],
      },
      {
        titre: 'Après',
        paragraphes: ['Boire, puis un repas normal avec des glucides et des protéines.'],
      },
      {
        titre: 'Quand demander un avis',
        paragraphes: [
          'Un trouble digestif qui dure, une maladie, un traitement, une grossesse ou une allergie : demandez l’avis d’un professionnel de la santé avant de changer vos habitudes.',
        ],
      },
      {
        titre: 'Ce qui n’est pas encore ouvert',
        paragraphes: ['Un calculateur de besoins et un suivi alimentaire sont prévus plus tard.'],
      },
    ],
  },
  {
    href: '/reseau-professionnels',
    parent: { href: '/sante', titre: 'Santé du coureur' },
    kicker: 'Santé · Réseau',
    titre: 'Réseau de professionnels',
    lead: 'Aucun professionnel n’est référencé aujourd’hui. La liste restera vide tant qu’une personne réelle n’aura pas accepté d’y figurer.',
    etiquette: { variante: 'neutral', texte: 'Pas encore ouvert' },
    sections: [
      {
        titre: 'Ce qui est prévu',
        paragraphes: [
          'Un annuaire pourra présenter des coachs, des professionnels de la santé et des services liés à la course, chacun avec son accord.',
        ],
      },
      {
        titre: 'En attendant',
        paragraphes: [
          'En cas de douleur, de blessure ou de doute, consultez un médecin, un physiothérapeute ou un kinésithérapeute près de chez vous.',
        ],
      },
    ],
  },
  {
    href: '/sante/prevenir-les-blessures',
    parent: { href: '/sante', titre: 'Santé du coureur' },
    kicker: 'Santé · Prévention',
    titre: 'Prévenir les blessures',
    lead: 'Les blessures de course sont fréquentes. Ce qui est établi, ce qui reste incertain, et quelques repères prudents.',
    sante: 'general',
    sections: [
      {
        titre: 'Ce qu’on sait, ce qu’on ignore',
        paragraphes: [
          'La plupart des blessures de course sont liées à une charge qui a augmenté trop vite, ou à une récupération insuffisante.',
          "Les preuves sur la prévention ne sont pas toutes concluantes. Un programme d'exercices seul n'a pas montré de réduction nette des blessures dans des essais contrôlés. La gestion de la charge bénéficie surtout d'indices issus d'études d'observation.",
        ],
      },
      {
        titre: 'Ce qui semble raisonnable',
        paragraphes: ['Ces pistes sont prudentes et ne garantissent rien.'],
        liste: [
          'Progresser en charge, en suivant la fiche « Progresser sans se blesser ».',
          'Renforcer le corps entier deux fois par semaine.',
          'Dormir suffisamment et régulièrement.',
          "Surveiller l'usure des chaussures. Les repères sont l'usure et le ressenti, pas un kilométrage fixe.",
        ],
      },
      {
        titre: 'Les signes à ne pas ignorer',
        paragraphes: [
          "Une douleur qui s'installe, qui réveille la nuit, qui oblige à boiter ou à modifier sa course, ou qui persiste plus de quelques jours malgré le repos : consultez un professionnel de la santé.",
        ],
      },
    ],
  },
  {
    href: '/sante/recuperation-et-auto-massage',
    parent: { href: '/sante', titre: 'Santé du coureur' },
    kicker: 'Santé · Récupération',
    titre: 'Récupération et auto-massage',
    lead: "Le massage et les outils d'auto-massage procurent souvent une sensation de détente. Leur effet réel reste discuté.",
    etiquette: { variante: 'confirm', texte: 'À valider par un kinésithérapeute' },
    sante: 'physio',
    sections: [
      {
        titre: 'Ce que disent les études',
        paragraphes: [
          'Les études sur le massage et le rouleau en mousse montrent surtout une sensation de détente. Leur effet sur la récupération ou la performance est mitigé et souvent faible ou de courte durée.',
        ],
      },
      {
        titre: 'Ce qui a les meilleures bases',
        paragraphes: ['Ces éléments ont un fondement plus solide que les outils de détente.'],
        liste: [
          'Un sommeil suffisant et régulier.',
          'Une alimentation qui couvre les besoins de l’entraînement.',
          'Une progression mesurée et des jours sans course.',
        ],
      },
      {
        titre: 'Auto-massage : conseils pratiques',
        paragraphes: [],
        liste: [
          'Pression modérée, sans douleur vive.',
          'Pas directement sur une zone enflée, rouge ou chaude, ni sur une articulation.',
          "Arrêter si la douleur persiste ou s'aggrave.",
        ],
      },
    ],
  },
  {
    href: '/sante/mobilite',
    parent: { href: '/sante', titre: 'Santé du coureur' },
    kicker: 'Santé · Mobilité',
    titre: 'Mobilité',
    lead: "La mobilité est la capacité d'une articulation à bouger avec contrôle. Elle se travaille par des mouvements actifs, réguliers et confortables.",
    sante: 'general',
    sections: [
      {
        titre: 'Principes',
        paragraphes: [
          'Travaillez dans une amplitude confortable, sans rebond. Quelques minutes, trois à quatre fois par semaine, suffisent pour commencer.',
        ],
      },
      {
        titre: 'Exemples de mouvements',
        paragraphes: ['Exemples généraux, à adapter selon vos sensations.'],
        liste: [
          'Rotations de hanches, 10 par côté.',
          'Fentes avec rotation du tronc, 6 par côté.',
          'Flexion de cheville contre un mur, genou vers l’avant, 10 par côté.',
        ],
      },
    ],
  },
  {
    href: '/sante/renforcement',
    parent: { href: '/sante', titre: 'Santé du coureur' },
    kicker: 'Santé · Renforcement',
    titre: 'Renforcement du coureur',
    lead: "Le renforcement est une composante reconnue de l'entraînement. Certaines études suggèrent moins de blessures chez les coureurs qui renforcent ; les résultats varient.",
    etiquette: { variante: 'confirm', texte: 'À valider par un kinésithérapeute' },
    sante: 'physio',
    sections: [
      {
        titre: 'Une base simple',
        paragraphes: [
          'Deux séances de 20 à 30 minutes par semaine, en dehors des séances intenses, suffisent pour commencer. Augmentez la charge par petites étapes.',
        ],
        liste: [
          'Gainage : planche et gainage latéral, 3 séries de 30 à 45 secondes.',
          'Fentes et squats, avec une charge progressive.',
          'Mollets : montées sur la pointe des pieds, lentes, 3 séries de 10 à 15.',
        ],
      },
      {
        titre: 'Quand consulter',
        paragraphes: [
          "Une douleur qui persiste ou qui augmente à l'effort justifie un avis avant de poursuivre le programme.",
        ],
      },
    ],
  },
];
