'use server';

import { revalidatePath } from 'next/cache';
import { validerOnboarding, type SaisieOnboarding } from '@/lib/domain/onboarding';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { enregistrerOnboarding } from '@/lib/serveur/suivi';
import { usagerCourant } from '@/lib/serveur/vue';
import { erreursPar, texteDe, type EtatForm } from './formulaire';

export async function enregistrerProfilCoureur(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const usager = await usagerCourant();
  if (!usager) return { message: t('runnerProfile.signIn') };
  const saisie: SaisieOnboarding = {
    discipline: texteDe(formData, 'discipline'),
    objectif: texteDe(formData, 'objectif'),
    niveau: texteDe(formData, 'niveau'),
    volumeHebdoMin: texteDe(formData, 'volumeHebdoMin'),
    disponibilites: texteDe(formData, 'disponibilites'),
    historique: texteDe(formData, 'historique'),
  };
  const validation = validerOnboarding(saisie, langue);
  if (!validation.ok) {
    return { erreurs: erreursPar(validation.erreurs), message: t('forms.fixFields'), valeurs: { ...saisie } };
  }
  try {
    await enregistrerOnboarding(usager.id, validation.valeur);
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue), valeurs: { ...saisie } };
    throw erreur;
  }
  revalidatePath('/mon-espace/onboarding');
  revalidatePath('/mon-espace');
  return { reussi: true, message: t('runnerProfile.saved') };
}
