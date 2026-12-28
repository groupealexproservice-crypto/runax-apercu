import { expect, test } from '@playwright/test';
import { ajouterJoursIso, dateDuJour, formaterDateLongue } from '../../lib/domain/validation';
import { defautsAuClavier, verifierAccessibilite } from './controles';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

// Le second serveur publie les deux langues.
const SERVEUR = `http://localhost:${PORT_LANGUES_E2E}`;
test.use({ baseURL: SERVEUR });

test('deux seuils recopiés d’un rapport donnent trois zones datées, se corrigent, puis s’effacent', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(150_000);
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'zones', { baseURL: SERVEUR });
  const aujourdhui = dateDuJour(new Date());
  const [ancien, recent] = [ajouterJoursIso(aujourdhui, -50), ajouterJoursIso(aujourdhui, -10)];
  const zones = page.getByRole('region', { name: 'Vos zones d’allure' });
  const seuils = page.getByRole('region', { name: 'Seuils mesurés en laboratoire' });
  try {
    // 1. Aucune mesure : la page dit ce qu'il faut, sans aucune allure.
    await page.goto('/mon-espace/performance');
    await page.getByRole('link', { name: 'Zones et mesures du laboratoire' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Zones d’entraînement');
    await expect(zones).toContainText(
      'Aucune zone : il faut un test de terrain, ou les deux vitesses de seuil d’un test en laboratoire.',
    );
    await expect(zones).not.toContainText('/km');
    await expect(page.getByText('ce sont des données de santé')).toBeVisible();
    await verifierAccessibilite(page);

    // 2. Un envoi vide nomme chaque champ.
    await seuils.getByRole('button', { name: 'Enregistrer les seuils' }).click();
    await expect(seuils.getByText('Indiquez la date du test, depuis 1950.')).toBeVisible();
    await expect(seuils.getByText('Indiquez une vitesse entre 5 et 24 km/h, par exemple 12,5.')).toHaveCount(2);
    await verifierAccessibilite(page);

    // 3. 12,5 km/h : 3600 ÷ 12,5 = 288 s, 4:48. 15 km/h : 240 s, 4:00. Il y a 50 jours : plus de 42, donc ancienne.
    await seuils.getByLabel('Date du test').fill(ancien);
    await seuils.getByLabel('Vitesse au premier seuil (km/h)').fill('12,5');
    await seuils.getByLabel('Vitesse au second seuil (km/h)').fill('15');
    await seuils.getByRole('button', { name: 'Enregistrer les seuils' }).click();
    await expect(seuils.getByText('Seuils enregistrés.')).toBeVisible();
    await expect(zones).toContainText(
      `Test en laboratoire du ${formaterDateLongue(ancien, 'fr')} : premier seuil à 12,5 km/h, second seuil à 15 km/h.`,
    );
    await expect(zones).toContainText('Mesure ancienne · Mesure d’il y a 50 jours.');
    await expect(zones).toContainText('Zone 1, sous le premier seuil : plus lent que 4:48 /km.');
    await expect(zones).toContainText('Zone 2, entre les deux seuils : de 4:48 /km à 4:00 /km.');
    await expect(zones).toContainText('Zone 3, au-dessus du second seuil : plus rapide que 4:00 /km.');
    await expect(zones).toContainText('Marge d’erreur inconnue');
    await expect(zones).toContainText('aucune personne qualifiée n’a encore relu cette page');

    // 4. Une correction inversée est refusée ; la bonne se date, et les zones la suivent.
    await seuils.getByText(`Corriger les seuils du ${formaterDateLongue(ancien, 'fr')}`).click();
    const correction = seuils.getByRole('listitem').first();
    await correction.getByLabel('Vitesse au premier seuil (km/h)').fill('16');
    await correction.getByRole('button', { name: 'Enregistrer la correction' }).click();
    await expect(
      correction.getByText('La vitesse au second seuil doit être plus rapide que la première.'),
    ).toBeVisible();
    await correction.getByLabel('Date du test').fill(recent);
    // 3600 ÷ 12,75 = 282,4 s, 4:42.
    await correction.getByLabel('Vitesse au premier seuil (km/h)').fill('12,75');
    await correction.getByRole('button', { name: 'Enregistrer la correction' }).click();
    await expect(correction.getByText('Seuils corrigés.')).toBeVisible();
    await expect(correction.getByText(`Corrigée le ${formaterDateLongue(aujourdhui, 'fr')}.`)).toBeVisible();
    await expect(zones).toContainText('Mesure d’il y a 10 jours.');
    await expect(zones).not.toContainText('Mesure ancienne');
    await expect(zones).toContainText('Zone 1, sous le premier seuil : plus lent que 4:42 /km.');
    await zones.getByText('Comment ces zones sont-elles tracées ?').click();
    await expect(zones).toContainText('ce délai est un choix du produit');
    await verifierAccessibilite(page);

    // 5. En anglais : mêmes valeurs. Puis la suppression, en deux temps, au clavier comme à la souris.
    await page.goto('/en/mon-espace/zones');
    const zonesEn = page.getByRole('region', { name: 'Your pace zones' });
    await expect(zonesEn).toContainText('Zone 2, between the two thresholds: from 4:42 /km to 4:00 /km.');
    await expect(zonesEn).toContainText('Margin of error unknown');
    await expect(page.getByText(`${formaterDateLongue(recent, 'en')}: 12.75 and 15 km/h`)).toBeVisible();
    expect(await defautsAuClavier(page)).toEqual([]);
    await page.getByText(`Delete the thresholds of ${formaterDateLongue(recent, 'en')}`).click();
    await expect(page.getByText('Both speeds are erased and cannot be recovered.')).toBeVisible();
    await verifierAccessibilite(page);
    await page.getByRole('button', { name: 'Delete permanently' }).click();
    await expect(page.getByText('Measurement deleted.')).toBeVisible();
    await expect(page.getByText('No threshold saved.')).toBeVisible();
    await expect(zonesEn).toContainText(
      'No zones: a field test, or both threshold speeds from a laboratory test, is needed.',
    );
  } finally {
    await contexte.close();
  }
});
