/**
 * Avis de Mon espace (« Notifications » à l'écran) : ce qui se passe dans les clubs et les challenges collectifs d'une
 * personne. Un avis ne garde aucun texte, seulement ce dont il parle : il disparaît avec la sortie, le club ou le
 * challenge, et deux avis non lus ne disent jamais la même chose (cleAvis).
 *
 * Dans le site, tout est montré par défaut et se règle, sauf le rappel d'une semaine : il invite à courir, et attend
 * qu'on le demande. Un courriel ne part que sur demande, pour ce qui presse, et ne donne aucun détail
 * (lib/serveur/courriel/gabarits.ts, « avis-club »).
 */
import { instantDe, jourDans } from './fuseaux';
import { ajouterJoursIso } from './validation';

export const TYPES_AVIS = [
  'sortie-nouvelle',
  'sortie-modifiee',
  'sortie-annulee',
  'sortie-rappel',
  'publication',
  'club-role',
  'club-retrait',
  'challenge-depart',
  'challenge-semaine',
  'challenge-reglement',
  'challenge-rappel',
] as const;
export type TypeAvis = (typeof TYPES_AVIS)[number];
export type TypeAvisChallenge = Extract<TypeAvis, `challenge-${string}`>;
export type TypeAvisClub = Exclude<TypeAvis, TypeAvisChallenge>;

/** Avis qui parlent d'une semaine de leur challenge. */
export const AVIS_DE_SEMAINE: readonly TypeAvis[] = ['challenge-semaine', 'challenge-rappel'];

/** Ce dont parle un avis : un club et, s'il y a lieu, sa sortie ; ou un challenge et, s'il y a lieu, sa semaine. */
export type SujetAvis =
  | { type: TypeAvisClub; clubId: string; evenementId: string | null }
  | { type: TypeAvisChallenge; campagneId: string; periodeId: string | null };

/** Réglages d'une personne, valables pour tous ses clubs et tous ses challenges. */
export interface ReglagesAvis {
  /** Une sortie vient d'être proposée. */
  nouvellesSorties: boolean;
  /** Une sortie où elle a répondu change, ou est annulée. */
  changements: boolean;
  /** La veille d'une sortie où elle a répondu « oui » ou « peut-être ». */
  rappels: boolean;
  publications: boolean;
  /** Le départ d'un challenge, et chaque semaine validée. */
  challenges: boolean;
  /** Avant la fin d'une semaine de challenge qu'elle n'a pas encore validée. */
  rappelsChallenge: boolean;
  /** Un courriel en plus, pour les changements et les rappels. */
  courriel: boolean;
}

export const REGLAGES_PAR_DEFAUT: ReglagesAvis = {
  nouvellesSorties: true,
  changements: true,
  rappels: true,
  publications: true,
  challenges: true,
  rappelsChallenge: false,
  courriel: false,
};

/**
 * Réglage qui commande chaque avis ; null pour ce qui est toujours dit : la place de la personne dans un club, et un
 * nouveau règlement, qui change ce à quoi elle a dit oui.
 */
const REGLAGE_DU_TYPE: Readonly<Record<TypeAvis, Exclude<keyof ReglagesAvis, 'courriel'> | null>> = {
  'sortie-nouvelle': 'nouvellesSorties',
  'sortie-modifiee': 'changements',
  'sortie-annulee': 'changements',
  'sortie-rappel': 'rappels',
  publication: 'publications',
  'club-role': null,
  'club-retrait': null,
  'challenge-depart': 'challenges',
  'challenge-semaine': 'challenges',
  'challenge-reglement': null,
  'challenge-rappel': 'rappelsChallenge',
};

/** Avis qu'un club coupé n'envoie plus. Une sortie où la personne a répondu la concerne toujours. */
const COUPES_AVEC_LE_CLUB: readonly TypeAvis[] = ['sortie-nouvelle', 'publication'];
/** Ce qu'un courriel peut annoncer : une sortie ou un règlement change, une sortie s'annule ou approche, une semaine finit. */
export const PRESSANTS: readonly TypeAvis[] = [
  'sortie-modifiee',
  'sortie-annulee',
  'sortie-rappel',
  'challenge-reglement',
  'challenge-rappel',
];

export function avisVoulu(type: TypeAvis, reglages: ReglagesAvis, clubEcoute: boolean): boolean {
  const reglage = REGLAGE_DU_TYPE[type];
  if (reglage !== null && !reglages[reglage]) return false;
  return clubEcoute || !COUPES_AVEC_LE_CLUB.includes(type);
}

export function courrielVoulu(type: TypeAvis, reglages: ReglagesAvis): boolean {
  return reglages.courriel && PRESSANTS.includes(type) && avisVoulu(type, reglages, true);
}

/** Ce que dit l'avis, en une clé : sa nature, et le plus précis de ce dont il parle. */
export function cleAvis(sujet: SujetAvis): string {
  const cible = 'clubId' in sujet ? (sujet.evenementId ?? sujet.clubId) : (sujet.periodeId ?? sujet.campagneId);
  return `${sujet.type}:${cible}`;
}

/** Jours pendant lesquels un départ s'annonce encore, si le serveur était arrêté le premier. */
const RETARD_DU_DEPART_JOURS = 2;

export function departAAnnoncer(debut: string, fuseau: string, maintenant: Date): boolean {
  const jour = jourDans(maintenant, fuseau);
  return jour >= debut && jour <= ajouterJoursIso(debut, RETARD_DU_DEPART_JOURS);
}

/**
 * Vrai quand le rappel d'une semaine peut partir : son avant-dernier jour ou son dernier, à une heure où un courriel ne
 * réveille personne, dans le fuseau du challenge.
 */
export function rappelDeSemaineDu(
  { debut, fin }: { debut: string; fin: string },
  fuseau: string,
  maintenant: Date,
): boolean {
  const jour = jourDans(maintenant, fuseau);
  const premier = [debut, ajouterJoursIso(fin, -1)].sort().at(-1) ?? fin;
  if (jour < premier || jour > fin) return false;
  const instant = maintenant.toISOString();
  return instant >= instantDe(jour, '09:00', fuseau) && instant < instantDe(jour, '21:00', fuseau);
}
