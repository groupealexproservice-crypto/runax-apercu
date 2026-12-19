'use server';

import { redirect } from 'next/navigation';
import { paiementPret } from '@/lib/domain/paiement';
import { abonnementDe } from '@/lib/serveur/abonnement';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { urlCheckout, urlPortail } from '@/lib/serveur/stripe-http';
import { usagerCourant } from '@/lib/serveur/vue';
import type { EtatForm } from './formulaire';

export async function commencerAbonnement(_etat: EtatForm, _formData: FormData): Promise<EtatForm> {
  if (!paiementPret(process.env)) return { message: 'Le paiement n’est pas ouvert. Aucune carte n’est demandée.' };
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour ouvrir le coaching.' };
  try {
    const actuel = await abonnementDe(usager.id);
    if (actuel && (actuel.statut === 'actif' || actuel.statut === 'incomplet' || actuel.statut === 'impaye')) {
      return {
        message: 'Un abonnement est déjà ouvert sur ce compte. Gérez-le depuis le portail, sans en ouvrir un second.',
      };
    }
    const url = await urlCheckout({ id: usager.id, courriel: usager.courriel }, actuel?.clientStripe ?? null);
    redirect(url);
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message };
    throw erreur;
  }
}

export async function ouvrirPortail(_etat: EtatForm, _formData: FormData): Promise<EtatForm> {
  if (!paiementPret(process.env)) return { message: 'Le paiement n’est pas ouvert. Aucune carte n’est demandée.' };
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour gérer l’abonnement.' };
  const actuel = await abonnementDe(usager.id);
  if (!actuel?.clientStripe) return { message: 'Aucun abonnement n’est encore rattaché à ce compte.' };
  try {
    redirect(await urlPortail(actuel.clientStripe));
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message };
    throw erreur;
  }
}
