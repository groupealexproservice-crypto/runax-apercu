/**
 * CAREER-MVP-01 : projection isolée d'un brouillon de passeport volontaire.
 * Aucune lecture de compte, aucune persistance, aucune publication ni attribution de droits.
 * Entrée attendue : données JSON limitées, collectées séparément avec autorisation.
 */

const DISCIPLINES = ['road-running', 'track-running', 'trail-running', 'cross-country', 'race-walking'] as const;
const METHODS = ['self-timed', 'race-result-declared'] as const;
const STATES = ['declared', 'to-review'] as const;
const SOURCES = ['athlete-statement', 'public-results-reference-declared'] as const;
const MILESTONES = ['first-event', 'distance-milestone', 'competitive-return'] as const;
const PARTNERSHIPS = ['seeking-product-testing', 'seeking-event-support', 'seeking-sponsorship'] as const;

type Discipline = (typeof DISCIPLINES)[number];
type Method = (typeof METHODS)[number];
type State = (typeof STATES)[number];
type Source = (typeof SOURCES)[number];
type Milestone = (typeof MILESTONES)[number];
type Partnership = (typeof PARTNERSHIPS)[number];

export type PassportLocale = 'fr' | 'en';

interface DeclaredResult {
  discipline: Discipline;
  date: string;
  distanceMetres: number;
  durationSeconds: number;
  method: Method;
  state: State;
  source?: Source;
}

interface DeclaredGoal {
  discipline: Discipline;
  targetDate: string;
  distanceMetres: number;
  targetDurationSeconds?: number;
  state: 'declared';
}

interface DeclaredMilestone {
  kind: Milestone;
  date: string;
  state: 'declared';
}

export interface PassportDraftV1 {
  schemaVersion: 1;
  status: 'draft-not-published';
  publicName?: string;
  disciplines?: Discipline[];
  goals?: DeclaredGoal[];
  results?: DeclaredResult[];
  milestones?: DeclaredMilestone[];
  partnershipInterests?: Partnership[];
}

const MAX_ITEMS = 20;
const MAX_NAME = 60;
const MAX_DISTANCE_METRES = 1_000_000;
const MAX_DURATION_SECONDS = 7 * 24 * 60 * 60;

function blank(): PassportDraftV1 {
  return { schemaVersion: 1, status: 'draft-not-published' };
}

/** Ne lit que les propriétés propres de données; n'évalue ni accesseur, ni toJSON, ni coercition. */
function own(value: unknown, key: PropertyKey): unknown {
  if (typeof value !== 'object' || value === null) return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor && Object.hasOwn(descriptor, 'value') ? descriptor.value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/** Un choix est atomique : public:true et origine manuelle, chaque entrée étant choisie séparément. */
function selected(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && own(value, 'public') === true && own(value, 'origin') === 'manual';
}

function enumValue<T extends string>(value: unknown, values: readonly T[]): T | undefined {
  return typeof value === 'string' && values.includes(value as T) ? (value as T) : undefined;
}

function integer(value: unknown, min: number, max: number): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max ? value : undefined;
}

/** Date civile ISO stricte et déterministe; limites de format, pas une validation d'un événement réel. */
function civilDate(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length !== 10 || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  if (year < 1900 || year > 2100 || month < 1 || month > 12) return undefined;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= days[month - 1]! ? value : undefined;
}

/** Seule chaîne libre : nom d'affichage choisi, sans URL, adresse chiffrée, balise ou caractères de contrôle. */
function publicName(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > MAX_NAME) return undefined;
  const normalized = value.normalize('NFC');
  if (normalized.length > MAX_NAME || /[\p{Cc}\p{Cf}]/u.test(normalized)) return undefined;
  return /^[\p{L}][\p{L}\p{M}]*(?:[ '\u2019\u2010-][\p{L}][\p{L}\p{M}]*)*(?![\s\S])/u.test(normalized)
    ? normalized
    : undefined;
}

function list<T>(value: unknown, map: (entry: Record<string, unknown>) => T | undefined): T[] {
  if (!Array.isArray(value)) return [];
  const length = integer(own(value, 'length'), 0, MAX_ITEMS);
  if (length === undefined) return []; // Pas de troncature silencieuse d'une sélection trop longue.
  const result: T[] = [];
  for (let i = 0; i < length; i++) {
    const entry = own(value, String(i));
    if (!selected(entry)) continue;
    const parsed = map(entry);
    if (parsed !== undefined) result.push(parsed);
  }
  return result;
}

function result(entry: Record<string, unknown>, referenceDate: string): DeclaredResult | undefined {
  const discipline = enumValue(own(entry, 'discipline'), DISCIPLINES);
  const date = civilDate(own(entry, 'date'));
  const distanceMetres = integer(own(entry, 'distanceMetres'), 100, MAX_DISTANCE_METRES);
  const durationSeconds = integer(own(entry, 'durationSeconds'), 1, MAX_DURATION_SECONDS);
  const method = enumValue(own(entry, 'method'), METHODS);
  const state = enumValue(own(entry, 'state'), STATES);
  if (
    !discipline ||
    !date ||
    date > referenceDate ||
    distanceMetres === undefined ||
    durationSeconds === undefined ||
    !method ||
    !state
  ) {
    return undefined;
  }
  const rawSource = own(entry, 'source');
  let source: Source | undefined;
  if (isRecord(rawSource) && own(rawSource, 'public') === true) {
    if (!selected(rawSource)) return undefined;
    source = enumValue(own(rawSource, 'kind'), SOURCES);
    if (source === undefined) return undefined;
  }
  return { discipline, date, distanceMetres, durationSeconds, method, state, ...(source ? { source } : {}) };
}

function goal(entry: Record<string, unknown>, referenceDate: string): DeclaredGoal | undefined {
  const discipline = enumValue(own(entry, 'discipline'), DISCIPLINES);
  const targetDate = civilDate(own(entry, 'targetDate'));
  const distanceMetres = integer(own(entry, 'distanceMetres'), 100, MAX_DISTANCE_METRES);
  if (!discipline || !targetDate || targetDate < referenceDate || distanceMetres === undefined) return undefined;
  const rawDuration = own(entry, 'targetDurationSeconds');
  let targetDurationSeconds: number | undefined;
  // Le temps objectif (facultatif) fait l'objet d'un choix distinct.
  if (isRecord(rawDuration) && own(rawDuration, 'public') === true) {
    if (!selected(rawDuration)) return undefined;
    targetDurationSeconds = integer(own(rawDuration, 'value'), 1, MAX_DURATION_SECONDS);
    if (targetDurationSeconds === undefined) return undefined;
  }
  return {
    discipline,
    targetDate,
    distanceMetres,
    ...(targetDurationSeconds !== undefined ? { targetDurationSeconds } : {}),
    state: 'declared',
  };
}

function milestone(entry: Record<string, unknown>, referenceDate: string): DeclaredMilestone | undefined {
  const date = civilDate(own(entry, 'date'));
  const kind = enumValue(own(entry, 'kind'), MILESTONES);
  return date && date <= referenceDate && kind ? { kind, date, state: 'declared' } : undefined;
}

/**
 * La date de référence vient de l'appelant autorisé; aucune horloge, source externe, calcul de niveau ni
 * authentification ici. Un choix général de préparation et des choix explicites par entrée sont requis.
 * Toutes les données retournées sont reconstruites, jamais propagées par spread de l'entrée.
 * Ne pas appeler avec des objets exécutables/proxies : cette fonction traite des données JSON bornées.
 */
export function projectPassport(input: unknown, reference: unknown): PassportDraftV1 {
  try {
    const referenceDate = civilDate(reference);
    if (!referenceDate || !isRecord(input) || own(input, 'preparePublicDraft') !== true) return blank();
    const output = blank();
    const name = own(input, 'publicName');
    if (selected(name)) {
      const parsed = publicName(own(name, 'value'));
      if (parsed !== undefined) output.publicName = parsed;
    }
    const disciplines = list(own(input, 'disciplines'), (entry) => enumValue(own(entry, 'kind'), DISCIPLINES));
    const goals = list(own(input, 'goals'), (entry) => goal(entry, referenceDate));
    const results = list(own(input, 'results'), (entry) => result(entry, referenceDate));
    const milestones = list(own(input, 'milestones'), (entry) => milestone(entry, referenceDate));
    const partnershipInterests = list(own(input, 'partnershipInterests'), (entry) =>
      enumValue(own(entry, 'kind'), PARTNERSHIPS),
    );
    if (disciplines.length) output.disciplines = [...new Set(disciplines)];
    if (goals.length) output.goals = goals;
    if (results.length) output.results = results;
    if (milestones.length) output.milestones = milestones;
    if (partnershipInterests.length) output.partnershipInterests = [...new Set(partnershipInterests)];
    return output;
  } catch {
    // Données hors contrat : ne jamais renvoyer un fragment potentiellement ambigu ni une erreur contenant l'entrée.
    return blank();
  }
}

/** Libellés de présentation uniquement; ils ne constituent ni statut validé ni rendu HTML. */
export function passportLabels(locale: PassportLocale) {
  if (locale === 'en') {
    return {
      status: 'Draft — not published',
      publicName: 'Chosen public display name',
      disciplines: 'Disciplines',
      goals: 'Declared goals',
      results: 'Declared results — not verified',
      milestones: 'Declared milestones',
      partnershipInterests: 'Partnership interests — no confirmed partnership',
      distanceMetres: 'Distance (m)',
      durationSeconds: 'Time (s)',
      targetDurationSeconds: 'Target time (s)',
      date: 'Event date',
      targetDate: 'Target date',
      discipline: {
        'road-running': 'Road running',
        'track-running': 'Track running',
        'trail-running': 'Trail running',
        'cross-country': 'Cross-country',
        'race-walking': 'Race walking',
      },
      method: { 'self-timed': 'Self-timed — declared', 'race-result-declared': 'Race result — declared' },
      state: { declared: 'Declared', 'to-review': 'To be reviewed' },
      source: {
        'athlete-statement': 'Athlete statement',
        'public-results-reference-declared': 'Public results reference — declared only',
      },
      milestone: {
        'first-event': 'First event',
        'distance-milestone': 'Distance milestone',
        'competitive-return': 'Return to competition',
      },
      partnership: {
        'seeking-product-testing': 'Interested in product testing',
        'seeking-event-support': 'Seeking event support',
        'seeking-sponsorship': 'Seeking sponsorship',
      },
    };
  }
  return {
    status: 'Brouillon — non publié',
    publicName: 'Nom public choisi',
    disciplines: 'Disciplines',
    goals: 'Objectifs déclarés',
    results: 'Résultats déclarés — non vérifiés',
    milestones: 'Jalons déclarés',
    partnershipInterests: 'Intérêts de partenariat — aucun partenariat confirmé',
    distanceMetres: 'Distance (m)',
    durationSeconds: 'Temps (s)',
    targetDurationSeconds: 'Temps cible (s)',
    date: 'Date de l’événement',
    targetDate: 'Date cible',
    discipline: {
      'road-running': 'Course sur route',
      'track-running': 'Course sur piste',
      'trail-running': 'Course en sentier',
      'cross-country': 'Cross-country',
      'race-walking': 'Marche athlétique',
    },
    method: {
      'self-timed': 'Chronométrage personnel — déclaré',
      'race-result-declared': 'Résultat de course — déclaré',
    },
    state: { declared: 'Déclaré', 'to-review': 'À vérifier' },
    source: {
      'athlete-statement': 'Déclaration de l’athlète',
      'public-results-reference-declared': 'Référence de résultats publics — déclarée seulement',
    },
    milestone: {
      'first-event': 'Premier événement',
      'distance-milestone': 'Jalon de distance',
      'competitive-return': 'Retour en compétition',
    },
    partnership: {
      'seeking-product-testing': 'Intérêt pour les essais de produits',
      'seeking-event-support': 'Recherche de soutien événementiel',
      'seeking-sponsorship': 'Recherche de commandite',
    },
  };
}
