'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { suiteSure } from '@/lib/domain/comptes';
import type { TypeCible } from '@/lib/serveur/modele';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { bloquer, debloquer } from '@/lib/serveur/comptes';
import {
  basculerBravo as basculer,
  commenter as publierCommentaire,
  signaler,
  supprimerCommentaire as retirerCommentaire,
} from '@/lib/serveur/communaute';
import { autoriser } from '@/lib/serveur/limitation';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';
import { texteDe, type EtatForm } from './formulaire';

const UNE_HEURE = 60 * 60 * 1000;

function sortieUrl(sortieId: string): string {
  return `/communaute/sorties/${encodeURIComponent(sortieId)}`;
}

/** Salue une sortie. Sans session ou hors limite, rien ne change et la page revient à son état. */
export async function basculerBravo(formData: FormData): Promise<void> {
  const sortieId = texteDe(formData, 'sortieId');
  const usager = await usagerCourant();
  if (usager && autoriser(`bravo:${usager.id}`, 300, UNE_HEURE)) {
    try {
      await basculer(vueDe(usager), sortieId);
    } catch (erreur) {
      if (!(erreur instanceof ErreurMetier)) throw erreur;
    }
  }
  revalidatePath(sortieUrl(sortieId));
  redirect(sortieUrl(sortieId));
}

export async function commenterSortie(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour commenter.' };
  if (!autoriser(`commentaire:${usager.id}`, 60, UNE_HEURE)) {
    return { message: 'Vous avez publié beaucoup de commentaires en peu de temps. Réessayez plus tard.' };
  }
  const sortieId = texteDe(formData, 'sortieId');
  try {
    await publierCommentaire(vueDe(usager), sortieId, texteDe(formData, 'texte'));
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { erreurs: { texte: erreur.message }, message: erreur.message };
    throw erreur;
  }
  revalidatePath(sortieUrl(sortieId));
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
  revalidatePath(sortieUrl(sortieId));
  redirect(sortieUrl(sortieId));
}

const TYPES_CIBLE: readonly TypeCible[] = ['sortie', 'commentaire', 'membre'];

export async function signalerContenu(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour signaler un contenu.' };
  const type = texteDe(formData, 'cibleType') as TypeCible;
  if (!TYPES_CIBLE.includes(type)) return { message: 'Ce contenu ne peut pas être signalé.' };
  if (!autoriser(`signalement:${usager.id}`, 30, UNE_HEURE)) {
    return { message: 'Vous avez envoyé beaucoup de signalements. Réessayez plus tard.' };
  }
  const sortieIdBrut = texteDe(formData, 'sortieId');
  try {
    const resultat = await signaler(
      vueDe(usager),
      { type, id: texteDe(formData, 'cibleId'), sortieId: sortieIdBrut !== '' ? sortieIdBrut : null },
      texteDe(formData, 'motif'),
      texteDe(formData, 'precision'),
    );
    if (resultat === 'deja') {
      return { reussi: true, message: 'Vous avez déjà signalé ce contenu. L’équipe RUNAX l’examinera.' };
    }
    return { reussi: true, message: 'Merci. Le signalement a été envoyé à l’équipe RUNAX.' };
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { erreurs: { motif: erreur.message }, message: erreur.message };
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

export async function debloquerMembre(formData: FormData): Promise<void> {
  const retour = suiteSure(texteDe(formData, 'retour'), '/mon-espace/profil');
  const usager = await usagerCourant();
  if (usager) await debloquer(usager.id, texteDe(formData, 'cibleId'));
  revalidatePath('/mon-espace/profil');
  redirect(retour);
}
