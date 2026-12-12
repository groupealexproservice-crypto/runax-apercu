import type { Langue } from '@/domain/format';
import { estDisponible, type RouteId } from './routes';

const principal: readonly RouteId[] = [
  'methode',
  'programmes',
  'plan',
  'outils',
  'cours',
  'abonnement',
  'athleteCoach',
];
const legal: readonly RouteId[] = [
  'confidentialite',
  'mesDonnees',
  'conditions',
  'avertissementSante',
  'licences',
  'temoins',
];

/** Seules les pages livrées apparaissent : aucun lien mort. */
export const navPrincipale = (langue: Langue) =>
  principal.filter((id) => estDisponible(id, langue));
export const navLegale = (langue: Langue) => legal.filter((id) => estDisponible(id, langue));
export const actionCourse = (langue: Langue): RouteId | null =>
  estDisponible('courseGratuite', langue) ? 'courseGratuite' : null;

/** Pied de page : navigation principale, la progression, puis la course gratuite et la FAQ. */
const pied: readonly RouteId[] = [...principal, 'progression', 'courseGratuite', 'faq'];
export const navPied = (langue: Langue) => pied.filter((id) => estDisponible(id, langue));
