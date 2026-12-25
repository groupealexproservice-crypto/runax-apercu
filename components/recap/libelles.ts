/** Ce que le récap écrit en toutes lettres : période, durées, jours, repères. Le même texte sert à la page et à l'image. */
import { formaterEntier, formaterKm } from '@/lib/domain/formats';
import type { Barre, Periode, Repere } from '@/lib/domain/recap';
import { DISTANCES_RECORD, nomDeDistance } from '@/lib/domain/records';
import { formaterTemps } from '@/lib/domain/temps';
import { formaterDateLongue } from '@/lib/domain/validation';
import { intlLocale, type Locale } from '@/lib/i18n/locales';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesRecap } from '@/lib/i18n/textes/recap';

const enDate = (jour: string) => new Date(`${jour}T00:00:00Z`);

function nomDeMois(jour: string, langue: Locale, forme: 'long' | 'short' = 'long'): string {
  return new Intl.DateTimeFormat(intlLocale[langue], { month: forme, timeZone: 'UTC' }).format(enDate(jour));
}

/** « décembre 2026 », « December 2026 », « 2026 ». */
export function nomDePeriode({ genre, debut, cle }: Periode, langue: Locale): string {
  return genre === 'annee' ? cle : `${nomDeMois(debut, langue)} ${debut.slice(0, 4)}`;
}

export function titreDePeriode(periode: Periode, langue: Locale): string {
  const nom = nomDePeriode(periode, langue);
  return nom.charAt(0).toUpperCase() + nom.slice(1);
}

/** « 5 h 12 » (« 5 h 12 min » en anglais), « 45 min ». */
export function dureeEnClair(secondes: number, langue: Locale): string {
  const total = Math.round(secondes / 60);
  if (total < 60) return `${total}\u00a0min`;
  const duree = `${formaterEntier(Math.floor(total / 60), langue)}\u00a0h\u00a0${String(total % 60).padStart(2, '0')}`;
  return langue === 'en' ? `${duree}\u00a0min` : duree;
}

const numeroDuJour = (jour: string, langue: Locale) => {
  const numero = Number(jour.slice(8));
  return langue === 'fr' && numero === 1 ? '1er' : `${numero}`;
};

/** Jours d'un même mois : « 2, 5 et 9 décembre », « December 2, 5 and 9 ». */
export function joursEnClair(jours: readonly string[], langue: Locale): string {
  const [premier] = jours;
  if (premier === undefined) return '';
  const numeros = new Intl.ListFormat(intlLocale[langue], { type: 'conjunction' }).format(
    jours.map((jour) => numeroDuJour(jour, langue)),
  );
  const mois = nomDeMois(premier, langue);
  return langue === 'fr' ? `${numeros} ${mois}` : `${mois} ${numeros}`;
}

/** « Du 1er au 6 décembre », « Le 31 mai », ou le mois : « Janvier ». */
export function nomDeBarre({ debut, fin }: Barre, genre: Periode['genre'], langue: Locale): string {
  const mois = nomDeMois(debut, langue);
  if (genre === 'annee') return mois.charAt(0).toUpperCase() + mois.slice(1);
  const t = textesRecap[langue].barres;
  return remplir(debut === fin ? t.jour : t.semaine, {
    debut: numeroDuJour(debut, langue),
    fin: numeroDuJour(fin, langue),
    mois,
  });
}

/** Le même, pour l'étroite marge d'une image : « 1–6 », « janv. ». */
export function nomCourtDeBarre({ debut, fin }: Barre, genre: Periode['genre'], langue: Locale): string {
  if (genre === 'annee') return nomDeMois(debut, langue, 'short');
  return debut === fin ? `${Number(debut.slice(8))}` : `${Number(debut.slice(8))}–${Number(fin.slice(8))}`;
}

/** Un repère, en une phrase. */
export function phraseDuRepere(repere: Repere, langue: Locale): string {
  const t = textesRecap[langue].reperes;
  switch (repere.code) {
    case 'toutes-semaines':
      return remplir(t.toutesSemaines, { n: repere.semaines });
    case 'serie':
      return remplir(t.serie, { n: repere.semaines });
    case 'repos':
      return t.repos;
    case 'premiere-distance': {
      const metres = DISTANCES_RECORD.find(({ id }) => id === repere.distance)?.metres ?? 0;
      return remplir(t.premiereDistance, {
        distance: `${formaterKm(metres, langue)}\u00a0km`,
        date: formaterDateLongue(repere.date, langue),
      });
    }
    case 'meilleur-temps':
      return remplir(t.meilleurTemps, {
        distance: nomDeDistance(repere.distance, langue),
        temps: formaterTemps(repere.dureeS),
        date: formaterDateLongue(repere.date, langue),
        avant: formaterTemps(repere.avantS),
      });
  }
}

export const sortiesEnClair = (n: number, langue: Locale) => accorder(textesRecap[langue].total.sorties, n, langue);
