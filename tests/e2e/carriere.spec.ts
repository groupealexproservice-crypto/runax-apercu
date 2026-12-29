import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { ajouterJoursIso, dateDuJour, formaterDateLongue } from '../../lib/domain/validation';
import { controlerEcran } from './ecrans';
import { noterSortie, viserUneCourse } from './gestes-athlete';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

/**
 * Passeport de carrière : vide, puis rempli par le journal et les objectifs de la personne, avec la source de chaque
 * ligne ; le document téléchargé dit la même chose, sans rien de privé. Compte, sorties et course fictifs.
 */
async function telecharger(page: Page, bouton: string): Promise<{ nom: string; contenu: string }> {
  const [fichier] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: bouton }).click(),
  ]);
  return { nom: fichier.suggestedFilename(), contenu: await readFile(await fichier.path(), 'utf8') };
}

test('passeport de carrière : marques, course terminée, saisons et progression, puis le document à emporter', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(150_000);
  const bilingue = { timezoneId: 'America/Montreal', baseURL: `http://localhost:${PORT_LANGUES_E2E}` };
  const anonyme = await browser.newContext({ ...testInfo.project.use, ...bilingue });
  for (const adresse of ['/mon-espace/carriere', '/mon-espace/carriere/document']) {
    const reponse = await anonyme.request.get(adresse, { maxRedirects: 0 });
    expect(reponse.status(), adresse).toBe(307);
    expect(reponse.headers()['location'], adresse).toContain('/compte/connexion');
  }
  await anonyme.close();

  const { contexte, page, pseudo } = await ouvrirMembre(browser, testInfo, 'carriere', bilingue);
  const partie = (nom: string) => page.getByRole('region', { name: nom, exact: true });
  const hier = ajouterJoursIso(dateDuJour(new Date()), -1);
  const annee = Number(hier.slice(0, 4));
  const avant = `${annee - 1}-05-12`;
  try {
    // 1. Rien encore : la page le dit et mène à la suite.
    await page.goto('/mon-espace/carriere');
    await expect(page.getByText(/^Votre passeport est encore vide\./)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Télécharger le document' })).toHaveCount(0);
    await controlerEcran(page, 'passeport-vide');

    // 2. Deux saisons au journal, et la course d'hier, reliée à sa sortie.
    await noterSortie(page, { titre: 'Parc X', date: avant, km: '10', duree: '52:30', effort: '7' });
    const course = { titre: 'Course X', distance: '10 km', date: hier, temps: '50:00' };
    const objectif = await viserUneCourse(page, course);
    const sortie = await noterSortie(page, { titre: 'Quai X', date: hier, km: '10,05', duree: '49:40', effort: '8' });
    await page.getByRole('button', { name: 'Oui, relier cette sortie' }).click();
    await expect(page.getByText('Cette sortie est le résultat de l’objectif Course X.')).toBeVisible();

    // 3. Le passeport les dit, chacun avec sa source.
    await page.goto('/mon-espace/carriere');
    const marque = partie('Meilleures marques').getByRole('listitem').filter({ hasText: '10 km' });
    await expect(marque).toContainText('49:40');
    await expect(marque).toContainText(formaterDateLongue(hier));
    await expect(marque).toContainText('Journal, saisie à la main');
    await expect(marque.locator(`a[href$="${sortie}"]`)).toHaveText('Quai X');
    await expect(partie('Courses terminées').locator(`a[href$="${objectif}"]`)).toHaveText('Course X');
    await expect(partie('Objectifs atteints').getByRole('listitem')).toHaveCount(1);
    await expect(partie('Vos saisons').getByRole('heading', { level: 3 })).toHaveCount(2);
    await expect(
      page
        .getByRole('row')
        .filter({ hasText: String(annee) })
        .last(),
    ).toContainText('2:50 de moins');
    await expect(page.getByText('Rien ici n’est certifié.')).toBeVisible();
    await controlerEcran(page, 'passeport');

    // 4. Le document dit la même chose, sans l'effort ressenti ni rien d'autre.
    const { nom, contenu } = await telecharger(page, 'Télécharger le document');
    expect(nom).toBe(`runax-passeport-${dateDuJour(new Date())}.html`);
    for (const attendu of [pseudo, '49:40', '2:50 de moins', 'Course X', 'Quai X']) expect(contenu).toContain(attendu);
    for (const absent of ['<script', 'http', 'ressenti']) expect(contenu).not.toContain(absent);

    // 5. En anglais, l'écran et le document.
    await page.goto('/en/mon-espace/carriere');
    await expect(partie('Best marks').getByRole('listitem')).toContainText('49:40');
    await controlerEcran(page, 'passeport-anglais');
    const anglais = await telecharger(page, 'Download the document');
    expect(anglais.nom).toMatch(/^runax-passport-/);
    expect(anglais.contenu).toContain('2:50 faster');

    // 6. La sortie supprimée, sa marque part avec elle.
    await page.goto(sortie);
    await page.getByText('Supprimer la sortie').click();
    await page.getByRole('button', { name: 'Supprimer définitivement' }).click();
    await expect(page).not.toHaveURL(new RegExp(`${sortie}$`));
    await page.goto('/mon-espace/carriere');
    await expect(partie('Meilleures marques').getByRole('listitem')).toContainText('52:30');
    await expect(partie('Objectifs atteints')).toContainText('Aucun objectif atteint pour l’instant.');
  } finally {
    await contexte.close();
  }
});
