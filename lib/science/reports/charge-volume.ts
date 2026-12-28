/** Prototype pur, sans accès aux comptes : l'autorisation des lectures incombe exclusivement à l'appelant serveur. */
import type { LecturesCanoniques } from '../adaptateurs';
import { METHODE_CHARGE_FOSTER, METHODE_VOLUME_COURSE } from '../charge';
import {
  FUSEAU_SCIENCE,
  type EtatLecture,
  type FenetreLecture,
  type LectureScientifique,
  type PileScientifique,
} from '../contrat';

const PILES = ['core', 'intelligence', 'performance-lab', 'domaine'] as const;
const ORIGINES = ['saisie', 'fichier', 'direct', 'connecteur'] as const;
type Origine = (typeof ORIGINES)[number];
type Categorie = 'saisie' | 'import' | 'non-renseignee';
type Genre = 'charge' | 'volume';
type TexteBilingue = { fr: string; en: string };
const MOTIFS: Record<EtatLecture, TexteBilingue | null> = {
  complete: null,
  partielle: {
    fr: 'Sous-total connu seulement ; aucune comparaison de périodes.',
    en: 'Known subtotal only; no comparison across periods.',
  },
  indisponible: {
    fr: 'Séances présentes mais aucune valeur mesurable ; ne signifie pas zéro.',
    en: 'Sessions present but no measurable value; this is not zero.',
  },
  vide: {
    fr: 'Aucune séance retenue ; ne prouve pas un repos.',
    en: 'No retained sessions; this does not establish rest.',
  },
};

const METHODS = {
  charge: {
    code: METHODE_CHARGE_FOSTER,
    unite: 'points-foster',
    libelle: { fr: 'Charge de course dérivée (Foster)', en: 'Derived running load (Foster)' },
    limite: {
      fr: 'Somme des RPE déclarés × minutes, arrondie par séance ; estimation dérivée, pas une mesure physiologique directe ni un diagnostic.',
      en: 'Sum of self-reported RPE × minutes, rounded per session; derived estimate, not a direct physiological measurement or diagnosis.',
    },
  },
  volume: {
    code: METHODE_VOLUME_COURSE,
    unite: 'm',
    libelle: { fr: 'Volume de course', en: 'Running volume' },
    limite: {
      fr: 'Somme dérivée des distances positives connues des courses retenues ; ne garantit pas une mesure directe des distances et ne mesure pas la fatigue.',
      en: 'Sum derived from known positive distances of retained runs; does not guarantee direct distance measurement or measure fatigue.',
    },
  },
} as const;

export interface MesureRapport {
  mesure: Genre;
  libelle: TexteBilingue;
  etat: EtatLecture;
  valeur: number | null;
  natureValeur: 'total-connu' | 'sous-total-connu' | 'absence';
  unite: 'points-foster' | 'm';
  methode: typeof METHODE_CHARGE_FOSTER | typeof METHODE_VOLUME_COURSE;
  couverture: { connues: number; inconnues: number; totalRetenues: number; fraction: number | null };
  /** Éligibilité minimale seulement ; aucun calcul comparatif dans ce MVP. */
  eligibleComparaison: boolean;
  motifAbstention: TexteBilingue | null;
  limite: TexteBilingue;
}

export interface RapportChargeVolume {
  /** Identifiant du format, et non le nom de la plateforme : un rapport déjà téléchargé reste reconnu. */
  schema: 'benex.rapport.charge-volume';
  versionSchema: 1;
  fenetre: FenetreLecture;
  provenance: { pile: PileScientifique; contrat: 'lectures-canoniques'; categories: Categorie[] };
  mesures: [MesureRapport, MesureRapport];
  limite: TexteBilingue;
  comparaison: null;
}

/** Pas de données brutes ou de messages variables dans l'erreur. */
export class ErreurRapportChargeVolume extends Error {
  constructor() {
    super('Lectures canoniques incompatibles avec le rapport charge/volume.');
    this.name = 'ErreurRapportChargeVolume';
  }
}

function exiger(condition: unknown): asserts condition {
  if (!condition) throw new ErreurRapportChargeVolume();
}

function entier(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
}

function jourIso(jour: string): number {
  exiger(typeof jour === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(jour));
  const ms = Date.parse(jour + 'T00:00:00.000Z');
  exiger(Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === jour);
  return ms;
}

function fenetreValide(fenetre: FenetreLecture | null): FenetreLecture {
  exiger(fenetre && fenetre.fuseau === FUSEAU_SCIENCE);
  exiger(jourIso(fenetre.finIncluse) - jourIso(fenetre.debutExclus) === 7 * 86_400_000);
  return { debutExclus: fenetre.debutExclus, finIncluse: fenetre.finIncluse, fuseau: FUSEAU_SCIENCE };
}

function projeter(lecture: LectureScientifique, genre: Genre) {
  const methode = METHODS[genre];
  exiger(lecture && lecture.methode === methode.code && lecture.unite === methode.unite);
  const fenetre = fenetreValide(lecture.fenetre);
  const pile = lecture.provenance?.pile;
  exiger(PILES.includes(pile));
  // N'accepte pas les enveloppes natives ou une fonction de provenance arbitraire.
  exiger(lecture.provenance.fonction === (pile === 'core' ? 'lireChargeFoster' : `adaptateur-${pile}`));

  const { connues, inconnues, valeur, etat } = lecture;
  exiger(entier(connues) && entier(inconnues));
  const totalRetenues = connues + inconnues;
  exiger(entier(totalRetenues));
  const etatAttendu =
    totalRetenues === 0 ? 'vide' : connues === 0 ? 'indisponible' : inconnues > 0 ? 'partielle' : 'complete';
  exiger(etat === etatAttendu);
  if (connues === 0) {
    exiger(valeur === null);
  } else {
    exiger(typeof valeur === 'number' && Number.isFinite(valeur) && valeur >= 0);
    // Le calcul Foster est arrondi ; le volume canonique ne mesure que les distances strictement positives.
    exiger(genre === 'charge' ? entier(valeur) : valeur > 0);
  }

  const s = lecture.sources;
  exiger(s && entier(s.manuelles) && entier(s.importees) && entier(s.stravaExclues) && entier(s.doublonsIgnores));
  exiger(s.manuelles + s.importees <= totalRetenues);
  exiger(Array.isArray(s.origines) && [...s.origines].every((origine) => ORIGINES.includes(origine as Origine)));
  exiger(
    Array.isArray(s.sports) &&
      (totalRetenues === 0 ? s.sports.length === 0 : s.sports.length === 1 && s.sports[0] === 'course'),
  );
  // La source déclarée doit être cohérente avec les compteurs. L'origine absente reste inconnue.
  exiger(new Set(s.origines).size === s.origines.length);
  exiger(s.origines.filter((origine) => origine !== 'saisie').length <= s.importees);
  const manuelle = s.origines.includes('saisie');
  const importee = s.origines.some((origine) => origine !== 'saisie');
  exiger(manuelle === s.manuelles > 0 && importee === s.importees > 0);
  const categories: Categorie[] = [];
  if (s.manuelles > 0) categories.push('saisie');
  if (s.importees > 0) categories.push('import');
  if (s.manuelles + s.importees < totalRetenues) categories.push('non-renseignee');

  const mesure: MesureRapport = {
    mesure: genre,
    libelle: { ...methode.libelle },
    etat,
    valeur: valeur === 0 ? 0 : valeur,
    natureValeur: connues === 0 ? 'absence' : etat === 'complete' ? 'total-connu' : 'sous-total-connu',
    unite: methode.unite,
    methode: methode.code,
    couverture: { connues, inconnues, totalRetenues, fraction: totalRetenues === 0 ? null : connues / totalRetenues },
    eligibleComparaison: etat === 'complete',
    motifAbstention: MOTIFS[etat] === null ? null : { ...MOTIFS[etat] },
    limite: { ...methode.limite },
  };
  // L'empreinte de cohérence reste interne ; ni origines précises ni comptes exclus ne sortent.
  const sourcesInternes = [s.manuelles, s.importees, s.stravaExclues, s.doublonsIgnores, [...s.origines].sort()];
  return { fenetre, pile, categories, mesure, sourcesInternes };
}

/** Projette uniquement charge7 et volume7 du même contrat canonique autorisé. Ne lit jamais le journal. */
export function construireRapportChargeVolume(lectures: LecturesCanoniques): RapportChargeVolume {
  exiger(lectures);
  const charge = projeter(lectures.charge7, 'charge');
  const volume = projeter(lectures.volume7, 'volume');
  exiger(
    charge.fenetre.debutExclus === volume.fenetre.debutExclus &&
      charge.fenetre.finIncluse === volume.fenetre.finIncluse &&
      charge.pile === volume.pile &&
      charge.mesure.couverture.totalRetenues === volume.mesure.couverture.totalRetenues &&
      JSON.stringify(charge.sourcesInternes) === JSON.stringify(volume.sourcesInternes),
  );

  return {
    schema: 'benex.rapport.charge-volume',
    versionSchema: 1,
    fenetre: charge.fenetre,
    provenance: { pile: charge.pile, contrat: 'lectures-canoniques', categories: charge.categories },
    mesures: [charge.mesure, volume.mesure],
    limite: {
      fr: 'Agrégats des courses autorisées et retenues, pas un bilan exhaustif, médical ni une recommandation de performance. Aucune comparaison calculée.',
      en: 'Aggregates of authorized retained runs, not an exhaustive log, medical assessment or performance recommendation. No comparison computed.',
    },
    comparaison: null,
  };
}

/** JSON versionné déterministe, sans texte libre fourni par le journal (pas de formule CSV, ni rendu HTML). */
export function serialiserRapportChargeVolume(lectures: LecturesCanoniques): string {
  return JSON.stringify(construireRapportChargeVolume(lectures), null, 2) + '\n';
}
