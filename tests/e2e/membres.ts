import { randomBytes } from 'node:crypto';
import {
  expect,
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  type Locator,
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
  /** Adresse à employer à la place de « <pseudo>@example.test » : celle d'un membre de l'équipe, par exemple. */
  courriel?: string,
): Promise<{ contexte: BrowserContext; page: Page; pseudo: string }> {
  const contexte = await browser.newContext({
    ...testInfo.project.use,
    extraHTTPHeaders: { 'x-forwarded-for': `203.0.113.${10 + (randomBytes(1).readUInt8(0) % 200)}` },
    ...options,
  });
  const page = await contexte.newPage();
  const pseudo = pseudoDeTest(usage);
  await page.goto('/compte/inscription');
  await refuserTemoins(page);
  await remplirInscription(page, pseudo, courriel);
  await expect(page).toHaveURL(/\/mon-espace$/);
  return { contexte, page, pseudo };
}

/**
 * « test-<usage>-<hasard> ». Le champ coupe au-delà de 24 caractères : un usage trop long perdrait le hasard, et deux
 * parcours lancés ensemble se disputeraient le même pseudo.
 */
export function pseudoDeTest(usage: string): string {
  const pseudo = `test-${usage}-${randomBytes(3).toString('hex')}`;
  if (pseudo.length > 24) throw new Error(`Pseudo de test trop long (24 caractères au plus) : ${pseudo}`);
  return pseudo;
}

/** Remplit et envoie le formulaire d'inscription affiché. La page qui suit dépend de celle d'où venait la personne. */
export async function remplirInscription(
  page: Page,
  pseudo: string,
  courriel = `${pseudo}@example.test`,
  /** À donner seulement si le parcours se reconnecte ensuite. */
  motDePasse = randomBytes(18).toString('base64url'),
): Promise<void> {
  await page.getByLabel('Pseudo public').fill(pseudo);
  await page.getByLabel('Courriel').fill(courriel);
  await page.getByLabel('Mot de passe').fill(motDePasse);
  await page.getByLabel('Pays ou région de résidence').selectOption('CA-QC');
  await page.getByLabel('Date de naissance').fill('1990-05-20');
  await page.getByLabel(/politique de confidentialité/).check();
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
}

/** Confirme l'adresse d'un membre ouvert par ouvrirMembre : le lien reçu à l'inscription (capteur SMTP local). */
export async function confirmerAdresseMembre(
  page: Page,
  pseudo: string,
  courriel = `${pseudo}@example.test`,
): Promise<void> {
  const message = await attendreCourriel(courriel, '/compte/verifier#jeton=');
  await page.goto(lienDe(message, '/compte/verifier'));
  await page.getByRole('button', { name: 'Confirmer mon adresse' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Adresse confirmée' })).toBeVisible();
}

/**
 * Les pages de « Plus », dans le menu des membres : la colonne de gauche sur ordinateur ; sur téléphone, le volet que le
 * bouton du bas de l'écran ouvre. Le volet se referme avec la page suivante.
 */
export async function ouvrirPlus(page: Page): Promise<Locator> {
  const menu = page.locator('nav.menu-espace');
  await expect(menu).toBeVisible();
  const bouton = menu.locator('.menu-espace__plus button');
  if (!(await bouton.isVisible())) return menu.locator('.menu-plus');
  const volet = menu.locator('dialog.volet-plus');
  if (!(await volet.isVisible())) await bouton.click();
  await expect(volet).toBeVisible();
  return volet;
}
