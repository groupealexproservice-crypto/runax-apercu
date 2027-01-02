import { randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { refuserTemoins } from './controles';
import { PORT_LANGUES_E2E } from './serveurs';

const SERVEUR_ANGLAIS = `http://localhost:${PORT_LANGUES_E2E}`;
const LARGEURS = [1024, 1280, 1440, 1920] as const;

test.describe('Bureau en anglais', () => {
  test.use({ baseURL: SERVEUR_ANGLAIS });

  test('the desktop rail stays in English, and the phone keeps its header', async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto('/en');
    await refuserTemoins(page, 'Reject all');

    await page.setViewportSize({ width: 320, height: 812 });
    await expect(page.getByRole('navigation', { name: 'Desktop navigation' })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Open the menu' })).toBeVisible();

    await page.setViewportSize({ width: 390, height: 812 });
    await expect(page.getByRole('navigation', { name: 'Desktop navigation' })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Open the menu' })).toBeVisible();

    for (const largeur of LARGEURS) {
      await page.setViewportSize({ width: largeur, height: 900 });
      const rail = page.getByRole('navigation', { name: 'Desktop navigation' });
      await expect(rail).toBeVisible();
      await expect(rail.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
      await expect(rail.getByRole('link', { name: 'Spaces' })).toBeVisible();
      await expect(rail.getByRole('link', { name: 'Learn' })).toBeVisible();
      await expect(page.locator('header .hdr__nav')).toBeHidden();
    }
  });

  test('Today in English shows empty and insufficient states on the desktop grid', async ({ page }) => {
    test.setTimeout(90_000);
    const pseudo = `test-bureau-${randomBytes(3).toString('hex')}`;
    await page.goto('/en/compte/inscription');
    await refuserTemoins(page, 'Reject all');
    await page.getByLabel('Public username').fill(pseudo);
    await page.getByLabel('Email').fill(`${pseudo}@example.test`);
    await page.getByLabel('Password').fill(randomBytes(12).toString('base64url'));
    await page.getByLabel('Country or region of residence').selectOption('CA-QC');
    await page.getByLabel('Date of birth').fill('1990-05-20');
    await page.getByLabel(/I have read the privacy policy/).check();
    await page.getByRole('button', { name: 'Create my account' }).click();
    await expect(page).toHaveURL(/\/en\/mon-espace$/);

    await page.setViewportSize({ width: 375, height: 812 });
    await expect(page.locator('.runax-dashboard')).toBeVisible();
    const sessionPhone = await page.locator('.runax-seance-principale').boundingBox();
    const volumePhone = await page.getByRole('heading', { name: 'Volume over the last 7 days' }).boundingBox();
    expect(sessionPhone).not.toBeNull();
    expect(volumePhone).not.toBeNull();
    expect(volumePhone!.y).toBeGreaterThanOrEqual(sessionPhone!.y + sessionPhone!.height - 1);

    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(page.getByRole('navigation', { name: 'My space' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Volume over the last 7 days' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Log overview' })).toBeVisible();
    await expect(page.getByText('The count starts with your first run.')).toBeVisible();
    await expect(page.getByText('Not enough rated sessions for an effort summary.')).toBeVisible();
    await expect(page.getByText('No kilometres run this week.')).toBeVisible();
    await expect(page.getByRole('img', { name: 'Kilometres run each day this week' })).toBeVisible();
    const session = await page.locator('.runax-seance-principale').boundingBox();
    const volume = await page.getByRole('heading', { name: 'Volume over the last 7 days' }).boundingBox();
    expect(session).not.toBeNull();
    expect(volume).not.toBeNull();
    expect(volume!.x).toBeGreaterThan(session!.x + 40);
  });
});
