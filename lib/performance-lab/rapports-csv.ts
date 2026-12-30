/** Chiffres d'un rapport à ouvrir dans un tableur, dans la langue de la page. Fonctions pures. La note n'y est pas. */
import { nomDeDistance } from '@/lib/domain/records';
import { formaterTemps } from '@/lib/domain/temps';
import { dateDuJour } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { textesRapports } from '@/lib/i18n/textes/lab-rapports';
import { libelleProtocole } from '@/lib/i18n/textes/performance';
import type { ContenuRapport } from './rapports';
import { lignesDesBlocs, type SorteDeValeur } from './rapports-lignes';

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
  // La marque du début fait lire les accents aux tableurs.
  return `\uFEFF${lignes.map((ligne) => `${ligne.map(ecrire).join(separateur)}\r\n`).join('')}`;
}

const km = (metres: number) => Math.round(metres) / 1000;
const enUnite = (sorte: SorteDeValeur, valeur: number | null) => {
  if (valeur === null || sorte === 'nombre') return valeur;
  return sorte === 'metres' ? km(valeur) : Math.round(valeur / 6) / 10;
};

export function csvDuRapport(
  rapport: { titre: string; debut: string; fin: string; creeLe: string; contenu: ContenuRapport },
  langue: Locale,
): string {
  const { blocs: t, rapport: r, csv: c, natures } = textesRapports[langue];
  const { blocs, semaines, temps, tests } = rapport.contenu;
  const unites: Record<SorteDeValeur, string> = { metres: ` (${c.km})`, secondes: ` (${c.minutes})`, nombre: '' };
  return versCsv(
    [
      [c.rapport, rapport.titre],
      [c.periode, rapport.debut, rapport.fin],
      [c.creeLe, dateDuJour(new Date(rapport.creeLe))],
      [],
      [t.mesure, c.nature, c.avant, c.apres],
      ['', '', blocs.avant.debut, blocs.apres.debut],
      ...lignesDesBlocs(blocs).map(({ cle, sorte, nature, avant, apres }) => [
        `${t.lignes[cle]}${unites[sorte]}`,
        nature && natures[nature],
        enUnite(sorte, avant),
        enUnite(sorte, apres),
      ]),
      [],
      [
        r.colonnes.semaine,
        `${r.colonnes.distance} (${c.km})`,
        r.colonnes.courses,
        r.colonnes.seances,
        r.colonnes.charge,
      ],
      ...semaines.map((s) => [s.debut, km(s.distanceM), s.courses, s.seances, s.charge]),
      [],
      [r.temps, c.temps, c.date, c.nature],
      ...temps.map((x) => [nomDeDistance(x.distance, langue), formaterTemps(x.dureeS), x.date, natures[x.nature]]),
      [],
      [c.test, `${r.colonnes.distance} (${c.km})`, c.temps, c.date, c.nature],
      ...tests.map((x) => [
        libelleProtocole(x.protocole, langue),
        km(x.distanceM),
        formaterTemps(x.dureeS),
        x.date,
        x.valideHumain ? r.valide : r.aValider,
      ]),
    ],
    langue,
  );
}
