import { expect, test } from '@playwright/test';
import { allerAuClavier, refuserTemoins, verifierAccessibilite } from './controles';
import { PORT_LANGUES_E2E } from './serveurs';

const ANGLAIS = `http://localhost:${PORT_LANGUES_E2E}/en/outils/nutrition-sportive`;

test('le calculateur affiche des fourchettes, refuse une condition déclarée, et ne conseille rien de médical', async ({
  page,
}) => {
  await page.goto('/outils/nutrition-sportive');
  await refuserTemoins(page);
  await expect(page.getByText('ni un avis médical ni un avis diététique')).toBeVisible();
  await expect(page.getByText('Validation professionnelle requise')).toBeVisible();
  await page.getByLabel('Masse corporelle (kg)').fill('70');
  await page.getByLabel('Durée prévue de l’effort (minutes)').fill('90');
  await allerAuClavier(page, page.getByRole('button', { name: 'Afficher les fourchettes' }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toContainText('70–280 g');
  await expect(page.getByRole('status')).toContainText('30–60 g/h');
  await expect(page.getByRole('link', { name: /Nutrition and Athletic Performance/ })).toBeVisible();
  await verifierAccessibilite(page);

  await page.getByLabel(/Je déclare une maladie/).check();
  await page.getByRole('button', { name: 'Afficher les fourchettes' }).click();
  await expect(page.getByRole('status')).toContainText('aucun calcul');
  await expect(page.getByRole('status')).not.toContainText('70–280 g');
});

test('en anglais, le calculateur refuse une saisie hors domaine', async ({ page }) => {
  await page.goto(ANGLAIS);
  await refuserTemoins(page, 'Reject all');
  await expect(page.getByText('neither medical advice nor dietetic advice')).toBeVisible();
  await page.getByLabel('Body mass (kg)').fill('20');
  await page.getByLabel('Planned duration of exercise (minutes)').fill('90');
  await page.getByRole('button', { name: 'Show the ranges' }).click();
  await expect(page.getByRole('status')).toContainText('outside the validity domain');
  await verifierAccessibilite(page);
});
