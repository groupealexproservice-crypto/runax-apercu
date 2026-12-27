import { expect, test } from '@playwright/test';
import { ajouterJoursIso, dateDuJour } from '../../lib/domain/validation';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

test('charge FR/EN : deux activités, cinq kilomètres courus, soixante minutes après dédoublonnage', async ({
  browser,
}, testInfo) => {
  // Le second serveur publie réellement les deux langues dans les deux stockages, sans changer la production.
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'chargeact', {
    baseURL: `http://localhost:${PORT_LANGUES_E2E}`,
  });
  try {
    const jour = dateDuJour(new Date());
    const precedent = ajouterJoursIso(jour, -7);
    const bloc = page.locator('section[aria-labelledby="journal-titre"]');
    const valeurs = bloc.locator('.resume-grille li strong');
    const libelles = bloc.locator('.resume-grille li span');
    for (const langue of ['fr', 'en'] as const) {
      await page.goto(langue === 'fr' ? '/espaces/performance' : '/en/espaces/performance');
      await page.reload();
      await expect(page.locator('html')).toHaveAttribute('lang', langue === 'fr' ? 'fr-CA' : 'en-CA');
      await expect(valeurs).toHaveText(['0', '0 km', '0 km', '0 km', '0 km']);
      await expect(
        bloc.getByText(
          langue === 'fr' ? 'Aucune activité au journal pour le moment.' : 'No activities in the log yet.',
          { exact: true },
        ),
      ).toBeVisible();
    }
    const ajouter = async (date: string, titre: string, distance: string, sport: 'course' | 'marche') => {
      await page.goto('/mon-espace/sorties/nouvelle');
      await page.getByLabel('Date de la sortie').fill(date);
      await page.getByLabel('Titre (facultatif)').fill(titre);
      await page.getByLabel('Activité', { exact: true }).selectOption(sport);
      await page.getByLabel('Distance (km)').fill(distance);
      await page.getByLabel('Durée', { exact: true }).fill('30:00');
      await page.getByLabel('Effort ressenti, de 1 à 10 (facultatif)').fill('5');
      await page.getByRole('button', { name: 'Enregistrer la sortie' }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(titre);
    };
    await ajouter(precedent, 'Marche précédente', '2,5', 'marche');
    await ajouter(jour, 'Course actuelle', '5', 'course');
    await ajouter(jour, 'Copie de la course', '5', 'course');
    await page.goto('/mon-espace/sorties');
    for (const titre of ['Marche précédente', 'Course actuelle', 'Copie de la course']) {
      await expect(page.getByRole('link', { name: titre, exact: true })).toBeVisible();
    }

    for (const langue of ['fr', 'en'] as const) {
      const fr = langue === 'fr';
      await page.goto(fr ? '/espaces/performance' : '/en/espaces/performance');
      await page.reload();
      await expect(page.locator('html')).toHaveAttribute('lang', fr ? 'fr-CA' : 'en-CA');
      await expect(libelles).toHaveText(
        fr
          ? [
              'Activités au journal',
              'Kilomètres courus',
              'Cette semaine, depuis lundi',
              'Semaine précédente, au même jour',
              'Semaine précédente, en entier',
            ]
          : [
              'Activities in the log',
              'Kilometres run',
              'This week, since Monday',
              'Previous week, by the same day',
              'Previous week, in full',
            ],
      );
      await expect(valeurs).toHaveText(['2', '5 km', '5 km', '0 km', '0 km']);
      await expect(
        bloc.getByText(
          fr
            ? 'La course à pied reprend cette semaine, après une semaine sans kilomètres courus enregistrés.'
            : 'Running resumes this week, after a week with no logged running kilometres.',
          { exact: true },
        ),
      ).toBeVisible();
      await page.goto(fr ? '/mon-espace/performance' : '/en/mon-espace/performance');
      await page.reload();
      const lignes = page
        .getByRole('table', { name: fr ? 'Tableau des fenêtres de 7 jours' : 'Table of 7-day windows' })
        .locator('tbody tr');
      await expect(lignes.last().getByRole('cell')).toHaveText(['1', '5 km', '30 min', '150', '0']);
      await expect(lignes.nth(-2).getByRole('cell')).toHaveText(['1', '0 km', '30 min', '150', '0']);
    }
  } finally {
    await contexte.close();
  }
});
