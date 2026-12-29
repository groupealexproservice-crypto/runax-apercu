import { randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { MARQUE } from '../../lib/ecosysteme/marque';
import { ANCIENNE_CLE_THEME } from '../../lib/theme';
import { allerAuClavier, defautsAuClavier, refuserTemoins, verifierAccessibilite } from './controles';
import { confirmerAdresseMembre, ouvrirMembre } from './membres';
import { PORT_ORGANISATIONS_E2E } from './serveurs';

/**
 * Organisations, espace ouvert (docs/organisations.md) : l'équipe crée, une personne accepte après avoir lu ce que
 * l'organisation verra d'elle, invite, change un rôle, part, et l'équipe ferme. Ce serveur d'essai est le seul où l'espace
 * est ouvert ; fermé, il est vérifié par tests/e2e/organisations.spec.ts.
 */
const SERVEUR = `http://localhost:${PORT_ORGANISATIONS_E2E}`;
const VOIT = 'Aucun entraînement, aucune donnée de santé, aucun message, aucun suivi avec un coach.';

const statut = (page: Page, texte: string) => page.getByRole('status').filter({ hasText: texte });
/** Le formulaire de création : la fiche d'une organisation que personne n'administre a le même champ, dans son volet. */
const creationDe = (page: Page) => page.getByRole('region', { name: 'Nouvelle organisation' });
/** Un geste en deux temps : ouvrir le volet, puis confirmer. */
async function confirmer(page: Page, volet: string | RegExp, bouton: string): Promise<void> {
  const details = page.locator('details', { has: page.locator('summary').filter({ hasText: volet }) });
  await details.locator('summary').click();
  await details.getByRole('button', { name: bouton }).click();
}

test('une organisation de bout en bout : créer, inviter, lire avant d’accepter, changer un rôle, partir, fermer', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(300_000);
  const nom = `Organisation de test ${randomBytes(3).toString('hex')}`;
  const courrielEquipe = `admin-organisations-${testInfo.project.name}-r${testInfo.retry}@example.test`;
  const ici = { baseURL: SERVEUR };
  const equipe = await ouvrirMembre(browser, testInfo, 'org-equipe', ici, courrielEquipe);
  const alix = await ouvrirMembre(browser, testInfo, 'org-alix', ici);
  const maud = await ouvrirMembre(browser, testInfo, 'org-maud', ici);
  try {
    // 1. L'équipe crée l'organisation. Un pseudo inconnu se corrige sous son champ, sans rien perdre.
    await confirmerAdresseMembre(equipe.page, equipe.pseudo, courrielEquipe);
    await equipe.page.goto('/administration');
    await equipe.page.getByRole('link', { name: 'Organisations', exact: true }).click();
    await expect(equipe.page.getByRole('heading', { level: 1, name: 'Organisations' })).toBeVisible();
    await expect(equipe.page.getByText('Vous n’y entrez pas')).toBeVisible();
    // Fermée partout ailleurs, cette page n'est pas dans la liste de marque.spec.ts : son nom public se lit ici.
    await expect(equipe.page).toHaveTitle(new RegExp(MARQUE));
    expect((await equipe.page.content()).replaceAll(ANCIENNE_CLE_THEME, '')).not.toMatch(/benex/i);
    await verifierAccessibilite(equipe.page);
    const creation = creationDe(equipe.page);
    await creation.getByLabel('Nom de l’organisation').fill(nom);
    const administratrice = creation.getByLabel('Pseudo de la personne qui l’administrera');
    await administratrice.fill('test-personne-inconnue');
    await equipe.page.getByRole('button', { name: 'Créer l’organisation' }).click();
    await expect(administratrice).toHaveAccessibleDescription(/Aucun compte ne peut être invité sous ce pseudo\./);
    await expect(creation.getByLabel('Nom de l’organisation')).toHaveValue(nom);
    await administratrice.fill(alix.pseudo);
    await equipe.page.getByRole('button', { name: 'Créer l’organisation' }).click();
    await expect(statut(equipe.page, 'Organisation créée.')).toBeVisible();
    const fiche = equipe.page.getByRole('article', { name: nom });
    await expect(fiche).toContainText('Personne ne l’administre encore.');
    await expect(equipe.page.locator('main')).not.toContainText(alix.pseudo);
    await verifierAccessibilite(equipe.page);

    // 2. La personne invitée l'apprend sur sa page des notifications. Sans adresse confirmée, aucun bouton n'échoue.
    const a = alix.page;
    await a.goto('/mon-espace/notifications');
    await expect(a.getByText('Une organisation vous invite.')).toBeVisible();
    await a.getByRole('link', { name: 'Voir l’invitation' }).click();
    const invitation = a.getByRole('article', { name: nom });
    await expect(invitation).toContainText(VOIT);
    await expect(invitation.getByRole('note')).toContainText('ouvrez d’abord le lien reçu par courriel');
    await expect(invitation.getByRole('button')).toHaveText(['Refuser']);
    await verifierAccessibilite(a);
    await confirmerAdresseMembre(a, alix.pseudo);

    // 3. Elle lit ce que l'organisation verra, avant le bouton, puis accepte au clavier.
    await a.goto('/organisations');
    const accepter = invitation.getByRole('button', { name: 'Accepter' });
    await expect(accepter).toHaveAccessibleDescription(new RegExp(`${nom}.*${VOIT}`));
    const [lu, bouton] = await Promise.all([invitation.getByText(VOIT).boundingBox(), accepter.boundingBox()]);
    expect(lu!.y + lu!.height).toBeLessThan(bouton!.y);
    await verifierAccessibilite(a);
    await allerAuClavier(a, accepter);
    await a.keyboard.press('Enter');
    await expect(a).toHaveURL(/\/organisations\/[0-9a-f-]{36}\?avis=bienvenue$/);
    await expect(statut(a, 'Vous faites maintenant partie de cette organisation.')).toBeVisible();
    await expect(a.getByRole('heading', { level: 1 })).toHaveText(nom);
    const adresse = new URL(a.url()).pathname;
    await expect(a.getByText('Vous en êtes la dernière personne')).toHaveCount(1);
    await verifierAccessibilite(a);

    // 4. Pour toute autre personne, l'organisation n'existe pas : pas même pour l'équipe, ni pour quelqu'un d'invité.
    for (const page of [maud.page, equipe.page]) expect((await page.request.get(adresse)).status()).toBe(404);
    const pseudo = a.getByLabel('Pseudo de la personne');
    await pseudo.fill('test-personne-inconnue');
    await a.getByLabel('Rôle proposé').selectOption('gestion');
    await a.getByRole('button', { name: 'Inviter', exact: true }).click();
    await expect(pseudo).toHaveAccessibleDescription(/Aucun compte ne peut être invité sous ce pseudo\./);
    await expect(pseudo).toHaveValue('test-personne-inconnue');
    await expect(a.getByLabel('Rôle proposé')).toHaveValue('gestion');
    await pseudo.fill(maud.pseudo);
    await a.getByLabel('Rôle proposé').selectOption('membre');
    await a.getByRole('button', { name: 'Inviter', exact: true }).click();
    await expect(statut(a, 'Invitation enregistrée.')).toBeVisible();
    await expect(a.getByRole('button', { name: `Retirer l’invitation (${maud.pseudo})` })).toBeVisible();
    expect((await maud.page.request.get(adresse)).status()).toBe(404);
    await verifierAccessibilite(a);

    // 5. L'autre personne refuse, reçoit une nouvelle invitation, l'accepte, et ne lit que qui administre.
    const m = maud.page;
    await confirmerAdresseMembre(m, maud.pseudo);
    await m.goto('/organisations');
    await m.getByRole('article', { name: nom }).getByRole('button', { name: 'Refuser' }).click();
    await expect(statut(m, 'Invitation refusée.')).toBeVisible();
    await expect(m.locator('.reponse-de-liste').filter({ hasText: 'Invitation refusée.' })).toBeFocused();
    await expect(m.getByText('Aucune invitation en attente.')).toBeVisible();
    await a.reload();
    await expect(a.getByText('Aucune invitation en attente.')).toBeVisible();
    await a.getByLabel('Pseudo de la personne').fill(maud.pseudo);
    await a.getByRole('button', { name: 'Inviter', exact: true }).click();
    await expect(statut(a, 'Invitation enregistrée.')).toBeVisible();
    await m.reload();
    await m.getByRole('article', { name: nom }).getByRole('button', { name: 'Accepter' }).click();
    await expect(m).toHaveURL(new RegExp(`${adresse}\\?avis=bienvenue$`));
    await expect(m.locator('main')).toContainText('Votre rôle : Membre');
    await expect(m.locator('main')).toContainText(alix.pseudo);
    await expect(m.getByRole('heading', { name: 'Membres' })).toHaveCount(0);
    await expect(m.getByRole('heading', { name: 'Journal des gestes' })).toHaveCount(0);
    await verifierAccessibilite(m);
    expect(await defautsAuClavier(m)).toEqual([]);

    // 6. Seule à administrer, la première personne confie ce rôle avant de partir.
    await a.reload();
    await expect(a.getByText('Personne d’autre n’administre cette organisation.')).toBeVisible();
    await expect(a.getByRole('button', { name: 'Quitter l’organisation' })).toHaveCount(0);
    const ligne = a.locator('.liste-gestion > li').filter({ hasText: maud.pseudo }).filter({ hasText: 'Gérer' });
    await ligne.locator('summary').click();
    await ligne.getByLabel('Rôle').selectOption('administration');
    await verifierAccessibilite(a);
    await ligne.getByRole('button', { name: 'Enregistrer le rôle' }).click();
    await expect(statut(a, 'Rôle enregistré.')).toBeVisible();
    await expect(ligne).toContainText('Administration, depuis le');
    await a.getByLabel('Nom', { exact: true }).fill('Club officiel RUNAX');
    await a.getByRole('button', { name: 'Enregistrer le nom' }).click();
    await expect(a.getByLabel('Nom', { exact: true })).toHaveAccessibleDescription(/reprend le nom du site/);
    await confirmer(a, 'Quitter l’organisation', 'Quitter l’organisation');
    await expect(a).toHaveURL(/\/organisations\?avis=parti$/);
    await expect(statut(a, 'Vous avez quitté l’organisation.')).toBeVisible();
    await expect(a.getByText('Vous ne faites partie d’aucune organisation.')).toBeVisible();
    expect((await a.request.get(adresse)).status()).toBe(404);

    // 7. Le journal garde les gestes, sans le refus.
    await m.reload();
    const journal = m.getByRole('region', { name: 'Journal des gestes' });
    await expect(journal).toContainText(`Départ : ${alix.pseudo}.`);
    await expect(journal).toContainText(
      `Rôle changé : ${maud.pseudo}, par ${alix.pseudo}. Nouveau rôle : Administration.`,
    );
    await expect(journal.getByRole('listitem').filter({ hasText: /refus/i })).toHaveCount(0);
    await verifierAccessibilite(m);

    // 8. L'équipe ferme : plus personne ne lit l'organisation, et chacun peut encore la quitter.
    await equipe.page.reload();
    await expect(fiche.locator('.facts')).toContainText(/Administration\s*1/);
    await confirmer(equipe.page, `Fermer (${nom})`, 'Fermer l’organisation');
    await expect(fiche).toContainText('Fermée le');
    await verifierAccessibilite(equipe.page);
    expect((await m.request.get(adresse)).status()).toBe(404);
    await m.goto('/organisations');
    await expect(m.getByRole('heading', { name: 'Organisations fermées' })).toBeVisible();
    await verifierAccessibilite(m);
    await confirmer(m, `Quitter l’organisation (${nom})`, 'Quitter l’organisation');
    await expect(statut(m, 'Vous avez quitté l’organisation.')).toBeVisible();
    await expect(m.getByRole('heading', { name: 'Organisations fermées' })).toHaveCount(0);
  } finally {
    for (const { contexte } of [equipe, alix, maud]) await contexte.close();
  }
});

test('en anglais : un visiteur, une invitation, puis chaque écran de l’administration', async ({
  browser,
  page,
}, testInfo) => {
  testInfo.setTimeout(180_000);
  const nom = `Test group ${randomBytes(3).toString('hex')}`;
  const courrielEquipe = `admin-organisations-en-${testInfo.project.name}-r${testInfo.retry}@example.test`;
  const ici = { baseURL: SERVEUR };

  await page.goto(`${SERVEUR}/en/organisations`);
  await refuserTemoins(page, 'Reject all');
  const contenu = page.locator('main');
  await expect(contenu).toContainText('By invitation');
  await expect(contenu).not.toContainText('This space is not open.');
  await expect(contenu.locator('form, button, input')).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await verifierAccessibilite(page);
  await contenu.getByRole('link', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/en\/compte\/connexion\?suite=%2Forganisations$/);

  const equipe = await ouvrirMembre(browser, testInfo, 'org-team', ici, courrielEquipe);
  const alix = await ouvrirMembre(browser, testInfo, 'org-lead', ici);
  try {
    await confirmerAdresseMembre(equipe.page, equipe.pseudo, courrielEquipe);
    await confirmerAdresseMembre(alix.page, alix.pseudo);
    await equipe.page.goto('/administration/organisations');
    await creationDe(equipe.page).getByLabel('Nom de l’organisation').fill(nom);
    await creationDe(equipe.page).getByLabel('Pseudo de la personne qui l’administrera').fill(alix.pseudo);
    await equipe.page.getByRole('button', { name: 'Créer l’organisation' }).click();
    await expect(statut(equipe.page, 'Organisation créée.')).toBeVisible();

    const a = alix.page;
    await a.goto('/en/organisations');
    const invitation = a.getByRole('article', { name: nom });
    await expect(invitation).toContainText('No training, no health data, no messages, no work with a coach.');
    await verifierAccessibilite(a);
    await invitation.getByRole('button', { name: 'Accept' }).click();
    await expect(a).toHaveURL(/\/en\/organisations\/[0-9a-f-]{36}\?avis=bienvenue$/);
    await expect(statut(a, 'You are now part of this organisation.')).toBeVisible();
    await a.getByLabel('Username of the person').fill(equipe.pseudo);
    await a.getByRole('button', { name: 'Invite', exact: true }).click();
    await expect(statut(a, 'Invitation saved.')).toBeVisible();
    await a.getByRole('button', { name: `Withdraw the invitation (${equipe.pseudo})` }).click();
    await expect(statut(a, 'Invitation withdrawn.')).toBeVisible();
    await expect(a.getByText('No pending invitation.')).toBeVisible();
    await a.getByLabel('Name', { exact: true }).fill(`${nom} North`);
    await a.getByRole('button', { name: 'Save the name' }).click();
    await expect(statut(a, 'Name saved.')).toBeVisible();
    await expect(a.getByRole('heading', { level: 1 })).toHaveText(`${nom} North`);
    await expect(a.getByRole('region', { name: 'Activity log' })).toContainText(`Name changed, by ${alix.pseudo}.`);
    await verifierAccessibilite(a);
    await confirmer(a, 'Leave the organisation', 'Leave the organisation');
    await expect(a).toHaveURL(/\/en\/organisations\?avis=parti$/);
    await expect(statut(a, 'You have left the organisation.')).toBeVisible();
  } finally {
    for (const { contexte } of [equipe, alix]) await contexte.close();
  }
});
