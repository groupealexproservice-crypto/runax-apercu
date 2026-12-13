/**
 * Durées de conservation (conformité, C3) : une seule source pour la purge planifiée (lib/serveur/taches.ts), la
 * politique de confidentialité (lib/contenu/runax.ts) et le registre des traitements (docs/juridique). Changer une
 * durée ici la change partout ; les tests vérifient qu'elle reste cohérente avec les durées techniques (session,
 * liens, sauvegardes, témoins). Les durées sont à relire par un juriste (docs/a-confirmer.md).
 *
 * Principe (RGPD, art. 5.1.e ; Loi 25, art. 23) : une donnée n'est gardée que le temps nécessaire à sa finalité, puis
 * détruite. Ce qui appartient au compte part avec lui ; le reste a une durée fixe, appliquée par le serveur.
 */

export const JOUR_MS = 24 * 60 * 60 * 1000;

/** Comment la durée est appliquée. */
export type ApplicationConservation =
  /** Supprimé avec le compte, dans la même transaction (Mon espace › Confidentialité). */
  | 'avec-le-compte'
  /** Retiré par la tâche planifiée du serveur, à chaque tour (lib/serveur/taches.ts). */
  | 'purge-planifiee'
  /** Gardé dans le navigateur de la personne, jamais sur le serveur. */
  | 'navigateur'
  /** Retiré par la rotation des sauvegardes (npm run sauvegarde:creer). */
  | 'rotation-des-sauvegardes';

export interface RegleConservation {
  /** Données visées, telles que la politique de confidentialité les nomme. */
  donnees: string;
  /** Durée, telle que la politique l'écrit. */
  duree: string;
  /** Durée en jours après le point de départ de la règle ; null quand elle suit la vie du compte. */
  jours: number | null;
  application: ApplicationConservation;
}

export const CONSERVATION = {
  compte: {
    donnees:
      'Compte, profil, sorties, plans, accords et leur historique, décisions de modération qui visent vos contenus',
    duree: 'tant que le compte existe ; supprimés avec lui',
    jours: null,
    application: 'avec-le-compte',
  },
  sessions: {
    donnees: 'Sessions de connexion (empreinte seulement)',
    duree: '30 jours au plus',
    jours: 30,
    application: 'purge-planifiee',
  },
  liens: {
    donnees: 'Liens envoyés par courriel (empreinte seulement)',
    duree: '60 minutes pour choisir un mot de passe, 48 heures pour confirmer l’adresse, puis retirés',
    jours: 2,
    application: 'purge-planifiee',
  },
  courriels: {
    donnees: 'Trace des courriels traités, sans adresse ni texte',
    duree: '30 jours',
    jours: 30,
    application: 'purge-planifiee',
  },
  signalements: {
    donnees: 'Signalements fermés',
    duree: '1 an après leur fermeture',
    jours: 365,
    application: 'purge-planifiee',
  },
  decisionsLevees: {
    donnees: 'Décisions de modération levées (contenu rétabli)',
    duree: '1 an après leur levée',
    jours: 365,
    application: 'purge-planifiee',
  },
  journal: {
    donnees: 'Journal des décisions de l’équipe et des suppressions de compte, sans texte saisi',
    duree: '2 ans',
    jours: 730,
    application: 'purge-planifiee',
  },
  temoins: {
    donnees: 'Choix des témoins, dans votre navigateur',
    duree: '6 mois, puis redemandé',
    jours: null,
    application: 'navigateur',
  },
  sauvegardes: {
    donnees: 'Copies de sauvegarde chiffrées',
    duree: '30 jours, puis retirées par rotation ; les 7 plus récentes sont toujours gardées',
    jours: 30,
    application: 'rotation-des-sauvegardes',
  },
} as const satisfies Record<string, RegleConservation>;

export type CategorieConservation = keyof typeof CONSERVATION;

/** Ordre d'affichage (politique de confidentialité, registre des traitements). */
export const CATEGORIES_CONSERVATION = Object.keys(CONSERVATION) as CategorieConservation[];

/** Instant avant lequel une donnée de cette catégorie est arrivée au terme de sa conservation. */
export function limiteConservation(jours: number, maintenant: Date): Date {
  return new Date(maintenant.getTime() - jours * JOUR_MS);
}

/** Une ligne par catégorie, pour la politique de confidentialité. */
export function lignesConservation(): string[] {
  return CATEGORIES_CONSERVATION.map((c) => `${CONSERVATION[c].donnees} : ${CONSERVATION[c].duree}.`);
}
