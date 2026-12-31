import { describe, expect, it, vi } from 'vitest';
import { refusPreproduction } from '@/lib/domain/preproduction';
import { verifierDemarrage } from '@/lib/serveur/demarrage';

describe('garde-fous de préproduction', () => {
  it('ne s’applique pas hors préproduction', () => {
    expect(refusPreproduction({})).toEqual([]);
    expect(refusPreproduction({ RUNAX_ENVIRONNEMENT: 'production', STRIPE_PAYMENTS_ENABLED: 'true' })).toEqual([]);
  });

  it('refuse l’indexation, les paiements et runax.ca en essai', () => {
    const refus = refusPreproduction({
      RUNAX_ENVIRONNEMENT: 'essai',
      NEXT_PUBLIC_INDEXABLE: 'true',
      STRIPE_PAYMENTS_ENABLED: 'true',
      SHOPIFY_CHECKOUT_ENABLED: 'true',
      NEXT_PUBLIC_SITE_URL: 'https://runax.ca',
    });
    expect(refus.join(' ')).toMatch(/INDEXABLE/);
    expect(refus.join(' ')).toMatch(/STRIPE_PAYMENTS_ENABLED/);
    expect(refus.join(' ')).toMatch(/SHOPIFY_CHECKOUT_ENABLED/);
    expect(refus.join(' ')).toMatch(/runax\.ca/);
  });

  it('accepte une préproduction fermée', () => {
    expect(
      refusPreproduction({
        RUNAX_PREPRODUCTION: 'true',
        RUNAX_ENVIRONNEMENT: 'essai',
        NEXT_PUBLIC_INDEXABLE: 'false',
        STRIPE_PAYMENTS_ENABLED: 'false',
        SHOPIFY_CHECKOUT_ENABLED: 'false',
        NEXT_PUBLIC_SITE_URL: 'https://preprod.runax.example',
      }),
    ).toEqual([]);
  });

  it('arrête le démarrage si le checkout Shopify est demandé sans plan mensuel', () => {
    const arreter = vi.fn();
    const journal = { error: vi.fn(), warn: vi.fn() };
    verifierDemarrage({ SHOPIFY_CHECKOUT_ENABLED: 'true' }, arreter, journal);
    expect(arreter).toHaveBeenCalledWith(1);
    expect(String(journal.error.mock.calls[0]?.[0])).toMatch(/SHOPIFY_PLAN_MENSUEL_VERIFIE/);
  });

  it('arrête le démarrage si le checkout Shopify est demandé même avec tous les réglages', () => {
    const arreter = vi.fn();
    const journal = { error: vi.fn(), warn: vi.fn() };
    verifierDemarrage(
      {
        SHOPIFY_CHECKOUT_ENABLED: 'true',
        SHOPIFY_PRODUIT_PUBLIE: 'true',
        SHOPIFY_PLAN_MENSUEL_VERIFIE: 'true',
        SHOPIFY_STORE_DOMAIN: 'ukgst1-rr.myshopify.com',
        SHOPIFY_VARIANT_ID: '48496758489177',
      },
      arreter,
      journal,
    );
    expect(arreter).toHaveBeenCalledWith(1);
    expect(String(journal.error.mock.calls[0]?.[0])).toMatch(/panier de variante/);
  });
});
