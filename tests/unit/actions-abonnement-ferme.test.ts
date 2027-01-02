import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { offreCoaching } from '@/lib/domain/offre-coaching';
import { getT } from '@/lib/i18n/messages';

const appels = vi.hoisted(() => ({
  compte: vi.fn(),
  abonnement: vi.fn(),
  checkout: vi.fn(),
  portail: vi.fn(),
  appliquer: vi.fn(),
  redirection: vi.fn(),
}));

vi.mock('@/lib/i18n/serveur', () => ({ langueDeLaRequete: async () => 'fr' }));
vi.mock('@/lib/serveur/vue', () => ({ usagerCourant: appels.compte }));
vi.mock('@/lib/serveur/stripe-http', () => ({ urlCheckout: appels.checkout, urlPortail: appels.portail }));
vi.mock('@/lib/serveur/abonnement', () => ({
  abonnementDe: appels.abonnement,
  appliquerEvenementPaiement: appels.appliquer,
}));
vi.mock('@/lib/serveur/commerce', () => ({
  appliquerAvisCommerce: async () => undefined,
}));
vi.mock('next/navigation', () => ({ redirect: appels.redirection }));
vi.mock('@/lib/config', () => ({ config: { stripe: { webhookSecret: 'whsec_fictif' } } }));

const { commencerAbonnement, ouvrirPortail } = await import('@/lib/actions/abonnement');
const { POST: stripe } = await import('@/app/api/stripe/webhook/route');

beforeEach(() => {
  vi.clearAllMocks();
  for (const cle of [
    'STRIPE_PAYMENTS_ENABLED',
    'SHOPIFY_CHECKOUT_ENABLED',
    'SHOPIFY_PRODUIT_PUBLIE',
    'SHOPIFY_PLAN_MENSUEL_VERIFIE',
  ]) {
    vi.stubEnv(cle, 'false');
  }
  // Clés strictement fictives : les actions doivent refuser même si les noms de réglages sont présents.
  vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_fictif');
  vi.stubEnv('STRIPE_WEBHOOK_SECRET', 'whsec_fictif');
  vi.stubEnv('STRIPE_PRICE_ID_MONTHLY', 'price_fictif');
  appels.compte.mockResolvedValue({ id: 'athlete-test', courriel: 'athlete-test@example.test' });
  appels.abonnement.mockResolvedValue({ statut: 'actif', clientStripe: 'cus_fictif' });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('offre humaine : paiements et portail fermés', () => {
  it('refuse le démarrage et la gestion directe sans lire les droits ni appeler le prestataire', async () => {
    const offre = offreCoaching(process.env);
    expect(offre.prixHtCents).toBe(3500);
    expect(offre.encaissementPossible).toBe(false);
    expect(offre.stripeOuvert).toBe(false);
    expect(offre.shopify).toEqual({ ouvert: false, url: null, raison: 'coupe' });
    const formulaire = new FormData();
    formulaire.set('clientStripe', 'cus_autre_fictif');
    for (const action of [commencerAbonnement, ouvrirPortail]) {
      expect(await action({}, formulaire)).toEqual({ message: getT('fr')('payment.closed') });
    }
    for (const appel of Object.values(appels)) expect(appel).not.toHaveBeenCalled();
  });

  it('refuse un avis Stripe synthétique signé sans appliquer de changement', async () => {
    const corps = JSON.stringify({
      id: 'evt_fictif',
      type: 'checkout.session.completed',
      data: { object: { metadata: { usagerId: 'athlete-test' }, payment_status: 'paid' } },
    });
    const temps = Math.floor(Date.now() / 1000);
    const hmac = createHmac('sha256', 'whsec_fictif').update(`${temps}.${corps}`).digest('hex');
    const requete = new Request('http://localhost/api/stripe/webhook', {
      method: 'POST',
      headers: { 'stripe-signature': `t=${temps},v1=${hmac}` },
      body: corps,
    });
    const lire = vi.spyOn(requete, 'text');
    const reseau = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('réseau interdit dans ce test'));
    const reponse = await stripe(requete);
    expect(reponse.status).toBe(404);
    expect(await reponse.text()).toBe('Paiement non ouvert');
    expect(lire).not.toHaveBeenCalled();
    expect(appels.appliquer).not.toHaveBeenCalled();
    expect(reseau).not.toHaveBeenCalled();
  });
});
