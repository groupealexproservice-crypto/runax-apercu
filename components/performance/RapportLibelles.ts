import { dureeEnClair } from '@/components/recap/libelles';
import { formaterEntier, formaterKm } from '@/lib/domain/formats';
import { bornesSansRedite, formaterJour } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesRapports } from '@/lib/i18n/textes/lab-rapports';
import type { SorteDeValeur } from '@/lib/performance-lab/rapports-lignes';

/** « Du 7 au 13 décembre 2026 ». */
export const periodeEnClair = (debut: string, fin: string, langue: Locale) =>
  remplir(textesRapports[langue].periode, bornesSansRedite(debut, fin, langue));

/** Le titre écrit par la personne, ou la période. */
export function titreDuRapport(rapport: { titre: string; debut: string; fin: string }, langue: Locale): string {
  const { titre, debut, fin } = rapport;
  return titre || remplir(textesRapports[langue].liste.sansTitre, bornesSansRedite(debut, fin, langue));
}

/** Une phrase avec la période et le jour où le rapport a été créé. */
export const datesDuRapport = (
  modele: string,
  { debut, fin, creeLe }: { debut: string; fin: string; creeLe: string },
  langue: Locale,
) => remplir(modele, { ...bornesSansRedite(debut, fin, langue), date: formaterJour(creeLe, langue) });

export function valeurLisible(sorte: SorteDeValeur, valeur: number | null, langue: Locale): string {
  if (valeur === null) return textesRapports[langue].blocs.sansCharge;
  if (sorte === 'metres') return `${formaterKm(valeur, langue)}\u00a0km`;
  return sorte === 'secondes' ? dureeEnClair(valeur, langue) : formaterEntier(valeur, langue);
}

/** Écart signé, dit « Aucun » quand il ne se voit pas à la précision affichée. */
export function ecartLisible(
  { sorte, avant, apres }: { sorte: SorteDeValeur; avant: number | null; apres: number | null },
  langue: Locale,
): string {
  if (avant === null || apres === null) return textesRapports[langue].blocs.sansCharge;
  const ecart = valeurLisible(sorte, Math.abs(apres - avant), langue);
  if (ecart === valeurLisible(sorte, 0, langue)) return textesRapports[langue].blocs.aucunEcart;
  return `${apres > avant ? '+' : '−'}${ecart}`;
}
