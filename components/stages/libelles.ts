import { jourDans } from '@/lib/domain/fuseaux';
import type { FicheStage, PhaseStage } from '@/lib/domain/stages';
import { bornesSansRedite, formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesStages } from '@/lib/i18n/textes/stages';

/** Phrases tirées d'un stage, partagées par le catalogue, sa page et l'administration. */

/** Texte écrit par l'équipe, dans la langue de la page. */
export function ecrit<C extends string>(
  objet: Readonly<Record<`${C}Fr` | `${C}En`, string>>,
  champ: C,
  langue: Locale,
): string {
  return langue === 'fr' ? objet[`${champ}Fr`] : objet[`${champ}En`];
}

export function periodeDuStage({ debut, fin }: Pick<FicheStage, 'debut' | 'fin'>, langue: Locale): string {
  const t = textesStages[langue];
  if (debut === fin) return remplir(t.unJour, { debut: formaterDateLongue(debut, langue) });
  return remplir(t.periode, bornesSansRedite(debut, fin, langue));
}

/** Jour d'un instant, à l'heure du stage. */
export function jourDuStage(instant: string, stage: Pick<FicheStage, 'fuseau'>, langue: Locale): string {
  return formaterDateLongue(jourDans(instant, stage.fuseau), langue);
}

/** État public d'un stage ; un brouillon et un stage archivé ne se lisent que par l'équipe, en français. */
export function libellePhase(phase: PhaseStage, langue: Locale): string {
  if (phase === 'brouillon') return 'Brouillon';
  if (phase === 'archive') return 'Archivé';
  return textesStages[langue].phases[phase];
}
