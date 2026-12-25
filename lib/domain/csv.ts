/** Tableau à ouvrir dans un tableur, dans la langue de la page. Fonction pure. */
import type { Locale } from '@/lib/i18n/locales';

export type CaseCsv = string | number | null;

const SEPARATEURS: Readonly<Record<Locale, string>> = { fr: ';', en: ',' };

/**
 * Les tableurs français attendent des points-virgules et des virgules décimales. Un texte qui commence comme une formule
 * prend une apostrophe : le tableur l'affiche au lieu de l'exécuter.
 */
export function versCsv(lignes: readonly (readonly CaseCsv[])[], langue: Locale): string {
  const separateur = SEPARATEURS[langue];
  const ecrire = (valeur: CaseCsv): string => {
    if (valeur === null) return '';
    if (typeof valeur === 'number') return langue === 'fr' ? String(valeur).replace('.', ',') : String(valeur);
    const texte = /^[=+\-@\t\r]/.test(valeur) ? `'${valeur}` : valeur;
    return texte.includes(separateur) || /["\r\n]/.test(texte) ? `"${texte.replaceAll('"', '""')}"` : texte;
  };
  // La marque du début fait lire les accents à Excel.
  return `\uFEFF${lignes.map((ligne) => `${ligne.map(ecrire).join(separateur)}\r\n`).join('')}`;
}
