import { getRedirectUrl } from 'next/experimental/testing/server';
import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import { ADRESSES_BOUTIQUE } from '@/lib/domain/adresses-boutique';

vi.mock('@/lib/config', () => ({ config: { langues: ['fr', 'en'], siteUrl: 'https://runax.example.test' } }));
const { proxy } = await import('@/proxy');

const SITE = 'https://runax.example.test';
const arrivee = (chemin: string, host = 'runax.example.test') => {
  const reponse = proxy(new NextRequest(`${SITE}${chemin}`, { headers: { host } }));
  return { statut: reponse.status, vers: getRedirectUrl(reponse) };
};
const renvoyees = Object.entries(ADRESSES_BOUTIQUE).filter((paire): paire is [string, string] => paire[1] !== null);

/** Ce que répond le serveur à chacune de ces adresses : tests/e2e/adresses-boutique.spec.ts. */
describe('anciennes adresses de la boutique', () => {
  it('les 57 adresses relevées sont là : 28 pages, 23 du catalogue, 1 produit, 5 communes', () => {
    const compte = (debut: RegExp) => Object.keys(ADRESSES_BOUTIQUE).filter((adresse) => debut.test(adresse)).length;
    expect([compte(/^\/pages\//), compte(/^\/(?:collections(?:\/|$)|products$)/), compte(/^\/products\//)]).toEqual([
      28, 23, 1,
    ]);
    expect(Object.keys(ADRESSES_BOUTIQUE)).toHaveLength(57);
    expect(renvoyees).toHaveLength(32);
  });

  it('mènent à leur page en une seule redirection permanente, sur la racine comme sur www', () => {
    for (const [ancienne, page] of renvoyees) {
      for (const hote of ['runax.example.test', 'www.runax.example.test']) {
        expect(arrivee(ancienne, hote), ancienne).toEqual({ statut: 308, vers: `${SITE}${page}` });
      }
      // La page d'arrivée n'est pas renvoyée à son tour, ni à l'accueil.
      expect(arrivee(page), page).toEqual({ statut: 200, vers: null });
      expect(page).not.toBe('/');
    }
  });

  it('sans équivalent, ne mènent nulle part : la plateforme répond qu’elles n’existent pas', () => {
    for (const [ancienne, page] of Object.entries(ADRESSES_BOUTIQUE)) {
      if (page === null) expect(arrivee(ancienne), ancienne).toEqual({ statut: 200, vers: null });
    }
    expect(arrivee('/pages/inconnue')).toEqual({ statut: 200, vers: null });
    expect(arrivee('/pages/constructor')).toEqual({ statut: 200, vers: null });
  });

  it('gardent leur requête, et le produit lié depuis une collection a la même page', () => {
    expect(arrivee('/pages/coaching?utm_source=courriel').vers).toBe(`${SITE}/abonnement?utm_source=courriel`);
    expect(arrivee('/fr/pages/mes-formations?a=1').vers).toBe(
      `${SITE}/compte/connexion?suite=%2Fmon-espace%2Facademie&a=1`,
    );
    expect(arrivee('/collections/tout-voir/products/runax-club?variant=1').vers).toBe(`${SITE}/clubs?variant=1`);
  });
});
