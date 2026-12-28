import { expect, test, type Page } from '@playwright/test';
import { ajouterJoursIso, dateDuJour, formaterDateLongue } from '../../lib/domain/validation';
import { allerAuClavier, verifierAccessibilite } from './controles';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

// Le second serveur publie les deux langues. L'appareil est à Montréal, comme le site.
const SERVEUR = `http://localhost:${PORT_LANGUES_E2E}`;
test.use({ baseURL: SERVEUR, timezoneId: 'America/Montreal' });

/** Contrôles de chaque écran neuf : aucun défaut d'accessibilité, aucun débordement sur un écran de 320 px. */
async function controler(page: Page, nom: string): Promise<void> {
  await verifierAccessibilite(page);
  const taille = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 720 });
  const deborde = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(deborde, `${nom} déborde à 320 px`).toBeLessThanOrEqual(0);
  if (taille) await page.setViewportSize(taille);
  await page.screenshot({ path: test.info().outputPath(`${nom}.png`), fullPage: true });
}

test('plusieurs objectifs : une course se prépare, se court, se relie au journal, puis tout s’efface', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(180_000);
  const aujourdhui = dateDuJour(new Date());
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'objectifs', { baseURL: SERVEUR });
  const autre = await ouvrirMembre(browser, testInfo, 'objectifs2', { baseURL: SERVEUR });
  try {
    // Sans objectif, l'accueil et la page le disent, et proposent le geste suivant.
    await page.goto('/mon-espace');
    await expect(page.getByText('Aucune course prévue.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ajouter une course' })).toHaveAttribute(
      'href',
      '/mon-espace/objectifs/nouveau',
    );
    await page.goto('/mon-espace/objectifs');
    await expect(page.getByText('Aucun objectif pour l’instant.')).toBeVisible();
    await controler(page, 'liste-vide');
    await allerAuClavier(page, page.getByRole('link', { name: 'Ajouter un objectif' }));
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nouvel objectif');

    // Un formulaire refusé dit pourquoi, et ne perd rien.
    await expect(page.getByLabel('Distance en kilomètres')).toBeHidden();
    await expect(page.getByLabel('Fuseau horaire du lieu')).toHaveValue('America/Montreal');
    await page.getByLabel('Distance', { exact: true }).selectOption({ label: 'Autre distance' });
    await page.getByLabel('Distance en kilomètres').fill('12,5');
    await page.getByLabel('Nom').fill('Boucle fictive du lac');
    await page.getByLabel('Temps visé').fill('1:05');
    await page.getByRole('button', { name: 'Ajouter l’objectif' }).click();
    await expect(page.getByText('Indiquez une date du calendrier')).toBeVisible();
    await expect(page.getByText('Ce temps est trop court pour cette distance.')).toBeVisible();
    await expect(page.getByLabel('Distance en kilomètres')).toHaveValue('12,5');
    await controler(page, 'formulaire-refuse');
    await page.getByLabel('Date').fill(ajouterJoursIso(aujourdhui, 30));
    await page.getByLabel('Temps visé').fill('1:05:00');
    await page.getByRole('button', { name: 'Ajouter l’objectif' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Boucle fictive du lac');
    await expect(page.getByText('Dans 30 jours')).toBeVisible();
    await expect(page.getByText('Le résultat se notera ici à partir du')).toBeVisible();
    await controler(page, 'fiche-a-venir');

    // L'accueil compte les jours jusqu'à elle.
    await page.goto('/mon-espace');
    const carte = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Prochaine course' }) });
    await expect(carte.getByRole('link', { name: 'Boucle fictive du lac' })).toBeVisible();
    await expect(carte.getByText('Dans 30 jours')).toBeVisible();
    await controler(page, 'accueil');

    // Un but personnel, sans distance, atteint avant sa date.
    await page.goto('/mon-espace/objectifs/nouveau');
    await page.getByLabel('Ce que vous visez').selectOption({ label: 'Un but personnel' });
    await page.getByLabel('Nom').fill('Courir trois fois cette semaine');
    await page.getByLabel('Date').fill(ajouterJoursIso(aujourdhui, 6));
    await page.getByLabel('Priorité').selectOption('C');
    await page.getByRole('button', { name: 'Ajouter l’objectif' }).click();
    await page.getByRole('button', { name: 'Marquer comme atteint' }).click();
    await expect(page.getByText('Résultat enregistré.')).toBeVisible();
    await expect(page.getByText('Terminé, sans temps noté.')).toBeVisible();

    // La course du jour, puis la sortie qui en est le résultat.
    await page.goto('/mon-espace/objectifs/nouveau');
    await page.getByLabel('Date').fill(aujourdhui);
    await page.getByLabel('Distance', { exact: true }).selectOption({ label: '10 km' });
    await page.getByLabel('Temps visé').fill('45:00');
    await page.getByRole('button', { name: 'Ajouter l’objectif' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Course de 10 km');
    await expect(page.getByText('Votre journal n’a aucune course à pied à cette date')).toBeVisible();
    const objectif = page.url();

    await page.getByRole('link', { name: 'Ajouter une sortie au journal' }).click();
    await page.getByLabel('Date').fill(aujourdhui);
    await page.getByLabel('Titre').fill('Dix kilomètres fictifs');
    await page.getByLabel('Distance (km)').fill('10,05');
    await page.getByLabel('Durée', { exact: true }).fill('44:10');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dix kilomètres fictifs');
    await expect(page.getByText('Vous aviez prévu Course de 10 km.')).toBeVisible();
    await controler(page, 'sortie-proposee');
    await page.getByRole('button', { name: 'Oui, relier cette sortie' }).click();
    await expect(page.getByText('Cette sortie est le résultat de l’objectif Course de 10 km.')).toBeVisible();
    await page.getByRole('link', { name: 'Course de 10 km' }).click();

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Course de 10 km');
    await expect(page.getByText('44:10', { exact: true })).toBeVisible();
    await expect(page.getByText('Temps lu dans votre sortie')).toBeVisible();
    await expect(page.getByText('Objectif atteint, avec 0:50 d’avance sur le temps visé.')).toBeVisible();
    await page.getByText('Changer le résultat').click();
    await page.getByLabel('Temps officiel').fill('45:30');
    await page.getByRole('button', { name: 'Enregistrer le résultat' }).click();
    await expect(page.getByText('Résultat enregistré.')).toBeVisible();
    await expect(page.getByText('0:30 de plus que le temps visé.')).toBeVisible();
    await controler(page, 'fiche-terminee');

    // Une autre personne ne trouve rien à cette adresse.
    const ailleurs = await autre.page.goto(objectif);
    expect(ailleurs?.status()).toBe(404);
    await autre.page.goto('/mon-espace/objectifs');
    await expect(autre.page.getByText('Aucun objectif pour l’instant.')).toBeVisible();

    // La liste, dans l'autre langue.
    await page.goto('/en/mon-espace/objectifs');
    await expect(page.getByRole('heading', { name: 'Upcoming' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Finished' })).toBeVisible();
    await expect(page.getByText('In 30 days')).toBeVisible();
    await expect(page.getByText(formaterDateLongue(ajouterJoursIso(aujourdhui, 30), 'en'))).toBeVisible();
    await expect(page.getByText('Nobody but you can see your goals.')).toBeVisible();
    await controler(page, 'liste-anglais');

    // Abandonner, reprendre, modifier, supprimer.
    await page.getByRole('link', { name: 'Boucle fictive du lac' }).click();
    await page.getByText('Drop this goal').click();
    await page.getByRole('button', { name: 'Drop the goal' }).click();
    await page.getByRole('button', { name: 'Resume this goal' }).click();
    await page.getByRole('link', { name: 'Edit', exact: true }).click();
    await expect(page.getByLabel('Distance in kilometers')).toHaveValue('12.5');
    await page.getByLabel('Name').fill('Made-up lake loop');
    await controler(page, 'modifier-anglais');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Made-up lake loop');
    await page.getByText('Delete this goal').click();
    await page.getByRole('button', { name: 'Delete the goal' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your goals');
    await expect(page.getByRole('link', { name: 'Made-up lake loop' })).toHaveCount(0);

    // L'export a les objectifs qui restent, le temps écrit et la sortie reliée.
    const exporte = await (await page.request.get('/mon-espace/export')).json();
    expect(exporte.objectifs).toEqual([
      expect.objectContaining({ titre: 'Courir trois fois cette semaine', etat: 'couru', sortieId: null }),
      expect.objectContaining({ distanceM: 10_000, etat: 'couru', resultatS: 2730, sortieId: expect.any(String) }),
    ]);
  } finally {
    await contexte.close();
    await autre.contexte.close();
  }
});
