import { expect, test } from '@playwright/test';
import { ouvrirMembre } from './membres';

/**
 * Un membre ordinaire n’entre pas dans l’administration. Le refus reste un 404, et la page introuvable
 * doit s’afficher : une coquille vide n’est pas un refus lisible.
 */
test('un membre ordinaire voit la page introuvable, sans le contenu de l’administration', async ({
  browser,
}, testInfo) => {
  const membre = await ouvrirMembre(browser, testInfo, 'refus-admin');
  try {
    for (const chemin of ['/administration', '/administration/valorisation']) {
      const reponse = await membre.page.goto(chemin);
      expect(reponse?.status(), chemin).toBe(404);
      await expect(membre.page.getByRole('heading', { level: 1 })).toHaveText('Page introuvable');
      await expect(membre.page.getByText('Pilotage')).toHaveCount(0);
      await expect(membre.page.getByText('Valorisation interne')).toHaveCount(0);
      await expect(membre.page.getByText('213 750')).toHaveCount(0);
    }
  } finally {
    await membre.contexte.close();
  }
});
