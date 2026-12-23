'use server';

import { revalidatePath } from 'next/cache';
import { validerOnboarding, type SaisieOnboarding } from '@/lib/domain/onboarding';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { enregistrerOnboarding } from '@/lib/serveur/suivi';
import { usagerCourant } from '@/lib/serveur/vue';
import { erreursPar, MESSAGE_CORRIGER, texteDe, type EtatForm } from './formulaire';

export async function enregistrerProfilCoureur(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour enregistrer votre profil de coureur.' };
  const saisie: SaisieOnboarding = {
    discipline: texteDe(formData, 'discipline'),
    objectif: texteDe(formData, 'objectif'),
    niveau: texteDe(formData, 'niveau'),
    volumeHebdoMin: texteDe(formData, 'volumeHebdoMin'),
    disponibilites: texteDe(formData, 'disponibilites'),
    historique: texteDe(formData, 'historique'),
  };
  const validation = validerOnboarding(saisie);
  if (!validation.ok)
    return { erreurs: erreursPar(validation.erreurs), message: MESSAGE_CORRIGER, valeurs: { ...saisie } };
  try {
    await enregistrerOnboarding(usager.id, validation.valeur);
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message, valeurs: { ...saisie } };
    throw erreur;
  }
  revalidatePath('/mon-espace/onboarding');
  revalidatePath('/mon-espace');
  return { reussi: true, message: 'Profil de coureur enregistré. Votre coach le voit si l’affectation est active.' };
}
