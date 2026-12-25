/** Écritures communes aux pages du Lab. Fonctions pures. */
import { dureeEnClair } from '@/components/recap/libelles';
import { SEMAINES_BLOC_MAX, type Bloc } from '@/lib/domain/blocs';
import type { SortieComparee } from '@/lib/domain/comparateur';
import { formaterEntier, formaterKm } from '@/lib/domain/formats';
import { DESCRIPTIONS_INDICATEURS, uniteDe, type Indicateur } from '@/lib/domain/mesures';
import { libelleTerrain } from '@/lib/domain/sorties';
import { formaterAllure, formaterTemps } from '@/lib/domain/temps';
import { bornesSansRedite, formaterDateLongue } from '@/lib/domain/validation';
import { intlLocale, type Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesLab } from '@/lib/i18n/textes/lab';

/** Une valeur et son unité ne se séparent pas en fin de ligne. */
export const insecable = (texte: string): string => texte.replaceAll(' ', '\u00a0');

/** « +3 », « −2,5 », « 0 » : le signe se voit, avec un vrai signe moins. */
export function signe(valeur: number, langue: Locale, decimales = 0): string {
  const arrondie = Number(valeur.toFixed(decimales));
  const nombre = new Intl.NumberFormat(intlLocale[langue], { maximumFractionDigits: decimales }).format(
    Math.abs(arrondie),
  );
  return arrondie === 0 ? nombre : `${arrondie > 0 ? '+' : '\u2212'}${nombre}`;
}

/** Écart entre deux mesures d'un même indicateur : « +3 bpm », « −5 s/km ». */
export function ecartDeMesure(indicateur: Indicateur, ecart: number, langue: Locale): string {
  const { unite, decimales } = DESCRIPTIONS_INDICATEURS[indicateur];
  return insecable(`${signe(ecart, langue, decimales)} ${unite === 'allure' ? 's/km' : uniteDe(indicateur, langue)}`);
}

export function allureDe({ distanceM, dureeS }: { distanceM: number; dureeS: number }): string {
  return insecable(formaterAllure(dureeS / (distanceM / 1000)));
}

/** « 4:35 », sans l'unité, que l'axe écrit une fois. */
export const allureSeule = (secondes: number): string => formaterAllure(secondes).replace(' /km', '');

export function periodeDuBloc(texte: string, { debut, fin }: { debut: string; fin: string }, langue: Locale): string {
  return remplir(texte, bornesSansRedite(debut, fin, langue));
}

export interface LigneComparee {
  cle: string;
  nom: string;
  avant: string;
  apres: string;
  /** Vide quand l'une des deux valeurs manque, ou quand un écart n'a pas de sens. */
  ecart: string;
}

const difference = (avant: number | null, apres: number | null) =>
  avant === null || apres === null ? null : apres - avant;

/** Lignes du tableau de deux sorties. Une valeur qui manque se dit ; elle ne devient jamais zéro. */
export function lignesDesSorties(
  { avant, apres, ecarts }: { avant: SortieComparee; apres: SortieComparee; ecarts: EcartsLus },
  langue: Locale,
): LigneComparee[] {
  const t = textesLab[langue].comparer.lignes;
  const { absent, vents } = textesLab[langue];
  const nombre = (valeur: number | null, unite: string, decimales = 0) =>
    valeur === null
      ? absent
      : insecable(
          `${new Intl.NumberFormat(intlLocale[langue], { maximumFractionDigits: decimales }).format(valeur)}${unite}`,
        );
  const ecart = (valeur: number | null, unite: string, decimales = 0) =>
    valeur === null ? '' : insecable(`${signe(valeur, langue, decimales)}${unite}`);
  const bpm = ' bpm';
  const moitie = (valeur: number | null) =>
    valeur === null ? absent : insecable(`${signe(valeur, langue, 1)}${langue === 'fr' ? ' %' : '%'}`);
  const lignes: LigneComparee[] = [
    {
      cle: 'distance',
      nom: t.distance,
      avant: insecable(`${formaterKm(avant.distanceM, langue)} km`),
      apres: insecable(`${formaterKm(apres.distanceM, langue)} km`),
      ecart: ecart((apres.distanceM - avant.distanceM) / 1000, ' km', 2),
    },
    {
      cle: 'duree',
      nom: t.duree,
      avant: formaterTemps(avant.dureeS),
      apres: formaterTemps(apres.dureeS),
      ecart: '',
    },
    {
      cle: 'allure',
      nom: t.allure,
      avant: allureDe(avant),
      apres: allureDe(apres),
      ecart: ecart(ecarts.allureSKm, ' s/km'),
    },
    {
      cle: 'denivele',
      nom: t.denivele,
      avant: nombre(avant.deniveleM, ' m'),
      apres: nombre(apres.deniveleM, ' m'),
      ecart: ecart(difference(avant.deniveleM, apres.deniveleM), ' m'),
    },
    {
      cle: 'terrain',
      nom: t.terrain,
      avant: avant.terrain === null ? absent : libelleTerrain(avant.terrain, langue),
      apres: apres.terrain === null ? absent : libelleTerrain(apres.terrain, langue),
      ecart: '',
    },
    {
      cle: 'temperature',
      nom: t.temperature,
      avant: temperatureEnClair(avant.temperatureC, langue),
      apres: temperatureEnClair(apres.temperatureC, langue),
      ecart: ecart(difference(avant.temperatureC, apres.temperatureC), ' °C'),
    },
    {
      cle: 'vent',
      nom: t.vent,
      avant: avant.vent === null ? absent : vents[avant.vent],
      apres: apres.vent === null ? absent : vents[apres.vent],
      ecart: '',
    },
    {
      cle: 'effort',
      nom: t.effort,
      avant: nombre(avant.rpe, '/10'),
      apres: nombre(apres.rpe, '/10'),
      ecart: ecart(ecarts.rpe, ''),
    },
    {
      cle: 'fc',
      nom: t.fc,
      avant: nombre(avant.fcMoyenne, bpm),
      apres: nombre(apres.fcMoyenne, bpm),
      ecart: ecart(ecarts.fc, bpm),
    },
    {
      cle: 'metres',
      nom: t.metres,
      avant: nombre(ecarts.metresParBattement[0], ' m', 2),
      apres: nombre(ecarts.metresParBattement[1], ' m', 2),
      ecart: ecart(difference(...ecarts.metresParBattement), ' m', 2),
    },
    {
      cle: 'moitie',
      nom: t.moitie,
      avant: moitie(ecarts.secondeMoitiePct[0]),
      apres: moitie(ecarts.secondeMoitiePct[1]),
      ecart: '',
    },
  ];
  // Une ligne que ni l'une ni l'autre ne remplit n'apprend rien, sauf celles qu'on peut encore noter.
  const aRemplir = ['terrain', 'temperature', 'vent', 'effort'];
  return lignes.filter((ligne) => aRemplir.includes(ligne.cle) || ligne.avant !== absent || ligne.apres !== absent);
}

interface EcartsLus {
  allureSKm: number;
  fc: number | null;
  rpe: number | null;
  metresParBattement: [number | null, number | null];
  secondeMoitiePct: [number | null, number | null];
}

export function temperatureEnClair(valeur: number | null, langue: Locale): string {
  if (valeur === null) return textesLab[langue].absent;
  return `${valeur < 0 ? '\u2212' : ''}${Math.abs(valeur)}\u00a0°C`;
}

/** Lignes du tableau de deux périodes. */
export function lignesDesBlocs(avant: Bloc, apres: Bloc, langue: Locale): LigneComparee[] {
  const t = textesLab[langue].blocs.lignes;
  const { absent } = textesLab[langue];
  const km = (metres: number) => insecable(`${formaterKm(metres, langue)} km`);
  const duree = (secondes: number) => insecable(dureeEnClair(secondes, langue));
  const entier = (valeur: number | null) => (valeur === null ? absent : formaterEntier(valeur, langue));
  const ecartKm = (a: number, b: number) => insecable(`${signe((b - a) / 1000, langue, 1)} km`);
  const ecartDuree = (a: number, b: number) => {
    const minutes = Math.round((b - a) / 60);
    const ecrite = dureeEnClair(Math.abs(minutes) * 60, langue);
    return insecable(minutes === 0 ? ecrite : `${minutes > 0 ? '+' : '\u2212'}${ecrite}`);
  };
  const ecartEntier = (a: number | null, b: number | null) => (a === null || b === null ? '' : signe(b - a, langue));
  const ligne = <T extends number | null>(
    cle: keyof typeof t,
    ecrire: (valeur: T) => string,
    ecart: (a: T, b: T) => string,
    lire: (bloc: Bloc) => T,
  ): LigneComparee => ({
    cle,
    nom: t[cle],
    avant: ecrire(lire(avant)),
    apres: ecrire(lire(apres)),
    ecart: ecart(lire(avant), lire(apres)),
  });
  return [
    ligne('distance', km, ecartKm, (bloc) => bloc.distanceM),
    ligne('courses', entier, ecartEntier, (bloc) => bloc.courses),
    ligne('dureeCourse', duree, ecartDuree, (bloc) => bloc.dureeCourseS),
    ligne('plusLongue', km, ecartKm, (bloc) => bloc.plusLongueM),
    ligne('seances', entier, ecartEntier, (bloc) => bloc.seances),
    ligne('duree', duree, ecartDuree, (bloc) => bloc.dureeS),
    ligne('charge', entier, ecartEntier, (bloc) => bloc.charge),
    ligne('jours', entier, ecartEntier, (bloc) => bloc.joursSansSeance),
  ];
}

/** « 12 décembre 2026, Tour du parc, 10,2 km » : une sortie dans une liste de choix. */
export function nomDeSortie(
  { date, titre, distanceM }: { date: string; titre: string; distanceM: number },
  langue: Locale,
): string {
  return remplir(textesLab[langue].comparer.option, {
    date: formaterDateLongue(date, langue),
    titre,
    km: formaterKm(distanceM, langue),
  });
}

/** Longueurs qu'une période peut avoir, pour les listes de choix. */
export const CHOIX_DE_SEMAINES = Array.from({ length: SEMAINES_BLOC_MAX }, (_, rang) => ({
  valeur: String(rang + 1),
  libelle: String(rang + 1),
}));
