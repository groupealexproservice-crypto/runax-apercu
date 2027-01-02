/**
 * Appels Stripe minimaux (Checkout et portail). Le réseau n'est ouvert que si le paiement est prêt.
 * La clé secrète ne sort pas de cette fonction.
 */

import { config } from '@/lib/config';
import { prixOffreStripe, secretStripe } from '@/lib/domain/cles-stripe';
import { paiementPret } from '@/lib/domain/paiement';
import type { CodeOffre } from '@/lib/domain/catalogue-offres';
import { ErreurMetier } from './erreurs';

/**
 * Délai maximal d'un appel à Stripe. Sans lui, un Stripe qui ne répond pas garderait la requête ouverte
 * jusqu'à la limite de l'hébergeur. Conservé depuis la PR nº 24.
 */
export const DELAI_STRIPE_MS = 10_000;

export class ErreurAppelStripe extends Error {}

export async function appelStripe(url: string, init: RequestInit, delaiMs = DELAI_STRIPE_MS): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(delaiMs) });
  } catch (erreur) {
    const nom = erreur instanceof Error ? erreur.name : '';
    throw new ErreurAppelStripe(nom === 'TimeoutError' ? 'délai dépassé' : 'appel impossible');
  }
}

async function postStripe(chemin: string, corps: URLSearchParams): Promise<string> {
  const cle = secretStripe(process.env) ?? config.stripe.secretKey;
  if (!paiementPret(process.env) || cle === undefined) {
    throw new ErreurMetier('Le paiement n’est pas ouvert.');
  }
  if (cle.startsWith('sk_live_')) {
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
  forfait: Exclude<CodeOffre, 'free'> = 'human-coach',
): Promise<string> {
  const prix =
    prixOffreStripe(process.env, forfait) ?? (forfait === 'human-coach' ? config.stripe.priceIdMonthly : undefined);
  if (prix === undefined) throw new ErreurMetier('Le paiement n’est pas ouvert.');
  const corps = new URLSearchParams();
  corps.set('mode', 'subscription');
  corps.set('line_items[0][price]', prix);
  corps.set('line_items[0][quantity]', '1');
  corps.set('success_url', `${config.siteUrl}/mon-espace/abonnement?paiement=retour`);
  corps.set('cancel_url', `${config.siteUrl}/mon-espace/abonnement?paiement=annule`);
  corps.set('client_reference_id', usager.id);
  corps.set('metadata[usagerId]', usager.id);
  corps.set('metadata[forfait]', forfait);
  corps.set('subscription_data[metadata][usagerId]', usager.id);
  corps.set('subscription_data[metadata][forfait]', forfait);
  corps.set('automatic_tax[enabled]', 'false');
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
  const cle = secretStripe(process.env) ?? config.stripe.secretKey;
  if (cle === undefined) return;
  const entetes = { Authorization: `Bearer ${cle}` };
  const url = `https://api.stripe.com/v1/subscriptions/${encodeURIComponent(abonnementStripe)}`;
  let lecture: Response;
  try {
    lecture = await appelStripe(url, { headers: entetes });
  } catch (erreur) {
    if (!(erreur instanceof ErreurAppelStripe)) throw erreur;
    throw new ErreurMetier(MESSAGE_ANNULATION);
  }
  const lu = await lireCorps(lecture);
  if (!lecture.ok) {
    if (reponseStripeDejaAnnulee(lecture.status, lu)) return;
    throw new ErreurMetier(MESSAGE_ANNULATION);
  }
  if (reponseStripeDejaAnnulee(lecture.status, lu)) return;
  let suppression: Response;
  try {
    suppression = await appelStripe(url, { method: 'DELETE', headers: entetes });
  } catch (erreur) {
    if (!(erreur instanceof ErreurAppelStripe)) throw erreur;
    throw new ErreurMetier(MESSAGE_ANNULATION);
  }
  if (suppression.ok) return;
  const erreur = await lireCorps(suppression);
  if (reponseStripeDejaAnnulee(suppression.status, erreur)) return;
  throw new ErreurMetier(MESSAGE_ANNULATION);
}

export async function urlPortail(clientStripe: string): Promise<string> {
  const corps = new URLSearchParams();
  corps.set('customer', clientStripe);
  corps.set('return_url', `${config.siteUrl}/mon-espace/abonnement`);
  return postStripe('billing_portal/sessions', corps);
}
