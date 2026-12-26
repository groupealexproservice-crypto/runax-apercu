import { describe, expect, it } from 'vitest';
import { cibleSantePreproduction, verdictSantePreproduction } from '@/lib/domain/sante-preproduction';

describe('santé de préproduction', () => {
  it('refuse runax.ca et une URL vide', () => {
    expect(cibleSantePreproduction('')).toMatchObject({ ok: false });
    expect(cibleSantePreproduction('https://runax.ca')).toEqual({
      ok: false,
      raison: 'Cette commande ne vise pas runax.ca.',
    });
    expect(cibleSantePreproduction('https://www.runax.ca/api/sante').ok).toBe(false);
  });

  it('accepte une origine locale', () => {
    expect(cibleSantePreproduction('http://localhost:3101/abonnement')).toEqual({
      ok: true,
      origine: 'http://localhost:3101',
    });
  });

  it('exige santé ok, noindex et webhooks fermés', () => {
    expect(
      verdictSantePreproduction({
        santeStatut: 200,
        santeCorps: { etat: 'ok' },
        robots: 'noindex, nofollow',
        shopifyWebhook: 404,
        stripeWebhook: 404,
      }),
    ).toEqual([]);
    expect(
      verdictSantePreproduction({
        santeStatut: 503,
        santeCorps: { etat: 'indisponible' },
        robots: null,
        shopifyWebhook: 200,
        stripeWebhook: 200,
      }).length,
    ).toBeGreaterThan(0);
  });
});
