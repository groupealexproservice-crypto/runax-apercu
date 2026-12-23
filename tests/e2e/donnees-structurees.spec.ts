import { expect, test } from '@playwright/test';

/**
 * Données structurées publiées dans les pages : l’accueil décrit l’organisation, le site et le coaching, une fiche de
 * cours décrit son cours. Aucune note ni aucun avis. Tant que le paiement est coupé (le cas ici), aucun prix n'est
 * annoncé aux moteurs de recherche : l'offre n'est pas encore en vente.
 */

async function scriptsDeDonnees(page: import('@playwright/test').Page): Promise<string[]> {
  return page.locator('script[type="application/ld+json"]').allTextContents();
}

test.describe('Données structurées', () => {
  test('l’accueil décrit l’organisation et le site, sans note ni avis', async ({ page }) => {
    await page.goto('/');
    const scripts = await scriptsDeDonnees(page);
    expect(scripts).toHaveLength(1);

    const donnees = JSON.parse(scripts[0] ?? '') as { '@graph': { '@type': string; name: string }[] };
    expect(donnees['@graph'].map((noeud) => noeud['@type'])).toEqual(['Organization', 'WebSite', 'Service']);
    expect(scripts[0]).not.toMatch(/"price"|"offers"|InStock/);
    expect(scripts[0]).not.toMatch(/aggregateRating|"review"/);
  });

  test('une fiche de cours décrit son titre et son organisation', async ({ page }) => {
    await page.goto('/apprendre/cours/foulee-et-cadence');
    const scripts = await scriptsDeDonnees(page);
    expect(scripts).toHaveLength(1);

    expect(JSON.parse(scripts[0] ?? '')).toMatchObject({
      '@type': 'Course',
      name: 'Foulée et cadence : courir plus léger',
      provider: { '@type': 'Organization', name: 'BENEX ATHLETIC' },
    });
  });
});
