'use server';

import { revalidatePath } from 'next/cache';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import { usagerConnecte } from '@/lib/serveur/vue';
import { caseCochee, type EtatForm } from './formulaire';

const MESSAGE_CONNEXION = 'Connectez-vous pour gérer vos accords.';
const MESSAGE_POLITIQUE =
  'Acceptez d’abord la version en vigueur de la politique de confidentialité. Retirer un accord reste toujours possible.';
const MESSAGE_CASE = 'Cochez la case pour donner votre accord. Sans elle, rien n’est gardé.';

function rafraichir(): void {
  revalidatePath('/mon-espace/confidentialite');
  revalidatePath('/mon-espace/sorties', 'layout');
  revalidatePath('/outils/import');
}

/** Accord « sante » : un geste exprès (case cochée), enregistré avec la version du texte lu. */
export async function donnerAccordSante(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerConnecte();
  if (!usager) return { message: MESSAGE_CONNEXION };
  if (!usager.politiqueAJour) return { message: MESSAGE_POLITIQUE };
  if (!caseCochee(formData, 'accord')) return { erreurs: { accord: MESSAGE_CASE }, message: MESSAGE_CASE };
  try {
    await accorderConsentement(usager.id, 'sante');
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message };
    throw erreur;
  }
  rafraichir();
  return {
    reussi: true,
    message:
      'Accord enregistré. La fréquence cardiaque de vos prochains imports sera gardée, visible uniquement par vous.',
  };
}

/**
 * Retrait de l'accord « sante » : les fréquences déjà gardées sont effacées dans la même opération. Toujours possible,
 * même sans accord à la version en vigueur de la politique.
 */
export async function retirerAccordSante(_etat: EtatForm, _formData: FormData): Promise<EtatForm> {
  const usager = await usagerConnecte();
  if (!usager) return { message: MESSAGE_CONNEXION };
  try {
    await retirerConsentement(usager.id, 'sante');
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message };
    throw erreur;
  }
  rafraichir();
  return { reussi: true, message: 'Accord retiré. Les fréquences cardiaques gardées ont été effacées.' };
}
