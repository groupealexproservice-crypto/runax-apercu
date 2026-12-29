import { expect, test } from '@playwright/test';
import { ajouterJoursIso, dateDuJour } from '../../lib/domain/validation';
import { lundiDe } from '../../lib/domain/performance';
import { garderUnPlan, noterSortie, viserUneCourse } from './gestes-athlete';
import { ouvrirMembre } from './membres';

/**
 * Fin du parcours de l'athlète : un programme modifié garde sa place au calendrier, le résultat d'une course se retrouve
 * au passeport, l'export dit tout ce que les écrans montrent, puis la suppression du compte efface tout. Compte fictif.
 */
test('programme modifié, résultat au passeport, tout exporté, puis tout supprimé', async ({ browser }, testInfo) => {
  testInfo.setTimeout(150_000);
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'donnees', {
    timezoneId: 'America/Montreal',
  });
  const aujourdhui = dateDuJour(new Date());
  const hier = ajouterJoursIso(aujourdhui, -1);
  const lundi = lundiDe(aujourdhui)!;
  const exporter = async () => (await page.request.get('/mon-espace/export')).json();
  try {
    // 1. Un plan placé, puis ramené à quatre semaines : ses séances changent, sa place au calendrier reste.
    const plan = await garderUnPlan(page);
    await page.goto(`${plan}/calendrier`);
    await page.getByLabel('Lundi de la première semaine').fill(lundi);
    await page.getByRole('button', { name: 'Afficher le calendrier' }).click();
    await page.getByRole('button', { name: /^Placer à partir du lundi / }).click();
    await expect(page.getByText(/^Les séances de ce plan sont dans votre calendrier/)).toBeVisible();
    await page.goto(`${plan}/modifier`);
    await page.getByRole('button', { name: 'Continuer', exact: true }).click();
    await page.getByLabel(/^Durée du plan/).fill('4');
    await page.getByRole('button', { name: "Générer le plan d'exemple", exact: true }).click();
    await page.getByLabel('Je valide cette modification du plan.', { exact: false }).check();
    await page.getByRole('button', { name: 'Enregistrer les modifications' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('4 semaines');
    await page.goto(`${plan}/calendrier`);
    await expect(page.getByText(/^Les séances de ce plan sont dans votre calendrier/)).toBeVisible();
    await expect(page.getByText('Semaine 5')).toHaveCount(0);

    // 2. La course d'hier, son résultat dans le journal, et la marque au passeport.
    const objectif = await viserUneCourse(page, { titre: 'Course X', distance: '5 km', date: hier, temps: '26:00' });
    const sortie = await noterSortie(page, { titre: 'Parc X', date: hier, km: '5', duree: '25:30', effort: '8' });
    await page.getByRole('button', { name: 'Oui, relier cette sortie' }).click();
    await expect(page.getByText('Cette sortie est le résultat de l’objectif Course X.')).toBeVisible();
    await page.goto('/mon-espace/carriere');
    const passeport = page.getByRole('main');
    await expect(passeport.getByRole('region', { name: 'Meilleures marques' })).toContainText('25:30');
    await expect(passeport.getByRole('region', { name: 'Objectifs atteints' })).toContainText('0:30 d’avance');

    // 3. L'export dit la même chose que les écrans.
    const exporte = await exporter();
    expect(exporte.plansEnregistres).toMatchObject([
      { plan: { debut: lundi, version: 2, parametres: { semaines: 4 } } },
    ]);
    expect(exporte.plansEnregistres[0].plan.semaines).toHaveLength(4);
    const idDe = (adresse: string) => adresse.split('/').at(-1);
    expect(exporte.objectifs).toMatchObject([
      { id: idDe(objectif), titre: 'Course X', etat: 'couru', sortieId: idDe(sortie) },
    ]);
    expect(exporte.sorties).toMatchObject([{ titre: 'Parc X', date: hier, distanceM: 5000, dureeS: 1530, rpe: 8 }]);

    // 4. Le compte supprimé, plus rien ne répond : ni page, ni export, ni document.
    await page.goto('/mon-espace/confidentialite');
    await page.getByLabel(/Écrivez SUPPRIMER/).fill('SUPPRIMER');
    await page.getByRole('button', { name: 'Supprimer mon compte' }).click();
    await expect(page).toHaveURL(/\/$/);
    for (const adresse of ['/mon-espace/carriere', objectif, sortie, plan]) {
      await page.goto(adresse);
      await expect(page, adresse).toHaveURL(/\/compte\/connexion/);
    }
    for (const adresse of ['/mon-espace/export', '/mon-espace/carriere/document']) {
      const reponse = await page.request.get(adresse, { maxRedirects: 0 });
      expect([302, 303, 307, 401], adresse).toContain(reponse.status());
      expect(await reponse.text(), adresse).not.toContain('Parc X');
    }
  } finally {
    await contexte.close();
  }
});
