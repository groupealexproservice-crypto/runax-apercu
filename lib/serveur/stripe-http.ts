/**
 * Appels Stripe minimaux (Checkout et portail). Le réseau n'est ouvert que si le paiement est prêt.
 * La clé secrète ne sort pas de cette fonction.
 */

import { config } from '@/lib/config';
import { paiementPret } from '@/lib/domain/paiement';
import { ErreurMetier } from './erreurs';

async function postStripe(chemin: string, corps: URLSearchParams): Promise<string> {
  const cle = config.stripe.secretKey;
  if (!paiementPret(process.env) || cle === undefined) {
    throw new ErreurMetier('Le paiement n’est pas ouvert.');
  }
  const reponse = await fetch(`https://api.stripe.com/v1/${chemin}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cle}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: corps,
  });
  const json = (await reponse.json()) as { url?: unknown; error?: { message?: unknown } };
  if (!reponse.ok || typeof json.url !== 'string') {
    throw new ErreurMetier('Le service de paiement n’a pas ouvert la page. Réessayez plus tard.');
  }
  return json.url;
}

export async function urlCheckout(
  usager: { id: string; courriel: string },
  clientStripe: string | null,
): Promise<string> {
  const prix = config.stripe.priceIdMonthly;
  if (prix === undefined) throw new ErreurMetier('Le paiement n’est pas ouvert.');
  const corps = new URLSearchParams();
  corps.set('mode', 'subscription');
  corps.set('line_items[0][price]', prix);
  corps.set('line_items[0][quantity]', '1');
  corps.set('success_url', `${config.siteUrl}/abonnement?paiement=retour`);
  corps.set('cancel_url', `${config.siteUrl}/abonnement?paiement=annule`);
  corps.set('client_reference_id', usager.id);
  corps.set('metadata[usagerId]', usager.id);
  corps.set('subscription_data[metadata][usagerId]', usager.id);
  if (clientStripe) corps.set('customer', clientStripe);
  else corps.set('customer_email', usager.courriel);
  return postStripe('checkout/sessions', corps);
}

/** Annule tout de suite l'abonnement Stripe. Sans paiement ouvert, ne contacte pas Stripe. */
export async function annulerAbonnementStripe(abonnementStripe: string): Promise<void> {
  const cle = config.stripe.secretKey;
  if (!paiementPret(process.env) || cle === undefined) return;
  const reponse = await fetch(`https://api.stripe.com/v1/subscriptions/${encodeURIComponent(abonnementStripe)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${cle}` },
  });
  if (!reponse.ok) {
    throw new ErreurMetier('L’abonnement n’a pas pu être annulé. Le compte n’a pas été retiré.');
  }
}

export async function urlPortail(clientStripe: string): Promise<string> {
  const corps = new URLSearchParams();
  corps.set('customer', clientStripe);
  corps.set('return_url', `${config.siteUrl}/abonnement`);
  return postStripe('billing_portal/sessions', corps);
}
