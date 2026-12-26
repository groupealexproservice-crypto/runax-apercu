/**
 * Délai maximal des appels à Stripe (lib/serveur/stripe-http.ts) : un Stripe qui ne répond pas ne garde pas la
 * requête ouverte, et une annulation qui n'aboutit pas arrête la suppression du compte. Aucun appel réseau réel :
 * fetch est remplacé dans chaque essai.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { annulerAbonnementStripe, appelStripe, DELAI_STRIPE_MS, ErreurAppelStripe } from '@/lib/serveur/stripe-http';
import { ErreurMetier } from '@/lib/serveur/erreurs';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/config', () => ({ config: { stripe: { secretKey: 'sk_test_fictif' }, siteUrl: 'https://x.test' } }));

/** Un fetch qui ne répond jamais, sauf à être coupé par son signal. */
function fetchMuet(): typeof fetch {
  return ((_url: string, init?: RequestInit) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
    })) as typeof fetch;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('délai des appels à Stripe', () => {
  it('fixe un délai de 10 secondes', () => {
    expect(DELAI_STRIPE_MS).toBe(10_000);
  });

  it('coupe un appel qui ne répond pas après le délai', async () => {
    vi.stubGlobal('fetch', fetchMuet());
    const debut = Date.now();
    await expect(appelStripe('https://api.stripe.com/v1/x', {}, 30)).rejects.toThrow('délai dépassé');
    expect(Date.now() - debut).toBeLessThan(2_000);
  });

  it('transforme une coupure réseau en erreur d’appel, sans laisser passer l’erreur brute', async () => {
    vi.stubGlobal('fetch', (() => Promise.reject(new TypeError('fetch failed'))) as typeof fetch);
    await expect(appelStripe('https://api.stripe.com/v1/x', {})).rejects.toBeInstanceOf(ErreurAppelStripe);
  });

  it('passe un signal à chaque appel', async () => {
    const vu: (AbortSignal | null | undefined)[] = [];
    vi.stubGlobal('fetch', ((_u: string, init?: RequestInit) => {
      vu.push(init?.signal);
      return Promise.resolve(new Response('{}', { status: 200 }));
    }) as typeof fetch);
    await appelStripe('https://api.stripe.com/v1/x', { method: 'POST' });
    expect(vu[0]).toBeInstanceOf(AbortSignal);
  });

  it('une annulation qui n’aboutit pas arrête la suppression du compte', async () => {
    vi.stubGlobal('fetch', (() => Promise.reject(new TypeError('fetch failed'))) as typeof fetch);
    await expect(annulerAbonnementStripe('sub_fictif')).rejects.toBeInstanceOf(ErreurMetier);
  });

  it('un abonnement déjà annulé laisse la suppression continuer', async () => {
    vi.stubGlobal('fetch', (() =>
      Promise.resolve(new Response(JSON.stringify({ status: 'canceled' }), { status: 200 }))) as typeof fetch);
    await expect(annulerAbonnementStripe('sub_fictif')).resolves.toBeUndefined();
  });
});
