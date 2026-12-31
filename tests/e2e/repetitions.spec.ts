import { expect, test, type Page } from '@playwright/test';
import { ajouterJoursIso, dateDuJour } from '../../lib/domain/validation';
import { adresseStrategie } from '../../lib/performance-lab/strategie';
import { defautsAuClavier, verifierAccessibilite } from './controles';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

// Le second serveur publie les deux langues.
const SERVEUR = `http://localhost:${PORT_LANGUES_E2E}`;
test.use({ baseURL: SERVEUR });

/** Fichier inventé : un point toutes les cinq secondes, en ligne droite, cinq kilomètres de durées connues. */
function gpxMinute(depart: Date, secondesParKm: readonly number[]): Buffer {
  const PAS_S = 5;
  const total = secondesParKm.reduce((a, b) => a + b, 0);
  const metresA = (s: number) => {
    let [reste, metres] = [s, 0];
    for (const duree of secondesParKm) {
      if (reste <= duree) return metres + (reste / duree) * 1000;
      [reste, metres] = [reste - duree, metres + 1000];
    }
    return metres;
  };
  const points = Array.from({ length: total / PAS_S + 1 }, (_, i) => {
    const latitude = 46 + metresA(i * PAS_S) / ((Math.PI / 180) * 6371008.8);
    const heure = new Date(depart.getTime() + i * PAS_S * 1000).toISOString();
    return `<trkpt lat="${latitude}" lon="-73.5"><time>${heure}</time></trkpt>`;
  });
  return Buffer.from(
    `<gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1"><trk><type>running</type><trkseg>${points.join('')}</trkseg></trk></gpx>`,
  );
}

async function noterUneCourse(page: Page, date: string, titre: string): Promise<void> {
  await page.goto('/mon-espace/sorties/nouvelle');
  await page.getByLabel('Date').fill(date);
  await page.getByLabel('Titre').fill(titre);
  await page.getByLabel('Distance (km)').fill('12');
  await page.getByLabel('Durée', { exact: true }).fill('1:06:00');
  await page.getByRole('button', { name: 'Enregistrer la sortie' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(titre);
}

test('une sortie devient la répétition d’une course : ce qui s’y est essayé se relit, se corrige et s’efface', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(150_000);
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'repetition', { baseURL: SERVEUR });
  const aujourdhui = dateDuJour(new Date());
  const section = page.getByRole('region', { name: 'Répétitions' });
  const cartes = section.getByRole('listitem').filter({ has: page.getByRole('heading', { level: 3 }) });
  const ajout = section.locator('form').filter({ has: page.getByLabel('Sortie du journal') });
  try {
    // 1. Une course de 10 km en 50:00 dans trente jours, sans aucune sortie : la page dit pourquoi rien ne se choisit.
    await page.goto('/mon-espace/objectifs/nouveau');
    await page.getByLabel('Date').fill(ajouterJoursIso(aujourdhui, 30));
    await page.getByLabel('Fuseau horaire du lieu').selectOption('America/Montreal');
    await page.getByLabel('Distance', { exact: true }).selectOption('10000');
    await page.getByLabel('Temps visé').fill('50:00');
    await page.getByRole('button', { name: 'Ajouter l’objectif' }).click();
    await expect(section).toContainText('Aucune répétition notée pour cette course.');
    await expect(section).toContainText('Votre journal n’a aucune course à pied à proposer');
    const adresse = new URL(page.url()).pathname;

    // 2. Deux sorties : l'une vient d'un fichier, avec ses temps par kilomètre ; l'autre est saisie.
    await page.goto('/outils/import');
    await page.getByLabel('Utiliser les positions, dans ce navigateur seulement', { exact: true }).check();
    await page.getByLabel('Choisir un fichier GPX, TCX ou FIT').setInputFiles({
      ...{ name: 'repetition.gpx', mimeType: 'application/gpx+xml' },
      buffer: gpxMinute(new Date(Date.now() - 3 * 3_600_000), [295, 300, 305, 330, 360]),
    });
    await page.getByRole('button', { name: 'Enregistrer dans mon journal' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('repetition');
    await noterUneCourse(page, aujourdhui, 'Sortie saisie');

    // 3. Un envoi vide est refusé et garde le choix de la sortie.
    await page.goto(adresse);
    await section.getByText('Noter une répétition').click();
    const choix = ajout.getByLabel('Sortie du journal');
    await expect(choix.getByRole('option')).toHaveCount(3);
    await choix.selectOption({ index: 1 });
    const retenue = await choix.inputValue();
    await ajout.getByRole('button', { name: 'Enregistrer la répétition' }).click();
    await expect(ajout.getByRole('alert')).toHaveText('Cochez ce que vous avez essayé, ou écrivez une note.');
    await expect(choix).toHaveValue(retenue);

    // 4. La sortie du fichier compte ses kilomètres à l'allure visée ; elle quitte la liste des sorties à choisir.
    await choix.selectOption({ label: await choix.getByRole('option', { name: /repetition/ }).innerText() });
    await ajout.getByLabel('Allure').check();
    await ajout.getByLabel('Ravitaillement').check();
    await ajout.getByLabel('Ce que vous avez pris').fill('Eau au troisième kilomètre');
    await ajout.getByRole('button', { name: 'Enregistrer la répétition' }).click();
    await expect(ajout.getByRole('status')).toHaveText('Répétition enregistrée.');
    await expect(cartes).toHaveCount(1);
    await expect(cartes).toContainText('5 km en 26:30, soit 5:18 /km');
    await expect(cartes).toContainText('3 kilomètres sur 5 à l’allure visée de 5:00 /km, à 2 % près');
    await expect(cartes).toContainText('Allure, Ravitaillement');
    await expect(cartes).toContainText('Eau au troisième kilomètre');
    await expect(choix.getByRole('option')).toHaveCount(2);
    await expect(ajout.getByLabel('Ce que vous avez pris')).toHaveValue('');
    await expect(ajout.getByLabel('Allure')).not.toBeChecked();
    await verifierAccessibilite(page);
    expect(await defautsAuClavier(page)).toEqual([]);

    // 5. Les notes se corrigent : la réponse reste affichée, avec les nouvelles notes, et se corrigent encore.
    await cartes.getByText('Modifier ces notes').click();
    const correction = cartes.locator('form').filter({ has: page.getByLabel('Ce que vous en retenez') });
    await expect(correction.getByLabel('Allure')).toBeChecked();
    for (const bilan of ['Partir moins vite', 'Garder la même gourde']) {
      await correction.getByLabel('Ce que vous en retenez').fill(bilan);
      await correction.getByRole('button', { name: 'Enregistrer la répétition' }).click();
      await expect(cartes.locator('dl')).toContainText(bilan);
      await expect(correction.getByRole('status')).toHaveText('Répétition enregistrée.');
      await expect(correction.getByLabel('Ce que vous en retenez')).toHaveValue(bilan);
    }

    // 6. L'anglais, avec les mêmes chiffres.
    await page.goto(`/en${adresse}`);
    const anglais = page.getByRole('region', { name: 'Rehearsals' });
    await expect(anglais).toContainText('3 kilometres out of 5 at the goal pace of 5:00 /km, within 2%');
    await expect(anglais).toContainText('5 km in 26:30, or 5:18 /km');
    await verifierAccessibilite(page);

    // 7. Une stratégie gardée pour cette course relit ce qui a été pris en répétition, à côté de ce qui est prévu.
    await page.goto(
      adresseStrategie({
        distance: '10',
        temps: '50:00',
        terrain: 'route',
        fin1: '5',
        montee1: '40',
        monteeArrivee: '0',
      }),
    );
    await page.getByLabel('Nom du scénario').fill('Départ prudent');
    await page.getByRole('button', { name: 'Garder cette stratégie' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Départ prudent' })).toBeVisible();
    const ravitaillements = page.getByRole('region', { name: 'Ravitaillements' });
    await expect(ravitaillements).toContainText('Essayé en répétition');
    await expect(ravitaillements).toContainText('Eau au troisième kilomètre');
    await verifierAccessibilite(page);
    await ravitaillements.getByRole('link', { name: 'Voir les répétitions de cette course' }).click();
    await expect(page).toHaveURL(new RegExp(`${adresse}$`));
    await expect(page.getByRole('region', { name: 'Stratégies de cette course' })).toContainText('Départ prudent');

    // 8. L'effacement emporte la ligne et le dit ; la sortie reste, et se propose de nouveau.
    await page.goto(adresse);
    await cartes.getByText('Supprimer cette répétition').click();
    await cartes.getByRole('button', { name: 'Supprimer la répétition' }).click();
    await expect(cartes).toHaveCount(0);
    await expect(section.getByRole('status')).toHaveText('Répétition supprimée.');
    await expect(section).toContainText('Aucune répétition notée pour cette course.');
    await expect(choix.getByRole('option')).toHaveCount(3);
  } finally {
    await contexte.close();
  }
});
