/** Messages de l'interface en français (langue de référence). */
export const fr = {
  meta: {
    nomSite: 'BENEX ATHLETIC',
    signature: 'Train smarter. Run stronger. Go further.',
    descriptionDefaut:
      "BENEX ATHLETIC, course à pied née à Montréal : apprendre à mieux courir et s'entraîner avec méthode, sur piste, sur route et en trail.",
  },
  commun: {
    allerAuContenu: 'Aller au contenu',
    menu: 'Menu',
    fermer: 'Fermer',
    navigationPrincipale: 'Navigation principale',
    accueilRunax: 'BENEX ATHLETIC, accueil',
    langue: 'Langue',
    exemple: 'Exemple',
    aConfirmer: 'À confirmer',
    videoAProduire: 'Vidéo BENEX ATHLETIC à produire',
    photoAFournir: 'Photo à fournir',
    bientot: 'Bientôt disponible',
    modeleJuridique:
      'Modèle à faire valider par un juriste. Ce texte ne constitue pas un avis juridique.',
    miseAJour: 'Dernière mise à jour',
  },
  nav: {
    accueil: 'Accueil',
    methode: 'Méthode',
    programmes: 'Programmes',
    programmePiste: 'Piste',
    programmeRoute: 'Route',
    programmeTrail: 'Trail',
    plan: 'Mon plan',
    planCalendrier: 'Calendrier',
    progression: 'Ma progression',
    mesDonnees: 'Mes données',
    outils: 'Outils',
    outilMinuteur: "Minuteur d'intervalles",
    outilAllures: "Calculateur d'allures",
    outilChronometre: 'Chronomètre',
    outilImport: 'Import GPX, TCX et FIT',
    cours: 'Cours',
    abonnement: 'Abonnement',
    courseGratuite: 'Course gratuite',
    athleteCoach: 'Athlète et coach',
    faq: 'FAQ',
    connexion: 'Connexion',
    confidentialite: 'Confidentialité',
    conditions: "Conditions d'utilisation",
    avertissementSante: 'Avertissement santé',
    licences: 'Licences et crédits',
    temoins: 'Témoins',
    design: 'Système de design',
  },
  pied: {
    baseline: 'Née à Montréal. Piste, route et trail.',
    legal: 'Informations légales',
    planDuSite: 'Plan du site',
    gererTemoins: 'Gérer les témoins',
    droits: 'BENEX ATHLETIC. Tous droits réservés.',
    apercu: 'Aperçu non publié',
  },
  temoins: {
    titre: 'Vos témoins, vos choix',
    texte:
      "BENEX ATHLETIC utilise seulement les témoins nécessaires au fonctionnement du site. Les autres catégories restent coupées tant que vous ne les acceptez pas. Vous pouvez changer d'avis à tout moment depuis le pied de page.",
    toutRefuser: 'Tout refuser',
    toutAccepter: 'Tout accepter',
    choisir: 'Choisir',
    enregistrer: 'Enregistrer mes choix',
    essentiels: 'Nécessaires',
    essentielsTexte:
      "Mémorisent vos choix de témoins et de langue. Ils ne peuvent pas être désactivés et ne servent à aucune mesure d'audience.",
    toujoursActifs: 'Toujours actifs',
    mesure: "Mesure d'audience",
    mesureTexte:
      "Statistiques de visite anonymisées pour améliorer BENEX ATHLETIC. Aucun outil n'est installé à ce jour.",
    preferences: 'Préférences',
    preferencesTexte:
      'Retiennent vos réglages de confort, comme le son du minuteur, sur cet appareil.',
    confirme: 'Vos choix sont enregistrés.',
  },
} as const;

/** Forme des messages : chaque langue doit fournir exactement les mêmes clés. */
type Forme<T> = { readonly [K in keyof T]: T[K] extends string ? string : Forme<T[K]> };
export type Messages = Forme<typeof fr>;
