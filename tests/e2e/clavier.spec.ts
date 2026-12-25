import { expect, test, type Page } from '@playwright/test';
import { defautsAuClavier } from './controles';
import { ouvrirMembre } from './membres';

/**
 * Sans souris, d'un bout à l'autre d'une page : ce que la touche Tab atteint se voit toujours, malgré ce que l'écran garde
 * fixé (en-tête, onglets de Mon espace sur un téléphone, bouton de l'assistant, bandeau des témoins). Plusieurs hauteurs
 * d'écran : c'est la hauteur qui décide de ce qui tombe derrière une barre.
 */
const HAUTEURS = [560, 667, 839] as const;

async function parcourir(page: Page, chemin: string): Promise<void> {
  const largeur = page.viewportSize()?.width ?? 412;
  for (const height of HAUTEURS) {
    await page.setViewportSize({ width: largeur, height });
    await page.goto(chemin);
    expect.soft(await defautsAuClavier(page), `${chemin}, écran de ${height} px de haut`).toEqual([]);
  }
}

test('au clavier, aucun élément de Mon espace n’est caché derrière les onglets ou l’en-tête', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(240_000);
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'clavier');
  try {
    for (const chemin of ['/mon-espace', '/mon-espace/notifications', '/mon-espace/sorties/nouvelle']) {
      await parcourir(page, chemin);
    }
  } finally {
    await contexte.close();
  }
});

test('au clavier, une première visite voit chaque lien, bandeau des témoins ouvert ou refermé', async ({
  page,
}, testInfo) => {
  testInfo.setTimeout(240_000);
  await parcourir(page, '/challenges');
  await page.getByRole('button', { name: 'Tout refuser' }).click();
  await parcourir(page, '/challenges');
});
