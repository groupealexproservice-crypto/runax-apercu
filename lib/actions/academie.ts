'use server';

import { revalidatePath } from 'next/cache';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { enregistrerProgressionAcademie } from '@/lib/serveur/suivi';
import { usagerCourant } from '@/lib/serveur/vue';
import { texteDe, type EtatForm } from './formulaire';

export async function marquerModuleLu(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour enregistrer votre progression.' };
  try {
    await enregistrerProgressionAcademie(usager.id, texteDe(formData, 'module'));
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message };
    throw erreur;
  }
  revalidatePath('/mon-espace/academie');
  revalidatePath('/mon-espace');
  return { reussi: true, message: 'Module marqué comme lu.' };
}
