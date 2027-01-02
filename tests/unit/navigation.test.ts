import { describe, expect, it } from 'vitest';
import { contenus } from '@/lib/contenu';
import { sitePages } from '@/lib/navigation';

/** Pages dont la route est écrite à la main (outils, formulaires, logique), hors registre de contenu. */
const ROUTES_DEDIEES = new Set([
  '/',
  '/videos',
  '/entrainement/plans',
  '/outils/chronometre',
  '/outils/intervalles',
  '/outils/allure',
  '/outils/nutrition',
  '/outils/nutrition-sportive',
  '/outils/import',
  '/abonnement',
  '/communaute',
  '/clubs',
  '/challenges',
  '/partenaires',
  '/plan-du-site',
  '/espaces',
  '/espaces/athlete',
  '/espaces/pro',
  '/espaces/admin',
  '/espaces/ai',
  '/espaces/academy',
  '/espaces/communaute',
  '/espaces/camps',
  '/espaces/performance',
  '/mon-espace/intelligence',
]);

describe('carte du site', () => {
  const hrefs = sitePages.map((p) => p.href);
  const connus = new Set(hrefs);

  it('ne contient aucun lien en double', () => {
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it('chaque page du registre de contenu est listée dans la carte', () => {
    for (const c of contenus) {
      expect(connus.has(c.href), `${c.href} absent de lib/navigation.ts`).toBe(true);
    }
  });

  it('chaque page de la carte a une route : contenu ou route dédiée', () => {
    const dediees = new Set(ROUTES_DEDIEES);
    const contenusHref = new Set(contenus.map((c) => c.href));
    for (const href of hrefs) {
      expect(contenusHref.has(href) || dediees.has(href), `${href} n'a pas de route`).toBe(true);
    }
  });

  it('les liens internes des cartes de contenu pointent vers une page connue', () => {
    for (const c of contenus) {
      for (const carte of c.cartes ?? []) {
        expect(connus.has(carte.href), `${c.href} renvoie vers ${carte.href}, absent de la carte`).toBe(true);
      }
    }
  });
});
