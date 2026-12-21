'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { suiteSure } from '@/lib/domain/comptes';
import { adresseDansLaLangue } from '@/lib/i18n/serveur';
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

const UNE_HEURE = 60 * 60 * 1000;
const TYPES_CIBLE: readonly TypeCible[] = ['sortie', 'commentaire', 'membre'];

function urlSortie(sortieId: string): string {
  return `/communaute/sorties/${encodeURIComponent(sortieId)}`;
}

/** Salue une sortie, ou retire le salut déjà donné. Sans session ou hors limite, rien ne change. */
export async function basculerBravo(formData: FormData): Promise<void> {
  const sortieId = texteDe(formData, 'sortieId');
  const usager = await usagerCourant();
  if (usager && (await autoriser(`bravo:${usager.id}`, 300, UNE_HEURE))) {
    try {
      await basculer(vueDe(usager), sortieId);
    } catch (erreur) {
      if (!(erreur instanceof ErreurMetier)) throw erreur;
    }
  }
  revalidatePath(urlSortie(sortieId));
  redirect(urlSortie(sortieId));
}

export async function commenterSortie(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour commenter.' };
  const sortieId = texteDe(formData, 'sortieId');
  if (!(await autoriser(`commentaire:${usager.id}`, 60, UNE_HEURE))) {
    return { message: 'Vous avez publié beaucoup de commentaires en peu de temps. Réessayez plus tard.' };
  }
  try {
    await publierCommentaire(vueDe(usager), sortieId, texteDe(formData, 'texte'));
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) {
      return { erreurs: { texte: erreur.message }, message: erreur.message, valeurs: valeursDe(formData, ['texte']) };
    }
    throw erreur;
  }
  revalidatePath(urlSortie(sortieId));
  return { reussi: true, message: 'Commentaire publié.' };
}

export async function supprimerCommentaire(formData: FormData): Promise<void> {
  const sortieId = texteDe(formData, 'sortieId');
  const usager = await usagerCourant();
  if (usager) {
    try {
      await retirerCommentaire(vueDe(usager), sortieId, texteDe(formData, 'commentaireId'));
    } catch (erreur) {
      if (!(erreur instanceof ErreurMetier)) throw erreur;
    }
  }
  revalidatePath(urlSortie(sortieId));
  redirect(urlSortie(sortieId));
}

export async function signalerContenu(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour signaler un contenu.' };
  const type = texteDe(formData, 'cibleType') as TypeCible;
  if (!TYPES_CIBLE.includes(type)) return { message: 'Ce contenu ne peut pas être signalé.' };
  if (!(await autoriser(`signalement:${usager.id}`, 30, UNE_HEURE))) {
    return { message: 'Vous avez envoyé beaucoup de signalements. Réessayez plus tard.' };
  }
  const sortieId = texteDe(formData, 'sortieId');
  const valeurs = valeursDe(formData, ['precision']);
  try {
    const resultat = await signaler(
      vueDe(usager),
      { type, id: texteDe(formData, 'cibleId'), sortieId: sortieId !== '' ? sortieId : null },
      texteDe(formData, 'motif'),
      texteDe(formData, 'precision'),
    );
    if (resultat === 'deja') {
      return { reussi: true, message: 'Vous avez déjà signalé ce contenu. L’équipe RUNAX l’examinera.' };
    }
    return { reussi: true, message: 'Merci. Le signalement a été envoyé à l’équipe RUNAX.' };
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) {
      return { erreurs: erreursPar([{ champ: 'motif', message: erreur.message }]), message: erreur.message, valeurs };
    }
    throw erreur;
  }
}

export async function bloquerMembre(formData: FormData): Promise<void> {
  const retour = suiteSure(texteDe(formData, 'retour'), '/communaute');
  const usager = await usagerCourant();
  if (usager) {
    try {
      await bloquer(usager.id, texteDe(formData, 'cibleId'));
    } catch (erreur) {
      if (!(erreur instanceof ErreurMetier)) throw erreur;
    }
  }
  revalidatePath('/communaute');
  redirect(retour);
}

/** Le retour (un chemin français validé) se rend dans la langue de la page : Mon profil est traduit. */
export async function debloquerMembre(formData: FormData): Promise<void> {
  const retour = suiteSure(texteDe(formData, 'retour'), '/mon-espace/profil');
  const usager = await usagerCourant();
  if (usager) await debloquer(usager.id, texteDe(formData, 'cibleId'));
  revalidatePath('/mon-espace/profil');
  redirect(await adresseDansLaLangue(retour));
}
