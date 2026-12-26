import { describe, expect, it } from 'vitest';
import { offreCoaching } from '@/lib/domain/offre-coaching';
import { PRIX_ABONNEMENT_HT_CENTS } from '@/lib/domain/taxes';

describe('offre commerciale du coaching', () => {
  it('fixe 35 $ CA HT par mois et n’encaisse rien par défaut', () => {
    const offre = offreCoaching({});
    expect(offre.prixHtCents).toBe(PRIX_ABONNEMENT_HT_CENTS);
    expect(offre.prixHtCents).toBe(3500);
    expect(offre.taxesQuebec.ttcCents).toBe(4024);
    expect(offre.cycle).toBe('mensuel');
    expect(offre.devise).toBe('CAD');
    expect(offre.stripeOuvert).toBe(false);
    expect(offre.shopify.ouvert).toBe(false);
    expect(offre.encaissementPossible).toBe(false);
  });
});
