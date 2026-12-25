/**
 * Challenges collectifs de l'équipe (docs/challenges.md) : dates, semaines, règlement versionné et saisie. Fonctions
 * pures : l'horloge est passée en argument. Les phrases du règlement sont écrites depuis les paramètres que le calcul des
 * contributions applique (./contributions.ts) : elles ne peuvent pas dire autre chose que lui.
 */
import { intlLocale, type Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { formaterKm } from './formats';
import { debutDuJour, estFuseau, jourDans, nomDuFuseau } from './fuseaux';
import { estSport, estTerrain, libelleSport, libelleTerrain, type SportSortie, type TerrainSortie } from './sorties';
import {
  ajouterJoursIso,
  bornesSansRedite,
  echec,
  estDateIso,
  nettoyerTexte,
  reussi,
  type ErreurChamp,
  type Resultat,
} from './validation';

export const STATUTS_CAMPAGNE = ['brouillon', 'publiee', 'archivee'] as const;
export type StatutCampagne = (typeof STATUTS_CAMPAGNE)[number];

export const PHASES_CAMPAGNE = ['en-cours', 'a-venir', 'terminee'] as const;
export type PhaseCampagne = (typeof PHASES_CAMPAGNE)[number];

/** Sous ce nombre de participants, le total et le nombre de membres ne s'affichent pas : ils parleraient de quelqu'un. */
export const SEUIL_PUBLIC = 5;

export const TITRE_CAMPAGNE_MAX = 80;
export const ACCROCHE_CAMPAGNE_MAX = 200;
export const DESCRIPTION_CAMPAGNE_MAX = 2000;
export const RESUME_REGLES_MAX = 500;
/** Un challenge dure un an au plus. */
export const DUREE_CAMPAGNE_MAX_JOURS = 366;
export const OBJECTIF_MAX_KM = 10_000_000;

export interface PeriodeCampagne {
  debut: string;
  fin: string;
  fuseau: string;
}

export interface SemaineCampagne {
  numero: number;
  debut: string;
  fin: string;
}

/** Règles appliquées aux sorties. Chaque champ a sa phrase dans le règlement affiché. */
export interface ReglesCampagne {
  /** Distance minimale d'une sortie, cette distance comprise : 1 000 m comptent, 999 m non. */
  distanceMinM: number;
  sports: SportSortie[];
  /** Vide : tous les terrains, y compris une sortie qui ne le dit pas. */
  terrains: TerrainSortie[];
  /** Une sortie écrite à la main compte-t-elle ? */
  saisieManuelle: boolean;
  /** Les sorties comptent depuis le jour de l'inscription, ou depuis le premier jour du challenge. */
  depuis: 'inscription' | 'debut';
  /** Mètres comptés au plus par personne et par jour ; null sans plafond. */
  plafondJourM: number | null;
  /** Jours laissés après la fin d'une semaine pour ajouter ou corriger une sortie, avant sa clôture. */
  delaiCorrectionJours: number;
}

export const REGLES_PAR_DEFAUT: ReglesCampagne = {
  distanceMinM: 1000,
  sports: ['course'],
  terrains: [],
  saisieManuelle: true,
  depuis: 'inscription',
  plafondJourM: null,
  delaiCorrectionJours: 3,
};

/** Semaines du lundi au dimanche ; la première et la dernière s'arrêtent aux dates du challenge. */
export function semainesDeCampagne(debut: string, fin: string): SemaineCampagne[] {
  const semaines: SemaineCampagne[] = [];
  let jour = debut;
  while (jour <= fin) {
    const rang = (new Date(`${jour}T00:00:00Z`).getUTCDay() + 6) % 7;
    const dimanche = ajouterJoursIso(jour, 6 - rang);
    semaines.push({ numero: semaines.length + 1, debut: jour, fin: dimanche < fin ? dimanche : fin });
    jour = ajouterJoursIso(dimanche, 1);
  }
  return semaines;
}

/** Bornes UTC d'un challenge : premier instant de son premier jour, premier instant qui suit son dernier jour. */
export function bornesUtc({ debut, fin, fuseau }: PeriodeCampagne): { ouverture: string; fermeture: string } {
  return { ouverture: debutDuJour(debut, fuseau), fermeture: debutDuJour(ajouterJoursIso(fin, 1), fuseau) };
}

export function phaseCampagne(periode: PeriodeCampagne, maintenant: Date): PhaseCampagne {
  const aujourdhui = jourDans(maintenant, periode.fuseau);
  if (aujourdhui < periode.debut) return 'a-venir';
  return aujourdhui > periode.fin ? 'terminee' : 'en-cours';
}

/**
 * Version du règlement qui s'applique à un jour : la dernière dont la date d'effet est passée. Avant la première date
 * d'effet, la première version s'applique.
 */
export function versionEnVigueur<T extends { version: number; effetLe: string }>(
  versions: readonly T[],
  jour: string,
): T | null {
  const triees = [...versions].sort((a, b) => a.version - b.version);
  return triees.filter((v) => v.effetLe <= jour).at(-1) ?? triees[0] ?? null;
}

/** Jour où une semaine se clôt : le délai laissé pour corriger, selon le règlement en vigueur à sa fin, est passé. */
export function jourDeCloture(
  fin: string,
  versions: readonly { version: number; effetLe: string; regles: ReglesCampagne }[],
): string {
  return ajouterJoursIso(fin, (versionEnVigueur(versions, fin)?.regles.delaiCorrectionJours ?? 0) + 1);
}

function entierEntre(valeur: unknown, min: number, max: number): valeur is number {
  return Number.isInteger(valeur) && (valeur as number) >= min && (valeur as number) <= max;
}

/** Relit des règles gardées en JSON ; null si elles ne tiennent pas. */
export function lireRegles(brut: unknown): ReglesCampagne | null {
  if (typeof brut !== 'object' || brut === null) return null;
  const r = brut as Record<string, unknown>;
  if (!entierEntre(r.distanceMinM, 1, 100_000)) return null;
  if (!Array.isArray(r.sports) || r.sports.length === 0 || !r.sports.every(estSport)) return null;
  if (!Array.isArray(r.terrains) || !r.terrains.every(estTerrain)) return null;
  if (typeof r.saisieManuelle !== 'boolean') return null;
  if (r.depuis !== 'inscription' && r.depuis !== 'debut') return null;
  if (r.plafondJourM !== null && !entierEntre(r.plafondJourM, r.distanceMinM, 1_000_000)) return null;
  if (!entierEntre(r.delaiCorrectionJours, 0, 14)) return null;
  return {
    distanceMinM: r.distanceMinM,
    sports: [...new Set(r.sports)],
    terrains: [...new Set(r.terrains)],
    saisieManuelle: r.saisieManuelle,
    depuis: r.depuis,
    plafondJourM: r.plafondJourM,
    delaiCorrectionJours: r.delaiCorrectionJours,
  };
}

const PHRASES = {
  fr: {
    periode: 'Du {debut} au {fin}, à l’heure de {lieu} : le premier jour commence à minuit, le dernier finit à minuit.',
    distance: 'Une sortie compte à partir de {km} km, cette distance comprise.',
    sports: 'Activités acceptées : {liste}.',
    terrains: 'Terrains acceptés : {liste}. Une sortie qui ne dit pas son terrain ne compte pas.',
    saisieOui: 'Une sortie écrite à la main compte, comme une sortie importée ou enregistrée en direct.',
    saisieNon: 'Une sortie écrite à la main ne compte pas : importez son fichier ou enregistrez-la en direct.',
    inscription: 'Vos sorties comptent à partir du jour de votre inscription, ce jour compris.',
    debut: 'Vos sorties comptent depuis le premier jour du challenge, même si vous vous inscrivez plus tard.',
    plafond: 'Au plus {km} km par jour et par personne entrent dans le total.',
    doublon: 'Une même sortie ne compte qu’une fois, même si elle vient de deux sources.',
    semaine: 'Une semaine est validée avec une seule sortie qui compte. Courir davantage ne donne aucun avantage.',
    privee: 'Une sortie privée compte aussi : le total additionne des distances, sans nom ni tracé.',
    ecartee:
      'Une sortie plus rapide que les records du monde est mise de côté jusqu’à sa correction. Une sortie masquée par la modération ne compte pas.',
    arret:
      'Vous pouvez quitter le challenge à tout moment. L’équipe peut l’arrêter plus tôt : ses semaines ouvertes sont alors closes telles quelles.',
    delaiZero: 'Une semaine est close le lendemain de son dernier jour : ajoutez vos sorties avant.',
    delaiUn:
      'Une sortie peut être ajoutée ou corrigée jusqu’au lendemain de la fin de sa semaine ; elle est ensuite close.',
    delai:
      'Une sortie peut être ajoutée ou corrigée jusqu’à {n} jours après la fin de sa semaine ; elle est ensuite close.',
  },
  en: {
    periode: 'From {debut} to {fin}, {lieu} time: the first day starts at midnight, the last one ends at midnight.',
    distance: 'A run counts from {km} km, that distance included.',
    sports: 'Accepted activities: {liste}.',
    terrains: 'Accepted surfaces: {liste}. A run that does not state its surface does not count.',
    saisieOui: 'A run entered by hand counts, like an imported run or one recorded live.',
    saisieNon: 'A run entered by hand does not count: import its file or record it live.',
    inscription: 'Your runs count from the day you join, that day included.',
    debut: 'Your runs count from the first day of the challenge, even if you join later.',
    plafond: 'At most {km} km per day and per person go into the total.',
    doublon: 'The same run counts only once, even if it comes from two sources.',
    semaine: 'One run that counts is enough to complete a week. Running more gives no advantage.',
    privee: 'A private run counts too: the total adds up distances, without names or routes.',
    ecartee:
      'A run faster than the world records is set aside until it is corrected. A run hidden by moderation does not count.',
    arret:
      'You can leave the challenge at any time. The team may stop it early: its open weeks then close as they stand.',
    delaiZero: 'A week closes the day after its last day: add your runs before then.',
    delaiUn: 'A run can be added or corrected until the day after its week ends; the week then closes.',
    delai: 'A run can be added or corrected for up to {n} days after its week ends; the week then closes.',
  },
} as const satisfies Record<Locale, Record<string, string>>;

function enumerer(libelles: readonly string[], langue: Locale): string {
  const minuscules = libelles.map((l) => l.toLocaleLowerCase(intlLocale[langue]));
  return new Intl.ListFormat(intlLocale[langue], { type: 'conjunction' }).format(minuscules);
}

/** Règlement en phrases, dans la langue de la page, tiré des paramètres appliqués. */
export function phrasesDuReglement(regles: ReglesCampagne, periode: PeriodeCampagne, langue: Locale): string[] {
  const t = PHRASES[langue];
  const delai = regles.delaiCorrectionJours;
  return [
    remplir(t.periode, {
      ...bornesSansRedite(periode.debut, periode.fin, langue),
      lieu: nomDuFuseau(periode.fuseau, langue),
    }),
    remplir(t.distance, { km: formaterKm(regles.distanceMinM, langue) }),
    remplir(t.sports, {
      liste: enumerer(
        regles.sports.map((s) => libelleSport(s, langue)),
        langue,
      ),
    }),
    ...(regles.terrains.length > 0
      ? [
          remplir(t.terrains, {
            liste: enumerer(
              regles.terrains.map((s) => libelleTerrain(s, langue)),
              langue,
            ),
          }),
        ]
      : []),
    regles.saisieManuelle ? t.saisieOui : t.saisieNon,
    regles.depuis === 'inscription' ? t.inscription : t.debut,
    ...(regles.plafondJourM !== null ? [remplir(t.plafond, { km: formaterKm(regles.plafondJourM, langue) })] : []),
    t.doublon,
    t.privee,
    t.ecartee,
    t.semaine,
    delai === 0 ? t.delaiZero : delai === 1 ? t.delaiUn : remplir(t.delai, { n: delai }),
    t.arret,
  ];
}

/** Règlement tel que l'équipe l'écrit : distances en kilomètres, à la française. */
export interface SaisieReglement {
  distanceMinKm: string;
  sports: readonly string[];
  terrains: readonly string[];
  saisieManuelle: boolean;
  depuis: string;
  plafondJourKm: string;
  delaiCorrectionJours: string;
}

const kilometresSaisis = (metres: number) => String(metres / 1000).replace('.', ',');

export function saisieDuReglement(regles: ReglesCampagne): SaisieReglement {
  return {
    distanceMinKm: kilometresSaisis(regles.distanceMinM),
    sports: regles.sports,
    terrains: regles.terrains,
    saisieManuelle: regles.saisieManuelle,
    depuis: regles.depuis,
    plafondJourKm: regles.plafondJourM === null ? '' : kilometresSaisis(regles.plafondJourM),
    delaiCorrectionJours: String(regles.delaiCorrectionJours),
  };
}

/** Relit un règlement écrit par l'équipe, avec un message par champ à corriger. */
export function validerReglement(saisie: SaisieReglement): Resultat<ReglesCampagne> {
  const erreurs: ErreurChamp[] = [];
  const refuser = (champ: keyof SaisieReglement, message: string) => erreurs.push({ champ, message });

  const distanceMinM = lireKilometres(saisie.distanceMinKm);
  const distanceJuste = entierEntre(distanceMinM, 1, 100_000);
  if (!distanceJuste) refuser('distanceMinKm', 'Écrivez une distance en kilomètres, jusqu’à 100.');
  const sports = saisie.sports.filter(estSport);
  if (sports.length === 0) refuser('sports', 'Choisissez au moins une activité.');
  const terrains = saisie.terrains.filter(estTerrain);
  if (terrains.length !== saisie.terrains.length) refuser('terrains', 'Choisissez des terrains de la liste.');
  const { depuis } = saisie;
  if (depuis !== 'inscription' && depuis !== 'debut') refuser('depuis', 'Choisissez à partir de quand compter.');
  let plafondJourM: number | null = null;
  if (saisie.plafondJourKm.trim() !== '') {
    plafondJourM = lireKilometres(saisie.plafondJourKm);
    if (!entierEntre(plafondJourM, distanceJuste ? distanceMinM : 1, 1_000_000)) {
      refuser('plafondJourKm', 'Écrivez au moins la distance minimale, 1 000 km au plus, ou laissez vide.');
    }
  }
  const delai = saisie.delaiCorrectionJours.trim();
  if (!/^\d{1,2}$/.test(delai) || Number(delai) > 14) {
    refuser('delaiCorrectionJours', 'Écrivez un nombre de jours, de 0 à 14.');
  }

  const regles = lireRegles({
    distanceMinM,
    sports,
    terrains,
    saisieManuelle: saisie.saisieManuelle,
    depuis,
    plafondJourM,
    delaiCorrectionJours: Number(delai),
  });
  return erreurs.length > 0 || regles === null ? echec(erreurs) : reussi(regles);
}

/** Titre, accroche et description d'un challenge, dans la langue de la page. */
export function textesDuChallenge(
  c: { titreFr: string; titreEn: string; accrocheFr: string; accrocheEn: string } & Partial<
    Record<'descriptionFr' | 'descriptionEn', string>
  >,
  langue: Locale,
): { titre: string; accroche: string; description: string } {
  return langue === 'en'
    ? { titre: c.titreEn, accroche: c.accrocheEn, description: c.descriptionEn ?? '' }
    : { titre: c.titreFr, accroche: c.accrocheFr, description: c.descriptionFr ?? '' };
}

/** Part de l'objectif atteinte, de 0 à 1 : la piste s'arrête à la ligne d'arrivée. Null sans objectif. */
export function partAtteinte(metres: number, objectifM: number | null): number | null {
  return objectifM === null ? null : Math.min(1, metres / objectifM);
}

/** Bornes de la piste, en mètres : le départ, chaque quart, l'arrivée. */
export function bornesDeLaPiste(objectifM: number): number[] {
  return [0, 1, 2, 3, 4].map((quart) => (objectifM * quart) / 4);
}

/** Ce que l'équipe écrit dans le formulaire d'un challenge collectif. */
export interface SaisieCampagne {
  slug: string;
  titreFr: string;
  titreEn: string;
  accrocheFr: string;
  accrocheEn: string;
  descriptionFr: string;
  descriptionEn: string;
  debut: string;
  fin: string;
  fuseau: string;
  objectifKm: string;
}

/** Un challenge gardé, tel que son formulaire le montre. */
export function saisieDeCampagne({ objectifM, ...c }: CampagneValidee): SaisieCampagne {
  return {
    slug: c.slug,
    titreFr: c.titreFr,
    titreEn: c.titreEn,
    accrocheFr: c.accrocheFr,
    accrocheEn: c.accrocheEn,
    descriptionFr: c.descriptionFr,
    descriptionEn: c.descriptionEn,
    debut: c.debut,
    fin: c.fin,
    fuseau: c.fuseau,
    objectifKm: objectifM === null ? '' : kilometresSaisis(objectifM),
  };
}

export interface CampagneValidee {
  slug: string;
  titreFr: string;
  titreEn: string;
  accrocheFr: string;
  accrocheEn: string;
  descriptionFr: string;
  descriptionEn: string;
  debut: string;
  fin: string;
  fuseau: string;
  objectifM: number | null;
}

export const SLUG_MAX = 60;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function estSlug(valeur: string): boolean {
  return valeur.length >= 3 && valeur.length <= SLUG_MAX && SLUG.test(valeur);
}

/** Adresse lisible tirée d'un titre : sans accent ni ponctuation. */
export function slugDepuis(titre: string): string {
  return titre
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, SLUG_MAX)
    .replace(/^-+|-+$/g, '');
}

/** Distance en kilomètres, espaces de milliers admis : « 2 000,5 ». Null si elle ne se lit pas. */
export function lireKilometres(brut: string): number | null {
  const texte = brut.replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');
  if (!/^\d{1,8}(\.\d{1,3})?$/.test(texte)) return null;
  return Math.round(Number(texte) * 1000);
}

/** Valide la saisie de l'équipe. Pages d'administration en français seulement : messages en français. */
export function validerCampagne(saisie: SaisieCampagne): Resultat<CampagneValidee> {
  const erreurs: ErreurChamp[] = [];
  const refuser = (champ: string, message: string) => erreurs.push({ champ, message });

  const titreFr = nettoyerTexte(saisie.titreFr);
  if (titreFr.length < 3 || titreFr.length > TITRE_CAMPAGNE_MAX) {
    refuser('titreFr', `Écrivez un titre de 3 à ${TITRE_CAMPAGNE_MAX} caractères.`);
  }
  const titreEn = nettoyerTexte(saisie.titreEn);
  if (titreEn.length > TITRE_CAMPAGNE_MAX) refuser('titreEn', `Au plus ${TITRE_CAMPAGNE_MAX} caractères.`);
  const accrocheFr = nettoyerTexte(saisie.accrocheFr);
  const accrocheEn = nettoyerTexte(saisie.accrocheEn);
  if (accrocheFr.length > ACCROCHE_CAMPAGNE_MAX) refuser('accrocheFr', `Au plus ${ACCROCHE_CAMPAGNE_MAX} caractères.`);
  if (accrocheEn.length > ACCROCHE_CAMPAGNE_MAX) refuser('accrocheEn', `Au plus ${ACCROCHE_CAMPAGNE_MAX} caractères.`);
  const descriptionFr = nettoyerTexte(saisie.descriptionFr, true);
  const descriptionEn = nettoyerTexte(saisie.descriptionEn, true);
  if (descriptionFr.length > DESCRIPTION_CAMPAGNE_MAX) {
    refuser('descriptionFr', `Au plus ${DESCRIPTION_CAMPAGNE_MAX} caractères.`);
  }
  if (descriptionEn.length > DESCRIPTION_CAMPAGNE_MAX) {
    refuser('descriptionEn', `Au plus ${DESCRIPTION_CAMPAGNE_MAX} caractères.`);
  }

  const slug = saisie.slug.trim() === '' ? slugDepuis(titreFr) : saisie.slug.trim();
  if (!estSlug(slug) && !(saisie.slug.trim() === '' && erreurs.some((e) => e.champ === 'titreFr'))) {
    refuser('slug', `Adresse de 3 à ${SLUG_MAX} caractères : lettres sans accent, chiffres et traits d’union.`);
  }

  const debut = saisie.debut.trim();
  const fin = saisie.fin.trim();
  if (!estDateIso(debut)) refuser('debut', 'Choisissez une date qui existe.');
  if (!estDateIso(fin)) refuser('fin', 'Choisissez une date qui existe.');
  else if (estDateIso(debut)) {
    if (fin < debut) refuser('fin', 'Le dernier jour vient après le premier.');
    else if (fin >= ajouterJoursIso(debut, DUREE_CAMPAGNE_MAX_JOURS)) {
      refuser('fin', 'Un challenge dure un an au plus.');
    }
  }

  const fuseau = saisie.fuseau.trim();
  if (!estFuseau(fuseau)) refuser('fuseau', 'Écrivez un fuseau IANA, par exemple America/Montreal.');

  let objectifM: number | null = null;
  if (saisie.objectifKm.trim() !== '') {
    objectifM = lireKilometres(saisie.objectifKm);
    if (objectifM === null || objectifM <= 0 || objectifM > OBJECTIF_MAX_KM * 1000) {
      refuser('objectifKm', 'Écrivez une distance en kilomètres, ou laissez vide sans objectif.');
    }
  }

  if (erreurs.length > 0) return echec(erreurs);
  return reussi({
    slug,
    titreFr,
    titreEn,
    accrocheFr,
    accrocheEn,
    descriptionFr,
    descriptionEn,
    debut,
    fin,
    fuseau,
    objectifM,
  });
}

/** Ce qui manque avant de publier, par nom de champ. Vide : la publication est possible. */
export type ManquePublication = keyof CampagneValidee | 'regles';

export function controlerPublication(
  campagne: Omit<CampagneValidee, 'slug' | 'objectifM'>,
  regles: ReglesCampagne | null,
  maintenant: Date,
): ManquePublication[] {
  const textes = ['titreFr', 'titreEn', 'accrocheFr', 'accrocheEn', 'descriptionFr', 'descriptionEn'] as const;
  return [
    ...textes.filter((champ) => campagne[champ].trim() === ''),
    ...(phaseCampagne(campagne, maintenant) === 'terminee' ? (['fin'] as const) : []),
    ...(regles === null ? (['regles'] as const) : []),
  ];
}

/** Brouillon proposé pour un premier challenge à Montréal, à relire par l'équipe : 100 personnes × 4 sorties × 5 km. */
export const PILOTE_MONTREAL: Omit<SaisieCampagne, 'debut' | 'fin'> = {
  slug: 'pilote-montreal',
  titreFr: 'Pilote Montréal',
  titreEn: 'Montréal pilot',
  accrocheFr: 'Quatre semaines, un seul total : chaque sortie compte pour tout le groupe.',
  accrocheEn: 'Four weeks, one shared total: every run counts for the whole group.',
  descriptionFr:
    'Pendant quatre semaines, vos sorties s’ajoutent à celles des autres membres pour atteindre 2 000 km ensemble.\n\nCourez à votre rythme : une seule sortie d’au moins un kilomètre valide votre semaine. Les jours de repos font partie de l’entraînement.',
  descriptionEn:
    'For four weeks, your runs add up with those of the other members to reach 2,000 km together.\n\nRun at your own pace: a single run of at least one kilometre completes your week. Rest days are part of training.',
  fuseau: 'America/Montreal',
  objectifKm: '2000',
};
