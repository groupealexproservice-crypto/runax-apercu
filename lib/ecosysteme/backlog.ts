/**
 * Backlog vérifiable des douze domaines. Une ligne ne dit jamais qu’une fonction est terminée
 * parce qu’un fichier ou un libellé existe. La preuve nommée doit exister ; le manque et la
 * dépendance disent ce qui bloque encore. Aucun domaine n’est autorisé ni en service.
 */

import { DOMAINES_IDS, domaineParId, type DomaineId } from './domaines';

export interface LigneBacklog {
  id: DomaineId;
  /** Fichier de preuve déjà présent. Son existence ne vaut pas ouverture. */
  preuve: string;
  /** Ce que la preuve contrôle vraiment. */
  critere: string;
  /** Fonction encore absente, ou décision encore ouverte. */
  manque: string;
  /** Ce qui doit être tranché ou cédé avant la suite. */
  dependance: string;
}

export const BACKLOG: readonly LigneBacklog[] = [
  {
    id: 'athlete',
    preuve: 'tests/e2e/parcours-donnees.spec.ts',
    critere: 'Le parcours de données fictives du journal est joué. Le GPS réel n’est pas essayé.',
    manque: 'Essai du GPS sur un vrai téléphone, hors de cette recette.',
    dependance: 'Ouverture publique non autorisée.',
  },
  {
    id: 'coach',
    preuve: 'tests/e2e/coaching.spec.ts',
    critere: 'Le suivi coach et athlète est joué avec des comptes fictifs. Le paiement reste fermé.',
    manque: 'Durée de garde d’un suivi clos, non décidée.',
    dependance: 'Paiement du coaching fermé.',
  },
  {
    id: 'performance-lab',
    preuve: 'tests/e2e/laboratoire.spec.ts',
    critere: 'L’athlète lit ses rapports. Le coach ne les compose pas encore.',
    manque: 'Rapport composé par le coach.',
    dependance: 'Réservation Lab 0043, non reprise ici.',
  },
  {
    id: 'health-recovery',
    preuve: 'tests/e2e/recuperation.spec.ts',
    critere:
      'Les bilans se lisent sous accord, et seulement par la personne. La page dit qu’aucune montre n’alimente ces bilans.',
    manque: 'Relecture santé non consignée.',
    dependance: 'SEC-P0-B reste ouvert.',
  },
  {
    id: 'nutrition',
    preuve: 'tests/e2e/nutrition.spec.ts',
    critere: 'L’outil additionne des étiquettes déclarées et dit que ce n’est pas un diagnostic.',
    manque: 'Aucun historique dans le compte, aucun conseil personnel.',
    dependance: 'Accord particulier avant toute garde dans le compte.',
  },
  {
    id: 'academy',
    preuve: 'tests/e2e/academie.spec.ts',
    critere:
      'Les quiz restent à la personne : ni un coach, ni l’équipe ne les lisent. La page demande un compte. Aucune vidéo n’est publiée.',
    manque: 'Vidéos non tournées. Contenus non relus par une personne qualifiée.',
    dependance: 'Relecture des contenus écrits.',
  },
  {
    id: 'community',
    preuve: 'tests/e2e/clubs.spec.ts',
    critere:
      'Clubs, challenges et modération ferment ce qui n’est pas au lecteur. Un challenge ouvert demande un compte. La communauté n’est pas ouverte.',
    manque: 'Équipe de modération non nommée.',
    dependance: 'Décision d’ouverture de la communauté.',
  },
  {
    id: 'events',
    preuve: 'tests/e2e/calendrier-nutrition.spec.ts',
    critere:
      'Le calendrier personnel est joué. Un événement ouvert demande un compte. Une sortie de club n’entre pas dans la liste. Aucune course officielle n’est inscrite.',
    manque: 'Calendrier officiel des courses et inscription à une course.',
    dependance: 'Source officielle autorisée.',
  },
  {
    id: 'camps',
    preuve: 'tests/e2e/stages.spec.ts',
    critere: 'Le catalogue et la demande d’intérêt existent. La liste d’attente n’est pas reprise ici.',
    manque: 'Liste d’attente du lot 0044.',
    dependance: 'Cession écrite de Claude pour 0044.',
  },
  {
    id: 'marketplace',
    preuve: 'tests/e2e/partenaires.spec.ts',
    critere: 'Les partenaires d’essai sont joués. Aucun paiement n’est encaissé.',
    manque: 'Catalogue, stock et commandes.',
    dependance: 'Paiements désactivés. Aucun partenaire réel.',
  },
  {
    id: 'enterprise',
    preuve: 'tests/e2e/organisations.spec.ts',
    critere: 'L’espace organisation est fermé par défaut. Les rapports du lot 0045 ne sont pas repris ici.',
    manque: 'Rapports et invitations simulées du lot 0045.',
    dependance: 'Cession écrite de Claude pour 0045.',
  },
  {
    id: 'data-hub',
    preuve: 'tests/e2e/connecteurs.spec.ts',
    critere: 'Le connecteur d’essai reçoit des sorties fictives. Aucune montre réelle n’est reliée.',
    manque: 'Accès partenaire de chaque fabricant.',
    dependance: 'Aucune connexion présentée comme active.',
  },
];

export function backlogParId(id: string): LigneBacklog | undefined {
  return BACKLOG.find((ligne) => ligne.id === id);
}

/** Chaque domaine de l’inventaire a une ligne, et l’état d’inventaire n’est jamais « autorisé ». */
export function backlogAligne(): boolean {
  return (
    BACKLOG.map((ligne) => ligne.id).join() === DOMAINES_IDS.join() &&
    BACKLOG.every(
      (ligne) => domaineParId(ligne.id)?.etat !== 'autorise' && domaineParId(ligne.id)?.preuve === ligne.preuve,
    )
  );
}
