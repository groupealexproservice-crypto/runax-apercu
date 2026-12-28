import { expect, test } from '@playwright/test';
import { ajouterJoursIso, dateDuJour, formaterDateLongue } from '../../lib/domain/validation';
import { defautsAuClavier, verifierAccessibilite } from './controles';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

// Le second serveur publie les deux langues.
const SERVEUR = `http://localhost:${PORT_LANGUES_E2E}`;
test.use({ baseURL: SERVEUR });

test('un test de terrain donne une limite avec sa marge, un essai incohérent n’en donne aucune, et tout s’efface', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(150_000);
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'terrain', { baseURL: SERVEUR });
  const aujourdhui = dateDuJour(new Date());
  const [ancien, recent] = [ajouterJoursIso(aujourdhui, -50), ajouterJoursIso(aujourdhui, -3)];
  const zones = page.getByRole('region', { name: 'Vos zones d’allure' });
  const terrain = page.getByRole('region', { name: 'Tests de terrain' });
  const volet = (titre: string) =>
    terrain.locator('details').filter({ has: page.locator('summary', { hasText: titre }) });
  try {
    // 1. Avant toute saisie : quand s'abstenir, quand arrêter, et aucune allure.
    await page.goto('/mon-espace/zones');
    await expect(terrain).toContainText('Effort intense déconseillé par une personne professionnelle de la santé.');
    await expect(terrain).toContainText('Arrêtez tout de suite en cas de douleur à la poitrine');
    await expect(terrain).toContainText('Aucune personne professionnelle de la santé ne les a encore relues.');
    await expect(zones).not.toContainText('/km');

    // 2. 7,2 km en 1 800 s : 4,00 m/s, 4:10. À 0,21 m/s près : 3,79 m/s, 4:24, et 4,21 m/s, 3:58.
    const trente = volet('Saisir un test de 30 minutes');
    await trente.locator('summary').click();
    await trente.getByRole('button', { name: 'Enregistrer le test' }).click();
    await expect(trente.getByText('Indiquez la date du test, depuis 1950.')).toBeVisible();
    await expect(trente.getByText('Indiquez une distance entre 2,9 et 11,6 km, par exemple 5,2.')).toBeVisible();
    await trente.getByLabel('Date du test').fill(ancien);
    await trente.getByLabel('Distance en 30 minutes (km)').fill('7,2');
    await trente.getByLabel('Conditions : sol, météo (facultatif)').fill('Piste, 8 °C');
    await trente.getByRole('button', { name: 'Enregistrer le test' }).click();
    await expect(trente.getByText('Test enregistré.')).toBeVisible();
    await expect(zones).toContainText(
      `Test du ${formaterDateLongue(ancien, 'fr')} : 7,2 km en 30 minutes, soit 14,4 km/h en moyenne.`,
    );
    await expect(zones).toContainText('Mesure ancienne · Mesure d’il y a 50 jours.');
    await expect(zones).toContainText('Limite estimée : 4:10 /km. Avec la marge d’erreur : de 4:24 /km à 3:58 /km.');
    await expect(zones).toContainText(
      'De 4:24 /km à 3:58 /km : autour de la limite. Le test ne permet pas de trancher.',
    );
    await expect(zones).toContainText('Conditions notées : Piste, 8 °C');
    await expect(zones).toContainText('Chiffres non validés : aucun coach ne les a contrôlés.');

    // 3. 1 200 m en 5:00, c'est 4,00 m/s, moins vite que 2 400 m en 8:49 : la série est refusée et la saisie reste.
    const essais = volet('Saisir trois essais pour la vitesse critique');
    await essais.locator('summary').click();
    await essais.getByLabel('Date du test').fill(recent);
    for (const [n, distance, temps] of [
      [1, '3600', '13:34'],
      [2, '2400', '8:49'],
      [3, '1200', '5:00'],
    ] as const) {
      await essais.getByLabel(`Essai ${n} : distance (m)`).fill(distance);
      await essais.getByLabel(`Essai ${n} : temps`).fill(temps);
    }
    await essais.getByRole('button', { name: 'Enregistrer les trois essais' }).click();
    await expect(essais.getByText('Un essai plus long doit être couru moins vite')).toBeVisible();
    await expect(essais.getByLabel('Essai 1 : distance (m)')).toHaveValue('3600');
    await expect(zones.getByRole('heading', { name: 'Vitesse critique' })).toHaveCount(0);

    // 4. 4:03 : la droite donne 4,203 m/s, 3:58. À 0,14 m/s près : 4:06 et 3:50.
    await essais.getByLabel('Essai 3 : temps').fill('4:03');
    await essais.getByRole('button', { name: 'Enregistrer les trois essais' }).click();
    await expect(essais.getByText('Test enregistré.')).toBeVisible();
    const critique = zones.getByRole('article').filter({ hasText: 'Trois essais du' });
    await expect(critique).toContainText('1 200 m en 4:03, 2 400 m en 8:49, 3 600 m en 13:34.');
    await expect(critique).toContainText('Limite estimée : 3:58 /km. Avec la marge d’erreur : de 4:06 /km à 3:50 /km.');
    await expect(critique).toContainText('Mesure d’il y a 3 jours.');
    await expect(critique).not.toContainText('Mesure ancienne');
    await expect(zones).toContainText('N’en faites pas la moyenne.');
    await critique.getByText('D’où vient la vitesse critique ?').click();
    await expect(critique).toContainText('178 m, à 88 m près. C’est trop imprécis pour prévoir un temps.');
    await verifierAccessibilite(page);

    // 5. Le laboratoire nomme ces tests, et rappelle qu'un coach doit les valider avant toute lecture.
    await page.goto('/mon-espace/performance');
    await expect(page.getByRole('listitem').filter({ hasText: 'Essai de vitesse critique' })).toHaveCount(3);
    await expect(
      page
        .getByRole('listitem')
        .filter({ hasText: 'Test de 30 minutes' })
        .getByText('En attente de validation humaine'),
    ).toBeVisible();

    // 6. En anglais : mêmes valeurs. Puis chaque test s'efface en entier, et la page redevient vide.
    await page.goto('/en/mon-espace/zones');
    const zonesEn = page.getByRole('region', { name: 'Your pace zones' });
    await expect(zonesEn).toContainText(
      'Estimated limit: 4:10 /km. With the margin of error: from 4:24 /km to 3:58 /km.',
    );
    await expect(zonesEn).toContainText(
      'Estimated limit: 3:58 /km. With the margin of error: from 4:06 /km to 3:50 /km.',
    );
    expect(await defautsAuClavier(page)).toEqual([]);
    const terrainEn = page.getByRole('region', { name: 'Field tests' });
    for (const titre of [
      `Delete the trials of ${formaterDateLongue(recent, 'en')}`,
      `Delete the 30-minute test of ${formaterDateLongue(ancien, 'en')}`,
    ]) {
      await terrainEn.getByText(titre).click();
      await verifierAccessibilite(page);
      await terrainEn
        .getByRole('listitem')
        .filter({ hasText: titre })
        .getByRole('button', { name: 'Delete permanently' })
        .click();
      await expect(terrainEn.getByText(titre)).toHaveCount(0);
      await expect(terrainEn.getByText('Test deleted.')).toBeVisible();
    }
    await expect(terrainEn.getByText('No test saved.')).toBeVisible();
    await expect(zonesEn).not.toContainText('/km');
    await page.goto('/en/mon-espace/performance');
    await expect(page.getByText('Critical speed trial')).toHaveCount(0);
  } finally {
    await contexte.close();
  }
});
