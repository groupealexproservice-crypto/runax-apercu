/** Avis d'un coach sur un test, une comparaison ou un rapport de la personne qu'il suit. Fonctions pures. */
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { echec, nettoyerTexte, reussi, type ErreurChamp, type Resultat } from './validation';

export const AVIS_REVUE = ['valide', 'a-refaire', 'commentaire'] as const;
export type AvisRevue = (typeof AVIS_REVUE)[number];

export const OBJETS_REVUE = ['test', 'comparaison', 'rapport'] as const;
export type ObjetRevue = (typeof OBJETS_REVUE)[number];

export const COMMENTAIRE_REVUE_MAX = 1000;

export interface AvisDonne {
  avis: AvisRevue;
  commentaire: string;
}

/** « Bon pour moi » se suffit ; faire revoir ou commenter demande d'expliquer. */
export function validerAvis(saisie: { avis: string; commentaire: string }, langue: Locale): Resultat<AvisDonne> {
  const t = getT(langue);
  const erreurs: ErreurChamp[] = [];
  const avis = AVIS_REVUE.find((possible) => possible === saisie.avis);
  if (!avis) erreurs.push({ champ: 'avis', message: t('lab.errors.opinion') });
  const commentaire = nettoyerTexte(saisie.commentaire, true);
  if (commentaire === '' && avis !== undefined && avis !== 'valide') {
    erreurs.push({ champ: 'commentaire', message: t('lab.errors.comment') });
  }
  if ([...commentaire].length > COMMENTAIRE_REVUE_MAX) {
    erreurs.push({ champ: 'commentaire', message: t('lab.errors.tooLong', { max: COMMENTAIRE_REVUE_MAX }) });
  }
  return erreurs.length > 0 || !avis ? echec(erreurs) : reussi({ avis, commentaire });
}
