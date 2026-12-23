import { randomBytes } from 'node:crypto';
import {
  expect,
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  type Page,
  type TestInfo,
} from '@playwright/test';
import { refuserTemoins } from './controles';
import { attendreCourriel, lienDe } from './courriels';

/**
 * Membre fictif, créé par le formulaire d'inscription dans son propre navigateur. Son pseudo commence par
 * « test-<usage> », son adresse est dans le domaine réservé example.test, son mot de passe est tiré au hasard. Son
 * adresse IP est distincte : les limites de tentatives ne se mélangent pas entre parcours (lib/serveur/limite.ts).
 */
export async function ouvrirMembre(
  browser: Browser,
  testInfo: TestInfo,
  usage: string,
  options: BrowserContextOptions = {},
): Promise<{ contexte: BrowserContext; page: Page; pseudo: string }> {
  const contexte = await browser.newContext({
    ...testInfo.project.use,
    extraHTTPHeaders: { 'x-forwarded-for': `203.0.113.${10 + (randomBytes(1).readUInt8(0) % 200)}` },
    ...options,
  });
  const page = await contexte.newPage();
  const pseudo = `test-${usage}-${randomBytes(3).toString('hex')}`;
  await page.goto('/compte/inscription');
  await refuserTemoins(page);
  await page.getByLabel('Pseudo public').fill(pseudo);
  await page.getByLabel('Courriel').fill(`${pseudo}@example.test`);
  await page.getByLabel('Mot de passe').fill(randomBytes(18).toString('base64url'));
  await page.getByLabel('Pays ou région de résidence').selectOption('CA-QC');
  await page.getByLabel('Date de naissance').fill('1990-05-20');
  await page.getByLabel(/politique de confidentialité/).check();
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page).toHaveURL(/\/mon-espace$/);
  return { contexte, page, pseudo };
}

/** Confirme l'adresse d'un membre ouvert par ouvrirMembre : le lien reçu à l'inscription (capteur SMTP local). */
export async function confirmerAdresseMembre(page: Page, pseudo: string): Promise<void> {
  const message = await attendreCourriel(`${pseudo}@example.test`, '/compte/verifier#jeton=');
  await page.goto(lienDe(message, '/compte/verifier'));
  await page.getByRole('button', { name: 'Confirmer mon adresse' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Adresse confirmée' })).toBeVisible();
}
