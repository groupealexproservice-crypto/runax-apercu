import { expect, test } from '@playwright/test';
import { verifierAccessibilite } from './controles';
import { confirmerAdresseMembre, ouvrirMembre } from './membres';

test('la nutrition et le réseau de professionnels ne promettent rien : information générale, aucune fiche inventée', async ({
  page,
}) => {
  await page.goto('/sante/nutrition');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nutrition sportive');
  await expect(page.getByText('Ce n’est pas un plan personnalisé.')).toBeVisible();
  await expect(page.getByText('aucun produit n’est recommandé ici')).toBeVisible();
  await expect(page.getByRole('main').getByRole('note')).toBeVisible();
  await page.goto('/reseau-professionnels');
  await expect(page.getByText(/^Aucun professionnel n’est référencé aujourd’hui\./)).toBeVisible();
});

test('un club : adresse confirmée pour le créer, refus sous son champ, puis il passe au membre qui reste et part avec lui', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(120_000);
  const creation = await ouvrirMembre(browser, testInfo, 'club');
  const adhesion = await ouvrirMembre(browser, testInfo, 'club');
  const { page, pseudo } = creation;
  const autre = adhesion.page;
  const club = `Club de ${pseudo}`;
  const nom = page.getByLabel('Nom', { exact: true });
  const description = page.getByLabel('Description (facultatif)');
  const creer = page.getByRole('button', { name: 'Créer le club' });
  try {
    // 1. Sans adresse confirmée, la création est refusée ; ce qui est écrit reste.
    await page.goto('/communaute/clubs');
    await nom.fill(club);
    await description.fill('Club de test.\nSeconde ligne.');
    await creer.click();
    await expect(page.getByRole('alert').filter({ hasText: 'Confirmez votre adresse courriel' })).toBeVisible();
    await expect(nom).toHaveValue(club);
    await expect(description).toHaveValue('Club de test.\nSeconde ligne.');
    await confirmerAdresseMembre(page, pseudo);

    // 2. Un nom qui se ferait passer pour le site est refusé sous son champ ; la description reste.
    await page.goto('/communaute/clubs');
    await nom.fill('Club officiel BENEX');
    await description.fill('Club de test.\nSeconde ligne.');
    await creer.click();
    await expect(page.getByRole('alert').filter({ hasText: 'Corrigez les champs indiqués.' })).toBeVisible();
    await expect(nom).toHaveAttribute('aria-invalid', 'true');
    await expect(nom).toHaveAccessibleDescription(/Ce nom reprend le nom du site, qui lui est réservé\./);
    await expect(nom).toHaveValue('Club officiel BENEX');
    await expect(description).toHaveValue('Club de test.\nSeconde ligne.');
    await verifierAccessibilite(page);
    await nom.fill(club);
    await creer.click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(club);
    await expect(page.getByText('Aucune sortie partagée par les membres sur cette période.')).toBeVisible();
    await expect(page.getByRole('note').filter({ hasText: 'Vous êtes le seul membre' })).toBeVisible();
    await verifierAccessibilite(page);

    // 3. Une autre personne le rejoint. La première part, prévenue que le club passe au membre le plus ancien.
    await autre.goto('/communaute/clubs');
    await autre.getByRole('link', { name: club }).click();
    await autre.getByRole('button', { name: 'Rejoindre le club' }).click();
    await expect(autre.getByRole('status').filter({ hasText: 'C’est fait, vous êtes inscrit.' })).toBeVisible();
    await verifierAccessibilite(autre);
    await page.reload();
    await expect(page.getByRole('note').filter({ hasText: 'le club passe au membre le plus ancien' })).toBeVisible();
    await page.getByRole('button', { name: 'Quitter le club' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'C’est fait, vous n’êtes plus inscrit.' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Modifier ou supprimer' })).toHaveCount(0);

    // 4. La dernière personne part : le club est supprimé, et la liste le dit.
    await autre.reload();
    await expect(autre.getByRole('note').filter({ hasText: 'Vous êtes le seul membre' })).toBeVisible();
    await autre.getByRole('button', { name: 'Quitter le club' }).click();
    await expect(autre).toHaveURL(/\/communaute\/clubs\?avis=club-supprime$/);
    await expect(autre.getByRole('status').filter({ hasText: 'il est supprimé, avec ses challenges.' })).toBeVisible();
    await expect(autre.getByRole('link', { name: club })).toHaveCount(0);
    await verifierAccessibilite(autre);
  } finally {
    await creation.contexte.close();
    await adhesion.contexte.close();
  }
});

test('un challenge et un événement se créent, se corrigent et se suppriment, avec un avis à chaque fois', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(120_000);
  const { contexte, page, pseudo } = await ouvrirMembre(browser, testInfo, 'challenge');
  const titre = page.getByLabel('Titre', { exact: true });
  const enregistrer = page.getByRole('button', { name: 'Enregistrer les modifications' });
  const supprimer = page.getByRole('button', { name: 'Supprimer définitivement' });
  try {
    await confirmerAdresseMembre(page, pseudo);

    // 1. Une fin avant le début est refusée sous la date de fin ; le reste de la saisie ne bouge pas.
    await page.goto('/communaute/challenges');
    await titre.fill(`Challenge de ${pseudo}`);
    await page.getByLabel('Début').fill('2027-03-10');
    await page.getByLabel('Fin').fill('2027-03-01');
    await page.getByRole('button', { name: 'Créer le challenge' }).click();
    await expect(page.getByLabel('Fin')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByLabel('Fin')).toHaveAccessibleDescription(/la fin vient après le début/);
    await expect(titre).toHaveValue(`Challenge de ${pseudo}`);
    await expect(page.getByLabel('Début')).toHaveValue('2027-03-10');
    await verifierAccessibilite(page);
    await page.getByLabel('Fin').fill('2027-03-31');
    await page.getByRole('button', { name: 'Créer le challenge' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Challenge de ${pseudo}`);
    await expect(page.getByText('Du 10 mars 2027 au 31 mars 2027.')).toBeVisible();
    await verifierAccessibilite(page);

    // 2. Un titre trop court ne remplace pas le bon ; une modification acceptée se lit tout de suite.
    await titre.fill('ab');
    await enregistrer.click();
    await expect(titre).toHaveAttribute('aria-invalid', 'true');
    await expect(titre).toHaveValue('ab');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Challenge de ${pseudo}`);
    await titre.fill(`Challenge corrigé de ${pseudo}`);
    await enregistrer.click();
    await expect(page.getByRole('status').filter({ hasText: 'Modifications enregistrées.' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Challenge corrigé de ${pseudo}`);
    await expect(titre).toHaveValue(`Challenge corrigé de ${pseudo}`);

    // 3. Supprimé : retour à la liste, avec l'avis.
    await page.getByText('Supprimer le challenge', { exact: true }).click();
    await verifierAccessibilite(page);
    await supprimer.click();
    await expect(page).toHaveURL(/\/communaute\/challenges\?avis=supprime$/);
    await expect(page.getByRole('status').filter({ hasText: 'C’est supprimé.' })).toBeVisible();
    await expect(page.getByRole('link', { name: `Challenge corrigé de ${pseudo}` })).toHaveCount(0);

    // 4. Un événement : sa ligne, sa description ligne par ligne, puis sa suppression.
    await page.goto('/communaute/evenements');
    await titre.fill(`Sortie de ${pseudo}`);
    await page.getByLabel('Lieu').fill('Parc de test');
    await page.getByLabel('Date').fill('2027-04-18');
    await page.getByLabel('Description (facultatif)').fill('Première ligne.\nSeconde ligne.');
    await page.getByRole('button', { name: 'Publier l’événement' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Sortie de ${pseudo}`);
    await expect(page.getByText('Parc de test · 18 avril 2027.')).toBeVisible();
    const lignes = page.getByRole('paragraph').filter({ hasText: 'Première ligne.' });
    expect(await lignes.evaluate((element) => (element as HTMLElement).innerText)).toBe(
      'Première ligne.\nSeconde ligne.',
    );
    await verifierAccessibilite(page);
    await page.getByText('Supprimer l’événement', { exact: true }).click();
    await supprimer.click();
    await expect(page).toHaveURL(/\/communaute\/evenements\?avis=supprime$/);
    await expect(page.getByRole('status').filter({ hasText: 'C’est supprimé.' })).toBeVisible();
    await verifierAccessibilite(page);
  } finally {
    await contexte.close();
  }
});
