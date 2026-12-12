'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { parametresDepuisChamps } from '@/lib/domain/plans-enregistres';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { enregistrerPlanPour, supprimerPlanDe } from '@/lib/serveur/plans-enregistres';
import { usagerCourant } from '@/lib/serveur/vue';
import { texteDe, type EtatForm } from './formulaire';

/** Enregistre le plan affiché, à partir de ses paramètres : le serveur le régénère et le vérifie. */
export async function enregistrerPlan(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour enregistrer un plan dans Mon espace.' };

  const analyse = parametresDepuisChamps({
    discipline: texteDe(formData, 'discipline'),
    objectif: texteDe(formData, 'objectif'),
    niveau: texteDe(formData, 'niveau'),
    semaines: texteDe(formData, 'semaines'),
    joursDisponibles: formData.getAll('jours').map((valeur) => (typeof valeur === 'string' ? valeur : '')),
    sortieLongueJour: texteDe(formData, 'sortieLongueJour'),
    dureeDepartMin: texteDe(formData, 'dureeDepartMin'),
  });
  if ('erreur' in analyse) return { message: analyse.erreur };

  try {
    await enregistrerPlanPour(usager.id, analyse.parametres);
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message };
    throw erreur;
  }
  revalidatePath('/mon-espace/plans');
  return { reussi: true, message: 'Plan enregistré dans Mon espace.' };
}

/** Supprime un plan de la personne connectée. Un plan qui n'est pas le sien ne peut pas être supprimé. */
export async function supprimerMonPlan(formData: FormData): Promise<void> {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/mon-espace/plans');
  try {
    await supprimerPlanDe(usager.id, texteDe(formData, 'planId'));
  } catch (erreur) {
    if (!(erreur instanceof ErreurMetier)) throw erreur;
  }
  revalidatePath('/mon-espace/plans');
  redirect('/mon-espace/plans');
}
