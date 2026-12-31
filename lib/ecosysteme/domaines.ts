/**
 * Douze domaines de RUNAX. Chaque domaine porte un seul état parmi quatre.
 * présent et testé : le code et un test du dépôt couvrent ce qui est livré.
 * intégrable : le code est sur la base candidate, sans être une ouverture.
 * autorisé : un feu vert écrit permettrait l’ouverture. Aucun domaine ne l’est.
 * différé : une décision, un contrat ou une fonction encore absente bloque la suite.
 * Aucun pourcentage. Aucun domaine n’est en service.
 */

export const ETATS_DOMAINE = ['present_et_teste', 'integrable', 'autorise', 'differe'] as const;
export type EtatDomaine = (typeof ETATS_DOMAINE)[number];

export const DOMAINES_IDS = [
  'athlete',
  'coach',
  'performance-lab',
  'health-recovery',
  'nutrition',
  'academy',
  'community',
  'events',
  'camps',
  'marketplace',
  'enterprise',
  'data-hub',
] as const;
export type DomaineId = (typeof DOMAINES_IDS)[number];

export interface Domaine {
  id: DomaineId;
  nom: string;
  etat: EtatDomaine;
  preuve: string;
  limite: string;
}

export const DOMAINES: readonly Domaine[] = [
  {
    id: 'athlete',
    nom: 'Athlete',
    etat: 'present_et_teste',
    preuve: 'tests/e2e/parcours-donnees.spec.ts',
    limite: 'Ouverture publique non autorisée. GPS réel non essayé.',
  },
  {
    id: 'coach',
    nom: 'Coach',
    etat: 'present_et_teste',
    preuve: 'tests/e2e/coaching.spec.ts',
    limite: 'Paiement du coaching fermé. Durée de garde d’un suivi terminé non décidée.',
  },
  {
    id: 'performance-lab',
    nom: 'Performance Lab',
    etat: 'present_et_teste',
    preuve: 'tests/e2e/laboratoire.spec.ts',
    limite: 'Le coach ne compose pas encore le rapport : l’athlète montre les siens.',
  },
  {
    id: 'health-recovery',
    nom: 'Health & Recovery',
    etat: 'present_et_teste',
    preuve: 'tests/e2e/recuperation.spec.ts',
    limite: 'Aucune montre. Relecture santé non consignée. SEC-P0-B reste ouvert.',
  },
  {
    id: 'nutrition',
    nom: 'Nutrition',
    etat: 'present_et_teste',
    preuve: 'tests/e2e/nutrition.spec.ts',
    limite: 'Addition d’étiquettes déclarées, sans diagnostic. Rien n’est gardé dans le compte.',
  },
  {
    id: 'academy',
    nom: 'Academy',
    etat: 'present_et_teste',
    preuve: 'tests/e2e/academie.spec.ts',
    limite: 'Vidéos non tournées. Contenus non relus par une personne qualifiée.',
  },
  {
    id: 'community',
    nom: 'Community',
    etat: 'present_et_teste',
    preuve: 'tests/e2e/clubs.spec.ts',
    limite: 'Communauté non ouverte. Équipe de modération non nommée.',
  },
  {
    id: 'events',
    nom: 'Events',
    etat: 'present_et_teste',
    preuve: 'tests/e2e/calendrier-nutrition.spec.ts',
    limite: 'Aucun calendrier officiel de courses. Aucune inscription à une course.',
  },
  {
    id: 'camps',
    nom: 'Camps',
    etat: 'integrable',
    preuve: 'tests/e2e/stages.spec.ts',
    limite: 'Catalogue et demande d’intérêt présents. Liste d’attente réservée au lot 0044, non reprise ici.',
  },
  {
    id: 'marketplace',
    nom: 'Marketplace',
    etat: 'differe',
    preuve: 'tests/e2e/partenaires.spec.ts',
    limite: 'Marketplace et paiements désactivés. Aucun partenaire réel.',
  },
  {
    id: 'enterprise',
    nom: 'Enterprise',
    etat: 'integrable',
    preuve: 'tests/e2e/organisations.spec.ts',
    limite: 'Espace fermé par défaut. Rapports et invitations du lot 0045 non repris ici.',
  },
  {
    id: 'data-hub',
    nom: 'Data Hub',
    etat: 'differe',
    preuve: 'tests/e2e/connecteurs.spec.ts',
    limite: 'Aucune montre reliée. Aucune connexion présentée comme active.',
  },
];

export function domaineParId(id: string): Domaine | undefined {
  return DOMAINES.find((domaine) => domaine.id === id);
}
