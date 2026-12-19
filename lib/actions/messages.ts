'use server';

import { revalidatePath } from 'next/cache';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { envoyerMessage } from '@/lib/serveur/suivi';
import { usagerCourant } from '@/lib/serveur/vue';
import { texteDe, type EtatForm } from './formulaire';

export async function posterMessage(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour écrire.' };
  const correspondant = texteDe(formData, 'correspondant');
  const athlete = texteDe(formData, 'athlete');
  const coach = texteDe(formData, 'coach');
  const texte = texteDe(formData, 'texte');
  try {
    await envoyerMessage(
      usager.id,
      correspondant,
      usager.estAdmin,
      texte,
      undefined,
      athlete !== '' && coach !== '' ? { athleteId: athlete, coachId: coach } : undefined,
    );
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message, valeurs: { texte } };
    throw erreur;
  }
  if (correspondant !== '') revalidatePath(`/mon-espace/messages/${correspondant}`);
  revalidatePath('/administration/messages');
  return { reussi: true, message: 'Message envoyé.' };
}
