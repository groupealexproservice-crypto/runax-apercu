import { expect, test, type Browser, type Locator, type Page, type TestInfo } from '@playwright/test';
import { ajouterJoursIso, dateDuJour, formaterDateLongue } from '../../lib/domain/validation';
import { verifierAccessibilite } from './controles';
import { controlerEcran } from './ecrans';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

/**
 * Cinq moteurs lus par une personne sur la page Intelligence, en français puis en anglais : ce que la fiche dit sans
 * données suffisantes (la raison, jamais un résultat), puis la valeur calculée à la main et sa limite. Les journaux sont
 * fictifs. Les calculs sont écrits à côté de chaque attente ; docs/science/formules-huit-moteurs.md donne les règles.
 * Le dernier parcours compare cette page au laboratoire : même journal, mêmes raisons, mêmes signaux.
 * Chaque chiffre est lu sous son mot : observé, estimé, recommandé ou règle (`sous`).
 */

// Le second serveur publie les deux langues.
const SERVEUR = `http://localhost:${PORT_LANGUES_E2E}`;
test.use({ baseURL: SERVEUR });

const AUJOURDHUI = dateDuJour(new Date());
const ilYA = (jours: number) => ajouterJoursIso(AUJOURDHUI, -jours);
const enFrancais = (jours: number) => formaterDateLongue(ilYA(jours), 'fr');
const enAnglais = (jours: number) => formaterDateLongue(ilYA(jours), 'en');

interface Course {
  jours: number;
  km: string;
  duree: string;
  effort?: string;
  activite?: string;
  terrain?: string;
}

async function membre(browser: Browser, testInfo: TestInfo, usage: string, parcours: (page: Page) => Promise<void>) {
  testInfo.setTimeout(150_000);
  const { contexte, page } = await ouvrirMembre(browser, testInfo, usage, { baseURL: SERVEUR });
  try {
    await parcours(page);
  } finally {
    await contexte.close();
  }
}

/** Saisit une sortie à la main et rend son adresse. */
async function saisir(page: Page, { jours, km, duree, effort, activite, terrain }: Course): Promise<string> {
  await page.goto('/mon-espace/sorties/nouvelle');
  await page.getByLabel('Date').fill(ilYA(jours));
  if (activite) await page.getByLabel('Activité').selectOption({ label: activite });
  if (terrain) await page.getByLabel(/^Terrain/).selectOption({ label: terrain });
  await page.getByLabel('Titre').fill(`Sortie fictive ${km} km`);
  await page.getByLabel('Distance (km)').fill(km);
  await page.getByLabel('Durée', { exact: true }).fill(duree);
  if (effort) await page.getByLabel(/^Effort ressenti/).fill(effort);
  await page.getByRole('button', { name: 'Enregistrer la sortie' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Sortie fictive ${km} km`);
  return page.url();
}

async function fiche(page: Page, langue: 'fr' | 'en', titre: string): Promise<Locator> {
  await page.goto(langue === 'en' ? '/en/mon-espace/intelligence' : '/mon-espace/intelligence');
  const carte = page.locator('article').filter({ has: page.getByRole('heading', { name: titre, exact: true }) });
  await expect(carte).toHaveCount(1);
  return carte;
}

/** Ouvre l'explication repliée d'une fiche et rend son contenu. */
async function expliquer(carte: Locator, titre: string): Promise<Locator> {
  await carte.locator('summary', { hasText: titre }).click();
  const explication = carte.locator('details[open]');
  await expect(explication).toBeVisible();
  return explication;
}

/** Vérifie qu'un texte se lit sous ce mot, et pas ailleurs dans la fiche. */
async function sous(carte: Locator, mot: string, texte: string) {
  const groupe = carte.locator('[data-nature]').filter({ hasText: texte });
  await expect(groupe).toHaveCount(1);
  await expect(groupe.locator('.badge')).toHaveText(mot);
  await expect(groupe.locator('.badge')).toBeVisible();
}

test('Performance Score : sans données, la raison ; avec quatre courses, 64 sur 100 et ses composantes', async ({
  browser,
}, testInfo) => {
  await membre(browser, testInfo, 'score', async (page) => {
    const vide = await fiche(page, 'fr', 'Score de progression');
    await expect(vide.getByTestId('score-etat')).toHaveText('Score vide : aucune course autorisée sur 28 jours.');
    await expect(vide).toContainText('Il faut au moins trois courses sur 28 jours');
    await expect(vide).not.toContainText('/100');
    await expect(vide).not.toContainText('Composantes');
    // Page entière sans aucune donnée : toutes les fiches s'abstiennent.
    await verifierAccessibilite(page);
    const videEn = await fiche(page, 'en', 'Progress score');
    await expect(videEn.getByTestId('score-etat')).toHaveText('Empty score: no authorized run over 28 days.');
    await expect(videEn).not.toContainText('/100');

    await saisir(page, { jours: 2, km: '8', duree: '40:00', effort: '4' });
    await saisir(page, { jours: 16, km: '8', duree: '40:00', effort: '4' });
    const court = await fiche(page, 'fr', 'Score de progression');
    await expect(court.getByTestId('score-etat')).toHaveText(
      'Score indisponible : journal trop court ou donnée manquante. Aucun score artificiel n’est affiché.',
    );
    await expect(court).not.toContainText('/100');
    await expect(court).not.toContainText('Composantes');
    const courtEn = await fiche(page, 'en', 'Progress score');
    await expect(courtEn.getByTestId('score-etat')).toHaveText(
      'Score unavailable: log too short or missing data. No artificial score is shown.',
    );
    await expect(courtEn).not.toContainText('/100');

    await saisir(page, { jours: 9, km: '8', duree: '40:00', effort: '4' });
    await saisir(page, { jours: 23, km: '8', duree: '40:00', effort: '4' });
    // Régularité 4/12 ; volume égal, 0,5 ; une course de 3 km, 1 ; aucune de 15 km, 0,4 ; effort noté partout, 1 ;
    // charge égale, 1. 100 × (0,25 × 4/12 + 0,20 × 0,5 + 0,20 + 0,15 × 0,4 + 0,10 + 0,10) = 64,3.
    const plein = await fiche(page, 'fr', 'Score de progression');
    await expect(plein.getByTestId('score-etat')).toHaveText('Score estimé : 64/100. Confiance : moyenne.');
    await expect(plein).toContainText(
      'Composantes : régularité 33, progression 50, performance 100, endurance 40, qualité 100, tolérance 100.',
    );
    await expect(plein).toContainText('Il ne mesure ni la vitesse, ni la forme, ni la santé.');
    const pourquoi = await expliquer(plein, 'D’où vient ce score ?');
    await expect(pourquoi).toContainText(`4 courses, du ${enFrancais(27)} au ${enFrancais(0)}.`);
    await expect(pourquoi).toContainText('Ces poids sont un choix du produit, pas un résultat d’étude.');
    await sous(plein, 'Estimé', 'Score estimé : 64/100');
    await sous(plein, 'Observé', '4 courses, du');
    await sous(plein, 'Règle', 'régularité 25 %');
    // La légende de la page dit ce que ces mots veulent dire.
    await page.getByText('Observé, estimé, recommandé, règle : que veulent dire ces mots ?').click();
    await expect(page.getByText('Proposé par une règle. Rien ne change sans vous.')).toBeVisible();
    await verifierAccessibilite(page);

    const pleinEn = await fiche(page, 'en', 'Progress score');
    await expect(pleinEn.getByTestId('score-etat')).toHaveText('Estimated score: 64/100. Confidence: moderate.');
    await expect(pleinEn).toContainText(
      'Components: regularity 33, progression 50, performance 100, endurance 40, quality 100, tolerance 100.',
    );
    await expect(pleinEn).toContainText('It measures neither speed, nor fitness, nor health.');
    const why = await expliquer(pleinEn, 'Where does this score come from?');
    await expect(why).toContainText(`4 runs, from ${enAnglais(27)} to ${enAnglais(0)}.`);
    await expect(why).toContainText('These weights are a product choice, not a research result.');
    await sous(pleinEn, 'Estimated', 'Estimated score: 64/100');
    await sous(pleinEn, 'Observed', '4 runs, from');
    await sous(pleinEn, 'Rule', 'regularity 25%');
    await verifierAccessibilite(page);
  });
});

test('Race Predictor : sans cible ni course qui convienne, aucun temps ; puis 50:40 pour 10 km', async ({
  browser,
}, testInfo) => {
  await membre(browser, testInfo, 'course', async (page) => {
    const sansCible = await fiche(page, 'fr', 'Estimation de course');
    await expect(sansCible.getByTestId('prediction')).toHaveText(
      'Estimation indisponible : aucune course visée n’est enregistrée.',
    );
    const sansCibleEn = await fiche(page, 'en', 'Race estimate');
    await expect(sansCibleEn.getByTestId('prediction')).toHaveText('Estimate unavailable: no target race is recorded.');
    await expect(sansCibleEn.getByRole('link', { name: 'Set a target race' })).toBeVisible();

    await (
      await fiche(page, 'fr', 'Estimation de course')
    )
      .getByRole('link', { name: 'Indiquer une course visée' })
      .click();
    await page.getByLabel('Objectif de temps').fill('55:00');
    await page.getByRole('button', { name: 'Enregistrer la course visée' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Objectif de course enregistré' })).toBeVisible();

    // 1,2 km : sous les 1 500 m que demande la formule.
    await saisir(page, { jours: 2, km: '1,2', duree: '6:00', effort: '5' });
    const tropCourt = await fiche(page, 'fr', 'Estimation de course');
    await expect(tropCourt.getByTestId('prediction')).toHaveText(
      'Estimation indisponible : aucune course du journal ne convient.',
    );
    await expect(tropCourt).toContainText('Il faut une course d’au moins 1 500 m, courue entre 2:30 et 12:00 par km.');
    const tropCourtEn = await fiche(page, 'en', 'Race estimate');
    await expect(tropCourtEn.getByTestId('prediction')).toHaveText(
      'Estimate unavailable: no run in the log qualifies.',
    );
    await expect(tropCourtEn).toContainText('It takes a run of at least 1,500 m, at a pace of 2:30 to 12:00 per km.');

    await saisir(page, { jours: 5, km: '8', duree: '40:00', effort: '8' });
    // 2 400 s × (10 / 8)^1,06 = 3 040 s ; plus ou moins 3 % : 2 949 et 3 131 s.
    const estimee = await fiche(page, 'fr', 'Estimation de course');
    await expect(estimee.getByTestId('prediction')).toHaveText(
      'Estimation pour 10 km : 50:40, fourchette de 49:09 à 52:11. Confiance : élevée.',
    );
    await expect(estimee).toContainText(`8 km en 40:00, le ${enFrancais(5)}.`);
    await expect(estimee).toContainText('Ce n’est pas un chrono promis.');
    await expect(estimee).not.toContainText('La confiance baisse');
    const pourquoi = await expliquer(estimee, 'D’où vient cette estimation ?');
    await expect(pourquoi).toContainText('Formule de Riegel (1981)');
    await expect(pourquoi).toContainText('Plus ou moins 3 %. Cette largeur est un choix du produit');
    await sous(estimee, 'Estimé', 'Estimation pour 10 km : 50:40');
    await sous(estimee, 'Observé', '8 km en 40:00');
    await sous(estimee, 'Règle', 'Formule de Riegel (1981)');
    await verifierAccessibilite(page);

    const estimeeEn = await fiche(page, 'en', 'Race estimate');
    await expect(estimeeEn.getByTestId('prediction')).toHaveText(
      'Estimate for 10 km: 50:40, range 49:09 to 52:11. Confidence: high.',
    );
    await expect(estimeeEn).toContainText(`8 km in 40:00, on ${enAnglais(5)}.`);
    await expect(estimeeEn).toContainText('This is not a promised time.');
    const why = await expliquer(estimeeEn, 'Where does this estimate come from?');
    await expect(why).toContainText('Plus or minus 3%. This width is a product choice');
    await sous(estimeeEn, 'Estimated', 'Estimate for 10 km: 50:40');
    await sous(estimeeEn, 'Observed', '8 km in 40:00');
    await verifierAccessibilite(page);
  });
});

test('Race Predictor : couru sur route, visé en sentier, la même raison sur les deux pages et le même temps', async ({
  browser,
}, testInfo) => {
  await membre(browser, testInfo, 'terrain', async (page) => {
    await page.goto('/mon-espace/objectifs/nouveau');
    await page.getByLabel('Date').fill(ajouterJoursIso(AUJOURDHUI, 30));
    await page.getByLabel('Fuseau horaire du lieu').selectOption('America/Montreal');
    await page.getByLabel('Distance', { exact: true }).selectOption({ label: '10 km' });
    await page.getByLabel('Terrain').selectOption({ label: 'Sentier' });
    await page.getByLabel('Priorité').selectOption('A');
    await page.getByRole('button', { name: 'Ajouter l’objectif' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Course de 10 km');
    await saisir(page, { jours: 5, km: '8', duree: '40:00', effort: '4', terrain: 'Route' });

    for (const [langue, titre, estimation, raison, mot, terrains] of [
      [
        ...(['fr', 'Estimation de course'] as const),
        // Le temps du premier parcours, sans terrain : 2 400 s × (10 / 8)^1,06 = 3 040 s.
        'Estimation pour 10 km : 50:40, fourchette de 49:09 à 52:11. Confiance : moyenne.',
        'La course visée et l’effort source n’ont pas le même terrain, et le calcul n’en tient pas compte. La confiance baisse.',
        ...(['Observé', 'Terrain de l’effort : route. Terrain de la course visée : sentier.'] as const),
      ],
      [
        ...(['en', 'Race estimate'] as const),
        'Estimate for 10 km: 50:40, range 49:09 to 52:11. Confidence: moderate.',
        'The target race and the source effort are on different terrain, and the calculation ignores it. Confidence drops.',
        ...(['Observed', 'Terrain of the effort: road. Target race terrain: trail.'] as const),
      ],
    ] as const) {
      const carte = await fiche(page, langue, titre);
      await expect(carte.getByTestId('prediction')).toHaveText(estimation);
      await expect(carte.locator('[data-testid="prediction"] + ul > li')).toHaveText([raison]);
      await sous(carte, mot, terrains);
      await controlerEcran(page, `terrain-${langue}`);
      await page.goto(langue === 'en' ? '/en/mon-espace/performance' : '/mon-espace/performance');
      await expect(page.locator('[data-testid="lab-prediction"] + ul > li')).toHaveText([raison]);
    }
  });
});

test('Adaptive Training : charge inconnue, aucune proposition ; charge en hausse, un allègement seulement proposé', async ({
  browser,
}, testInfo) => {
  await membre(browser, testInfo, 'adapte', async (page) => {
    const vide = await fiche(page, 'fr', 'Adaptation proposée');
    await expect(vide.getByTestId('adaptation')).toHaveText(
      'Adaptation indisponible : le nombre de jours sans séance ou de séances manquées n’est pas connu.',
    );
    await expect(vide.getByTestId('adaptation')).toHaveAttribute('data-code', 'indisponible');

    await saisir(page, { jours: 9, km: '8', duree: '40:00', effort: '4' });
    const sansEffort = await saisir(page, { jours: 2, km: '8,1', duree: '40:00' });
    const inconnue = await fiche(page, 'fr', 'Adaptation proposée');
    await expect(inconnue.getByTestId('adaptation')).toHaveText(
      'Adaptation indisponible : la charge comparable d’une des deux périodes n’est pas connue. Une charge partielle n’est pas traitée comme une charge stable.',
    );
    await expect(await expliquer(inconnue, 'Pourquoi cette proposition ?')).toContainText(
      'inconnue sur les 7 derniers jours, 160 sur les 7 jours d’avant.',
    );
    const inconnueEn = await fiche(page, 'en', 'Proposed adaptation');
    await expect(inconnueEn.getByTestId('adaptation')).toHaveText(
      'Adaptation unavailable: comparable load for one of the two periods is unknown. A partial load is not treated as a stable load.',
    );
    await expect(await expliquer(inconnueEn, 'Why this proposal?')).toContainText(
      'unknown over the last 7 days, 160 over the 7 days before.',
    );

    // L'effort oublié est noté : 40 min × 4 = 160 sur chaque période, rien à proposer.
    await page.goto(`${sansEffort}/modifier`);
    await page.getByLabel(/^Effort ressenti/).fill('4');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page).toHaveURL(new RegExp(`^${sansEffort}(\\?.*)?$`));
    await expect((await fiche(page, 'fr', 'Adaptation proposée')).getByTestId('adaptation')).toHaveText(
      'Aucune adaptation n’est proposée à partir des données actuelles.',
    );

    // 60 min × 6 = 360 de plus : 520 contre 160, plus de 30 % de hausse.
    await saisir(page, { jours: 1, km: '12', duree: '1:00:00', effort: '6' });
    const alleger = await fiche(page, 'fr', 'Adaptation proposée');
    await expect(alleger.getByTestId('adaptation')).toHaveText(
      'La charge récente dépasse de plus de 30 % la période d’avant. Un allègement est proposé, sans hausse automatique.',
    );
    await expect(alleger).toContainText('Proposition seulement : rien n’est modifié dans votre plan.');
    const pourquoi = await expliquer(alleger, 'Pourquoi cette proposition ?');
    await expect(pourquoi).toContainText('520 sur les 7 derniers jours, 160 sur les 7 jours d’avant.');
    await expect(pourquoi).toContainText('Non lue : pas de bilan aujourd’hui, ou pas d’accord.');
    await expect(pourquoi).toContainText('Ces seuils sont un choix du produit.');
    await sous(alleger, 'Recommandé', 'Un allègement est proposé');
    await sous(alleger, 'Estimé', '520 sur les 7 derniers jours');
    await sous(alleger, 'Observé', 'Il y a 1 jour.');
    await verifierAccessibilite(page);

    const allegerEn = await fiche(page, 'en', 'Proposed adaptation');
    await expect(allegerEn.getByTestId('adaptation')).toHaveText(
      'Recent load is more than 30% above the previous period. An easier block is proposed, with no automatic increase.',
    );
    await expect(allegerEn).toContainText('A proposal only: nothing in your plan is changed.');
    await expect(await expliquer(allegerEn, 'Why this proposal?')).toContainText(
      '520 over the last 7 days, 160 over the 7 days before.',
    );
    await sous(allegerEn, 'Recommended', 'An easier block is proposed');
    await sous(allegerEn, 'Estimated', '520 over the last 7 days');
    await sous(allegerEn, 'Observed', '1 day ago.');
    await verifierAccessibilite(page);
  });
});

test('Digital Athlete : portrait vide, niveau indéterminé, puis volumes, allure médiane et pratique régulière', async ({
  browser,
}, testInfo) => {
  await membre(browser, testInfo, 'athlete', async (page) => {
    const vide = await fiche(page, 'fr', 'Athlète numérique');
    await expect(vide).toContainText('Aucune course autorisée dans le journal : le portrait reste vide.');
    await expect(vide).toContainText('Pas assez de séances pour décrire un niveau de pratique.');
    await expect(vide).not.toContainText(/km connus|Allure médiane/);
    const videEn = await fiche(page, 'en', 'Digital athlete');
    await expect(videEn).toContainText('No authorized run in the log: the picture stays empty.');
    await expect(videEn).not.toContainText(/km known|Median pace/);

    await saisir(page, { jours: 2, km: '8', duree: '40:00' });
    await saisir(page, { jours: 9, km: '10', duree: '55:00' });
    await expect(await fiche(page, 'fr', 'Athlète numérique')).toContainText(
      'Pas assez de séances pour décrire un niveau de pratique.',
    );
    await saisir(page, { jours: 16, km: '6', duree: '36:00' });
    // Hors des 28 jours : elle compte dans le total connu, pas dans l'allure ni dans le niveau.
    await saisir(page, { jours: 40, km: '5', duree: '20:00' });
    // 8 + 10 + 6 + 5 = 29 km ; 28 jours : 24 km ; allures 5:00, 5:30 et 6:00, médiane 5:30. 24 km et 5:30 : régulier.
    const plein = await fiche(page, 'fr', 'Athlète numérique');
    await expect(plein).toContainText('4 séances autorisées, 29 km connus.');
    await expect(plein).toContainText(
      'Sur 7 jours : 8 km. Sur 28 jours : 24 km. Allure médiane sur 28 jours : 5:30 /km.',
    );
    await expect(plein).toContainText('Pratique régulière selon le volume et l’allure des 28 derniers jours.');
    await expect(plein).toContainText('Le niveau ne tient compte ni de l’âge, ni du terrain, ni du dénivelé.');
    await sous(plein, 'Observé', '29 km connus');
    await sous(plein, 'Estimé', 'Pratique régulière selon');
    await expect(plein).toContainText('Du profil, seuls la discipline et l’objectif sont lus');
    await expect(await expliquer(plein, 'Comment ce portrait est-il calculé ?')).toContainText(
      'Ces bornes sont un choix du produit.',
    );
    await verifierAccessibilite(page);

    const pleinEn = await fiche(page, 'en', 'Digital athlete');
    await expect(pleinEn).toContainText('4 authorized sessions, 29 km known.');
    await expect(pleinEn).toContainText('Over 7 days: 8 km. Over 28 days: 24 km. Median pace over 28 days: 5:30 /km.');
    await expect(pleinEn).toContainText('Regular practice based on volume and pace over the last 28 days.');
    await expect(pleinEn).toContainText('The level ignores age, terrain and elevation.');
    await expect(pleinEn).toContainText('From the profile, only the discipline and the goal are read');
    await expect(await expliquer(pleinEn, 'How is this picture calculated?')).toContainText(
      'These limits are a product choice.',
    );
    await verifierAccessibilite(page);
  });
});

test('Data Hub : aucun total sans sortie ; puis trois sorties, un doublon écarté et 11 km', async ({
  browser,
}, testInfo) => {
  await membre(browser, testInfo, 'hub', async (page) => {
    const vide = await fiche(page, 'fr', 'Hub de données');
    await expect(vide).toContainText('0 séance lue, toutes activités comprises.');
    await expect(vide).toContainText('Aucun total : le journal est vide.');
    await expect(vide).not.toContainText(/Total :|Première sortie/);
    const videEn = await fiche(page, 'en', 'Data hub');
    await expect(videEn).toContainText('0 sessions read, all activities included.');
    await expect(videEn).toContainText('No total: the log is empty.');
    await expect(videEn).not.toContainText(/Total:|First session/);

    await saisir(page, { jours: 3, km: '8', duree: '40:00' });
    // Même jour, 30 m et 30 s d'écart : la même sortie saisie deux fois.
    await saisir(page, { jours: 3, km: '8,03', duree: '40:30' });
    await saisir(page, { jours: 1, km: '3', duree: '45:00', activite: 'Marche' });
    // 8 + 3 = 11 km ; 40 + 45 = 85 min.
    const plein = await fiche(page, 'fr', 'Hub de données');
    await expect(plein).toContainText('3 séances lues, toutes activités comprises. Doublons écartés des totaux : 1.');
    await expect(plein).toContainText('Total : 11 km, 1:25:00.');
    await expect(plein).toContainText(`Première sortie : ${enFrancais(3)}. Dernière sortie : ${enFrancais(1)}.`);
    await expect(plein).toContainText('Sources : saisie 3, fichier 0, autre 0.');
    await expect(plein).toContainText('Aucune montre n’est reliée directement');
    await expect(await expliquer(plein, 'Que lit le hub ?')).toContainText('Les sorties Strava ne sont pas lues.');
    await verifierAccessibilite(page);

    const pleinEn = await fiche(page, 'en', 'Data hub');
    await expect(pleinEn).toContainText(
      '3 sessions read, all activities included. Duplicates left out of the totals: 1.',
    );
    await expect(pleinEn).toContainText('Total: 11 km, 1:25:00.');
    await expect(pleinEn).toContainText(`First session: ${enAnglais(3)}. Latest session: ${enAnglais(1)}.`);
    await expect(pleinEn).toContainText('No watch is connected directly');
    await expect(await expliquer(pleinEn, 'What does the hub read?')).toContainText('Strava runs are not read.');
    await verifierAccessibilite(page);
  });
});

test('Race Predictor et Risk Monitor : mêmes raisons et mêmes signaux sur Intelligence et au laboratoire', async ({
  browser,
}, testInfo) => {
  await membre(browser, testInfo, 'raisons', async (page) => {
    const viser = async (distance: string) => {
      await page.goto('/mon-espace/performance');
      const course = page.getByRole('region', { name: 'Course visée' });
      await course.getByLabel('Distance').selectOption({ label: distance });
      await course.getByRole('button', { name: 'Enregistrer la course visée' }).click();
      await expect(page.getByRole('status').filter({ hasText: 'Objectif de course enregistré' })).toBeVisible();
    };
    /** Ce que chaque page montre sans rien ouvrir : les raisons sous l'estimation, puis les signaux. */
    const lire = async (langue: 'fr' | 'en') => {
      const noms =
        langue === 'fr'
          ? { estimation: 'Estimation de course', signaux: 'Signaux prudents', lab: 'Signaux à regarder' }
          : { estimation: 'Race estimate', signaux: 'Cautious signals', lab: 'Signals to review' };
      const estimation = await fiche(page, langue, noms.estimation);
      const intelligence = {
        estimation: await estimation.getByTestId('prediction').innerText(),
        raisons: await estimation.locator('[data-testid="prediction"] + ul > li').allInnerTexts(),
        signaux: await (await fiche(page, langue, noms.signaux)).getByTestId('signal').allInnerTexts(),
      };
      await page.goto(langue === 'en' ? '/en/mon-espace/performance' : '/mon-espace/performance');
      const titre = page.getByRole('heading', { name: noms.lab, exact: true });
      await expect(titre).toBeVisible();
      const lab = page.locator('[data-testid="lab-prediction"]');
      const laboratoire = {
        raisons: await page.locator('[data-testid="lab-prediction"] + ul > li').allInnerTexts(),
        signaux: await titre.locator('xpath=following-sibling::*[1][self::ul]/li').allInnerTexts(),
      };
      const plat = (textes: string[]) => textes.map((texte) => texte.replace(/\s/g, ' '));
      expect(plat(laboratoire.raisons)).toEqual(plat(intelligence.raisons));
      expect(plat(laboratoire.signaux)).toEqual(plat(intelligence.signaux));
      return {
        estimation: plat([intelligence.estimation])[0],
        lab: plat([await lab.innerText()])[0],
        raisons: plat(laboratoire.raisons),
        signaux: plat(laboratoire.signaux),
      };
    };

    await viser('Marathon');
    await saisir(page, { jours: 12, km: '8', duree: '40:00', effort: '4' });
    // 2 400 s × (42,195 / 8)^1,06 = 13 987 s ; rapport des distances supérieur à 2 : plus ou moins 6 %.
    expect(await lire('fr')).toEqual({
      estimation: 'Estimation pour 42,2 km : 3:53:07, fourchette de 3:39:08 à 4:07:06. Confiance : moyenne.',
      lab: 'Estimation sur la distance visée : 3:53:07, fourchette 3:39:08 à 4:07:06. Confiance : moyenne.',
      raisons: [
        'La distance visée est loin de celle de l’effort source. La confiance baisse.',
        'Après une interruption longue, la confiance de l’estimation baisse. Aucune promesse de reprise.',
      ],
      signaux: [
        'Moins de 28 jours de journal. Les comparaisons de charge restent incomplètes.',
        'Dix jours ou plus sans séance de course enregistrée. Ce n’est pas un avis médical.',
      ],
    });
    await expect(page.getByText('La fatigue déclarée n’est pas lue ici : c’est une donnée de santé.')).toBeVisible();
    await verifierAccessibilite(page);
    const signaux = await fiche(page, 'fr', 'Signaux prudents');
    await sous(signaux, 'Observé', 'Dix jours ou plus sans séance');
    await expect(await expliquer(signaux, 'Quels signaux n’ont pas pu être vérifiés, et pourquoi ?')).toContainText(
      'Charge en hausse',
    );
    const signals = await fiche(page, 'en', 'Cautious signals');
    await sous(signals, 'Observed', 'Ten days or more without a logged session');
    await expect(await expliquer(signals, 'Which signals could not be checked, and why?')).toContainText(
      'Load increase',
    );
    expect(await lire('en')).toEqual({
      estimation: 'Estimate for 42.2 km: 3:53:07, range 3:39:08 to 4:07:06. Confidence: moderate.',
      lab: 'Estimate for the target distance: 3:53:07, range 3:39:08 to 4:07:06. Confidence: moderate.',
      raisons: [
        'The target distance is far from the source effort’s distance. Confidence drops.',
        'After a long break, estimate confidence drops. No promise about the return.',
      ],
      signaux: [
        'Fewer than 28 days of log. Load comparisons remain incomplete.',
        'Ten days or more without a logged session. This is not medical advice.',
      ],
    });

    // Une course aujourd'hui et 10 km visés : plus aucune raison de baisse, et la reprise n'est plus signalée.
    await saisir(page, { jours: 0, km: '8', duree: '41:00', effort: '4' });
    await viser('10 km');
    const apres = await lire('fr');
    expect(apres.lab).toContain('50:40, fourchette 49:09 à 52:11. Confiance : élevée.');
    expect(apres.raisons).toEqual([]);
    expect(apres.signaux).toEqual(['Moins de 28 jours de journal. Les comparaisons de charge restent incomplètes.']);
  });
});
