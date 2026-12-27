/**
 * Textes de la page « Espaces » et des pages de chaque espace (components/ecosysteme/pages.tsx), par langue. La version
 * anglaise a le même type que la version française : un texte oublié ne compile pas. Le titre et le résumé de chaque
 * espace sont dans lib/ecosysteme/espaces.ts ; le prix vient de lib/domain/taxes.ts. Traduction à relire avant de
 * publier l'anglais (docs/a-confirmer.md).
 */
import type { Charge } from '@/lib/domain/performance';
import { prixMensuel } from '@/lib/domain/taxes';
import type { EtatEspace } from '@/lib/ecosysteme/espaces';
import type { Formes } from '@/lib/i18n/remplir';
import { textesParLangue } from '@/lib/i18n/typographie';

interface TextesEspaces {
  introduction: string;
  /** Affiché tant que le paiement est coupé (lib/domain/paiement.ts). */
  paiementCoupe: string;
  voirCoaching: string;
  /** État écrit pour chaque espace. « En aperçu » disparaît quand le site s'ouvre à l'indexation (lib/config.ts). */
  etats: Record<EtatEspace, string>;
  ouvrir: string;
  stages: { titre: string; aucun: string; places: Formes; complet: string };
  journal: { titre: string; connexion: string };
  totaux: {
    titre: string;
    sorties: string;
    distance: string;
    semaine: string;
    memeJour: string;
    precedente: string;
    /** Phrase tirée de la comparaison au même jour (lib/domain/performance.ts). */
    lecture: Record<Charge, string>;
    note: string;
  };
  resumeCharge: { titre: string; duree: string; charge: string; vide: string; couverture: string; note: string };
  aide: { titre: string; texte: string };
  parcours: {
    titre: string;
    journal: string;
    performance: string;
    plans: string;
    coach: string;
    partenaire: string;
    reseau: string;
  };
  application: { titre: string; texte: string };
  pro: {
    lead: string;
    coachTitre: string;
    coachTexte: string;
    ouvrirCoach: string;
    pasCoach: string;
    voirCoachingAthlete: string;
    connexion: string;
    partenaireTitre: string;
    partenaireTexte: string;
    ouvrirPartenaire: string;
    voirPartenaire: string;
    pagePartenaires: string;
    reseauTitre: string;
    reseauTexte: string;
    ouvrirReseau: string;
    limites: string;
  };
}

const fr: TextesEspaces = {
  introduction: `Un seul compte pour tous les espaces. Le coaching humain coûte ${prixMensuel('fr')} CA par mois, avant taxes.`,
  paiementCoupe: "Le paiement n'est pas encore en service.",
  voirCoaching: 'Voir le coaching',
  etats: { apercu: 'En aperçu', moteur: 'Pas encore ouvert' },
  ouvrir: 'Ouvrir cet espace',
  stages: {
    titre: 'Stages ouverts',
    aucun: 'Aucun stage n’est publié. Aucun montant n’est encaissé tant qu’un prix n’est pas approuvé.',
    places: { un: '{n} place restante', plusieurs: '{n} places restantes' },
    complet: 'Complet',
  },
  journal: { titre: 'Votre journal', connexion: '<lien>Connectez-vous</lien> pour voir vos totaux.' },
  totaux: {
    titre: 'D’après votre journal',
    sorties: 'Activités au journal',
    distance: 'Kilomètres courus',
    semaine: 'Cette semaine, depuis lundi',
    memeJour: 'Semaine précédente, au même jour',
    precedente: 'Semaine précédente, en entier',
    lecture: {
      vide: 'Aucune activité au journal pour le moment.',
      reprise: 'La course à pied reprend cette semaine, après une semaine sans kilomètres courus enregistrés.',
      hausse: 'Au même jour, la semaine en cours est au-dessus de la précédente.',
      stable: 'Au même jour, la semaine en cours est proche de la précédente.',
      baisse: 'Au même jour, la semaine en cours est en dessous de la précédente.',
    },
    note: 'Ce sont des sommes, du lundi au dimanche ; les kilomètres sont ceux de la course à pied. Ce n’est pas une lecture médicale, et cela ne fixe aucune allure.',
  },
  resumeCharge: {
    titre: 'Cette semaine, depuis lundi',
    duree: 'Durée enregistrée (toutes activités admissibles) : {duree}.',
    charge: 'Charge RPE estimée (points) : {charge}.',
    vide: 'aucune activité admissible au calcul',
    couverture: 'Activités avec charge calculable : {connues}/{total}.',
    note: 'Ce bilan exclut les activités Strava avant dédoublonnage. Effort ressenti multiplié par les minutes, arrondi par activité. Une charge partielle ne représente que les activités dont la charge est calculable.',
  },
  aide: {
    titre: 'Ce que l’aide fait',
    texte:
      'Elle additionne les séances dont vous avez noté l’effort. Avec moins de deux efforts notés, elle dit que les données ne suffisent pas. Un coach décide de chaque alerte, et aucun plan n’est réécrit. Les calculs suivent des règles écrites. Le coach déterministe de Mon espace lit le journal autorisé ; aucun modèle externe n’est appelé.',
  },
  parcours: {
    titre: 'Parcours déjà ouverts dans la plateforme',
    journal: 'Journal d’entraînement',
    performance: 'Charge et laboratoire',
    plans: 'Plans enregistrés',
    coach: 'Espace coach',
    partenaire: 'Espace partenaire',
    reseau: 'Réseau de professionnels',
  },
  application: {
    titre: 'Application',
    texte:
      'La plateforme s’installe depuis le navigateur. Aucune application n’est publiée dans l’App Store ni dans Google Play.',
  },
  pro: {
    lead: 'Un coach suit seulement les athlètes qui ont accepté. Un partenaire lit des totaux, jamais un nom. Aucune facturation coach n’est ouverte.',
    coachTitre: 'Espace coach',
    coachTexte:
      'Liste des athlètes, programmes, messages, séances partagées et avis du laboratoire. Le rôle coach est accordé par l’équipe.',
    ouvrirCoach: 'Ouvrir l’espace coach',
    pasCoach: 'Ce compte n’a pas le rôle coach.',
    voirCoachingAthlete: 'Voir mon coaching',
    connexion: 'Se connecter',
    partenaireTitre: 'Espace partenaire',
    partenaireTexte:
      'L’équipe ouvre cet accès après un accord signé. Aucun partenaire réel n’est ouvert dans cet aperçu.',
    ouvrirPartenaire: 'Ouvrir l’espace partenaire',
    voirPartenaire: 'Voir l’espace partenaire',
    pagePartenaires: 'Voir comment devenir partenaire',
    reseauTitre: 'Réseau de professionnels',
    reseauTexte: 'L’annuaire est vide : aucun professionnel n’y est inscrit.',
    ouvrirReseau: 'Ouvrir le réseau',
    limites: 'Le paiement du coaching humain reste fermé. Aucun montant n’est encaissé.',
  },
};

const en: TextesEspaces = {
  introduction: `One account for every space. Human coaching costs ${prixMensuel('en')} per month, before tax.`,
  paiementCoupe: 'Payment is not in service yet.',
  voirCoaching: 'See the coaching page',
  etats: { apercu: 'Preview', moteur: 'Not open yet' },
  ouvrir: 'Open this space',
  stages: {
    titre: 'Open camps',
    aucun: 'No camp is published. No amount is charged until a price is approved.',
    places: { un: '{n} place left', plusieurs: '{n} places left' },
    complet: 'Full',
  },
  journal: { titre: 'Your log', connexion: '<lien>Sign in</lien> to see your totals.' },
  totaux: {
    titre: 'From your log',
    sorties: 'Activities in the log',
    distance: 'Kilometres run',
    semaine: 'This week, since Monday',
    memeJour: 'Previous week, by the same day',
    precedente: 'Previous week, in full',
    lecture: {
      vide: 'No activities in the log yet.',
      reprise: 'Running resumes this week, after a week with no logged running kilometres.',
      hausse: 'By the same day, the current week is above the previous one.',
      stable: 'By the same day, the current week is close to the previous one.',
      baisse: 'By the same day, the current week is below the previous one.',
    },
    note: 'These are sums, from Monday to Sunday; kilometres come from running only. They are not a medical reading and they do not set a pace.',
  },
  resumeCharge: {
    titre: 'This week, since Monday',
    duree: 'Recorded duration (all eligible activities): {duree}.',
    charge: 'Estimated RPE load (points): {charge}.',
    vide: 'no activity eligible for calculation',
    couverture: 'Activities with calculable load: {connues}/{total}.',
    note: 'This summary excludes Strava activities before deduplication. Perceived effort multiplied by minutes, rounded per activity. A partial load represents only activities with calculable load.',
  },
  aide: {
    titre: 'What the aid does',
    texte:
      'It adds up the sessions whose effort you noted. With fewer than two noted efforts, it says that the data is not enough. A coach decides on every alert, and no plan is rewritten. The calculations follow written rules. The deterministic coach in My space reads the authorized log; no external model is called.',
  },
  parcours: {
    titre: 'Paths already open in the platform',
    journal: 'Training log',
    performance: 'Load and lab',
    plans: 'Saved plans',
    coach: 'Coach area',
    partenaire: 'Partner area',
    reseau: 'Professional network',
  },
  application: {
    titre: 'App',
    texte: 'The platform installs from the browser. No app is published in the App Store or Google Play.',
  },
  pro: {
    lead: 'A coach follows only athletes who accepted. A partner reads totals, never a name. Coach billing is not open.',
    coachTitre: 'Coach area',
    coachTexte: 'Athlete list, programs, messages, shared sessions and lab notes. The team grants the coach role.',
    ouvrirCoach: 'Open the coach area',
    pasCoach: 'This account does not have the coach role.',
    voirCoachingAthlete: 'See my coaching',
    connexion: 'Sign in',
    partenaireTitre: 'Partner area',
    partenaireTexte: 'The team opens this access after a signed agreement. No real partner is open in this preview.',
    ouvrirPartenaire: 'Open the partner area',
    voirPartenaire: 'See the partner area',
    pagePartenaires: 'See how to become a partner',
    reseauTitre: 'Professional network',
    reseauTexte: 'The directory is empty: no professional is listed.',
    ouvrirReseau: 'Open the network',
    limites: 'Payment for human coaching stays closed. No amount is charged.',
  },
};

export const textesEspaces = textesParLangue<TextesEspaces>({ fr, en });
