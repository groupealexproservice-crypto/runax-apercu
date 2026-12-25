import { randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { ajouterJoursIso, dateDuJour } from '../../lib/domain/validation';
import { allerAuClavier, refuserTemoins, verifierAccessibilite } from './controles';
import { attendreCourriel } from './courriels';
import { confirmerAdresseMembre, ouvrirMembre, pseudoDeTest, remplirInscription } from './membres';

/**
 * Clubs (docs/clubs.md) de bout en bout, sur ordinateur et sur téléphone : ce que lit un visiteur, une invitation reprise
 * après la création du compte, une sortie et ses réponses, les notifications et leur courriel, un retrait, un départ.
 */
const LIEU = 'Parc de test, entrée nord';
const SORTIE = 'Footing de test';

const statut = (page: Page, texte: string) => page.getByRole('status').filter({ hasText: texte });
/** Un geste en deux temps : ouvrir le volet, puis confirmer. */
async function confirmer(page: Page, volet: string, bouton = volet): Promise<void> {
  const details = page.locator('details', { has: page.locator('summary', { hasText: volet }) });
  await details.locator('summary').click();
  await details.getByRole('button', { name: bouton }).click();
}

test('un club de bout en bout : ce que lit un visiteur, une invitation, une sortie, ses notifications, puis un retrait', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(300_000);
  const suffixe = randomBytes(3).toString('hex');
  const club = `Foulées de test ${suffixe}`;
  const adresse = `/clubs/foulees-de-test-${suffixe}`;
  const aujourdhui = dateDuJour(new Date());
  const jour = ajouterJoursIso(aujourdhui, 5);
  const tenue = await ouvrirMembre(browser, testInfo, 'club');
  const contexte = await browser.newContext({
    ...testInfo.project.use,
    extraHTTPHeaders: { 'x-forwarded-for': `203.0.113.${10 + (randomBytes(1).readUInt8(0) % 200)}` },
  });
  const invite = await contexte.newPage();
  const pseudo = pseudoDeTest('invite');
  const { page } = tenue;
  try {
    // 1. L'ancienne adresse mène aux clubs. Sans adresse confirmée, la page dit quoi faire : aucun bouton n'échoue.
    await page.goto('/communaute/clubs');
    await expect(page).toHaveURL(/:\d+\/clubs$/);
    await expect(page.getByRole('note').filter({ hasText: 'ouvrez d’abord le lien reçu par courriel' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Créer le club' })).toHaveCount(0);
    await verifierAccessibilite(page);
    await confirmerAdresseMembre(page, tenue.pseudo);

    // 2. Un nom qui se ferait passer pour le site est refusé sous son champ ; le reste de la saisie ne bouge pas.
    await page.goto('/clubs');
    const nom = page.getByLabel('Nom du club');
    await nom.fill('Club officiel BENEX');
    await page.getByLabel('Présentation (facultatif)').fill('Allure facile.\nToute l’année.');
    await page.getByLabel('Qui voit le club').selectOption('public');
    await page.getByRole('button', { name: 'Créer le club' }).click();
    await expect(nom).toHaveAttribute('aria-invalid', 'true');
    await expect(nom).toHaveAccessibleDescription(/Ce nom reprend le nom du site, qui lui est réservé\./);
    await expect(nom).toHaveValue('Club officiel BENEX');
    await expect(page.getByLabel('Présentation (facultatif)')).toHaveValue('Allure facile.\nToute l’année.');
    await expect(page.getByLabel('Qui voit le club')).toHaveValue('public');
    await verifierAccessibilite(page);
    await nom.fill(club);
    await page.getByRole('button', { name: 'Créer le club' }).click();
    await expect(page).toHaveURL(new RegExp(`${adresse}$`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(club);
    await expect(page.getByText('Aucune course partagée par les membres sur ces quatre semaines.')).toBeVisible();
    await verifierAccessibilite(page);

    // 3. Une sortie : hier est refusé sous le jour, puis sa page dit où, quand, et qui vient.
    await page.getByRole('link', { name: 'Proposer une sortie' }).click();
    await expect(page).toHaveURL(new RegExp(`${adresse}/gestion#proposer$`));
    await page.getByLabel('Titre', { exact: true }).fill(SORTIE);
    await page.getByLabel('Lieu de rendez-vous').fill(LIEU);
    await page.getByLabel('Jour', { exact: true }).fill(ajouterJoursIso(aujourdhui, -1));
    await page.getByLabel('Heure du départ').fill('09:00');
    await page.getByRole('button', { name: 'Proposer la sortie' }).click();
    await expect(page.getByLabel('Jour', { exact: true })).toHaveAccessibleDescription(/Le départ doit être à venir\./);
    await expect(page.getByLabel('Lieu de rendez-vous')).toHaveValue(LIEU);
    await verifierAccessibilite(page);
    await page.getByLabel('Jour', { exact: true }).fill(jour);
    await page.getByRole('button', { name: 'Proposer la sortie' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(SORTIE);
    const sortie = new URL(page.url()).pathname;
    await expect(page.getByText(LIEU)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Oui' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('heading', { name: '1 personne y va' })).toBeVisible();
    await verifierAccessibilite(page);

    // 4. Un visiteur lit le titre et le jour. Ni le lieu, ni l'heure, ni un nom ne quittent le serveur.
    const visite = await invite.goto(adresse);
    await refuserTemoins(invite);
    await expect(invite.getByRole('heading', { name: SORTIE })).toBeVisible();
    await expect(invite.getByText('Le lieu et l’heure sont donnés aux membres du club.')).toBeVisible();
    await expect(invite.getByText('Affichés à partir de 5')).toBeVisible();
    const recu = (await visite?.text()) ?? '';
    expect(recu).toContain(SORTIE);
    for (const prive of [LIEU, '09:00', tenue.pseudo]) expect(recu).not.toContain(prive);
    await verifierAccessibilite(invite);
    const api = await invite.request.get(`/api${adresse}/evenements`);
    expect(await api.json()).toMatchObject({
      club: adresse.slice('/clubs/'.length),
      evenements: [{ titre: SORTIE, jour, annule: false }],
    });
    expect(await api.text()).not.toContain(LIEU);

    // 5. Le club se ferme. Une invitation d'une place : son lien ne se montre qu'une fois.
    await page.goto(`${adresse}/gestion`);
    await page.getByLabel('Qui voit le club').selectOption('prive');
    await page.getByRole('button', { name: 'Enregistrer les réglages' }).click();
    await expect(statut(page, 'Réglages du club enregistrés.')).toBeVisible();
    await page.getByLabel('Nombre de personnes').fill('0');
    await page.getByRole('button', { name: 'Créer le lien' }).click();
    await expect(page.getByLabel('Nombre de personnes')).toHaveAccessibleDescription(/Indiquez de 1 à 100 personnes\./);
    await page.getByLabel('Nombre de personnes').fill('1');
    await page.getByRole('button', { name: 'Créer le lien' }).click();
    const lien = page.getByLabel('Lien d’invitation', { exact: true });
    await expect(lien).toHaveValue(/\/clubs\/invitation\/[\w-]{43}$/);
    const invitation = new URL(await lien.inputValue()).pathname;
    await verifierAccessibilite(page);
    await page.reload();
    await expect(page.getByText(/^Ouverte 0 sur 1/)).toBeVisible();
    await expect(lien).toHaveCount(0);

    // 6. Fermé, le club demande la connexion. Le lien le nomme, sans plus, et n'inscrit personne.
    await invite.goto(adresse);
    await expect(invite).toHaveURL(/\/compte\/connexion\?suite=/);
    expect((await invite.request.get(`/api${adresse}/evenements`)).status()).toBe(404);
    const ouverture = await invite.goto(invitation);
    expect(ouverture?.headers()['referrer-policy']).toBe('no-referrer');
    await expect(invite.getByRole('heading', { level: 1 })).toHaveText(`Rejoindre ${club}`);
    expect((await ouverture?.text()) ?? '').not.toContain(SORTIE);
    await verifierAccessibilite(invite);

    // 7. Créer un compte ramène à l'invitation ; l'adresse se confirme, puis la personne choisit d'entrer.
    await invite.getByRole('link', { name: 'Créer un compte et rejoindre' }).click();
    await remplirInscription(invite, pseudo);
    await expect(invite).toHaveURL(new RegExp(`${invitation}$`));
    await expect(
      invite.getByRole('note').filter({ hasText: 'ouvrez d’abord le lien reçu par courriel' }),
    ).toBeVisible();
    await confirmerAdresseMembre(invite, pseudo);
    await invite.goto(invitation);
    await verifierAccessibilite(invite);
    await invite.getByRole('button', { name: 'Rejoindre le club' }).click();
    await expect(invite).toHaveURL(new RegExp(`${adresse}\\?avis=bienvenue$`));
    await expect(statut(invite, 'Bienvenue : vous êtes membre du club.')).toBeVisible();
    await expect(invite.getByText(LIEU)).toBeVisible();
    await verifierAccessibilite(invite);
    await invite.goto(invitation);
    await expect(invite.getByText('Vous êtes déjà membre de ce club.')).toBeVisible();

    // 8. Elle répond, et demande le courriel en plus.
    await invite.getByRole('link', { name: 'Ouvrir le club' }).click();
    await invite.getByRole('link', { name: SORTIE }).click();
    await allerAuClavier(invite, invite.getByRole('button', { name: 'Peut-être' }));
    await invite.keyboard.press('Enter');
    await expect(statut(invite, 'Réponse enregistrée.')).toBeVisible();
    await expect(invite.getByRole('button', { name: 'Peut-être' })).toHaveAttribute('aria-pressed', 'true');
    await expect(invite.getByRole('heading', { name: '1 personne y va peut-être' })).toBeVisible();
    await verifierAccessibilite(invite);
    await invite.goto('/mon-espace/notifications');
    await expect(invite.getByText('Aucune notification pour l’instant.')).toBeVisible();
    const courriel = invite.getByLabel(/^Un courriel en plus/);
    await expect(courriel).not.toBeChecked();
    await courriel.check();
    await invite.getByRole('button', { name: 'Enregistrer mes choix' }).click();
    await expect(statut(invite, 'Réglages enregistrés.')).toBeVisible();
    await expect(courriel).toBeChecked();
    await verifierAccessibilite(invite);

    // 9. Un rôle, une heure corrigée, une annulation : trois notifications, un seul courriel, qui ne nomme rien.
    await page.reload();
    await page.locator('summary', { hasText: pseudo }).click();
    await page.getByLabel('Rôle', { exact: true }).selectOption('animateur');
    await page.getByRole('button', { name: 'Enregistrer le rôle' }).click();
    await expect(statut(page, 'Rôle enregistré.')).toBeVisible();
    await verifierAccessibilite(page);
    await page.goto(sortie);
    await page.getByLabel('Heure du départ').fill('10:30');
    await page.getByRole('button', { name: 'Enregistrer la sortie' }).click();
    await expect(statut(page, 'Sortie enregistrée.')).toBeVisible();
    await confirmer(page, 'Annuler la sortie');
    await expect(statut(page, 'Sortie annulée. Les personnes attendues sont prévenues.')).toBeVisible();
    await expect(page.getByRole('note').filter({ hasText: 'Cette sortie est annulée.' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Y allez-vous ?' })).toHaveCount(0);
    await verifierAccessibilite(page);
    const message = await attendreCourriel(`${pseudo}@example.test`, '/mon-espace/notifications');
    for (const detail of [club, suffixe, SORTIE, LIEU, '10 h 30']) {
      expect(`${message.sujet}\n${message.texte}`).not.toContain(detail);
    }
    await invite.goto('/mon-espace');
    await expect(invite.getByText('3 notifications non lues')).toBeVisible();
    await verifierAccessibilite(invite);
    await invite.getByRole('link', { name: 'Lire mes notifications' }).click();
    await expect(invite.getByRole('list').getByRole('link', { name: SORTIE })).toHaveCount(2);
    await verifierAccessibilite(invite);
    await invite.getByRole('button', { name: 'Tout marquer comme lu' }).click();
    await expect(statut(invite, 'Tout est lu.')).toBeVisible();
    await expect(invite.getByText('Nouveau', { exact: true })).toHaveCount(0);

    // 10. Dans l'animation, elle publie ; le club le lit, puis l'administration la retire.
    await invite.goto(adresse);
    await invite.getByLabel('Écrire au club').fill('Sortie reportée d’une semaine.');
    await invite.getByRole('button', { name: 'Publier' }).click();
    await expect(statut(invite, 'Publié dans le club.')).toBeVisible();
    await expect(invite.getByLabel('Écrire au club')).toHaveValue('');
    await page.goto(adresse);
    await expect(page.getByText('Sortie reportée d’une semaine.')).toBeVisible();
    await verifierAccessibilite(page);
    await page.getByRole('link', { name: 'Gérer le club' }).click();
    await page.locator('summary', { hasText: pseudo }).click();
    await page.getByRole('button', { name: 'Retirer du club' }).click();
    await expect(statut(page, 'Cette personne n’est plus membre du club.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Personnes retirées' })).toBeVisible();
    await verifierAccessibilite(page);

    // 11. Elle le lit dans ses notifications. Le club et sa sortie lui sont fermés, même par le lien.
    await invite.goto('/mon-espace/notifications');
    await expect(invite.getByText(/vous a retiré/)).toBeVisible();
    expect((await invite.goto(adresse))?.status()).toBe(404);
    expect((await invite.goto(sortie))?.status()).toBe(404);
    await invite.goto(invitation);
    await expect(invite.getByText('Un responsable vous a retiré de ce club')).toBeVisible();
    await verifierAccessibilite(invite);

    // 12. Le retrait se lève. La dernière personne part, prévenue : le club part avec elle.
    await page.getByRole('button', { name: `Lever le retrait (${pseudo})` }).click();
    await expect(statut(page, 'Retrait levé')).toBeVisible();
    await page.goto(adresse);
    await expect(page.getByText('Sortie reportée d’une semaine.')).toHaveCount(0);
    await page.locator('summary', { hasText: 'Quitter le club' }).click();
    await expect(page.getByText(/^Vous êtes le seul membre\s: si vous partez, le club est supprimé/)).toBeVisible();
    await verifierAccessibilite(page);
    await page.locator('details[open]').getByRole('button', { name: 'Quitter le club' }).click();
    await expect(page).toHaveURL(/\/clubs\?avis=club-supprime$/);
    await expect(statut(page, 'il est supprimé, avec ses challenges.')).toBeVisible();
    expect((await page.goto(adresse))?.status()).toBe(404);
  } finally {
    await tenue.contexte.close();
    await contexte.close();
  }
});

test('un club ouvert se rejoint depuis la liste, et passe au membre qui reste quand la personne responsable part', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(150_000);
  const tenue = await ouvrirMembre(browser, testInfo, 'tenue');
  const arrivee = await ouvrirMembre(browser, testInfo, 'arrivee');
  const club = `Club de ${tenue.pseudo}`;
  const { page } = tenue;
  const autre = arrivee.page;
  try {
    await confirmerAdresseMembre(page, tenue.pseudo);
    await confirmerAdresseMembre(autre, arrivee.pseudo);
    await page.goto('/clubs');
    await page.getByLabel('Nom du club').fill(club);
    await page.getByRole('button', { name: 'Créer le club' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(club);
    const adresse = new URL(page.url()).pathname;

    // Un club des membres du site ne se montre pas à un visiteur ; un membre le rejoint d'un geste, et peut le couper.
    const visiteur = await browser.newContext({ ...testInfo.project.use });
    expect((await visiteur.request.get(adresse)).url()).toContain('/compte/connexion?suite=');
    await visiteur.close();
    await autre.goto('/clubs');
    await autre.getByRole('link', { name: club }).click();
    await autre.getByRole('button', { name: 'Rejoindre le club' }).click();
    await expect(statut(autre, 'Bienvenue : vous êtes membre du club.')).toBeVisible();
    await verifierAccessibilite(autre);
    await autre.getByRole('button', { name: 'Couper les notifications du club' }).click();
    await expect(statut(autre, 'Ce club ne vous envoie plus de notifications')).toBeVisible();
    await expect(autre.getByRole('button', { name: 'Recevoir les notifications du club' })).toBeVisible();

    // La personne responsable lit à qui va le club, part, et la page le dit.
    await page.reload();
    await page.locator('summary', { hasText: 'Quitter le club' }).click();
    await expect(
      page.getByText(/^Si vous partez, le club passe au membre du plus haut rôle, puis au plus ancien\./),
    ).toBeVisible();
    await page.locator('details[open]').getByRole('button', { name: 'Quitter le club' }).click();
    await expect(page).toHaveURL(new RegExp(`${adresse}\\?avis=club-quitte$`));
    await expect(statut(page, 'Vous avez quitté le club.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Gérer le club' })).toHaveCount(0);
    await verifierAccessibilite(page);

    // Le membre qui reste en est responsable, et peut le supprimer.
    await autre.goto(`${adresse}/gestion`);
    await expect(autre.getByText('Responsable', { exact: true })).toBeVisible();
    await confirmer(autre, 'Supprimer le club', 'Supprimer définitivement');
    await expect(autre).toHaveURL(/\/clubs\?avis=supprime$/);
    await expect(statut(autre, 'C’est supprimé.')).toBeVisible();
    await expect(autre.getByRole('link', { name: club })).toHaveCount(0);
  } finally {
    await tenue.contexte.close();
    await arrivee.contexte.close();
  }
});
