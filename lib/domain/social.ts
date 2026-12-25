/**
 * Clubs, challenges et événements. Les classements ne lisent que des sorties explicitement partagées.
 * Aucun membre ni aucun rang n'est inventé.
 */

import { defaultLocale, type Locale } from '@/lib/i18n/locales';
import { getT, type MessageKey } from '@/lib/i18n/messages';
import { NOMS_DU_SITE } from './comptes';
import { sansDoublons, type SortieDeSource } from './doublons';
import type { SportSortie } from './sorties';
import { echec, nettoyerTexte, reussi, type Resultat } from './validation';

export const NOM_SOCIAL_MAX = 80;
export const DESCRIPTION_SOCIALE_MAX = 500;

export interface SortieClassement extends SortieDeSource {
  auteurId: string;
  sport: SportSortie;
  partage: 'prive' | 'membres';
  masquee: boolean;
}

export interface RangDistance {
  usagerId: string;
  distanceM: number;
  sorties: number;
}

/**
 * Un club, un challenge ou un événement ne reprend pas le nom du site (BENEX, RUNAX) : il passerait pour officiel.
 * Les accents, les espaces et la ponctuation ne suffisent pas à le contourner (« B.E.N.E.X », « Rünax »).
 */
export function reprendNomDuSite(texte: string): boolean {
  const compact = texte
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  return NOMS_DU_SITE.some((nom) => compact.includes(nom));
}

export function validerNomSocial(brut: string, champ: string): Resultat<string> {
  const nom = nettoyerTexte(brut);
  if (nom.length < 3 || nom.length > NOM_SOCIAL_MAX) {
    return echec([{ champ, message: `Indiquez un nom de 3 à ${NOM_SOCIAL_MAX} caractères.` }]);
  }
  if (champ !== 'lieu' && reprendNomDuSite(nom)) {
    return echec([{ champ, message: 'Ce nom reprend le nom du site, qui lui est réservé. Choisissez-en un autre.' }]);
  }
  return reussi(nom);
}

export function validerDescriptionSociale(brut: string): Resultat<string> {
  const description = nettoyerTexte(brut, true);
  if (description.length > DESCRIPTION_SOCIALE_MAX) {
    return echec([{ champ: 'description', message: `La description tient en ${DESCRIPTION_SOCIALE_MAX} caractères.` }]);
  }
  return reussi(description);
}

/**
 * Avis montré en haut de la page où la personne arrive, quand celle d'où elle vient n'existe plus pour elle. L'adresse
 * n'en porte que le code (« ?avis=parti »).
 */
const AVIS_SOCIAL = {
  supprime: 'social.deleted',
  parti: 'social.left',
  'club-supprime': 'social.clubLeftDeleted',
  bienvenue: 'clubs.joined',
  'club-quitte': 'clubs.left',
} as const satisfies Record<string, MessageKey>;
export type CodeAvisSocial = keyof typeof AVIS_SOCIAL;

/** Texte de l'avis dans la langue demandée, ou null si le code est absent, inconnu ou répété. */
export function avisSocial(code: unknown, langue: Locale = defaultLocale): string | null {
  if (typeof code !== 'string' || !Object.hasOwn(AVIS_SOCIAL, code)) return null;
  return getT(langue)(AVIS_SOCIAL[code as CodeAvisSocial]);
}

/**
 * Kilomètres courus et partagés par membre, sur la période demandée. Une marche ou une sortie à vélo ne compte pas, et
 * une même sortie partagée deux fois compte une fois. Une sortie privée, masquée, ou d'une personne hors de la liste,
 * n'entre jamais dans le classement.
 */
export function classementDistance(
  membres: readonly string[],
  sorties: readonly SortieClassement[],
  debut: string,
  fin: string,
): RangDistance[] {
  const autorises = new Set(membres);
  const parMembre = new Map<string, SortieClassement[]>();
  for (const sortie of sorties) {
    if (sortie.sport !== 'course' || sortie.partage !== 'membres' || sortie.masquee) continue;
    if (!autorises.has(sortie.auteurId)) continue;
    if (sortie.date < debut || sortie.date > fin) continue;
    parMembre.set(sortie.auteurId, [...(parMembre.get(sortie.auteurId) ?? []), sortie]);
  }
  const totaux = [...parMembre].map(([usagerId, partagees]): RangDistance => {
    const comptees = sansDoublons(partagees);
    return {
      usagerId,
      distanceM: comptees.reduce((total, sortie) => total + sortie.distanceM, 0),
      sorties: comptees.length,
    };
  });
  return totaux.sort((a, b) => b.distanceM - a.distanceM || a.usagerId.localeCompare(b.usagerId));
}
