/**
 * Appels Stripe minimaux (Checkout et portail). Le réseau n'est ouvert que si le paiement est prêt.
 * La clé secrète ne sort pas de cette fonction.
 */

import { config } from '@/lib/config';
import { paiementPret } from '@/lib/domain/paiement';
import { ErreurMetier } from './erreurs';

/**
 * Délai maximal d'un appel à Stripe. Sans lui, un Stripe qui ne répond pas garderait la requête de la personne ouverte
 * jusqu'à la limite de l'hébergeur. 10 s couvrent largement une réponse normale de Checkout ou du portail.
 */
export const DELAI_STRIPE_MS = 10_000;

/** Erreur réseau ou délai dépassé : la même réponse prudente qu'une erreur de Stripe. */
export class ErreurAppelStripe extends Error {}

/** fetch vers Stripe, coupé après le délai. Un délai dépassé ou une coupure réseau lève ErreurAppelStripe. */
export async function appelStripe(url: string, init: RequestInit, delaiMs = DELAI_STRIPE_MS): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(delaiMs) });
  } catch (erreur) {
    const nom = erreur instanceof Error ? erreur.name : '';
    throw new ErreurAppelStripe(nom === 'TimeoutError' ? 'délai dépassé' : 'appel impossible');
  }
}

async function postStripe(chemin: string, corps: URLSearchParams): Promise<string> {
  const cle = config.stripe.secretKey;
  if (!paiementPret(process.env) || cle === undefined) {
    throw new ErreurMetier('Le paiement n’est pas ouvert.');
  }
  let reponse: Response;
  try {
    reponse = await appelStripe(`https://api.stripe.com/v1/${chemin}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cle}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: corps,
    });
  } catch (erreur) {
    if (!(erreur instanceof ErreurAppelStripe)) throw erreur;
    throw new ErreurMetier('Le service de paiement n’a pas ouvert la page. Réessayez plus tard.');
  }
  const json = (await lireCorps(reponse)) as { url?: unknown; error?: { message?: unknown } } | null;
  if (!reponse.ok || typeof json?.url !== 'string') {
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

const MESSAGE_ANNULATION = 'L’abonnement n’a pas pu être annulé. Le compte n’a pas été retiré.';

/**
 * Vrai quand Stripe indique que l'abonnement est déjà annulé ou introuvable.
 * Une seconde annulation, ou une annulation faite dans le portail, ne doit pas bloquer la suppression du compte.
 */
export function reponseStripeDejaAnnulee(statutHttp: number, corps: unknown): boolean {
  if (statutHttp === 404) return true;
  if (corps === null || typeof corps !== 'object') return false;
  const ligne = corps as { error?: { code?: unknown; message?: unknown }; status?: unknown };
  const code = typeof ligne.error?.code === 'string' ? ligne.error.code : '';
  const message = typeof ligne.error?.message === 'string' ? ligne.error.message : '';
  if (code === 'resource_missing') return true;
  if (/already canceled|already cancelled/i.test(message)) return true;
  const statut = typeof ligne.status === 'string' ? ligne.status : '';
  return statut === 'canceled' || statut === 'incomplete_expired';
}

async function lireCorps(reponse: Response): Promise<unknown> {
  try {
    return (await reponse.json()) as unknown;
  } catch {
    return null;
  }
}

/**
 * Annule l'abonnement Stripe avant la suppression du compte.
 * La clé secrète suffit : le tunnel peut être fermé alors qu'un abonnement existe encore.
 * Sans clé, aucun appel. Un abonnement déjà annulé est accepté.
 */
export async function annulerAbonnementStripe(abonnementStripe: string): Promise<void> {
  const cle = config.stripe.secretKey;
  if (cle === undefined) return;
  const entetes = { Authorization: `Bearer ${cle}` };
  const url = `https://api.stripe.com/v1/subscriptions/${encodeURIComponent(abonnementStripe)}`;
  // Une coupure ou un délai dépassé arrête la suppression du compte : l'abonnement pourrait encore être facturé.
  const appel = async (init: RequestInit) => {
    try {
      return await appelStripe(url, init);
    } catch (erreur) {
      if (!(erreur instanceof ErreurAppelStripe)) throw erreur;
      throw new ErreurMetier(MESSAGE_ANNULATION);
    }
  };
  const lecture = await appel({ headers: entetes });
  const lu = await lireCorps(lecture);
  if (!lecture.ok) {
    if (reponseStripeDejaAnnulee(lecture.status, lu)) return;
    throw new ErreurMetier(MESSAGE_ANNULATION);
  }
  if (reponseStripeDejaAnnulee(lecture.status, lu)) return;
  const suppression = await appel({ method: 'DELETE', headers: entetes });
  if (suppression.ok) return;
  const erreur = await lireCorps(suppression);
  if (reponseStripeDejaAnnulee(suppression.status, erreur)) return;
  throw new ErreurMetier(MESSAGE_ANNULATION);
}

export async function urlPortail(clientStripe: string): Promise<string> {
  const corps = new URLSearchParams();
  corps.set('customer', clientStripe);
  corps.set('return_url', `${config.siteUrl}/abonnement`);
  return postStripe('billing_portal/sessions', corps);
}
