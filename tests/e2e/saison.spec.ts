import { expect, test } from '@playwright/test';
import { ajouterJoursIso, dateDuJour, formaterDateLongue } from '../../lib/domain/validation';
import { controlerEcran } from './ecrans';
import { garderUnPlan, viserUneCourse } from './gestes-athlete';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

/**
 * Saison au calendrier : un plan y entre quand la personne le place, chaque course montre la semaine d'avant, ce qui se
 * contredit se voit avec sa règle, et rien ne change sans elle. Compte, plan et courses fictifs.
 */
test('saison : un plan placé, des courses autour d’une séance dure, les conflits expliqués, puis le plan retiré', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(180_000);
  const bilingue = { timezoneId: 'America/Montreal', baseURL: `http://localhost:${PORT_LANGUES_E2E}` };
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'saison', bilingue);
  const aujourdhui = dateDuJour(new Date());
  const aVerifier = page.getByRole('region', { name: 'À vérifier' });
  const conflit = (regle: string) =>
    aVerifier.getByRole('listitem').filter({ has: page.getByRole('heading', { name: regle }) });
  const [regleVeille, regleMemeJour, regleJour] = [
    ...['Séance dure la veille d’une course A', 'Plusieurs courses le même jour', 'Séance dure le jour d’une course'],
  ] as const;
  try {
    // 1. Rien encore : la page le dit et mène à la suite.
    await page.goto('/mon-espace/calendrier');
    await expect(page.getByText('Aucun objectif à venir.')).toBeVisible();
    await expect(page.getByText('Rien de prévu pour l’instant.')).toBeVisible();
    await expect(aVerifier).toHaveCount(0);
    await controlerEcran(page, 'calendrier-vide');

    // 2. Un plan de trois jours par semaine, dont aujourd'hui, jamais deux de suite, placé à partir de cette semaine.
    const jourDeSemaine = (new Date(`${aujourdhui}T00:00:00Z`).getUTCDay() + 6) % 7;
    const plan = await garderUnPlan(
      page,
      [0, 2, 4].map((ecart) => (jourDeSemaine + ecart) % 7),
    );
    await page.goto('/mon-espace/calendrier');
    await expect(page.getByText('Rien de prévu pour l’instant.')).toBeVisible();
    await page.goto(`${plan}/calendrier`);
    await expect(page.getByText(/^Ce plan n’est pas dans votre calendrier\./)).toBeVisible();
    await page.getByLabel('Lundi de la première semaine').fill(aujourdhui);
    await page.getByRole('button', { name: 'Afficher le calendrier' }).click();
    await page.getByRole('button', { name: /^Placer à partir du lundi / }).click();
    await expect(page.getByText(/^Les séances de ce plan sont dans votre calendrier à partir du lundi /)).toBeVisible();
    await controlerEcran(page, 'plan-place');

    // 3. Le calendrier et l'accueil montrent ses séances, celle d'aujourd'hui comprise.
    await page.getByRole('link', { name: 'Voir mon calendrier' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Votre calendrier' })).toBeVisible();
    await expect(page.getByRole('region', { name: formaterDateLongue(aujourdhui) }).getByRole('listitem')).toHaveCount(
      1,
    );
    await expect(aVerifier).toHaveCount(0);
    const longues = page
      .locator('section[aria-labelledby^="jour-2"]')
      .filter({ has: page.getByRole('listitem').filter({ hasText: /^Sortie longue/ }) });
    const dates = await longues
      .locator('time')
      .evaluateAll((jours) => jours.map((j) => j.getAttribute('datetime') ?? ''));
    const dure = dates.find((date) => date >= ajouterJoursIso(aujourdhui, 8)) ?? '';
    expect(dure).not.toBe('');
    await page.goto('/mon-espace');
    const seanceDuJour = page
      .getByRole('article')
      .filter({ has: page.getByRole('heading', { name: 'Séance du jour' }) });
    await expect(seanceDuJour.locator(`a[href$="${plan}"]`)).toBeVisible();
    await expect(seanceDuJour).not.toContainText('Aucune séance datée');

    // 4. Trois courses : une A et une B le lendemain de la séance dure, une C le jour même.
    const lendemain = ajouterJoursIso(dure, 1);
    await viserUneCourse(page, { titre: 'Parc X', distance: '10 km', date: lendemain, temps: '50:00' });
    const seconde = await viserUneCourse(page, { titre: 'Quai X', distance: '5 km', date: lendemain, priorite: 'B' });
    const troisieme = await viserUneCourse(page, { titre: 'Pont X', distance: '5 km', date: dure, priorite: 'C' });
    await page.goto('/mon-espace/calendrier');
    await expect(aVerifier.getByRole('heading', { level: 3 })).toHaveText([regleJour, regleVeille, regleMemeJour]);
    await expect(conflit(regleVeille)).toContainText(formaterDateLongue(dure));
    await expect(conflit(regleVeille)).toContainText('Sortie longue');
    await expect(conflit(regleVeille)).not.toContainText('Quai X');
    await expect(conflit(regleMemeJour)).toContainText(formaterDateLongue(lendemain));
    await expect(conflit(regleMemeJour).getByRole('link')).toHaveText(['Parc X', 'Quai X']);
    await expect(page.getByText(/^La semaine d’avant, du .+\s:\s\d\sséances prévues, dont \d\sdures?\.$/)).toHaveCount(
      3,
    );
    await page.getByText('Ce que cette page compare').click();
    await expect(page.getByText(/^Une séance prévue dans le laboratoire ne dit pas sa nature/)).toBeVisible();
    await controlerEcran(page, 'calendrier-conflits');
    await page.goto('/en/mon-espace/calendrier');
    await expect(page.getByRole('heading', { name: 'Hard session on the eve of an A race' })).toBeVisible();
    await expect(
      page.getByText(/^The week before, from .+:\s\d\splanned sessions, including \d\shard ones?\.$/),
    ).toHaveCount(3);
    await controlerEcran(page, 'calendrier-conflits-anglais');

    // 5. La personne règle elle-même : une course change de date, l'autre s'efface. Le plan n'a pas bougé.
    await page.goto(`${seconde}/modifier`);
    await page.getByLabel('Date').fill(ajouterJoursIso(lendemain, 21));
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page).toHaveURL(new RegExp(`${seconde}$`));
    await page.goto(troisieme);
    await page.getByText('Abandonner cet objectif', { exact: true }).click();
    await page.getByRole('button', { name: 'Abandonner l’objectif' }).click();
    await expect(page.getByRole('button', { name: 'Reprendre cet objectif' })).toBeVisible();
    await page.goto('/mon-espace/calendrier');
    await expect(aVerifier.getByRole('heading', { level: 3 })).toHaveText([regleVeille]);
    await page.goto(plan);
    await expect(page.getByText(/^Version du plan\s:\s1\./)).toBeVisible();

    // 6. Le plan retiré : ses séances sortent du calendrier, les courses restent.
    await page.goto(`${plan}/calendrier`);
    await page.getByRole('button', { name: 'Retirer de mon calendrier' }).click();
    await expect(page.getByText(/^Ce plan n’est pas dans votre calendrier\./)).toBeVisible();
    await page.goto('/mon-espace/calendrier');
    await expect(page.getByRole('region', { name: 'Vos objectifs' }).getByRole('heading', { level: 3 })).toHaveText([
      ...['Parc X', 'Quai X'],
    ]);
    await expect(aVerifier).toHaveCount(0);
    await expect(page.getByText(/^Sortie longue/)).toHaveCount(0);
  } finally {
    await contexte.close();
  }
});
