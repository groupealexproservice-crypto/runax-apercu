import { randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { ajouterJoursIso, dateDuJour, formaterDateLongue } from '../../lib/domain/validation';
import { allerAuClavier, refuserTemoins, verifierAccessibilite } from './controles';
import { confirmerAdresseMembre, ouvrirMembre, pseudoDeTest, remplirInscription } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

/**
 * Stages (docs/stages.md) de bout en bout, sur ordinateur et sur téléphone : l'équipe écrit, relit et publie ; une personne
 * signale son intérêt, relit un changement de dates et se retire ; l'équipe annonce le stage complet, puis l'archive. Stage
 * fictif. La dernière demande possible et les envois simultanés sont essayés par tests/partages/stages-serveur.ts.
 */
const POSTGRES = process.env.RUNAX_STOCKAGE?.trim() === 'postgres';
const ANGLAIS = `http://localhost:${PORT_LANGUES_E2E}/en`;

const statut = (page: Page, texte: string) => page.getByRole('status').filter({ hasText: texte });
/** Ouvre un volet par son titre, puis agit. */
async function confirmer(page: Page, titre: string, bouton: string): Promise<void> {
  await page.locator('summary', { hasText: titre }).click();
  await page.getByRole('button', { name: bouton }).click();
}

test('un stage s’écrit, se relit et se publie ; une personne signale son intérêt, relit un changement et se retire', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(300_000);
  const suffixe = randomBytes(3).toString('hex');
  const titre = `Stage d’essai ${suffixe}`;
  const adresse = `/espaces/camps/essai-${suffixe}`;
  const debut = ajouterJoursIso(dateDuJour(new Date()), 60);
  const courrielEquipe = `admin-stages-${testInfo.project.name}-r${testInfo.retry}@example.test`;
  const visite = await browser.newContext({
    ...testInfo.project.use,
    extraHTTPHeaders: { 'x-forwarded-for': `203.0.113.${10 + (randomBytes(1).readUInt8(0) % 200)}` },
  });
  const membre = await visite.newPage();
  const equipe = await ouvrirMembre(browser, testInfo, 'equipe', {}, courrielEquipe);
  const admin = equipe.page;
  try {
    // 1. Un titre et des dates suffisent au brouillon. La fiche dit ce qui manque ; personne d'autre ne voit la page.
    expect((await admin.goto('/administration/stages'))?.status()).toBe(404);
    await confirmerAdresseMembre(admin, equipe.pseudo, courrielEquipe);
    await admin.goto('/administration/stages');
    await verifierAccessibilite(admin);
    await admin.getByRole('link', { name: 'Écrire un stage' }).click();
    await admin.getByLabel('Titre en français').fill(titre);
    await admin.getByLabel('Premier jour').fill(ajouterJoursIso(debut, 1));
    await admin.getByLabel('Dernier jour').fill(debut);
    await admin.getByRole('button', { name: 'Créer le brouillon' }).click();
    await expect(admin.getByLabel('Dernier jour')).toHaveAttribute('aria-invalid', 'true');
    await expect(admin.getByLabel('Titre en français')).toHaveValue(titre);
    await verifierAccessibilite(admin);
    await admin.getByLabel('Adresse de la page').fill(`essai-${suffixe}`);
    await admin.getByLabel('Premier jour').fill(debut);
    await admin.getByLabel('Dernier jour').fill(ajouterJoursIso(debut, 1));
    await admin.getByRole('button', { name: 'Créer le brouillon' }).click();
    await expect(admin).toHaveURL(/\?avis=cree$/);
    const fiche = new URL(admin.url()).pathname;
    await expect(admin.getByText(/^Il manque le titre anglais, .*le programme de chaque jour/)).toBeVisible();
    await verifierAccessibilite(admin);
    expect((await membre.goto(adresse))?.status()).toBe(404);
    await refuserTemoins(membre);

    // 2. Tous les textes, puis le programme. Une somme d'argent est refusée sous son champ.
    await admin.getByLabel('Places').fill('12');
    await admin.getByLabel('Adresse de contact').fill('stages@example.test');
    for (const langue of ['français', 'anglais'] as const) {
      const mot = langue === 'français' ? 'fictif' : 'fictional';
      await admin.getByLabel(`Titre en ${langue}`).fill(langue === 'français' ? titre : `Trial camp ${suffixe}`);
      for (const nom of ['Résumé', 'Lieu', 'Description', 'Organisation et encadrement'])
        await admin.getByLabel(`${nom} en ${langue}`, { exact: true }).fill(`${nom}, ${mot}.`);
      await admin.getByLabel(`Conditions en ${langue}`).fill(`Conditions, ${mot}. 250 $ par personne.`);
    }
    await admin.getByRole('button', { name: 'Enregistrer la fiche' }).click();
    await expect(admin.getByLabel('Conditions en français')).toHaveAttribute('aria-invalid', 'true');
    for (const langue of ['français', 'anglais'])
      await admin.getByLabel(`Conditions en ${langue}`).fill(`Conditions, ${langue}, texte d’essai.`);
    await admin.getByRole('button', { name: 'Enregistrer la fiche' }).click();
    await expect(statut(admin, 'Fiche enregistrée.')).toBeVisible();
    await expect(admin.getByLabel('Places')).toHaveValue('12');
    for (const jour of [1, 2]) {
      for (const langue of ['français', 'anglais']) {
        await admin.getByLabel(`Titre du jour ${jour} en ${langue}`).fill(`Jour ${jour}, ${langue}`);
        await admin
          .getByLabel(`Programme du jour ${jour} en ${langue}`)
          .fill('Course facile, fictive.\nRepas, fictif.');
      }
    }
    await admin.getByRole('button', { name: 'Enregistrer le programme' }).click();
    await expect(statut(admin, 'Programme enregistré.')).toBeVisible();

    // 3. La page se relit avant d'être publiée, chacun en deux gestes.
    await expect(admin.getByText('Publier le stage')).toHaveCount(0);
    await admin.getByRole('link', { name: 'Voir la page, ouverte à l’équipe seulement' }).click();
    await expect(admin.getByText('Brouillon : seule l’équipe voit cette page.')).toBeVisible();
    await verifierAccessibilite(admin);
    await admin.goto(fiche);
    await confirmer(admin, 'Confirmer la relecture', 'J’ai relu ce stage');
    await expect(statut(admin, 'Relecture notée.')).toBeVisible();
    await confirmer(admin, 'Publier le stage', 'Publier maintenant');
    await expect(statut(admin, 'Stage publié')).toBeVisible();
    await verifierAccessibilite(admin);

    // 4. Une personne le trouve au catalogue, crée son compte, confirme son adresse, et signale son intérêt au clavier.
    await membre.goto('/espaces/camps');
    await verifierAccessibilite(membre);
    await membre.getByRole('link', { name: titre }).click();
    await expect(membre.getByRole('heading', { name: titre, level: 1 })).toBeVisible();
    await expect(membre.getByText('ni une inscription ni une réservation')).toBeVisible();
    await verifierAccessibilite(membre);
    await membre.getByRole('link', { name: 'Créer un compte' }).last().click();
    const pseudo = pseudoDeTest('stage');
    await remplirInscription(membre, pseudo);
    await expect(membre).toHaveURL(new RegExp(`${adresse}$`));
    await expect(membre.getByText('confirmez d’abord votre adresse courriel')).toBeVisible();
    await verifierAccessibilite(membre);
    await confirmerAdresseMembre(membre, pseudo);
    await membre.goto(adresse);
    const accord = membre.getByRole('checkbox', { name: /^J’accepte que l’équipe/ });
    const majorite = membre.getByRole('checkbox', { name: /âge de la majorité/ });
    await allerAuClavier(membre, accord);
    await membre.keyboard.press('Space');
    const envoyer = membre.getByRole('button', { name: 'Signaler mon intérêt' });
    await allerAuClavier(membre, envoyer);
    await membre.keyboard.press('Enter');
    await expect(majorite).toHaveAttribute('aria-invalid', 'true');
    await expect(accord).toBeChecked();
    await verifierAccessibilite(membre);
    await majorite.check();
    await envoyer.click();
    await expect(statut(membre, 'Votre intérêt est signalé. Aucune place n’est réservée.')).toBeVisible();
    await expect(envoyer).toHaveCount(0);
    await verifierAccessibilite(membre);

    // 5. L'équipe voit un nombre ; ouvrir la liste s'inscrit au journal. La personne lit qu'on lui a écrit.
    await admin.goto('/administration/journal');
    const lectures = admin.getByText('demandes d’intérêt', { exact: false });
    const avant = await lectures.count();
    await admin.goto(fiche);
    await expect(admin.getByText('1 à ce jour.')).toBeVisible();
    await admin.getByRole('link', { name: 'Voir les personnes' }).click();
    const personne = admin.getByRole('row').filter({ hasText: pseudo });
    await expect(personne).toContainText(`${pseudo}@example.test`);
    await verifierAccessibilite(admin);
    await personne.getByRole('button', { name: `Noter que je lui ai écrit (${pseudo})` }).click();
    await expect(statut(admin, 'Noté.')).toBeVisible();
    await admin.goto('/administration/journal');
    expect(await lectures.count()).toBeGreaterThan(avant);
    await membre.goto(adresse);
    await expect(membre.getByText(/L’équipe a noté vous avoir écrit le/)).toBeVisible();

    // 6. Le stage est décalé d'une semaine : la demande est à confirmer, après relecture.
    await admin.goto(fiche);
    await admin.getByLabel('Premier jour').fill(ajouterJoursIso(debut, 7));
    await admin.getByLabel('Dernier jour').fill(ajouterJoursIso(debut, 8));
    await admin.getByRole('button', { name: 'Enregistrer la fiche' }).click();
    await expect(statut(admin, 'Fiche enregistrée.')).toBeVisible();
    await expect(admin.getByText('Ce stage est public, et son contenu a changé')).toBeVisible();
    await membre.goto(adresse);
    await expect(membre.getByText('ont changé depuis votre demande')).toBeVisible();
    await expect(
      membre.getByRole('heading', { name: `Jour 1, ${formaterDateLongue(ajouterJoursIso(debut, 7), 'fr')}` }),
    ).toBeVisible();
    await verifierAccessibilite(membre);
    await accord.check();
    await majorite.check();
    await membre.getByRole('button', { name: 'Confirmer mon intérêt' }).click();
    await expect(statut(membre, 'Votre intérêt est signalé.')).toBeVisible();

    // 7. En anglais, sur le second serveur. Avec le stockage JSON, il a ses propres données : le stage n'y est pas.
    if (POSTGRES) {
      await membre.goto(`${ANGLAIS}${adresse}`);
      await expect(membre.getByRole('heading', { name: `Trial camp ${suffixe}`, level: 1 })).toBeVisible();
      await expect(membre.getByText(/^Your interest has been signalled since/)).toBeVisible();
      await verifierAccessibilite(membre);
    }

    // 8. Complet : plus aucune demande, mais le retrait reste possible, depuis le catalogue.
    await confirmer(admin, 'Annoncer le stage complet', 'Annoncer complet');
    await expect(statut(admin, 'ne prend plus de demande')).toBeVisible();
    await membre.goto('/espaces/camps');
    await expect(membre.getByRole('heading', { name: 'Vos demandes' })).toBeVisible();
    await verifierAccessibilite(membre);
    await confirmer(membre, `Retirer ma demande (${titre})`, 'Retirer ma demande');
    await expect(statut(membre, 'Votre demande est retirée et effacée.')).toBeVisible();
    await verifierAccessibilite(membre);
    await membre.goto(adresse);
    await expect(membre.getByText('Ce stage est complet.')).toBeVisible();
    await expect(membre.getByRole('button', { name: 'Signaler mon intérêt' })).toHaveCount(0);

    // 9. Archivé, il quitte le site ; l'équipe garde sa fiche.
    await admin.goto(fiche);
    await expect(admin.getByText('Aucune demande.')).toBeVisible();
    await confirmer(admin, 'Archiver le stage', 'Archiver ce stage');
    await expect(statut(admin, 'Stage archivé')).toBeVisible();
    await verifierAccessibilite(admin);
    expect((await membre.goto(adresse))?.status()).toBe(404);
  } finally {
    await equipe.contexte.close();
    await visite.close();
  }
});

test('le catalogue se lit dans les deux langues, et un stage absent répond 404', async ({ page }) => {
  expect((await page.goto('/espaces/camps/absent'))?.status()).toBe(404);
  await page.goto('/espaces/camps');
  await refuserTemoins(page);
  await expect(page.getByRole('heading', { name: 'Stages', level: 1 })).toBeVisible();
  await page.goto(`${ANGLAIS}/espaces/camps`);
  await refuserTemoins(page, 'Reject all');
  await expect(page.getByRole('heading', { name: 'Training camps', level: 1 })).toBeVisible();
  // Avec le stockage JSON, ce serveur n'a aucun stage : la page vide mène à ce qui existe.
  if (!POSTGRES) {
    await expect(page.getByText('No camp is announced yet.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Find a club' })).toBeVisible();
  }
  await verifierAccessibilite(page);
});
