import { randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { signer } from '../../lib/serveur/signature';
import { verifierAccessibilite } from './controles';
import { confirmerAdresseMembre, ouvrirMembre } from './membres';

/**
 * Connecteur d'essai (docs/connecteurs.md) de bout en bout : des messages signés, envoyés comme un vrai service le ferait,
 * et ce que la personne et l'équipe en voient. Sorties fictives.
 */

/** Message neuf du service. Avec une distance, l'activité est créée ou corrigée ; sans distance, elle est supprimée. */
function message(compte: string, activite: string, distanceM?: number): string {
  const enveloppe = {
    id: `evenement-${randomBytes(6).toString('hex')}`,
    compte,
    type: distanceM === undefined ? 'activite.supprimee' : 'activite.enregistree',
    emisLe: new Date().toISOString(),
  };
  const mesures = {
    nom: 'Sortie reçue',
    sport: 'running',
    debut: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    fuseau: 'America/Montreal',
    dureeS: 1800,
    distanceM,
    deniveleM: null,
  };
  return JSON.stringify({
    ...enveloppe,
    activite: { id: activite, ...(distanceM === undefined ? {} : mesures) },
  });
}

/** Statut de la réponse du serveur à ce message, signé avec ce secret. */
async function envoyer(page: Page, corps: string, secret = process.env.RUNAX_CONNECTEUR_ESSAI_SECRET ?? '') {
  const reponse = await page.request.post('/api/integrations/essai/webhook', {
    data: Buffer.from(corps),
    headers: { 'content-type': 'application/json', 'x-connecteur-signature': signer(secret, corps, Date.now()) },
  });
  return reponse.status();
}

test('le même message reçu dix fois n’ajoute qu’une sortie ; elle suit les corrections du service, jusqu’au retrait de l’accès', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(150_000);
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'connecteur');
  const carte = page.getByRole('article').filter({ hasText: 'Connecteur d’essai' });
  const recues = carte.locator('.faits div', { hasText: 'Sorties reçues' }).locator('dd');
  const kilometres = page.locator('main .card', { hasText: 'Kilomètres courus' }).locator('.num');
  const statut = (texte: string) => page.getByRole('status').filter({ hasText: texte });
  try {
    // 1. Rien n'est relié tant que la personne ne l'a pas demandé.
    await page.goto('/mon-espace/connexions');
    await expect(carte.getByText('Non connecté', { exact: true })).toBeVisible();
    await verifierAccessibilite(page);
    await carte.getByRole('button', { name: 'Connecter', exact: true }).click();
    await expect(statut('Connexion ouverte.')).toBeVisible();
    await verifierAccessibilite(page);
    const compte = (await carte.getByText(/^essai-[0-9a-f]{12}$/).textContent()) ?? '';

    // 2. Le même message, dix fois en même temps : une sortie au journal, comptée une fois.
    const premier = message(compte, 'a-1', 5200);
    const statuts = await Promise.all(Array.from({ length: 10 }, () => envoyer(page, premier)));
    expect(statuts).toEqual(Array.from({ length: 10 }, () => 200));
    await page.goto('/mon-espace/connexions');
    await expect(recues).toHaveText('1');
    await verifierAccessibilite(page);
    await page.goto('/mon-espace');
    await expect(kilometres).toHaveText('5,2 km');
    await page.goto('/mon-espace/sorties');
    await page.getByRole('main').getByRole('link', { name: 'Sortie reçue' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sortie reçue');
    await expect(page.getByText(/^Course à pied\. Départ à .+ \(heure de Montréal\)\.$/)).toBeVisible();
    await verifierAccessibilite(page);
    const sortie = page.url();

    // 3. Corrigée par le service, elle change ; un message mal signé ne change rien.
    expect(await envoyer(page, message(compte, 'a-1', 6100))).toBe(200);
    expect(await envoyer(page, message(compte, 'a-1', 9900), 'un-autre-secret-de-test-assez-long-pour-servir')).toBe(
      401,
    );
    await page.goto('/mon-espace');
    await expect(kilometres).toHaveText('6,1 km');

    // 4. Supprimée chez le service, elle quitte le journal.
    expect(await envoyer(page, message(compte, 'a-1'))).toBe(200);
    expect((await page.goto(sortie))?.status()).toBe(404);

    // 5. Accès retiré en deux gestes, avec les sorties reçues : ce qui arrive ensuite n'entre plus.
    expect(await envoyer(page, message(compte, 'a-2', 4000))).toBe(200);
    await page.goto('/mon-espace/connexions');
    await carte.getByText('Retirer l’accès', { exact: true }).first().click();
    await carte.getByLabel('Supprimer aussi de mon journal la sortie reçue de ce service').check();
    await verifierAccessibilite(page);
    await carte.getByRole('button', { name: 'Retirer l’accès' }).click();
    await expect(statut('Accès retiré, et sorties supprimées de votre journal.')).toBeVisible();
    await expect(carte.getByText(/^Vous avez retiré l’accès le /)).toBeVisible();
    await verifierAccessibilite(page);
    expect(await envoyer(page, message(compte, 'a-3', 7000))).toBe(200);
    await page.goto('/mon-espace/sorties');
    await expect(page.getByRole('main').getByRole('link', { name: 'Sortie reçue' })).toHaveCount(0);
  } finally {
    await contexte.close();
  }
});

test('l’équipe suit les messages des connecteurs ; pour les autres, la page n’existe pas', async ({
  browser,
}, testInfo) => {
  const courriel = `admin-connecteurs-${testInfo.project.name}-r${testInfo.retry}@example.test`;
  const { contexte, page, pseudo } = await ouvrirMembre(browser, testInfo, 'receptions', {}, courriel);
  try {
    expect((await page.goto('/administration/receptions'))?.status()).toBe(404);
    await confirmerAdresseMembre(page, pseudo, courriel);
    await page.goto('/administration');
    await page.getByRole('link', { name: 'Messages des connecteurs' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Messages des connecteurs');
    await expect(page.getByText('Aucun message en échec.')).toBeVisible();
    await verifierAccessibilite(page);
  } finally {
    await contexte.close();
  }
});
