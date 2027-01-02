'use server';

import { redirect } from 'next/navigation';
import { paiementPret } from '@/lib/domain/paiement';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { abonnementDe } from '@/lib/serveur/abonnement';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { urlCheckout, urlPortail } from '@/lib/serveur/stripe-http';
import { estCodeOffre } from '@/lib/domain/catalogue-offres';
import { usagerCourant } from '@/lib/serveur/vue';
import type { EtatForm } from './formulaire';
import { sousPanne } from './panne-stockage';

/** Ouvre la page de paiement de Stripe, si le paiement est ouvert. Réponses dans la langue de la page. */
export async function commencerAbonnement(_etat: EtatForm, _formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  if (!paiementPret(process.env)) return { message: t('payment.closed') };
  return sousPanne({ sujet: 'geste', avant: 'paiement' }, async () => {
    const usager = await usagerCourant();
    if (!usager) return { message: t('payment.signInPay') };
    try {
      const actuel = await abonnementDe(usager.id);
      if (actuel && (actuel.statut === 'actif' || actuel.statut === 'incomplet' || actuel.statut === 'impaye')) {
        return { message: t('payment.alreadyOpen') };
      }
      const demande = _formData.get('forfait');
      const forfait =
        typeof demande === 'string' && estCodeOffre(demande) && demande !== 'free' ? demande : 'human-coach';
      const url = await urlCheckout(
        { id: usager.id, courriel: usager.courriel },
        actuel?.clientStripe ?? null,
        forfait,
      );
      redirect(url);
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
      throw erreur;
    }
  });
}

/** Ouvre le portail de Stripe, où la personne gère ou annule son abonnement. */
export async function ouvrirPortail(_etat: EtatForm, _formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  if (!paiementPret(process.env)) return { message: t('payment.closed') };
  return sousPanne({ sujet: 'geste' }, async () => {
    const usager = await usagerCourant();
    if (!usager) return { message: t('payment.signInManage') };
    const actuel = await abonnementDe(usager.id);
    if (!actuel?.clientStripe) return { message: t('payment.none') };
    try {
      redirect(await urlPortail(actuel.clientStripe));
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
      throw erreur;
    }
  });
}
