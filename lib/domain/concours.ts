/**
 * Tirage au sort d'un challenge collectif (docs/partenaires.md) : ses règles, ce qui manque avant qu'il soit réel, et le
 * suivi des gagnants. Fonctions pures. Par défaut, seul un essai se lance ; aucun tirage ne prévient qui que ce soit.
 */
import type { Locale } from '@/lib/i18n/locales';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { echec, reussi, type ErreurChamp, type Resultat } from './validation';

/** Rang du tirage final, à côté des semaines numérotées depuis 1. */
export const TIRAGE_FINAL = 0;

/** « une-fois » : un lot par personne dans tout le challenge. « semaines » : un lot de semaine au plus, puis le final. */
export const EXCLUSIONS = ['une-fois', 'semaines'] as const;
export type Exclusion = (typeof EXCLUSIONS)[number];

export const DELAI_REPONSE_MAX_JOURS = 60;
/** Au-delà du nombre de semaines d'un challenge d'un an (DUREE_CAMPAGNE_MAX_JOURS). */
export const SEMAINES_MAX = 60;

export interface ReglesConcours {
  exclusion: Exclusion;
  /** Semaines validées qu'il faut pour le tirage final. */
  semainesFinal: number;
  /** Jours laissés à une personne tirée au sort pour répondre. */
  delaiReponseJours: number;
  /** Territoires déclarés à l'inscription (lib/domain/age.ts) qui y donnent droit ; vide : tous, pour un essai seulement. */
  territoires: string[];
}

export const REGLES_CONCOURS_PAR_DEFAUT: ReglesConcours = {
  exclusion: 'une-fois',
  semainesFinal: 1,
  delaiReponseJours: 14,
  territoires: [],
};

export interface SaisieConcours {
  exclusion: string;
  semainesFinal: string;
  delaiReponseJours: string;
  territoires: string[];
}

function entierEntre(brut: string, min: number, max: number): number | null {
  const texte = brut.trim();
  return /^\d{1,3}$/.test(texte) && Number(texte) >= min && Number(texte) <= max ? Number(texte) : null;
}

/** `codes` : territoires proposés à l'inscription. */
export function validerReglesConcours(
  saisie: SaisieConcours,
  nombreDeSemaines: number,
  codes: readonly string[],
): Resultat<ReglesConcours> {
  const erreurs: ErreurChamp[] = [];
  const exclusion = EXCLUSIONS.find((valeur) => valeur === saisie.exclusion);
  if (!exclusion) erreurs.push({ champ: 'exclusion', message: 'Choisissez une règle de la liste.' });
  const semainesFinal = entierEntre(saisie.semainesFinal, 1, nombreDeSemaines);
  if (semainesFinal === null) {
    erreurs.push({ champ: 'semainesFinal', message: `Écrivez un nombre de semaines, de 1 à ${nombreDeSemaines}.` });
  }
  const delaiReponseJours = entierEntre(saisie.delaiReponseJours, 1, DELAI_REPONSE_MAX_JOURS);
  if (delaiReponseJours === null) {
    const message = `Écrivez un nombre de jours, de 1 à ${DELAI_REPONSE_MAX_JOURS}.`;
    erreurs.push({ champ: 'delaiReponseJours', message });
  }
  const territoires = codes.filter((code) => saisie.territoires.includes(code));
  if (territoires.length !== new Set(saisie.territoires).size) {
    erreurs.push({ champ: 'territoires', message: 'Choisissez des territoires de la liste.' });
  }
  if (erreurs.length > 0 || !exclusion || semainesFinal === null || delaiReponseJours === null) return echec(erreurs);
  return reussi({ exclusion, semainesFinal, delaiReponseJours, territoires });
}

/** Règles enregistrées, relues ; null si elles sont abîmées : aucun tirage ne part de règles devinées. */
export function lireReglesConcours(brut: unknown): ReglesConcours | null {
  if (typeof brut !== 'object' || brut === null) return null;
  const r = brut as Record<string, unknown>;
  const exclusion = EXCLUSIONS.find((valeur) => valeur === r.exclusion);
  const { semainesFinal, delaiReponseJours, territoires } = r;
  if (!exclusion || !entre(semainesFinal, SEMAINES_MAX) || !entre(delaiReponseJours, DELAI_REPONSE_MAX_JOURS))
    return null;
  if (!Array.isArray(territoires) || !territoires.every((code) => typeof code === 'string')) return null;
  return { exclusion, semainesFinal, delaiReponseJours, territoires };
}

function entre(valeur: unknown, max: number): valeur is number {
  return typeof valeur === 'number' && Number.isInteger(valeur) && valeur >= 1 && valeur <= max;
}

const PHRASES = {
  fr: {
    chance: 'Une chance par personne et par tirage, quel que soit le nombre de sorties ou de kilomètres.',
    semaine: 'Le tirage d’une semaine se fait parmi les personnes qui l’ont validée, une fois la semaine close.',
    final: {
      un: 'Le tirage final se fait parmi les personnes qui ont au moins une semaine validée.',
      plusieurs: 'Le tirage final se fait parmi les personnes qui ont au moins {n} semaines validées.',
    },
    'une-fois': 'Une personne ne gagne qu’une fois dans tout le challenge.',
    semaines: 'Une personne gagne au plus un lot de semaine ; le tirage final reste ouvert à tous.',
    territoires: 'Tirage réservé aux personnes qui ont déclaré l’un de ces territoires à l’inscription : {noms}.',
    equipe: 'Les personnes de l’équipe, les coachs et les partenaires du challenge n’y participent pas.',
    verification: 'L’équipe vérifie chaque personne tirée au sort avant de lui écrire.',
    delai: {
      un: 'Sans réponse sous un jour, le lot passe à la personne suivante.',
      plusieurs: 'Sans réponse sous {n} jours, le lot passe à la personne suivante.',
    },
    preuve: 'L’ordre du tirage vient d’une clé notée au moment du tirage : il peut être refait et vérifié.',
  },
  en: {
    chance: 'One chance per person and per draw, whatever the number of runs or kilometres.',
    semaine: 'A week’s draw is made among the people who completed it, once the week has closed.',
    final: {
      un: 'The final draw is made among the people with at least one completed week.',
      plusieurs: 'The final draw is made among the people with at least {n} completed weeks.',
    },
    'une-fois': 'A person wins only once in the whole challenge.',
    semaines: 'A person wins at most one weekly prize; the final draw stays open to everyone.',
    territoires: 'Draw reserved for people who declared one of these territories when they signed up: {noms}.',
    equipe: 'Team members, coaches and the challenge’s partners do not take part.',
    verification: 'The team checks each person drawn before writing to them.',
    delai: {
      un: 'Without a reply within one day, the prize goes to the next person.',
      plusieurs: 'Without a reply within {n} days, the prize goes to the next person.',
    },
    preuve: 'The order of the draw comes from a key recorded at the time of the draw: it can be redone and checked.',
  },
} as const satisfies Record<Locale, Record<string, string | { un: string; plusieurs: string }>>;

/** Règles du tirage en phrases, dans la langue de la page. `noms` : ceux des territoires choisis, dans cette langue. */
export function phrasesDuConcours(regles: ReglesConcours, langue: Locale, noms: readonly string[] = []): string[] {
  const t = PHRASES[langue];
  return [
    t.chance,
    t.semaine,
    accorder(t.final, regles.semainesFinal, langue),
    t[regles.exclusion],
    ...(noms.length > 0 ? [remplir(t.territoires, { noms: noms.join(', ') })] : []),
    t.equipe,
    t.verification,
    accorder(t.delai, regles.delaiReponseJours, langue),
    t.preuve,
  ];
}

/** Validations écrites sans lesquelles aucun concours réel ne s'ouvre. Chacune garde la référence de son document. */
export const VALIDATIONS_CONCOURS = [
  'juridique',
  'reglement',
  'territoires',
  'lots',
  'reclamations',
  'renseignements',
] as const;
export type ValidationConcours = (typeof VALIDATIONS_CONCOURS)[number];

/** Pour l'équipe, en français : ce que la validation veut dire, sans préjuger de l'avis demandé. */
export const LIBELLES_VALIDATION: Readonly<Record<ValidationConcours, { titre: string; attendu: string }>> = {
  juridique: {
    titre: 'Avis juridique',
    attendu: 'Un conseil juridique a relu le concours et ses obligations dans chaque territoire visé.',
  },
  reglement: {
    titre: 'Règlement complet',
    attendu: 'Le règlement du concours est écrit, relu et publié en français et en anglais.',
  },
  territoires: {
    titre: 'Territoires et âge',
    attendu: 'Les territoires admis et l’âge minimal sont fixés, et la façon de les vérifier aussi.',
  },
  lots: { titre: 'Lots', attendu: 'Chaque marque a confirmé par écrit ses lots, leur valeur et leur livraison.' },
  reclamations: {
    titre: 'Réclamations',
    attendu: 'Une personne est désignée pour répondre aux gagnants, aux réclamations et aux litiges.',
  },
  renseignements: {
    titre: 'Renseignements personnels',
    attendu: 'La personne responsable de la protection des renseignements a validé le concours et son évaluation.',
  },
};

export interface EtatDuConcours {
  /** Réglage de déploiement RUNAX_CONCOURS_REELS, éteint par défaut. */
  interrupteur: boolean;
  demonstration: boolean;
  publiee: boolean;
  validations: readonly ValidationConcours[];
  territoires: readonly string[];
  lots: readonly { confirme: boolean; partenariatApprouve: boolean; accordSigne: boolean }[];
}

export type ManqueConcours =
  | 'demonstration'
  | 'interrupteur'
  | 'publication'
  | ValidationConcours
  | 'aucun-territoire'
  | 'aucun-lot'
  | 'lot-non-confirme'
  | 'accord'
  | 'partenariat';

/** Ce qui manque avant d'ouvrir un concours réel ; vide quand tout est là. */
export function manquesDuConcours(etat: EtatDuConcours): ManqueConcours[] {
  const { lots } = etat;
  const si = (condition: boolean, manque: ManqueConcours): ManqueConcours[] => (condition ? [manque] : []);
  return [
    ...si(etat.demonstration, 'demonstration'),
    ...si(!etat.interrupteur, 'interrupteur'),
    ...si(!etat.publiee, 'publication'),
    ...VALIDATIONS_CONCOURS.filter((validation) => !etat.validations.includes(validation)),
    ...si(etat.territoires.length === 0, 'aucun-territoire'),
    ...si(lots.length === 0, 'aucun-lot'),
    ...si(
      lots.some((lot) => !lot.confirme),
      'lot-non-confirme',
    ),
    ...si(
      lots.some((lot) => !lot.accordSigne),
      'accord',
    ),
    ...si(
      lots.some((lot) => !lot.partenariatApprouve),
      'partenariat',
    ),
  ];
}

export const NATURES_TIRAGE = ['simulation', 'reel'] as const;
export type NatureTirage = (typeof NATURES_TIRAGE)[number];

export const STATUTS_GAGNANT = ['tire', 'verifie', 'accepte', 'remis', 'ecarte'] as const;
export type StatutGagnant = (typeof STATUTS_GAGNANT)[number];

export const RAISONS_ECART = ['non-admissible', 'refus', 'sans-reponse'] as const;
export type RaisonEcart = (typeof RAISONS_ECART)[number];

const SUITES: Readonly<Record<StatutGagnant, readonly StatutGagnant[]>> = {
  tire: ['verifie', 'ecarte'],
  verifie: ['accepte', 'ecarte'],
  accepte: ['remis', 'ecarte'],
  remis: [],
  ecarte: [],
};

/** Étapes possibles après celle-ci : personne n'est prévenu avant d'avoir été vérifié. */
export function suitesDuGagnant(statut: StatutGagnant): readonly StatutGagnant[] {
  return SUITES[statut];
}

/** Raisons possibles à cette étape : personne ne refuse ni ne tarde avant qu'on lui ait écrit. */
export function ecartPossible(statut: StatutGagnant, raison: RaisonEcart): boolean {
  if (raison === 'non-admissible') return statut === 'tire' || statut === 'verifie' || statut === 'accepte';
  if (raison === 'refus') return statut === 'verifie' || statut === 'accepte';
  return statut === 'verifie';
}

export interface Attribution {
  /** Place dans l'ordre du tirage, à partir de 1. */
  rang: number;
  usagerId: string;
  lotId: string;
}

/** Donne chaque lot à une personne, dans l'ordre du tirage. Moins de personnes que de lots : le reste n'est pas donné. */
export function attribuer(ordre: readonly string[], lots: readonly { id: string; quantite: number }[]): Attribution[] {
  const unites = lots.flatMap(({ id, quantite }) => Array.from({ length: quantite }, () => id));
  return ordre
    .slice(0, unites.length)
    .map((usagerId, place) => ({ rang: place + 1, usagerId, lotId: unites[place] as string }));
}
