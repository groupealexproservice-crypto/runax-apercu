import type { Messages } from './fr';

/**
 * English messages. Structure only for now: keys exist so that the build fails if one is
 * missing, but pages are not translated, not indexed and not listed in hreflang.
 */
export const en: Messages = {
  meta: {
    nomSite: 'BENEX ATHLETIC',
    signature: 'Train smarter. Run stronger. Go further.',
    descriptionDefaut:
      'BENEX ATHLETIC, a running brand born in Montréal: learn to run better and train with method, on the track, on the road and on trails.',
  },
  commun: {
    allerAuContenu: 'Skip to content',
    menu: 'Menu',
    fermer: 'Close',
    navigationPrincipale: 'Main navigation',
    accueilRunax: 'BENEX ATHLETIC, home',
    langue: 'Language',
    exemple: 'Example',
    aConfirmer: 'To be confirmed',
    videoAProduire: 'BENEX ATHLETIC video to be produced',
    photoAFournir: 'Photo to be provided',
    bientot: 'Coming soon',
    modeleJuridique: 'Template to be reviewed by a lawyer. This text is not legal advice.',
    miseAJour: 'Last updated',
  },
  nav: {
    accueil: 'Home',
    methode: 'Method',
    programmes: 'Programs',
    programmePiste: 'Track',
    programmeRoute: 'Road',
    programmeTrail: 'Trail',
    plan: 'My plan',
    planCalendrier: 'Calendar',
    progression: 'My progress',
    mesDonnees: 'My data',
    outils: 'Tools',
    outilMinuteur: 'Interval timer',
    outilAllures: 'Pace calculator',
    outilChronometre: 'Stopwatch',
    outilImport: 'GPX, TCX and FIT import',
    cours: 'Courses',
    abonnement: 'Membership',
    courseGratuite: 'Free run',
    athleteCoach: 'Athlete and coach',
    faq: 'FAQ',
    connexion: 'Sign in',
    confidentialite: 'Privacy',
    conditions: 'Terms of use',
    avertissementSante: 'Health notice',
    licences: 'Licences and credits',
    temoins: 'Cookies',
    design: 'Design system',
  },
  pied: {
    baseline: 'Born in Montréal. Track, road and trail.',
    legal: 'Legal',
    planDuSite: 'Site map',
    gererTemoins: 'Manage cookies',
    droits: 'BENEX ATHLETIC. All rights reserved.',
    apercu: 'Unpublished preview',
  },
  temoins: {
    titre: 'Your cookies, your choice',
    texte:
      'BENEX ATHLETIC only uses the cookies needed for the site to work. Other categories stay off until you accept them. You can change your mind at any time from the footer.',
    toutRefuser: 'Reject all',
    toutAccepter: 'Accept all',
    choisir: 'Choose',
    enregistrer: 'Save my choices',
    essentiels: 'Necessary',
    essentielsTexte:
      'Remember your cookie and language choices. They cannot be turned off and are never used for analytics.',
    toujoursActifs: 'Always on',
    mesure: 'Analytics',
    mesureTexte: 'Anonymised visit statistics to improve BENEX ATHLETIC. No tool is installed today.',
    preferences: 'Preferences',
    preferencesTexte: 'Remember comfort settings, such as the timer sound, on this device.',
    confirme: 'Your choices are saved.',
  },
};
