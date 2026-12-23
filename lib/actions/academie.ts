'use server';

import { revalidatePath } from 'next/cache';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { enregistrerProgressionAcademie } from '@/lib/serveur/suivi';
import { usagerCourant } from '@/lib/serveur/vue';
import { texteDe, type EtatForm } from './formulaire';

export async function marquerModuleLu(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const usager = await usagerCourant();
  if (!usager) return { message: t('academy.signIn') };
  try {
    await enregistrerProgressionAcademie(usager.id, texteDe(formData, 'module'));
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
    throw erreur;
  }
  revalidatePath('/mon-espace/academie');
  revalidatePath('/mon-espace');
  return { reussi: true, message: t('academy.done') };
}
