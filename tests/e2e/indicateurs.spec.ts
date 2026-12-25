import { expect, test } from '@playwright/test';
import { DEFINITIONS } from '../../lib/domain/indicateurs';
import { verifierAccessibilite } from './controles';
import { confirmerAdresseMembre, ouvrirMembre } from './membres';

/**
 * Indicateurs de l'équipe (docs/indicateurs.md) dans un navigateur : la page n'existe que pour l'équipe, chaque nombre a sa
 * définition, et ce que rien ne mesure le dit. Les autres parcours créent des comptes en même temps : les nombres
 * eux-mêmes se vérifient dans tests/partages/indicateurs-serveur.ts.
 */
test('l’équipe lit chaque indicateur avec sa définition ; un membre ne trouve pas la page', async ({
  browser,
}, testInfo) => {
  const adresse = `admin-indicateurs-${testInfo.project.name}-r${testInfo.retry}@example.test`;
  const { contexte, page, pseudo } = await ouvrirMembre(browser, testInfo, 'indicateurs', {}, adresse);
  try {
    // L'adresse est celle de l'équipe, mais elle n'est pas confirmée : la page n'existe pas encore.
    expect((await page.goto('/administration/indicateurs'))?.status()).toBe(404);
    await confirmerAdresseMembre(page, pseudo, adresse);
    await page.goto('/administration');
    await page.getByRole('main').getByRole('link', { name: 'Indicateurs', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Indicateurs');

    const indicateur = (nom: string) =>
      page.getByRole('article').filter({ has: page.getByRole('heading', { level: 3, name: nom, exact: true }) });
    for (const { nom, texte, mesure } of Object.values(DEFINITIONS)) {
      await expect(indicateur(nom).getByText(texte, { exact: true }), nom).toBeVisible();
      await expect(indicateur(nom).getByText('Non mesuré', { exact: true }), nom).toHaveCount(mesure ? 0 : 1);
    }
    // Ce compte vient d'être créé : il y en a au moins un, et sa première semaine n'est pas finie.
    await expect(indicateur('Membres actifs').locator('.indicateur-valeur')).toHaveText(
      /^(Moins de 5 comptes|\d+ sur \d+|\d+\s%\s\(.+ sur .+\))$/,
    );
    await verifierAccessibilite(page);
  } finally {
    await contexte.close();
  }
});
