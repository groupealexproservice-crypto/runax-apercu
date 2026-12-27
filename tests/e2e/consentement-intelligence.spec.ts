import { expect, test, type Page, type Request } from '@playwright/test';
import { ouvrirMembre } from './membres';

const INTELLIGENCE = '/mon-espace/intelligence';
const EXPORT = '/mon-espace/export';
const SIGNAL_FATIGUE = 'Une fatigue forte a été déclarée. Ce n’est pas un avis médical.';
const QUESTION = 'Quel est mon indice de récupération ?';

function carte(page: Page, titre: string) {
  return page.locator('article').filter({ has: page.getByRole('heading', { name: titre, exact: true }) });
}

async function exportDuCompte(page: Page, chemin = EXPORT) {
  const reponse = await page.request.get(chemin);
  expect(reponse.status()).toBe(200);
  expect(reponse.headers()['cache-control']).toContain('no-store');
  return (await reponse.json()) as {
    compte: { pseudo: string };
    bilansRecuperation: unknown[];
    coachIa: { echanges: { question: string; reponse: string }[] };
  };
}

/** Rejoue l'action serveur réellement soumise par l'interface, sans inventer un endpoint ni un identifiant d'action. */
async function rejouerBilan(page: Page, originale: Request) {
  const entetes = originale.headers();
  const corps = originale.postDataBuffer();
  expect(entetes['next-action']).toBeTruthy();
  expect(corps).not.toBeNull();
  const headers: Record<string, string> = { origin: new URL(originale.url()).origin };
  for (const nom of ['next-action', 'next-router-state-tree', 'content-type', 'accept']) {
    if (entetes[nom] !== undefined) headers[nom] = entetes[nom];
  }
  const reponse = await page.request.post(originale.url(), { headers, data: corps! });
  // Un refus métier peut rester dans une réponse RSC 200 ; c'est l'absence d'écriture qui constitue la preuve.
  expect(reponse.status()).toBeLessThan(500);
}

test('intelligence : accord de récupération, retrait, rejeu serveur et isolation des deux comptes', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(120_000);
  const a = await ouvrirMembre(browser, testInfo, 'recup-a');
  const b = await ouvrirMembre(browser, testInfo, 'recup-b');
  const visiteur = await browser.newContext({ ...testInfo.project.use });
  try {
    const page = a.page;
    const autre = b.page;
    const fatigue = page.getByLabel('Fatigue, de 1 à 5');
    const donner = page.getByRole('button', { name: 'Accepter les bilans de récupération' });

    await page.goto(INTELLIGENCE);
    await expect(carte(page, 'Indice de récupération')).toContainText('Indice indisponible');
    await expect(carte(page, 'Signaux prudents')).not.toContainText(SIGNAL_FATIGUE);
    await page.goto('/mon-espace');
    await expect(fatigue).toHaveCount(0);
    await donner.click();
    await expect(page.getByRole('alert').filter({ hasText: 'Cochez la case pour donner votre accord' })).toBeVisible();
    expect((await exportDuCompte(page)).bilansRecuperation).toEqual([]);

    await page.getByLabel(/J’accepte que BENEX ATHLETIC garde mes bilans de récupération/).check();
    await donner.click();
    await expect(page.getByRole('status').filter({ hasText: 'Accord enregistré.' })).toBeVisible();
    await fatigue.selectOption('5');
    await page.getByLabel('Durée du sommeil').fill('7 h 30');
    await page.getByLabel('Qualité du sommeil, de 1 à 5').selectOption('2');
    const demande = page.waitForRequest((r) => r.method() === 'POST' && Boolean(r.headers()['next-action']));
    await page.getByRole('button', { name: 'Enregistrer le bilan' }).click();
    const actionBilan = await demande;
    await expect(page.getByRole('status').filter({ hasText: 'Bilan du jour enregistré.' })).toBeVisible();

    await page.goto(INTELLIGENCE);
    await expect(carte(page, 'Indice de récupération')).toContainText(/Indice estimé[ \u00a0]: \d+\/100/);
    await expect(carte(page, 'Signaux prudents')).toContainText(SIGNAL_FATIGUE);
    await page.getByLabel('Votre question').fill(QUESTION);
    await page.getByRole('button', { name: 'Demander', exact: true }).click();
    await expect(carte(page, 'Mémoire du coach')).toContainText(QUESTION);
    await expect(carte(page, 'Mémoire du coach')).toContainText(/Indice de récupération estimé[ \u00a0]: \d+\/100/);
    const donneesA = await exportDuCompte(page);
    expect(donneesA.compte.pseudo).toBe(a.pseudo);
    expect(donneesA.bilansRecuperation).toEqual([
      expect.objectContaining({ fatigue: 5, sommeilMin: 450, qualiteSommeil: 2 }),
    ]);
    expect(donneesA.coachIa.echanges).toEqual([expect.objectContaining({ question: QUESTION })]);

    // L'identité de la requête vient de la session, pas d'un identifiant fourni par le client.
    await autre.goto(INTELLIGENCE);
    await expect(carte(autre, 'Indice de récupération')).toContainText('Indice indisponible');
    await expect(carte(autre, 'Signaux prudents')).not.toContainText(SIGNAL_FATIGUE);
    await expect(carte(autre, 'Mémoire du coach')).not.toContainText(QUESTION);
    const donneesB = await exportDuCompte(autre, `${EXPORT}?usagerId=${encodeURIComponent(a.pseudo)}`);
    expect(donneesB.compte.pseudo).toBe(b.pseudo);
    expect(donneesB.bilansRecuperation).toEqual([]);
    expect(donneesB.coachIa.echanges).toEqual([]);
    const anonyme = await visiteur.newPage();
    expect((await anonyme.request.get(EXPORT)).status()).toBe(401);
    await rejouerBilan(anonyme, actionBilan);
    await rejouerBilan(autre, actionBilan);
    expect((await exportDuCompte(autre)).bilansRecuperation).toEqual([]);

    await page.goto('/mon-espace/confidentialite');
    await page.getByRole('button', { name: 'Retirer l’accord des bilans' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Accord retiré. Vos bilans' })).toBeVisible();
    expect((await exportDuCompte(page)).bilansRecuperation).toEqual([]);

    // Un ancien POST valide ne peut plus enregistrer de bilan sans accord en cours.
    await rejouerBilan(page, actionBilan);
    expect((await exportDuCompte(page)).bilansRecuperation).toEqual([]);
    await page.goto(INTELLIGENCE);
    await expect(carte(page, 'Indice de récupération')).toContainText('Indice indisponible');
    await expect(carte(page, 'Signaux prudents')).not.toContainText(SIGNAL_FATIGUE);
    await expect(carte(page, 'Mémoire du coach')).not.toContainText(QUESTION);
    await expect(carte(page, 'Mémoire du coach')).not.toContainText('Indice de récupération estimé');

    // Un second accord ne doit pas ressusciter la mémoire calculée sous l'ancien accord.
    await page.goto('/mon-espace');
    await expect(donner).toBeVisible();
    await page.getByLabel(/J’accepte que BENEX ATHLETIC garde mes bilans de récupération/).check();
    await donner.click();
    await expect(page.getByRole('status').filter({ hasText: 'Accord enregistré.' })).toBeVisible();
    await page.goto(INTELLIGENCE);
    await expect(carte(page, 'Indice de récupération')).toContainText('Indice indisponible');
    await expect(carte(page, 'Mémoire du coach')).not.toContainText(QUESTION);
    expect((await exportDuCompte(autre)).bilansRecuperation).toEqual([]);
  } finally {
    await Promise.all([a.contexte.close(), b.contexte.close(), visiteur.close()]);
  }
});
