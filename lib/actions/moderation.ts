'use server';

import { revalidatePath } from 'next/cache';
import { validerContestation } from '@/lib/domain/moderation';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { autoriser } from '@/lib/serveur/limitation';
import { contesterDecision } from '@/lib/serveur/moderation';
import { usagerCourant } from '@/lib/serveur/vue';
import { erreursPar, MESSAGE_CORRIGER, texteDe, valeursDe, type EtatForm } from './formulaire';

const UNE_HEURE = 60 * 60 * 1000;

/** Contestation d'une décision de modération par l'auteur du contenu (Mon espace › Modération). */
export async function contesterUneDecision(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour contester une décision.' };
  const valeurs = valeursDe(formData, ['texte']);
  const validation = validerContestation(valeurs.texte ?? '');
  if (!validation.ok) return { message: MESSAGE_CORRIGER, erreurs: erreursPar(validation.erreurs), valeurs };
  if (!(await autoriser(`contestation:${usager.id}`, 20, UNE_HEURE))) {
    return { message: 'Vous avez envoyé beaucoup de contestations. Réessayez plus tard.', valeurs };
  }
  try {
    await contesterDecision(usager.id, texteDe(formData, 'decisionId'), valeurs.texte ?? '');
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message, valeurs };
    throw erreur;
  }
  revalidatePath('/mon-espace/moderation');
  return {
    reussi: true,
    message: 'Contestation envoyée. L’équipe BENEX ATHLETIC l’examinera et vous répondra sur cette page.',
  };
}
