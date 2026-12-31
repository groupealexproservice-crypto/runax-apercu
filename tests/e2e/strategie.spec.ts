import { randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { ajouterJoursIso, dateDuJour, formaterDateLongue } from '../../lib/domain/validation';
import { cote, gpxDeTest, type ParcoursDeTest } from '../partages/parcours-gpx';
import { defautsAuClavier, verifierAccessibilite } from './controles';
import { ouvrirMembre, pseudoDeTest, remplirInscription } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';
import { controlerEcran } from './ecrans';

// Le second serveur publie les deux langues.
const SERVEUR = `http://localhost:${PORT_LANGUES_E2E}`;
test.use({ baseURL: SERVEUR });

test('un temps visé se répartit selon les montées, et une saisie incomplète ne donne aucune allure', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(120_000);
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'strategie', { baseURL: SERVEUR });
  const jourDeCourse = ajouterJoursIso(dateDuJour(new Date()), 60);
  const allures = page.getByRole('region', { name: 'Vos allures, tronçon par tronçon' });
  const calculer = page.getByRole('button', { name: 'Calculer les allures' });
  const ligne = (n: number) => allures.getByRole('row').nth(n);
  try {
    // 1. La course visée du laboratoire remplit la distance et le temps ; aucune allure avant la saisie du parcours.
    await page.goto('/mon-espace/performance');
    const visee = page.getByRole('region', { name: 'Course visée' });
    await visee.getByLabel('Date').fill(jourDeCourse);
    await visee.getByLabel('Distance').selectOption('10000');
    await visee.getByLabel('Objectif de temps').fill('50:00');
    await visee.getByRole('button', { name: 'Enregistrer la course visée' }).click();
    await expect(visee.getByText('Objectif : 50:00')).toBeVisible();
    await page.getByRole('link', { name: 'Répartir un temps visé selon le dénivelé' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Allures selon le dénivelé' })).toBeVisible();
    await expect(page.getByLabel('Distance (km)')).toHaveValue('10');
    await expect(page.getByLabel('Temps visé')).toHaveValue('50:00');
    await expect(
      page.getByText(`Distance et temps repris de votre course visée du ${formaterDateLongue(jourDeCourse, 'fr')}.`),
    ).toBeVisible();
    await expect(allures).toHaveCount(0);

    // 2. Une montée oubliée n'est pas une montée nulle : rien ne se calcule, et la saisie reste.
    await page.getByLabel('Fin du tronçon 1 (km)').fill('4');
    await page.getByLabel('Montée du tronçon 1 (m)').fill('20');
    await page.getByLabel('Fin du tronçon 2 (km)').fill('6');
    await page.getByLabel('Montée du dernier tronçon, jusqu’à l’arrivée (m)').fill('0');
    await calculer.click();
    await expect(page.getByText('Aucune allure calculée : corrigez les champs signalés.')).toBeVisible();
    await expect(page.getByText('Choisissez le terrain : le calcul en dépend.')).toBeVisible();
    await expect(page.getByLabel('Montée du tronçon 2 (m)')).toHaveAccessibleDescription(
      'Indiquez la montée en mètres, sans décimale. Écrivez 0 s’il n’y en a pas.',
    );
    await expect(page.getByLabel('Fin du tronçon 2 (km)')).toHaveValue('6');
    await page.getByRole('link', { name: 'Aller au premier champ à corriger' }).click();
    await expect(page.getByLabel('Terrain')).toBeFocused();
    await expect(allures).toHaveCount(0);
    await verifierAccessibilite(page);

    // 3. Exemple du document : 120 m de montée, 3,3 puis 4,4 mètres de plat par mètre monté.
    await page.getByLabel('Terrain').selectOption('route');
    await page.getByLabel('Montée du tronçon 2 (m)').fill('100');
    await calculer.click();
    await expect(allures).toContainText('10 km en 50:00, 120 m de montée. Route.');
    await expect(ligne(1)).toHaveText(/Km 0 à 4\s*\+20\sm\s*4:51 à 4:53\s*19:25 à 19:33/);
    await expect(ligne(2)).toHaveText(/Km 4 à 6\s*\+100\sm\s*5:36 à 5:48\s*30:46 à 31:00/);
    await expect(ligne(3)).toHaveText(/Km 6 à 10\s*\+0\sm\s*4:45 à 4:49\s*50:00/);
    await expect(allures).toContainText('le même effort donnerait 4:45 à 4:49 par km.');
    await expect(allures).toContainText(
      'Un mètre de montée compte ici comme 3,3 à 4,4 mètres de plat : ce sont deux rapports publiés',
    );
    await expect(allures).toContainText('Une descente compte comme du plat');
    await verifierAccessibilite(page);
    expect(await defautsAuClavier(page)).toEqual([]);

    // 4. En montagne, un mètre monté compte plus : la même course demande d'autres allures.
    await page.getByLabel('Terrain').selectOption('montagne');
    await calculer.click();
    await expect(ligne(2)).toHaveText(/Km 4 à 6\s*\+100\sm\s*6:23 à 6:42\s*31:45 à 32:09/);

    // 5. Le lien gardé redonne la même saisie, dans l'autre langue aussi ; rien n'est resté dans le compte.
    const { search } = new URL(page.url());
    await page.goto(`/en/mon-espace/performance/strategie${search}`);
    const paces = page.getByRole('region', { name: 'Your paces, section by section' });
    await expect(paces.getByRole('row').nth(2)).toHaveText(/Km 4 to 6\s*\+100\sm\s*6:23 to 6:42\s*31:45 to 32:09/);
    await expect(paces).toContainText(
      'One metre of climb counts here as 8 to 10 metres of flat ground: these are two published ratios',
    );
    await verifierAccessibilite(page);
    await page.goto('/en/mon-espace/performance/strategie');
    await expect(page.getByLabel('End of section 1 (km)')).toHaveValue('');
    await expect(paces).toHaveCount(0);

    // 6. Session finie : l'inscription ramène au lien gardé, avec la saisie et les allures.
    await contexte.clearCookies();
    await page.goto(`/mon-espace/performance/strategie${search}`);
    await expect(page).toHaveURL(/\/compte\/connexion\?suite=/);
    await page.getByRole('main').getByRole('link', { name: 'Créer mon compte' }).click();
    const [autre, motDePasse] = [pseudoDeTest('strat-lien'), randomBytes(18).toString('base64url')];
    await remplirInscription(page, autre, `${autre}@example.test`, motDePasse);
    await expect(ligne(2)).toHaveText(/Km 4 à 6\s*\+100\sm\s*6:23 à 6:42\s*31:45 à 32:09/);

    // 7. La connexion y ramène aussi, même pour un parcours de six tronçons.
    const complet = new URLSearchParams({
      distance: '42,195',
      temps: '3:30:00',
      terrain: 'route',
      monteeArrivee: '120',
    });
    for (const n of [1, 2, 3, 4, 5]) {
      complet.set(`fin${n}`, `${n * 6},5`);
      complet.set(`montee${n}`, '110');
    }
    await contexte.clearCookies();
    await page.goto(`/mon-espace/performance/strategie?${complet}`);
    await page.getByLabel('Courriel').fill(`${autre}@example.test`);
    await page.getByLabel('Mot de passe').fill(motDePasse);
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(allures).toContainText('42,195 km en 3:30:00, 670 m de montée. Route.');
    await expect(page.getByLabel('Fin du tronçon 5 (km)')).toHaveValue('30,5');
    await expect(allures.getByRole('row')).toHaveCount(7);
  } finally {
    await contexte.close();
  }
});

test('un fichier du parcours remplit la stratégie, qui se garde avec sa course et se compare au temps réalisé', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(90_000);
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'strat-gardee', { baseURL: SERVEUR });
  const envois: string[] = [];
  page.on('request', (requete) => envois.push(`${requete.url()} ${requete.postData() ?? ''}`));
  const profil = page.getByRole('img', { name: 'Profil d’altitude du parcours, de 10 à 130 m' });
  try {
    // 1. Un fichier sans altitude ne remplit rien et le dit. Le bon remplit la distance et les tronçons, à relire avant le calcul.
    await page.goto('/mon-espace/performance/strategie');
    const fichier = page.getByLabel('Remplir depuis un fichier GPX du parcours (facultatif)');
    const choisir = (parcours: ParcoursDeTest) =>
      fichier.setInputFiles({
        name: 'parcours.gpx',
        mimeType: 'application/gpx+xml',
        buffer: Buffer.from(gpxDeTest(parcours)),
      });
    await choisir({ metres: 10_000 });
    await expect(fichier).toHaveAccessibleDescription(/Ce fichier n’a pas de profil d’altitude/);
    await expect(page.getByLabel('Distance (km)')).toHaveValue('');
    await choisir({ metres: 10_150, altitude: cote(4060, 6090, 120), pas: 10.15 });
    await expect(page.getByText('Parcours lu : 10 km et 120 m de montée, en 3 tronçons.')).toContainText(
      'Le fichier mesure 10,15 km : ses tronçons sont ramenés à la distance de la course.',
    );
    await expect(fichier).not.toHaveAccessibleDescription(/profil d’altitude :/);
    await expect(profil).toBeVisible();
    await expect(page.getByLabel('Fin du tronçon 2 (km)')).toHaveValue('6');
    await expect(page.getByLabel('Montée du tronçon 2 (m)')).toHaveValue('120');
    await verifierAccessibilite(page);
    await page.getByLabel('Temps visé').fill('50:00');
    await page.getByLabel('Terrain').selectOption('route');
    await page.getByRole('button', { name: 'Calculer les allures' }).click();
    await expect(page.getByRole('region', { name: 'Vos allures, tronçon par tronçon' })).toContainText(
      '10 km en 50:00, 120 m de montée. Route.',
    );
    await expect(profil).toBeVisible();
    await controlerEcran(page, 'strategie-parcours');
    const calcul = page.url();
    // Ni le fichier ni une position n'ont quitté le navigateur.
    expect(envois.filter((envoi) => /46\.0|73\.5|trkpt/.test(envoi))).toEqual([]);

    // 2. Sans course de cette distance, la page le dit ; la course du jour ajoutée, la stratégie se garde avec elle.
    await expect(page.getByText('Vos objectifs n’ont aucune course à venir de cette distance.')).toBeVisible();
    await page.getByRole('link', { name: 'Ajouter un objectif' }).click();
    await page.getByLabel('Date').fill(dateDuJour(new Date()));
    await page.getByLabel('Fuseau horaire du lieu').selectOption('America/Montreal');
    await page.getByLabel('Distance', { exact: true }).selectOption({ label: '10 km' });
    await page.getByRole('button', { name: 'Ajouter l’objectif' }).click();
    await expect(page.getByLabel('Temps officiel')).toBeVisible();
    const objectif = new URL(page.url()).pathname;
    await page.goto(calcul);
    await page.getByLabel('Nom du scénario').fill('Départ prudent');
    await page.getByRole('button', { name: 'Garder cette stratégie' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Départ prudent' })).toBeVisible();
    await expect(page.getByText('Après la course, notez votre résultat dans l’objectif.')).toBeVisible();
    await expect(profil).toBeVisible();
    await controlerEcran(page, 'strategie-gardee');
    const fiche = new URL(page.url()).pathname;

    // 3. Un ravitaillement placé après l'arrivée est refusé sans rien perdre ; corrigé, il reste.
    const enregistrer = page.getByRole('button', { name: 'Enregistrer les ravitaillements' });
    await page.getByLabel('Lieu 1 (km)').fill('12');
    await page.getByLabel('Prévu 1').fill('Eau, 200 ml');
    await enregistrer.click();
    await expect(page.getByLabel('Lieu 1 (km)')).toHaveAccessibleDescription('Cet endroit est après l’arrivée.');
    await expect(page.getByLabel('Prévu 1')).toHaveValue('Eau, 200 ml');
    await page.getByLabel('Lieu 1 (km)').fill('5');
    await enregistrer.click();
    await expect(page.getByText('Ravitaillements enregistrés.')).toBeVisible();
    await verifierAccessibilite(page);
    expect(await defautsAuClavier(page)).toEqual([]);

    // 4. Le temps officiel noté, le total se lit à côté du temps visé, et la page dit pourquoi les tronçons manquent.
    await page.goto(objectif);
    await page.getByLabel('Temps officiel').fill('50:55');
    await page.getByRole('button', { name: 'Enregistrer le résultat' }).click();
    await expect(page.getByText('Résultat enregistré.')).toBeVisible();
    const deLaCourse = page.getByRole('region', { name: 'Stratégies de cette course' });
    await expect(deLaCourse).toContainText('Chacune met le temps prévu à côté du temps réalisé');
    await expect(deLaCourse.getByRole('link', { name: 'Départ prudent' })).toHaveAttribute('href', fiche);
    await page.goto(`/en${fiche}`);
    const comparaison = page.getByRole('region', { name: 'Planned and actual', exact: true });
    await expect(comparaison.getByRole('row').nth(1)).toHaveText(/At the finish\s*50:00\s*50:55/);
    await expect(comparaison).toContainText('0:55 more than the goal time.');
    await expect(comparaison).toContainText('Only the total is compared: no run is linked to this race.');
    await expect(page.getByLabel('Planned 1')).toHaveValue('Eau, 200 ml');
    await verifierAccessibilite(page);

    // 5. Supprimée, elle quitte la page du calcul ; l'objectif et son résultat restent.
    await page.getByText('Delete this strategy').click();
    await page.getByRole('button', { name: 'Delete permanently' }).click();
    await expect(page).toHaveURL(/\/en\/mon-espace\/performance\/strategie$/);
    await expect(page.getByRole('heading', { name: 'Kept strategies' })).toHaveCount(0);
    await page.goto(objectif);
    await expect(page.getByText('50:55').first()).toBeVisible();
    await expect(deLaCourse).toHaveCount(0);
  } finally {
    await contexte.close();
  }
});
