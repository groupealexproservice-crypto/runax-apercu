import { dureeEnClair, nomCourtDeBarre, nomDeBarre, phraseDuRepere, sortiesEnClair, titreDePeriode } from './libelles';
import { periodeEnClair } from '@/components/campagnes/libelles';
import { formaterKm } from '@/lib/domain/formats';
import type { Recap } from '@/lib/domain/recap';
import { formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { ELEMENTS_IMAGE, textesRecap, type ElementImage } from '@/lib/i18n/textes/recap';

export type ChoixImage = Readonly<Record<ElementImage, boolean>>;

/**
 * Ce que l'image montre tant que la personne n'a rien coché : ni nom, ni durée, ni repère, qui porte une date ou un temps.
 * Un lieu n'est jamais proposé : le récap n'en lit aucun.
 */
export const CHOIX_PAR_DEFAUT: ChoixImage = {
  km: true,
  sorties: true,
  barres: true,
  temps: false,
  reperes: false,
  pseudo: false,
};

/** Repères sur l'image : au-delà, elle ne se lit plus. */
const REPERES_MAX = 3;

export interface ContenuImage {
  /** Une ou deux lignes : le mois et son année, ou l'année seule. */
  titre: string[];
  /** Jours comptés, quand ce n'est pas toute la période : elle dure encore, ou le journal commence plus tard. */
  precision: string | null;
  km: string | null;
  lignes: string[];
  reperes: string[];
  /** Part de la plus longue barre, de 0 à 1. */
  barres: { nom: string; part: number }[] | null;
  pseudo: string | null;
}

/** Cases proposées : un élément absent de la période n'a pas de case. */
export function elementsProposes(recap: Recap): ElementImage[] {
  return ELEMENTS_IMAGE.filter((element) => element !== 'reperes' || recap.reperes.length > 0);
}

export function contenuDeLImage(recap: Recap, choix: ChoixImage, langue: Locale, pseudo: string): ContenuImage {
  const t = textesRecap[langue];
  const { periode, totaux, barres, reperes, enCours, jusquAu } = recap;
  const { depuis } = recap.regularite;
  const plusLongue = Math.max(...barres.map(({ metres }) => metres), 1);
  return {
    titre: titreDePeriode(periode, langue).split(' '),
    precision: depuis
      ? `${periodeEnClair({ debut: depuis, fin: jusquAu }, langue)}.`
      : enCours
        ? remplir(t.jusquAu, { date: formaterDateLongue(jusquAu, langue) })
        : null,
    km: choix.km ? remplir(t.total.km, { km: formaterKm(totaux.metres, langue) }) : null,
    lignes: [
      ...(choix.sorties ? [sortiesEnClair(totaux.sorties, langue)] : []),
      ...(choix.temps ? [remplir(t.total.temps, { duree: dureeEnClair(totaux.dureeS, langue) })] : []),
    ],
    reperes: choix.reperes ? reperes.slice(0, REPERES_MAX).map((repere) => phraseDuRepere(repere, langue)) : [],
    barres: choix.barres
      ? barres.map((barre) => ({
          nom: nomCourtDeBarre(barre, periode.genre, langue),
          part: barre.metres / plusLongue,
        }))
      : null,
    pseudo: choix.pseudo ? `@${pseudo}` : null,
  };
}

/** Tout ce que montre l'image, en toutes lettres, pour qui ne la voit pas. Aucun nombre n'y est de plus. */
export function texteDeLImage(recap: Recap, contenu: ContenuImage, langue: Locale): string {
  const t = textesRecap[langue].barres;
  const { genre } = recap.periode;
  const longue = nomDeBarre(
    recap.barres.reduce((max, barre) => (barre.metres > max.metres ? barre : max)),
    genre,
    langue,
  );
  // Au milieu d'une phrase, le français écrit « du 1er au 6 décembre » ; l'anglais garde « December 1 to 6 ».
  const nom = langue === 'fr' ? longue.charAt(0).toLowerCase() + longue.slice(1) : longue;
  return [
    contenu.titre.join(' '),
    contenu.precision?.replace(/\.$/, ''),
    contenu.pseudo,
    contenu.km,
    ...contenu.lignes,
    ...contenu.reperes.map((phrase) => phrase.replace(/\.$/, '')),
    contenu.barres && `${t.titre[genre]} (${remplir(t.laPlusLongue, { nom })})`,
  ]
    .filter((partie): partie is string => typeof partie === 'string')
    .map((partie) => `${partie}.`)
    .join(' ');
}
