/**
 * Tant que le checkout et le paiement sont fermés, aucune route, action ou page ne doit ouvrir un panier ni un paiement.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/i18n/serveur', () => ({
  langueDeLaRequete: async () => 'fr',
}));
vi.mock('@/lib/serveur/vue', () => ({
  usagerCourant: async () => ({ id: 'u-test', courriel: 'test@example.test', estAdmin: false }),
}));
vi.mock('@/lib/serveur/abonnement', () => ({
  abonnementDe: async () => null,
  appliquerEvenementPaiement: async () => 'ignore',
}));
vi.mock('@/lib/serveur/stripe-http', () => ({
  urlCheckout: async () => {
    throw new Error('Stripe ne doit pas être appelé tant que le paiement est fermé.');
  },
  urlPortail: async () => {
    throw new Error('Le portail Stripe ne doit pas être appelé tant que le paiement est fermé.');
  },
}));

const { POST: posterStripe } = await import('@/app/api/stripe/webhook/route');
const { POST: posterShopify } = await import('@/app/api/shopify/webhook/route');
const { commencerAbonnement, ouvrirPortail } = await import('@/lib/actions/abonnement');

const RACINE = process.cwd();
const ENV_INITIAL = { ...process.env };

function fichiers(dossier: string, nom: RegExp): string[] {
  return readdirSync(path.join(RACINE, dossier), { recursive: true, encoding: 'utf8' })
    .filter((chemin) => nom.test(path.basename(chemin)))
    .map((chemin) => `${dossier}/${chemin}`)
    .sort();
}

afterEach(() => {
  for (const cle of Object.keys(process.env)) {
    if (!(cle in ENV_INITIAL)) delete process.env[cle];
  }
  Object.assign(process.env, ENV_INITIAL);
});

describe('chemins de paiement fermés', () => {
  it('les webhooks Stripe et Shopify répondent 404 tant que le paiement et le checkout sont fermés', async () => {
    process.env.STRIPE_PAYMENTS_ENABLED = 'false';
    process.env.SHOPIFY_CHECKOUT_ENABLED = 'false';
    const stripe = await posterStripe(
      new Request('http://localhost/api/stripe/webhook', { method: 'POST', body: '{}' }),
    );
    const shopify = await posterShopify(
      new Request('http://localhost/api/shopify/webhook', { method: 'POST', body: '{}' }),
    );
    expect(stripe.status).toBe(404);
    expect(shopify.status).toBe(404);
  });

  it('le webhook Shopify reste fermé même si tous les drapeaux préparatoires sont vrais', async () => {
    process.env.SHOPIFY_CHECKOUT_ENABLED = 'true';
    process.env.SHOPIFY_PRODUIT_PUBLIE = 'true';
    process.env.SHOPIFY_PLAN_MENSUEL_VERIFIE = 'true';
    process.env.SHOPIFY_STORE_DOMAIN = 'ukgst1-rr.myshopify.com';
    process.env.SHOPIFY_VARIANT_ID = '48496758489177';
    const shopify = await posterShopify(
      new Request('http://localhost/api/shopify/webhook', { method: 'POST', body: '{}' }),
    );
    expect(shopify.status).toBe(404);
  });

  it('les actions d’abonnement refusent d’ouvrir Stripe tant que le paiement est fermé', async () => {
    process.env.STRIPE_PAYMENTS_ENABLED = 'false';
    const paiement = await commencerAbonnement({}, new FormData());
    const portail = await ouvrirPortail({}, new FormData());
    expect(paiement.message).toMatch(/paiement n’est pas ouvert/i);
    expect(portail.message).toMatch(/paiement n’est pas ouvert/i);
  });

  it('aucune page, action ou route ne construit une adresse de panier Shopify', () => {
    const sources = [
      ...fichiers('app', /\.(ts|tsx)$/),
      ...fichiers('lib/actions', /\.ts$/),
      ...fichiers('components', /\.(ts|tsx)$/),
    ];
    const ouverts = sources.filter((chemin) => {
      const texte = readFileSync(path.join(RACINE, chemin), 'utf8');
      return /\/cart\/|myshopify\.com\/cart|checkout\.stripe\.com/.test(texte);
    });
    expect(ouverts).toEqual([]);
  });
});
