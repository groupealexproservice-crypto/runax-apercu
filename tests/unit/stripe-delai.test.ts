import { describe, expect, it, vi } from 'vitest';
import { appelStripe, ErreurAppelStripe } from '@/lib/serveur/stripe-http';

describe('délai des appels Stripe', () => {
  it('coupe un appel trop long', async () => {
    vi.stubGlobal(
      'fetch',
      (_url: string, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const erreur = new Error('aborted');
            erreur.name = 'TimeoutError';
            reject(erreur);
          });
        }),
    );
    await expect(
      appelStripe('https://api.stripe.com/v1/checkout/sessions', { method: 'POST' }, 20),
    ).rejects.toBeInstanceOf(ErreurAppelStripe);
    vi.unstubAllGlobals();
  });
});
