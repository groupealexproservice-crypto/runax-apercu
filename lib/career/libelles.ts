import { nomDeDistance, type DistanceRecord } from '@/lib/domain/records';
import { libelleTerrain } from '@/lib/domain/sorties';
import { formaterTemps } from '@/lib/domain/temps';
import { intlLocale, type Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesCarriere } from '@/lib/i18n/textes/carriere';
import type { ObjectifConclu, SortieDeCarriere } from './carriere';

/** Mots du passeport, les mêmes à l'écran et dans le document : une ligne ne peut pas y dire deux choses. */

/** Distances au milieu d'une phrase : « 5 km, semi-marathon et marathon ». */
export const enumerer = (distances: readonly DistanceRecord[], langue: Locale): string =>
  new Intl.ListFormat(intlLocale[langue], { type: 'conjunction' }).format(
    distances.map((distance) => nomDeDistance(distance, langue).toLowerCase()),
  );

/** Allure et terrain d'une marque : « 4:31 /km · route ». */
export const precisions = ({ allure, terrain }: SortieDeCarriere, langue: Locale): string =>
  [allure, terrain === null ? null : libelleTerrain(terrain, langue)].filter(Boolean).join(' · ');

/** Écart avec une autre saison, ou avec le temps visé, en mots. */
export function direEcart(ecartS: number, langue: Locale): string {
  const t = textesCarriere[langue].progression;
  if (ecartS === 0) return t.egal;
  return remplir(ecartS < 0 ? t.plusVite : t.plusLent, { ecart: formaterTemps(Math.abs(ecartS)) });
}

/** D'où vient le résultat d'un objectif ; null si la personne n'a noté aucun temps à une course. */
export function sourceDuResultat(
  { objectif, sortie, resultat }: ObjectifConclu<SortieDeCarriere>,
  langue: Locale,
): string | null {
  const t = textesCarriere[langue].source;
  if (resultat.source === 'saisie') return t.saisie;
  if (resultat.source === 'journal' && sortie) return t.journal[sortie.origine];
  return objectif.nature === 'personnel' ? t.dite : null;
}
