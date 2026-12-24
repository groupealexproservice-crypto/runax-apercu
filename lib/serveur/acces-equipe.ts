/** Garde commune des gestes de l'équipe : l'administration est en français, son refus aussi. */
import type { Vue } from '@/lib/domain/communaute';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { ErreurMetier } from './erreurs';

/** Identifiant de la personne de l'équipe ; refuse toute autre personne. */
export function exigerEquipe(vue: Vue): string {
  if (!vue.estAdmin || vue.usagerId === null) throw new ErreurMetier(`Accès réservé à l’équipe ${MARQUE}.`);
  return vue.usagerId;
}
