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

  it('reconnaît runax.ca sous toutes ses formes', () => {
    for (const adresse of [
      'https://RUNAX.ca',
      'https://runax.ca.',
      'https://www.runax.ca.:8443',
      'http://runax%2Eca',
    ]) {
      const refus = refusPreproduction({ RUNAX_PREPRODUCTION: 'true', NEXT_PUBLIC_SITE_URL: adresse });
      expect(refus, adresse).toEqual(['NEXT_PUBLIC_SITE_URL ne doit pas désigner runax.ca en préproduction.']);
    }
    for (const adresse of ['https://essai.runax.ca', 'https://runax.ca.example']) {
      expect(refusPreproduction({ RUNAX_PREPRODUCTION: 'true', NEXT_PUBLIC_SITE_URL: adresse }), adresse).toEqual([]);
    }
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
});
