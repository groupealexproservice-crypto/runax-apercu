/**
 * GROK-49 : verrou commercial Stripe et Shopify.
 * Les drapeaux restent fermés. Aucun appel réseau réel : fetch est simulé, et seulement si le test l’autorise.
 */
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkoutShopify } from '@/lib/domain/checkout-shopify';
import { paiementPret } from '@/lib/domain/paiement';
import {
  annulerAbonnementStripe,
  appelStripe,
  ErreurAppelStripe,
  reponseStripeDejaAnnulee,
  urlCheckout,
  urlPortail,
} from '@/lib/serveur/stripe-http';
import { ErreurMetier } from '@/lib/serveur/erreurs';

vi.mock('server-only', () => ({}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('drapeaux commerciaux livrés fermés', () => {
  it('l’exemple d’environnement garde Stripe et Shopify à false', () => {
    const exemple = readFileSync('.env.example', 'utf8');
    expect(exemple).toMatch(/^STRIPE_PAYMENTS_ENABLED=false$/m);
    expect(exemple).toMatch(/^SHOPIFY_CHECKOUT_ENABLED=false$/m);
    expect(exemple).toMatch(/^SHOPIFY_PRODUIT_PUBLIE=false$/m);
    expect(exemple).toMatch(/^SHOPIFY_PLAN_MENSUEL_VERIFIE=false$/m);
  });

  it('sans drapeau, le paiement n’est pas prêt et le checkout Shopify reste coupé', () => {
    expect(paiementPret({})).toBe(false);
    expect(paiementPret({ STRIPE_PAYMENTS_ENABLED: 'false' })).toBe(false);
    expect(checkoutShopify({})).toEqual({ ouvert: false, url: null, raison: 'coupe' });
  });

  it('une variante Shopify invalide ne fabrique aucune URL', () => {
    expect(
      checkoutShopify({
        SHOPIFY_CHECKOUT_ENABLED: 'true',
        SHOPIFY_PRODUIT_PUBLIE: 'true',
        SHOPIFY_PLAN_MENSUEL_VERIFIE: 'true',
        SHOPIFY_STORE_DOMAIN: 'ukgst1-rr.myshopify.com',
        SHOPIFY_VARIANT_ID: 'abc',
      }),
    ).toEqual({ ouvert: false, url: null, raison: 'variante-manquante' });
  });
});

describe('appels Stripe tant que le paiement est fermé', () => {
  it('refuse le checkout et le portail sans appeler le réseau', async () => {
    const reseau = vi.fn(() => Promise.reject(new Error('réseau interdit')));
    vi.stubGlobal('fetch', reseau);
    await expect(urlCheckout({ id: 'u1', courriel: 'ana@example.test' }, null)).rejects.toBeInstanceOf(ErreurMetier);
    await expect(urlPortail('cus_fictif')).rejects.toBeInstanceOf(ErreurMetier);
    expect(reseau).not.toHaveBeenCalled();
  });

  it('sans clé secrète, l’annulation d’abonnement ne contacte pas Stripe', async () => {
    const reseau = vi.fn(() => Promise.reject(new Error('réseau interdit')));
    vi.stubGlobal('fetch', reseau);
    await expect(annulerAbonnementStripe('sub_fictif')).resolves.toBeUndefined();
    expect(reseau).not.toHaveBeenCalled();
  });

  it('un appel Stripe en échec hors délai devient « appel impossible »', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('connexion coupée')));
    await expect(appelStripe('https://api.stripe.com/v1/checkout/sessions', { method: 'POST' }, 50)).rejects.toEqual(
      expect.objectContaining({ name: 'Error', message: 'appel impossible' }),
    );
    await expect(
      appelStripe('https://api.stripe.com/v1/checkout/sessions', { method: 'POST' }, 50),
    ).rejects.toBeInstanceOf(ErreurAppelStripe);
  });
});

describe('abonnement Stripe déjà annulé', () => {
  it('accepte 404, resource_missing, déjà annulé, canceled et incomplete_expired', () => {
    expect(reponseStripeDejaAnnulee(404, null)).toBe(true);
    expect(reponseStripeDejaAnnulee(400, { error: { code: 'resource_missing' } })).toBe(true);
    expect(reponseStripeDejaAnnulee(400, { error: { message: 'Subscription already canceled' } })).toBe(true);
    expect(reponseStripeDejaAnnulee(400, { error: { message: 'already cancelled' } })).toBe(true);
    expect(reponseStripeDejaAnnulee(200, { status: 'canceled' })).toBe(true);
    expect(reponseStripeDejaAnnulee(200, { status: 'incomplete_expired' })).toBe(true);
  });

  it('refuse un corps vide, un statut actif ou une erreur quelconque', () => {
    expect(reponseStripeDejaAnnulee(500, null)).toBe(false);
    expect(reponseStripeDejaAnnulee(200, { status: 'active' })).toBe(false);
    expect(reponseStripeDejaAnnulee(400, { error: { message: 'card declined' } })).toBe(false);
    expect(reponseStripeDejaAnnulee(400, 'pas-un-objet')).toBe(false);
  });
});
