import { createHash } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { PORT_LANGUES_E2E } from './serveurs';
import { refuserTemoins } from './controles';

const avis = [
  {
    href: '/licences/barlow-condensed-OFL-1.1.txt',
    sha256: '046ee27d8bddc6b6ee08eee53c96dbf3ec1f6df561644e018507dd8ffcb11d31',
    noms: { fr: /Barlow Condensed.*avis original OFL 1\.1/, en: /Barlow Condensed.*original OFL 1\.1 notice/ },
  },
  {
    href: '/licences/inter-OFL-1.1.txt',
    sha256: '3b0a5fca3d17942cde889069889dedbbbd075e9b599968c82a95f4d944e9b345',
    noms: { fr: /Inter.*avis original OFL 1\.1/, en: /Inter.*original OFL 1\.1 notice/ },
  },
];

const pages = [
  {
    langue: 'fr',
    adresse: '/legal/licences',
    titre: 'Polices',
    bouton: 'Tout refuser',
    section: 'section[aria-labelledby="s-polices"]',
  },
  {
    langue: 'en',
    adresse: `http://localhost:${PORT_LANGUES_E2E}/en/legal/licences`,
    titre: 'Fonts',
    bouton: 'Reject all',
    section: 'section[aria-labelledby="s-fonts"]',
  },
] as const;

for (const { langue, adresse, titre, bouton, section } of pages) {
  test(`avis des polices ${langue} : liens et fichiers publics complets`, async ({ request }) => {
    const reponse = await request.get(adresse);
    expect(reponse.status()).toBe(200);
    const html = await reponse.text();
    for (const ressource of avis) {
      expect(html).toContain(`href="${ressource.href}"`);
      const fichier = await request.get(new URL(ressource.href, reponse.url()).href);
      expect(fichier.status()).toBe(200);
      expect(fichier.headers()['content-type']).toContain('text/plain');
      expect(
        createHash('sha256')
          .update(await fichier.body())
          .digest('hex'),
      ).toBe(ressource.sha256);
    }
  });

  test(`avis des polices ${langue} : liens nommés et accessibles`, async ({ page }) => {
    await page.goto(adresse);
    await refuserTemoins(page, bouton);
    await expect(page.getByRole('heading', { name: titre, exact: true })).toBeVisible();
    const region = page.locator(section);
    for (const ressource of avis) {
      const lien = region.getByRole('link', { name: ressource.noms[langue] });
      await expect(lien).toBeVisible();
      await expect(lien).toHaveAttribute('href', ressource.href);
      await expect(lien).toHaveAttribute('hreflang', 'en');
    }
    const analyse = await new AxeBuilder({ page })
      .include(section)
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();
    expect(analyse.violations).toEqual([]);
  });
}
