'use server';

import { revalidatePath } from 'next/cache';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { traiterSignalement, type DecisionSignalement } from '@/lib/serveur/communaute';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';
import { texteDe, type EtatForm } from './formulaire';

const DECISIONS: readonly DecisionSignalement[] = ['masquer', 'retablir', 'classer'];

export async function appliquerDecision(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager?.estAdmin) return { message: 'Action réservée à l’équipe RUNAX.' };
  const decision = texteDe(formData, 'decision') as DecisionSignalement;
  if (!DECISIONS.includes(decision)) return { message: 'Décision inconnue.' };
  try {
    await traiterSignalement(vueDe(usager), texteDe(formData, 'signalementId'), decision);
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message };
    throw erreur;
  }
  revalidatePath('/administration/signalements');
  revalidatePath('/communaute');
  return { reussi: true, message: 'Décision enregistrée.' };
}
