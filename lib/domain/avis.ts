/**
 * Avis de Mon espace (« Notifications » à l'écran) : ce qui se passe dans les clubs d'une personne. Un avis ne garde
 * aucun texte, seulement ce dont il parle : il disparaît avec la sortie ou le club, et deux avis non lus ne disent jamais
 * la même chose (cleAvis).
 *
 * Dans le site, tout est montré par défaut et se règle. Un courriel ne part que sur demande, pour ce qui presse, et ne
 * donne aucun détail (lib/serveur/courriel/gabarits.ts, « avis-club »).
 */
export const TYPES_AVIS = [
  'sortie-nouvelle',
  'sortie-modifiee',
  'sortie-annulee',
  'sortie-rappel',
  'publication',
  'club-role',
  'club-retrait',
] as const;
export type TypeAvis = (typeof TYPES_AVIS)[number];

/** Réglages d'une personne, valables pour tous ses clubs. */
export interface ReglagesAvis {
  /** Une sortie vient d'être proposée. */
  nouvellesSorties: boolean;
  /** Une sortie où elle a répondu change, ou est annulée. */
  changements: boolean;
  /** La veille d'une sortie où elle a répondu « oui » ou « peut-être ». */
  rappels: boolean;
  publications: boolean;
  /** Un courriel en plus, pour les changements et les rappels. */
  courriel: boolean;
}

export const REGLAGES_PAR_DEFAUT: ReglagesAvis = {
  nouvellesSorties: true,
  changements: true,
  rappels: true,
  publications: true,
  courriel: false,
};

/** Réglage qui commande chaque avis ; null pour ce qui touche à la place de la personne dans le club. */
const REGLAGE_DU_TYPE: Readonly<Record<TypeAvis, Exclude<keyof ReglagesAvis, 'courriel'> | null>> = {
  'sortie-nouvelle': 'nouvellesSorties',
  'sortie-modifiee': 'changements',
  'sortie-annulee': 'changements',
  'sortie-rappel': 'rappels',
  publication: 'publications',
  'club-role': null,
  'club-retrait': null,
};

/** Avis qu'un club coupé n'envoie plus. Une sortie où la personne a répondu la concerne toujours. */
const COUPES_AVEC_LE_CLUB: readonly TypeAvis[] = ['sortie-nouvelle', 'publication'];
/** Ce qu'un courriel peut annoncer : une sortie attendue change, s'annule ou approche. */
export const PRESSANTS: readonly TypeAvis[] = ['sortie-modifiee', 'sortie-annulee', 'sortie-rappel'];

export function avisVoulu(type: TypeAvis, reglages: ReglagesAvis, clubEcoute: boolean): boolean {
  const reglage = REGLAGE_DU_TYPE[type];
  if (reglage !== null && !reglages[reglage]) return false;
  return clubEcoute || !COUPES_AVEC_LE_CLUB.includes(type);
}

export function courrielVoulu(type: TypeAvis, reglages: ReglagesAvis): boolean {
  return reglages.courriel && PRESSANTS.includes(type) && avisVoulu(type, reglages, true);
}

/** Ce que dit l'avis, en une clé : sa nature, et la sortie ou le club dont il parle. */
export function cleAvis(type: TypeAvis, cible: { clubId: string; evenementId: string | null }): string {
  return `${type}:${cible.evenementId ?? cible.clubId}`;
}
