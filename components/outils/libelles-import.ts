/**
 * Libellés calculés de l'import d'une sortie (components/outils/ImportSortie.tsx), dans la langue de la page : mètres
 * et kilomètres, bilan des points masqués, résumé des réglages GPS et description du profil d'altitude. Les textes
 * viennent de lib/i18n/textes/import.ts ; les nombres s'écrivent à la manière de la langue (« 1,5 km », « 1.5 km »).
 * Module pur, sans React : tests/unit/langues.test.ts le vérifie dans les deux langues.
 */
import type { ReglagesGps } from '@/lib/domain/confidentialite-gps';
import { intlLocale, type Locale } from '@/lib/i18n/locales';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesImport } from '@/lib/i18n/textes/import';

export interface FormatsImport {
  /** Deux décimales au plus : distances en kilomètres. */
  nf: Intl.NumberFormat;
  /** Sans décimale : mètres, battements par minute, nombres de points. */
  nf0: Intl.NumberFormat;
}

const formats = new Map<Locale, FormatsImport>();

/** Formats des nombres d'une langue, créés une fois. */
export function formatsImport(langue: Locale): FormatsImport {
  let format = formats.get(langue);
  if (!format) {
    format = {
      nf: new Intl.NumberFormat(intlLocale[langue], { maximumFractionDigits: 2 }),
      nf0: new Intl.NumberFormat(intlLocale[langue], { maximumFractionDigits: 0 }),
    };
    formats.set(langue, format);
  }
  return format;
}

/** « 800 m » sous un kilomètre, « 1,5 km » (« 1.5 km » en anglais) au-delà. */
export function libelleMetres(metres: number, langue: Locale): string {
  const { nf, nf0 } = formatsImport(langue);
  return metres >= 1000 ? `${nf.format(metres / 1000)} km` : `${nf0.format(metres)} m`;
}

/** Points masqués sur le total, avec leurs raisons : « 4 points sur 11 masqués (début et fin de la trace). » */
export function bilanMasque(masques: number, total: number, reglages: ReglagesGps, langue: Locale): string {
  const t = textesImport[langue].bilan;
  if (masques === 0) return t.aucun;
  const raisons = [
    ...(reglages.masqueDepartArriveeM > 0 ? [t.debutFin] : []),
    ...(reglages.zones.length > 0 ? [t.zones] : []),
  ].join(', ');
  return remplir(accorder(t.masques, masques, langue), { total: formatsImport(langue).nf0.format(total), raisons });
}

/** Résumé des réglages GPS : « début et fin masqués sur 200 m, 1 zone », « start and end visible, no zones ». */
export function resumeReglages(reglages: ReglagesGps, langue: Locale): string {
  const t = textesImport[langue].reglages;
  const masque =
    reglages.masqueDepartArriveeM > 0
      ? remplir(t.masques, { distance: libelleMetres(reglages.masqueDepartArriveeM, langue) })
      : t.visibles;
  const zones = reglages.zones.length;
  return `${masque}, ${zones === 0 ? t.aucuneZone : accorder(t.zones, zones, langue)}`;
}

/** Description du profil d'altitude, lue par les lecteurs d'écran à la place du dessin. */
export function descriptionProfil(
  distanceM: number,
  altitudes: { min: number; max: number },
  dPlusM: number,
  langue: Locale,
): string {
  const { nf, nf0 } = formatsImport(langue);
  return remplir(textesImport[langue].resume.profil, {
    distance: nf.format(distanceM / 1000),
    min: nf0.format(altitudes.min),
    max: nf0.format(altitudes.max),
    dPlus: nf0.format(dPlusM),
  });
}
