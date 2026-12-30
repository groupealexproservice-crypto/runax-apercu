'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { AVIS_MEMBRE_BLOQUE, validerCommentaire, validerSignalement } from '@/lib/domain/communaute';
import { suiteSure } from '@/lib/domain/comptes';
import { TYPES_CIBLE_DECISION } from '@/lib/domain/moderation';
import { getT } from '@/lib/i18n/messages';
import { adresseDansLaLangue, langueDeLaRequete } from '@/lib/i18n/serveur';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { bloquer, debloquer } from '@/lib/serveur/comptes';
import {
  basculerBravo as basculer,
  commenter as publierCommentaire,
  signaler,
  supprimerCommentaire as retirerCommentaire,
} from '@/lib/serveur/communaute';
import type { TypeCible } from '@/lib/serveur/modele';
import { autoriser } from '@/lib/serveur/limitation';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';
import { erreursPar, texteDe, valeursDe, type EtatForm } from './formulaire';
import { sousPanne } from './panne-stockage';

/**
 * Bravos, commentaires, signalements et blocages. Les réponses et les retours suivent la langue de la page d'où vient le
 * formulaire (messages/*.json, « community ») ; un commentaire ou une précision part tel qu'écrit. Après un refus, une
 * limite atteinte ou une session fermée, la réponse rend la saisie : rien n'est à réécrire.
 */
const UNE_HEURE = 60 * 60 * 1000;
const TYPES_CIBLE: readonly TypeCible[] = TYPES_CIBLE_DECISION;

/** Page d'une sortie partagée (chemin français, le même pour toutes les langues). */
function urlSortie(sortieId: string): string {
  return `/communaute/sorties/${encodeURIComponent(sortieId)}`;
}

/** Salue une sortie, ou retire le salut déjà donné. Sans session ou hors limite, rien ne change. */
export async function basculerBravo(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const sortieId = texteDe(formData, 'sortieId');
  return sousPanne({ sujet: 'geste' }, async (ecrire) => {
    const usager = await usagerCourant();
    if (usager && (await autoriser(`bravo:${usager.id}`, 300, UNE_HEURE))) {
      try {
        await ecrire(() => basculer(vueDe(usager), sortieId));
      } catch (erreur) {
        if (!(erreur instanceof ErreurMetier)) throw erreur;
      }
    }
    revalidatePath(urlSortie(sortieId));
    redirect(await adresseDansLaLangue(urlSortie(sortieId)));
  });
}

export async function commenterSortie(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const valeurs = valeursDe(formData, ['texte']);
  return sousPanne({ sujet: 'publication', valeurs }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager) return { message: t('community.comment.signIn'), valeurs };
    const validation = validerCommentaire(valeurs.texte ?? '', langue);
    if (!validation.ok) return { message: t('forms.fixFields'), erreurs: erreursPar(validation.erreurs), valeurs };
    const sortieId = texteDe(formData, 'sortieId');
    if (!(await autoriser(`commentaire:${usager.id}`, 60, UNE_HEURE))) {
      return { message: t('community.comment.rateLimited'), valeurs };
    }
    try {
      await ecrire(() => publierCommentaire(vueDe(usager), sortieId, valeurs.texte ?? ''));
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue), valeurs };
      throw erreur;
    }
    revalidatePath(urlSortie(sortieId));
    return { reussi: true, message: t('community.comment.published') };
  });
}

export async function supprimerCommentaire(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const sortieId = texteDe(formData, 'sortieId');
  return sousPanne({ sujet: 'suppression' }, async (ecrire) => {
    const usager = await usagerCourant();
    if (usager) {
      try {
        await ecrire(() => retirerCommentaire(vueDe(usager), sortieId, texteDe(formData, 'commentaireId')));
      } catch (erreur) {
        if (!(erreur instanceof ErreurMetier)) throw erreur;
      }
    }
    revalidatePath(urlSortie(sortieId));
    redirect(await adresseDansLaLangue(urlSortie(sortieId)));
  });
}

/**
 * Signale un contenu à l'équipe. La raison choisie est rendue avec les précisions après un refus : sinon la liste
 * reviendrait à sa première raison, et le second envoi partirait sous une raison que la personne n'a pas choisie.
 */
export async function signalerContenu(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const valeurs = valeursDe(formData, ['motif', 'precision']);
  return sousPanne({ sujet: 'signalement', valeurs }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager) return { message: t('community.report.signIn'), valeurs };
    const type = texteDe(formData, 'cibleType') as TypeCible;
    if (!TYPES_CIBLE.includes(type)) return { message: t('community.report.unknownType'), valeurs };
    const validation = validerSignalement(valeurs.motif ?? '', valeurs.precision ?? '', langue);
    if (!validation.ok) return { message: t('forms.fixFields'), erreurs: erreursPar(validation.erreurs), valeurs };
    if (!(await autoriser(`signalement:${usager.id}`, 30, UNE_HEURE))) {
      return { message: t('community.report.rateLimited'), valeurs };
    }
    const sortieId = texteDe(formData, 'sortieId');
    try {
      const resultat = await ecrire(() =>
        signaler(
          vueDe(usager),
          { type, id: texteDe(formData, 'cibleId'), sortieId: sortieId !== '' ? sortieId : null },
          valeurs.motif ?? '',
          valeurs.precision ?? '',
        ),
      );
      return { reussi: true, message: t(resultat === 'deja' ? 'community.report.already' : 'community.report.sent') };
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue), valeurs };
      throw erreur;
    }
  });
}

/**
 * Bloque un membre, depuis sa page ou celle d'une de ses sorties. Le blocage ferme ces deux pages à la personne : elle
 * revient au fil, qui confirme le blocage s'il a eu lieu et dit où le lever.
 */
export async function bloquerMembre(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return sousPanne({ sujet: 'blocage' }, async (ecrire) => {
    const usager = await usagerCourant();
    let retour = '/communaute';
    if (usager) {
      try {
        await ecrire(() => bloquer(usager.id, texteDe(formData, 'cibleId')));
        retour = `/communaute?avis=${AVIS_MEMBRE_BLOQUE}`;
      } catch (erreur) {
        if (!(erreur instanceof ErreurMetier)) throw erreur;
      }
    }
    revalidatePath('/communaute');
    redirect(await adresseDansLaLangue(retour));
  });
}

/** Le retour (un chemin français validé) se rend dans la langue de la page : Mon profil est traduit. */
export async function debloquerMembre(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const retour = suiteSure(texteDe(formData, 'retour'), '/mon-espace/profil');
  return sousPanne({ sujet: 'blocage' }, async (ecrire) => {
    const usager = await usagerCourant();
    if (usager) await ecrire(() => debloquer(usager.id, texteDe(formData, 'cibleId')));
    revalidatePath('/mon-espace/profil');
    redirect(await adresseDansLaLangue(retour));
  });
}
