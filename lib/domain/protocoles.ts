/**
 * Protocoles de test du Performance Lab (docs/performance-lab.md). Fonctions pures.
 *
 * Le contenu d'un protocole est dans le code : ses règles ici, ses consignes dans lib/i18n/textes/protocoles.ts. Le
 * changer demande une nouvelle version. La base garde seulement qui a approuvé quelle version, et quand : sans
 * approbation en vigueur, un protocole n'est proposé à personne.
 *
 * « laboratoire » n'est pas un protocole du site : on y note les résultats d'un test encadré par un professionnel.
 */
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { echec, estDateIso, nettoyerTexte, reussi, type ErreurChamp, type Resultat } from './validation';

export const PROTOCOLES_DU_SITE = ['palier-fixe', 'parole', 'trente-minutes', 'cinq-minutes'] as const;
export type ProtocoleDuSite = (typeof PROTOCOLES_DU_SITE)[number];

export const CODES_PROTOCOLE = [...PROTOCOLES_DU_SITE, 'laboratoire'] as const;
export type CodeProtocole = (typeof CODES_PROTOCOLE)[number];

/** Avec qui le test se fait. */
export type Encadrement = 'seul' | 'coach' | 'professionnel';

export type GenreChamp = 'allure' | 'battements' | 'effort' | 'metres';

export interface ChampTest {
  id: string;
  genre: GenreChamp;
  requis: boolean;
  min: number;
  max: number;
}

export interface SourceProtocole {
  auteurs: string;
  annee: number;
  url: string;
}

export interface Protocole {
  /** Augmente dès que les règles ou les consignes changent (tests/unit/protocoles.test.ts). */
  version: number;
  encadrement: Encadrement;
  /** Effort maximal : jamais seul, ni pendant qu'une alerte attend. */
  maximal: boolean;
  champs: readonly ChampTest[];
  sources: readonly SourceProtocole[];
}

const pubmed = (auteurs: string, annee: number, id: number): SourceProtocole => ({
  auteurs,
  annee,
  url: `https://pubmed.ncbi.nlm.nih.gov/${id}/`,
});
const ALLURE = { genre: 'allure', requis: true, min: 130, max: 900 } as const;
const EFFORT: ChampTest = { id: 'effort', genre: 'effort', requis: true, min: 1, max: 10 };

export const PROTOCOLES: Readonly<Record<CodeProtocole, Protocole>> = {
  'palier-fixe': {
    version: 1,
    encadrement: 'seul',
    maximal: false,
    champs: [{ id: 'allure', ...ALLURE }, { id: 'fc', genre: 'battements', requis: true, min: 80, max: 230 }, EFFORT],
    sources: [pubmed('Lamberts et al.', 2004, 15320683), pubmed('Schimpchen et al.', 2023, 36332619)],
  },
  parole: {
    version: 1,
    encadrement: 'seul',
    maximal: false,
    champs: [
      { id: 'aise', ...ALLURE },
      { id: 'hesitante', ...ALLURE },
    ],
    sources: [pubmed('Persinger et al.', 2004, 15354048), pubmed('Quinn et Coons', 2011, 21774751)],
  },
  'trente-minutes': {
    version: 1,
    encadrement: 'coach',
    maximal: true,
    champs: [
      { id: 'distance', genre: 'metres', requis: true, min: 2_000, max: 12_000 },
      { id: 'fc', genre: 'battements', requis: false, min: 90, max: 220 },
      EFFORT,
    ],
    sources: [pubmed('McGehee et al.', 2005, 16095403)],
  },
  'cinq-minutes': {
    version: 1,
    encadrement: 'coach',
    maximal: true,
    champs: [{ id: 'distance', genre: 'metres', requis: true, min: 500, max: 2_300 }, EFFORT],
    sources: [pubmed('Berthon et al.', 1997, 9088842), pubmed('Dabonneville et al.', 2003, 12527963)],
  },
  // Champs : INDICATEURS_LABORATOIRE (lib/domain/tests-sportifs.ts).
  laboratoire: { version: 1, encadrement: 'professionnel', maximal: false, champs: [], sources: [] },
};

export function estProtocole(valeur: string): valeur is CodeProtocole {
  return (CODES_PROTOCOLE as readonly string[]).includes(valeur);
}

export function estProtocoleDuSite(valeur: string): valeur is ProtocoleDuSite {
  return (PROTOCOLES_DU_SITE as readonly string[]).includes(valeur);
}

export const NOM_APPROBATION_MAX = 120;
export const QUALITE_APPROBATION_MAX = 120;
export const REFERENCE_APPROBATION_MAX = 200;

export interface Approbation {
  id: string;
  protocole: ProtocoleDuSite;
  version: number;
  /** Professionnel qui approuve, et sa qualité. */
  nom: string;
  qualite: string;
  /** Pièce qui le prouve, gardée hors du site : lettre, courriel, rapport. */
  reference: string;
  approuveLe: string;
  creeLe: string;
  retireeLe: string | null;
}

/** Approbation de la version actuelle ; null si elle manque, a été retirée, ou visait une autre version. */
export function approbationEnVigueur(approbations: readonly Approbation[], code: CodeProtocole): Approbation | null {
  return (
    approbations.find(
      ({ protocole, version, retireeLe }) =>
        protocole === code && version === PROTOCOLES[code].version && retireeLe === null,
    ) ?? null
  );
}

export type Blocage = 'a-approuver' | 'coach' | 'alerte';

export interface SituationTest {
  approuve: boolean;
  /** Un coach suit la personne en ce moment. */
  coach: boolean;
  /** Une alerte de suivi attend encore une décision. */
  alerte: boolean;
}

/** Première raison de ne pas proposer un test ; null s'il peut se faire. */
export function blocageDe(code: CodeProtocole, { approuve, coach, alerte }: SituationTest): Blocage | null {
  const { encadrement, maximal } = PROTOCOLES[code];
  if (encadrement === 'professionnel') return null;
  if (!approuve) return 'a-approuver';
  if (encadrement === 'coach' && !coach) return 'coach';
  return maximal && alerte ? 'alerte' : null;
}

export interface SaisieApprobation {
  protocole: string;
  nom: string;
  qualite: string;
  reference: string;
  date: string;
}

export type ApprobationValidee = Pick<
  Approbation,
  'protocole' | 'version' | 'nom' | 'qualite' | 'reference' | 'approuveLe'
>;

export function validerApprobation(
  saisie: SaisieApprobation,
  aujourdhui: string,
  langue: Locale,
): Resultat<ApprobationValidee> {
  const t = getT(langue);
  const { protocole } = saisie;
  if (!estProtocoleDuSite(protocole)) return echec([{ champ: 'protocole', message: t('lab.errors.protocol') }]);
  const erreurs: ErreurChamp[] = [];
  const textes = {
    nom: nettoyerTexte(saisie.nom),
    qualite: nettoyerTexte(saisie.qualite),
    reference: nettoyerTexte(saisie.reference),
  };
  const limites = { nom: NOM_APPROBATION_MAX, qualite: QUALITE_APPROBATION_MAX, reference: REFERENCE_APPROBATION_MAX };
  for (const champ of ['nom', 'qualite', 'reference'] as const) {
    const longueur = [...textes[champ]].length;
    if (longueur === 0) erreurs.push({ champ, message: t('lab.errors.required') });
    else if (longueur > limites[champ]) {
      erreurs.push({ champ, message: t('lab.errors.tooLong', { max: limites[champ] }) });
    }
  }
  const approuveLe = saisie.date.trim();
  if (!estDateIso(approuveLe) || approuveLe > aujourdhui) {
    erreurs.push({ champ: 'date', message: t('lab.errors.date') });
  }
  if (erreurs.length > 0) return echec(erreurs);
  return reussi({ protocole, version: PROTOCOLES[protocole].version, ...textes, approuveLe });
}
