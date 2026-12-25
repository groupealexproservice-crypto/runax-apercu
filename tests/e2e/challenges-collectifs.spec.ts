import { randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { ajouterJoursIso, dateDuJour } from '../../lib/domain/validation';
import { allerAuClavier, refuserTemoins, verifierAccessibilite } from './controles';
import { confirmerAdresseMembre, ouvrirMembre, pseudoDeTest, remplirInscription } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

/**
 * Challenges collectifs (docs/challenges.md) de bout en bout : l'équipe prépare et publie, une personne arrive par la page
 * du challenge, crée son compte, participe, ajoute une sortie, la corrige, lit un nouveau règlement, puis part. Sur
 * ordinateur et sur téléphone.
 */

/** Sortie saisie à la main, datée d'aujourd'hui. Renvoie l'adresse de sa page. */
async function ajouterSortie(page: Page, distance: string): Promise<string> {
  await page.getByLabel('Date de la sortie').fill(dateDuJour(new Date()));
  await page.getByLabel('Distance (km)').fill(distance);
  await page.getByLabel('Durée').fill('52:30');
  await page.getByRole('button', { name: 'Enregistrer la sortie' }).click();
  await expect(page).toHaveURL(/\/mon-espace\/sorties\/[0-9a-f-]{36}$/);
  return page.url();
}

test('l’équipe publie un challenge ; une personne le rejoint depuis sa page, y ajoute une sortie, la corrige et repart', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(240_000);
  const suffixe = randomBytes(3).toString('hex');
  const adresse = `/challenges/test-${suffixe}`;
  const titre = `Challenge de test ${suffixe}`;
  const aujourdhui = dateDuJour(new Date());
  const courrielEquipe = `admin-challenges-${testInfo.project.name}-r${testInfo.retry}@example.test`;
  const equipe = await ouvrirMembre(browser, testInfo, 'equipe', {}, courrielEquipe);
  const contexte = await browser.newContext({
    ...testInfo.project.use,
    extraHTTPHeaders: { 'x-forwarded-for': `203.0.113.${10 + (randomBytes(1).readUInt8(0) % 200)}` },
  });
  const membre = await contexte.newPage();
  const pseudo = pseudoDeTest('collectif');
  const statut = (page: Page, texte: string) => page.getByRole('status').filter({ hasText: texte });
  const participation = membre.getByRole('region', { name: 'Votre participation' });
  try {
    // 1. L'administration n'existe pas avant que l'adresse de l'équipe soit confirmée.
    const admin = equipe.page;
    expect((await admin.goto('/administration/challenges'))?.status()).toBe(404);
    await confirmerAdresseMembre(admin, equipe.pseudo, courrielEquipe);
    await admin.goto('/administration/challenges');
    await verifierAccessibilite(admin);

    // 2. Un brouillon : dates à l'envers refusées sous leur champ, la saisie reste.
    await admin.getByRole('link', { name: 'Préparer un challenge' }).click();
    await admin.getByLabel('Adresse de la page').fill(`test-${suffixe}`);
    await admin.getByLabel('Premier jour').fill(aujourdhui);
    await admin.getByLabel('Dernier jour').fill(ajouterJoursIso(aujourdhui, -1));
    await admin.getByLabel('Objectif commun, en kilomètres').fill('100');
    await admin.getByLabel('Titre en français').fill(titre);
    await admin.getByLabel('Accroche en français').fill('Accroche de test.');
    await admin.getByLabel('Description en français').fill('Description de test.');
    await admin.getByRole('button', { name: 'Créer le brouillon' }).click();
    await expect(admin.getByLabel('Dernier jour')).toHaveAttribute('aria-invalid', 'true');
    await expect(admin.getByLabel('Titre en français')).toHaveValue(titre);
    await verifierAccessibilite(admin);
    await admin.getByLabel('Dernier jour').fill(ajouterJoursIso(aujourdhui, 27));
    await admin.getByRole('button', { name: 'Créer le brouillon' }).click();
    await expect(admin).toHaveURL(/\/administration\/challenges\/[0-9a-f-]{36}\?avis=cree$/);
    const fiche = admin.url().replace(/\?.*$/, '');
    await expect(admin.getByText(/^Avant de publier, il manque le titre anglais/)).toBeVisible();
    await expect(admin.getByText('Publier le challenge', { exact: true })).toHaveCount(0);
    await verifierAccessibilite(admin);

    // 3. Un brouillon n'existe pas pour le public, ni son image.
    expect((await membre.goto(adresse))?.status()).toBe(404);
    expect((await membre.request.get(`${adresse}/partage.png`)).status()).toBe(404);
    expect((await admin.request.get(`/api${adresse}`)).status()).toBe(404);

    // 4. Textes anglais, règlement changé, puis publication en deux gestes.
    await admin.getByLabel('Titre en anglais').fill(`Test challenge ${suffixe}`);
    await admin.getByLabel('Accroche en anglais').fill('Test tagline.');
    await admin.getByLabel('Description en anglais').fill('Test description.');
    await admin.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await expect(admin.getByText('Publier le challenge', { exact: true })).toBeVisible();
    await admin.getByLabel('Marche', { exact: true }).check();
    await admin.getByRole('button', { name: 'Enregistrer le règlement' }).click();
    await expect(statut(admin, 'Règlement enregistré.')).toBeVisible();
    await admin.goto(fiche);
    await expect(admin.getByLabel('Marche', { exact: true })).toBeChecked();
    await admin.getByText('Publier le challenge', { exact: true }).click();
    await verifierAccessibilite(admin);
    await admin.getByRole('button', { name: 'Publier maintenant' }).click();
    await expect(statut(admin, 'Challenge publié : sa page est ouverte à tous.')).toBeVisible();
    await expect(admin.getByLabel('Premier jour')).toHaveCount(0);
    await verifierAccessibilite(admin);

    // 5. Un visiteur le trouve depuis la communauté. S'inscrire le ramène ici.
    await membre.goto('/communaute');
    await refuserTemoins(membre);
    await membre.getByRole('link', { name: 'Voir les challenges collectifs' }).click();
    await expect(membre.getByRole('heading', { name: 'Challenges collectifs', level: 1 })).toBeVisible();
    await verifierAccessibilite(membre);
    await membre.getByRole('link', { name: titre }).click();
    await expect(membre.getByRole('heading', { name: titre, level: 1 })).toBeVisible();
    await expect(membre.getByText('Activités acceptées : course à pied et marche.')).toBeVisible();
    await expect(membre.getByText(/^Le total s’affiche à partir de 5 participants\./)).toBeVisible();
    await verifierAccessibilite(membre);
    expect((await membre.request.get(`${adresse}/partage.png`)).headers()['content-type']).toBe('image/png');
    await membre.getByRole('link', { name: 'Rejoindre le challenge' }).click();
    await remplirInscription(membre, pseudo);
    await expect(membre).toHaveURL(new RegExp(`${adresse}$`));

    // 6. Adresse à confirmer d'abord ; deux clics de suite n'inscrivent qu'une fois.
    await expect(
      membre.getByText(/^Pour rejoindre le challenge, confirmez d’abord votre adresse courriel/),
    ).toBeVisible();
    await confirmerAdresseMembre(membre, pseudo);
    await membre.goto(adresse);
    await membre.getByRole('button', { name: 'Rejoindre le challenge' }).dblclick();
    await expect(
      membre.getByRole('status').filter({ hasText: /vous participez au challenge|Vous participez déjà/ }),
    ).toBeVisible();
    await expect(membre.getByRole('button', { name: 'Rejoindre le challenge' })).toHaveCount(0);
    await verifierAccessibilite(membre);
    await membre.reload();
    await expect(membre.getByText('Vous participez à ce challenge.')).toBeVisible();
    await expect(participation.getByText('Aucune sortie ne compte encore.')).toBeVisible();
    await verifierAccessibilite(membre);

    // 7. Une sortie ajoutée entre dans sa participation et valide la semaine, ici comme dans Mon espace.
    await membre.getByRole('link', { name: 'Ajouter une sortie' }).first().click();
    const sortie = await ajouterSortie(membre, '10,2');
    await membre.goto(adresse);
    await expect(participation.getByText('Comptée', { exact: true })).toBeVisible();
    await expect(participation.getByRole('definition').filter({ hasText: '10,2 km' })).toBeVisible();
    await expect(membre.getByRole('listitem').filter({ hasText: 'Semaine 1' })).toContainText('Validée');
    await verifierAccessibilite(membre);
    await membre.goto('/mon-espace');
    const carte = membre.getByRole('article').filter({ hasText: titre });
    await expect(carte).toContainText('Vous avez ajouté 10,2 km.');
    await verifierAccessibilite(membre);
    // L'API de lecture dit la même chose : sa participation à la personne seule, et aucun total sous le seuil public.
    const participationDe = async (page: Page) => (await page.request.get(`/api${adresse}/moi`)).json();
    expect(await participationDe(membre)).toMatchObject({ participation: { metres: 10_200, comptees: 1 } });
    expect(await participationDe(admin)).toEqual({ participation: null });
    const api = await membre.request.get(`/api${adresse}`);
    expect(await api.json()).toMatchObject({ titre: { fr: titre }, total: null });
    expect(api.headers()).toMatchObject({ 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' });

    // 8. Corrigée sous la distance minimale, elle sort du total et la page dit pourquoi.
    await membre.goto(`${sortie}/modifier`);
    await membre.getByLabel('Distance (km)').fill('0,8');
    await membre.getByLabel('Durée').fill('6:00');
    await membre.getByRole('button', { name: 'Enregistrer les modifications' }).click();
    await expect(membre).toHaveURL(sortie);
    await membre.goto(adresse);
    await expect(participation.getByText('Plus courte que la distance minimale.')).toBeVisible();
    await expect(membre.getByRole('listitem').filter({ hasText: 'Semaine 1' })).toContainText('À valider');

    // 9. L'équipe voit des nombres, aucun pseudo ; le total recalculé est le même.
    await admin.goto(fiche);
    const suivi = admin.getByRole('region', { name: 'Suivi', exact: true });
    await expect(suivi).toContainText(/Participants\s*1/);
    await expect(suivi).toContainText('Plus courte que la distance minimale.');
    await expect(admin.getByRole('main')).not.toContainText(pseudo);
    await admin.getByRole('button', { name: 'Vérifier le total' }).click();
    await expect(statut(admin, 'Total vérifié : 0 km, rien à corriger.')).toBeVisible();

    // 10. Un nouveau règlement se dit dans Mon espace, sans courriel ; la personne règle ce qu'elle reçoit.
    await admin.goto(fiche);
    await admin.getByLabel('Distance minimale d’une sortie, en kilomètres').fill('2');
    await admin.getByLabel('Date d’effet').fill(ajouterJoursIso(aujourdhui, 1));
    await admin.getByLabel('Ce qui change, en français').fill('Deux kilomètres au moins.');
    await admin.getByLabel('Ce qui change, en anglais').fill('Two kilometres at least.');
    await admin.getByRole('button', { name: 'Publier cette version' }).click();
    await expect(statut(admin, 'Règlement enregistré.')).toBeVisible();
    await membre.goto('/mon-espace');
    await expect(membre.getByText('1 notification non lue')).toBeVisible();
    await verifierAccessibilite(membre);
    await membre.getByRole('link', { name: 'Lire mes notifications' }).click();
    const liste = membre.getByRole('main').getByRole('list').filter({ hasText: 'Nouveau règlement pour' });
    await expect(liste.getByRole('listitem')).toHaveText([/^Nouveau règlement pour .+\s: ce qui change, et quand\./]);
    await expect(liste.getByRole('link', { name: titre })).toBeVisible();
    const rappel = membre.getByLabel('Un rappel avant la fin d’une semaine pas encore validée');
    await expect(rappel).not.toBeChecked();
    // Sans souris : jusqu'à la case, puis jusqu'au bouton.
    await allerAuClavier(membre, rappel);
    await membre.keyboard.press('Space');
    await allerAuClavier(membre, membre.getByRole('button', { name: 'Enregistrer mes choix' }));
    await membre.keyboard.press('Enter');
    await expect(statut(membre, 'Réglages enregistrés.')).toBeVisible();
    await verifierAccessibilite(membre);
    await membre.reload();
    await expect(rappel).toBeChecked();
    await liste.getByRole('link', { name: 'ce qui change, et quand' }).click();
    await expect(membre.getByText('Deux kilomètres au moins.')).toBeVisible();
    await verifierAccessibilite(membre);
    await membre.goto(adresse);
    await participation.getByRole('link', { name: 'choisissez ce que vous recevez' }).click();
    await expect(membre).toHaveURL(/\/mon-espace\/notifications$/);
    await membre.goto(adresse);

    // 11. Départ en deux gestes, au clavier, puis retour possible. Ce que le challenge disait part avec lui.
    await allerAuClavier(membre, participation.locator('summary', { hasText: 'Quitter le challenge' }));
    await membre.keyboard.press('Enter');
    await verifierAccessibilite(membre);
    await allerAuClavier(membre, participation.getByRole('button', { name: 'Confirmer mon départ' }));
    await membre.keyboard.press('Enter');
    await expect(membre.getByText(/^Vous avez quitté ce challenge\./)).toBeVisible();
    await expect(membre.getByRole('button', { name: 'Revenir dans le challenge' })).toBeVisible();
    await verifierAccessibilite(membre);
    await membre.goto('/mon-espace/notifications');
    await expect(membre.getByText(/^Aucune notification pour l’instant\./)).toBeVisible();
    await verifierAccessibilite(membre);

    // 12. En anglais, sur le second serveur, qui le publie : même règlement, titre anglais, image de partage en anglais.
    // Avec le stockage JSON, ce serveur a ses propres données : le challenge n'y est pas.
    if (process.env.RUNAX_STOCKAGE?.trim() === 'postgres') {
      const anglais = `http://localhost:${PORT_LANGUES_E2E}`;
      await membre.goto(`${anglais}/en${adresse}`);
      await expect(membre.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(membre.getByRole('heading', { name: `Test challenge ${suffixe}`, level: 1 })).toBeVisible();
      await expect(membre.getByText('Accepted activities: running and walking.')).toBeVisible();
      await verifierAccessibilite(membre);
      const image = await membre.locator('meta[property="og:image"]').getAttribute('content');
      expect(new URL(image ?? '').search).toBe('?langue=en');
      const reponse = await membre.request.get(`${anglais}${adresse}/partage.png?langue=en`);
      expect(reponse.headers()['content-type']).toBe('image/png');
      await membre.goto(`${anglais}/en${adresse}/reglement`);
      await expect(membre.getByRole('heading', { name: 'Version 1' })).toBeVisible();
      await expect(membre.getByText('Two kilometres at least.')).toBeVisible();
      await verifierAccessibilite(membre);
    }

    // 13. Archivé, il reste lisible mais ferme ses inscriptions.
    await admin.goto(fiche);
    await admin.getByText('Archiver le challenge', { exact: true }).click();
    await admin.getByRole('button', { name: 'Archiver maintenant' }).click();
    await expect(statut(admin, 'Challenge archivé')).toBeVisible();
    await verifierAccessibilite(admin);
    await membre.goto(adresse);
    await expect(membre.getByText('Ce challenge est terminé : les inscriptions sont closes.')).toBeVisible();
    await expect(membre.getByRole('button', { name: 'Revenir dans le challenge' })).toHaveCount(0);
  } finally {
    await equipe.contexte.close();
    await contexte.close();
  }
});

test('un challenge absent répond 404, dans les deux langues, et les filtres du catalogue sont des liens', async ({
  page,
}) => {
  for (const adresse of ['/challenges/absent', '/en/challenges/absent', '/challenges/absent/reglement']) {
    expect((await page.goto(adresse))?.status(), adresse).toBe(404);
  }
  await page.goto('/challenges');
  await refuserTemoins(page);
  await page.getByRole('link', { name: 'Terminés' }).click();
  await expect(page).toHaveURL(/\/challenges\?etat=terminee$/);
  await expect(page.getByRole('link', { name: 'Terminés' })).toHaveAttribute('aria-current', 'true');
  await verifierAccessibilite(page);
});
