/**
 * Règles de visibilité et d'interaction de la communauté : qui voit quoi, qui peut réagir, bloquer, signaler.
 * Fonctions pures, sans lecture de données : l'appelant fournit les blocages et la vue de la personne.
 *
 * Règles de base :
 * - rien n'est visible sans être connecté, sauf le message d'accueil de la communauté ;
 * - une sortie n'entre dans le fil qu'après un partage explicite, et jamais si elle est masquée ;
 * - un blocage coupe la vue dans les deux sens ;
 * - un profil n'est consultable que s'il est public.
 */

import { defaultLocale, type Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { echec, nettoyerTexte, reussi, type ErreurChamp, type Resultat } from './validation';

export const COMMENTAIRE_MAX = 500;
export const PRECISION_MAX = 500;
export const TAILLE_PAGE = 20;
/** Code de l'avis montré sur le fil après un blocage (« /communaute?avis=… »). */
export const AVIS_MEMBRE_BLOQUE = 'membre-bloque';

export interface Blocage {
  auteurId: string;
  cibleId: string;
}

/** La personne qui consulte : identifiant du compte (ou null si anonyme) et droits d'administration. */
export interface Vue {
  usagerId: string | null;
  estAdmin: boolean;
}

export interface SortieVisibilite {
  auteurId: string;
  partage: 'prive' | 'membres';
  masquee: boolean;
  /** Vrai seulement si la sortie fait l'objet d'un signalement ouvert (seul cas où l'équipe la consulte si elle est privée). */
  signalee?: boolean;
}

export interface CommentaireVisibilite {
  auteurId: string;
  masque: boolean;
  /** Suspendu par la reprise d'une sauvegarde ; null s'il est en place. */
  suspenduLe: string | null;
  /** Un signalement ouvert le vise, lui : l'équipe doit alors le lire. */
  signale?: boolean;
}

export interface ProfilVisibilite {
  id: string;
  profilPublic: boolean;
}

export const MOTIFS_SIGNALEMENT = [
  { id: 'inapproprie', libelle: 'Contenu inapproprié ou offensant' },
  { id: 'harcelement', libelle: 'Harcèlement ou menace' },
  { id: 'donnees', libelle: 'Renseignements personnels publiés' },
  { id: 'spam', libelle: 'Spam ou publicité' },
  { id: 'autre', libelle: 'Autre raison' },
] as const;

export type MotifSignalement = (typeof MOTIFS_SIGNALEMENT)[number]['id'];

/** Les mêmes raisons en anglais, une par identifiant, vérifiées au typage (à relire : docs/a-confirmer.md, point 7). */
const MOTIFS_ANGLAIS: Readonly<Record<MotifSignalement, string>> = {
  inapproprie: 'Inappropriate or offensive content',
  harcelement: 'Harassment or threat',
  donnees: 'Personal information published',
  spam: 'Spam or advertising',
  autre: 'Other reason',
};

/** Raison d'un signalement dans la langue de la page ; « autre raison » si elle n'existe pas (ou plus). */
export function libelleMotif(id: string, langue: Locale): string {
  const motif = MOTIFS_SIGNALEMENT.find((m) => m.id === id);
  if (langue === 'en') return MOTIFS_ANGLAIS[motif?.id ?? 'autre'];
  return motif?.libelle ?? 'Autre raison';
}

export function estConnecte(vue: Vue): boolean {
  return vue.usagerId !== null;
}

export function blocageEntre(blocages: Blocage[], a: string, b: string): boolean {
  return blocages.some((x) => (x.auteurId === a && x.cibleId === b) || (x.auteurId === b && x.cibleId === a));
}

/** Entre dans le fil : partagée avec les membres, non masquée, auteur non bloqué. */
export function estDansLeFil(sortie: SortieVisibilite, vue: Vue, blocages: Blocage[]): boolean {
  if (vue.usagerId === null) return false;
  if (sortie.partage !== 'membres' || sortie.masquee) return false;
  return !blocageEntre(blocages, vue.usagerId, sortie.auteurId);
}

/**
 * Page d'une sortie : l'auteur la voit toujours ; les autres seulement si elle est dans le fil.
 * L'équipe voit une sortie partagée (y compris masquée) et une sortie privée seulement si elle est signalée.
 */
export function sortieVisible(sortie: SortieVisibilite, vue: Vue, blocages: Blocage[]): boolean {
  if (vue.usagerId !== null && sortie.auteurId === vue.usagerId) return true;
  if (vue.estAdmin && (sortie.partage === 'membres' || sortie.signalee === true)) return true;
  return estDansLeFil(sortie, vue, blocages);
}

/** Son auteur le lit toujours. Suspendu, il n'est lu par personne d'autre, sauf par l'équipe sous un signalement ouvert. */
export function commentaireVisible(commentaire: CommentaireVisibilite, vue: Vue, blocages: Blocage[]): boolean {
  if (vue.usagerId !== null && commentaire.auteurId === vue.usagerId) return true;
  if (commentaire.suspenduLe !== null) return vue.estAdmin && commentaire.signale === true;
  if (vue.estAdmin) return true;
  if (vue.usagerId === null || commentaire.masque) return false;
  return !blocageEntre(blocages, vue.usagerId, commentaire.auteurId);
}

export function profilVisible(profil: ProfilVisibilite, vue: Vue, blocages: Blocage[]): boolean {
  if (vue.usagerId !== null && profil.id === vue.usagerId) return true;
  if (vue.usagerId === null || !profil.profilPublic) return false;
  return !blocageEntre(blocages, vue.usagerId, profil.id);
}

export function peutBravo(vue: Vue, sortie: SortieVisibilite, blocages: Blocage[]): boolean {
  return (
    vue.usagerId !== null && sortie.auteurId !== vue.usagerId && !sortie.masquee && estDansLeFil(sortie, vue, blocages)
  );
}

export function peutCommenter(vue: Vue, sortie: SortieVisibilite, blocages: Blocage[]): boolean {
  if (vue.usagerId === null || sortie.masquee) return false;
  if (sortie.auteurId === vue.usagerId) return true;
  return estDansLeFil(sortie, vue, blocages);
}

export function peutSupprimerCommentaire(vue: Vue, commentaire: CommentaireVisibilite): boolean {
  if (vue.estAdmin) return true;
  return vue.usagerId !== null && commentaire.auteurId === vue.usagerId;
}

export function peutSignaler(vue: Vue, auteurId: string): boolean {
  return vue.usagerId !== null && auteurId !== vue.usagerId;
}

export function peutBloquer(vue: Vue, cibleId: string): boolean {
  return vue.usagerId !== null && cibleId !== vue.usagerId;
}

/** Texte d'un commentaire ; ses refus (messages/*.json, « community ») sont rendus dans la langue demandée. */
export function validerCommentaire(brut: string, langue: Locale = defaultLocale): Resultat<string> {
  const t = getT(langue);
  const texte = nettoyerTexte(brut, true);
  if (texte.length === 0) return echec([{ champ: 'texte', message: t('community.comment.errors.missing') }]);
  if ([...texte].length > COMMENTAIRE_MAX) {
    return echec([{ champ: 'texte', message: t('community.comment.errors.tooLong', { max: COMMENTAIRE_MAX }) }]);
  }
  return reussi(texte);
}

/** Raison et précisions d'un signalement ; chaque refus vise son champ, dans la langue demandée. */
export function validerSignalement(
  motif: string,
  precision: string,
  langue: Locale = defaultLocale,
): Resultat<{ motif: MotifSignalement; precision: string }> {
  const t = getT(langue);
  const erreurs: ErreurChamp[] = [];
  const motifValide = MOTIFS_SIGNALEMENT.find((m) => m.id === motif);
  if (!motifValide) erreurs.push({ champ: 'motif', message: t('community.report.errors.reason') });
  const texte = nettoyerTexte(precision, true);
  if ([...texte].length > PRECISION_MAX) {
    erreurs.push({ champ: 'precision', message: t('community.report.errors.detailsTooLong', { max: PRECISION_MAX }) });
  }
  if (motifValide?.id === 'autre' && texte.length < 5) {
    erreurs.push({ champ: 'precision', message: t('community.report.errors.detailsMissing') });
  }
  if (erreurs.length > 0 || !motifValide) return echec(erreurs);
  return reussi({ motif: motifValide.id, precision: texte });
}

export interface Page<T> {
  elements: T[];
  page: number;
  pages: number;
}

/** Découpe une liste en pages de TAILLE_PAGE éléments. Une page hors limite est ramenée à la plus proche. */
export function paginer<T>(elements: T[], page: number, taille = TAILLE_PAGE): Page<T> {
  const pages = Math.max(1, Math.ceil(elements.length / taille));
  const numero = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  return {
    elements: elements.slice((numero - 1) * taille, numero * taille),
    page: numero,
    pages,
  };
}
