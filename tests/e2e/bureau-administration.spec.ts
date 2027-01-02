import { expect, test } from '@playwright/test';
import { confirmerAdresseMembre, ouvrirMembre } from './membres';

test('les sous-pages d’administration utilisent la largeur de l’ordinateur, sans changer le téléphone', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(180_000);
  const courriel = `admin-bureau-${testInfo.project.name}-r${testInfo.retry}@example.test`;
  const equipe = await ouvrirMembre(browser, testInfo, 'bureau-admin', {}, courriel);
  try {
    await confirmerAdresseMembre(equipe.page, equipe.pseudo, courriel);
    await equipe.page.setViewportSize({ width: 375, height: 812 });
    await equipe.page.goto('/administration/indicateurs');
    expect(
      await equipe.page
        .locator('.admin-indicateurs > section')
        .first()
        .evaluate((element) => getComputedStyle(element).display),
    ).not.toBe('grid');

    await equipe.page.setViewportSize({ width: 1440, height: 900 });
    await expect(equipe.page.locator('header .hdr__nav')).toBeHidden();
    expect(
      await equipe.page
        .locator('.admin-indicateurs > section')
        .first()
        .evaluate((element) => getComputedStyle(element).display),
    ).toBe('grid');
    const premier = await equipe.page.locator('.admin-indicateurs .indicateur').nth(0).boundingBox();
    const second = await equipe.page.locator('.admin-indicateurs .indicateur').nth(1).boundingBox();
    expect(premier).not.toBeNull();
    expect(second).not.toBeNull();
    expect(second!.x).toBeGreaterThan(premier!.x + 80);

    await equipe.page.goto('/administration/comptes');
    expect(
      await equipe.page.locator('.comptes-bureau__grille').evaluate((element) => getComputedStyle(element).display),
    ).toBe('grid');
    const procedure = await equipe.page.getByText('Une personne qui peut se connecter').boundingBox();
    const recherche = await equipe.page.getByRole('button', { name: 'Chercher le compte' }).boundingBox();
    expect(procedure).not.toBeNull();
    expect(recherche).not.toBeNull();
    expect(recherche!.x).toBeGreaterThan(procedure!.x + 80);

    await equipe.page.goto('/administration/coachs');
    expect(
      await equipe.page.locator('.coachs-bureau__grille').evaluate((element) => getComputedStyle(element).display),
    ).toBe('grid');
    const role = await equipe.page.getByRole('heading', { name: 'Accorder le rôle coach' }).boundingBox();
    const liste = await equipe.page.getByRole('heading', { name: 'Coachs', exact: true }).boundingBox();
    expect(role).not.toBeNull();
    expect(liste).not.toBeNull();
    expect(liste!.x).toBeGreaterThan(role!.x + 80);

    await equipe.page.goto('/administration/avis');
    expect(
      await equipe.page.locator('.avis-bureau__grille').evaluate((element) => getComputedStyle(element).display),
    ).toBe('grid');

    await equipe.page.setViewportSize({ width: 1280, height: 900 });
    await equipe.page.goto('/administration/clients');
    expect(
      await equipe.page.locator('.registre-bureau__grille').evaluate((element) => getComputedStyle(element).display),
    ).toBe('grid');
    const offre = await equipe.page.locator('.registre-bureau__grille > .callout').boundingBox();
    const tableau = await equipe.page.locator('.registre-bureau__tableau').boundingBox();
    expect(offre).not.toBeNull();
    expect(tableau).not.toBeNull();
    expect(tableau!.x).toBeGreaterThan(offre!.x + 80);

    await equipe.page.goto('/administration/abonnements');
    expect(
      await equipe.page.locator('.registre-bureau__grille').evaluate((element) => getComputedStyle(element).display),
    ).toBe('grid');

    await equipe.page.setViewportSize({ width: 1440, height: 900 });
    await equipe.page.goto('/administration/receptions');
    expect(
      await equipe.page.locator('.receptions-bureau__grille').evaluate((element) => getComputedStyle(element).display),
    ).toBe('grid');
    const faits = await equipe.page.locator('.receptions-bureau__grille .facts').boundingBox();
    const echecs = await equipe.page.getByRole('heading', { name: /En échec/ }).boundingBox();
    expect(faits).not.toBeNull();
    expect(echecs).not.toBeNull();
    expect(echecs!.x).toBeGreaterThan(faits!.x + 80);

    await equipe.page.goto('/administration/partenaires');
    expect(
      await equipe.page.locator('.partenaires-bureau__grille').evaluate((element) => getComputedStyle(element).display),
    ).toBe('grid');
    const marques = await equipe.page.getByRole('heading', { name: 'Marques', exact: true }).boundingBox();
    const demandes = await equipe.page.getByRole('heading', { name: 'Demandes reçues' }).boundingBox();
    expect(marques).not.toBeNull();
    expect(demandes).not.toBeNull();
    expect(demandes!.x).toBeGreaterThan(marques!.x + 80);

    await equipe.page.goto('/administration/challenges');
    expect(
      await equipe.page.locator('.challenges-bureau__grille').evaluate((element) => getComputedStyle(element).display),
    ).toBe('grid');

    await equipe.page.goto('/administration/challenges/nouveau');
    const formulaireLarge = await equipe.page.locator('.challenge-nouveau-bureau').boundingBox();
    expect(formulaireLarge).not.toBeNull();
    expect(formulaireLarge!.width).toBeGreaterThan(880);

    await equipe.page.goto('/administration/valorisation');
    expect(
      await equipe.page
        .locator('.valorisation-bureau__actifs')
        .evaluate((element) => getComputedStyle(element).display),
    ).toBe('grid');

    await equipe.page.goto('/administration/messages');
    expect(
      await equipe.page.locator('.messages-bureau__grille').evaluate((element) => getComputedStyle(element).display),
    ).toBe('grid');

    await equipe.page.setViewportSize({ width: 375, height: 812 });
    await equipe.page.goto('/administration/comptes');
    expect(
      await equipe.page.locator('.comptes-bureau__grille').evaluate((element) => getComputedStyle(element).display),
    ).not.toBe('grid');
    await equipe.page.goto('/administration/coachs');
    expect(
      await equipe.page.locator('.coachs-bureau__grille').evaluate((element) => getComputedStyle(element).display),
    ).not.toBe('grid');
    await equipe.page.goto('/administration/clients');
    expect(
      await equipe.page.locator('.registre-bureau__grille').evaluate((element) => getComputedStyle(element).display),
    ).not.toBe('grid');
    await equipe.page.goto('/administration/receptions');
    expect(
      await equipe.page.locator('.receptions-bureau__grille').evaluate((element) => getComputedStyle(element).display),
    ).not.toBe('grid');
    await equipe.page.goto('/administration/partenaires');
    expect(
      await equipe.page.locator('.partenaires-bureau__grille').evaluate((element) => getComputedStyle(element).display),
    ).not.toBe('grid');
    await equipe.page.goto('/administration/challenges/nouveau');
    const formulaireEtroit = await equipe.page.locator('.challenge-nouveau-bureau').boundingBox();
    expect(formulaireEtroit).not.toBeNull();
    expect(formulaireEtroit!.width).toBeLessThan(400);
  } finally {
    await equipe.contexte.close();
  }
});
