import { expect, test, type Page } from '@playwright/test';
import { verifierAccessibilite } from './controles';

/** Contrôles d'un écran : aucun défaut d'accessibilité, aucun débordement sur un écran de 320 px, et une capture. */
export async function controlerEcran(page: Page, nom: string): Promise<void> {
  await verifierAccessibilite(page);
  const taille = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 720 });
  const deborde = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(deborde, `${nom} déborde à 320 px`).toBeLessThanOrEqual(0);
  if (taille) await page.setViewportSize(taille);
  await page.screenshot({ path: test.info().outputPath(`${nom}.png`), fullPage: true });
}
