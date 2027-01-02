import { randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { allerAuClavier, refuserTemoins, verifierAccessibilite } from './controles';
import { ouvrirMembre, pseudoDeTest } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

/**
 * Académie (docs/academie.md) de bout en bout, sur ordinateur et sur téléphone : la présentation publique, puis un quiz répondu
 * au clavier, gardé, repris, corrigé, refait et effacé ; une autre personne n'en voit rien. Envois simultanés, limite et quiz qui
 * change : tests/partages/academie-serveur.ts.
 */
const ANGLAIS = `http://localhost:${PORT_LANGUES_E2E}/en`;
const QUIZ = '/mon-espace/academie/lire-leffort';

const statut = (page: Page, texte: string | RegExp) => page.getByRole('status').filter({ hasText: texte });
/**
 * Tout ce que le site envoie au navigateur, scripts compris, avec des espaces ordinaires. Une requête coupée par un changement de
 * page ne finit jamais : lire sa réponse attendrait jusqu'à la limite du test, seules les requêtes terminées sont donc lues.
 */
function ecouter(page: Page, origine: string): () => Promise<string> {
  const recus: Promise<string>[] = [];
  page.on('requestfinished', (requete) => {
    if (requete.url().startsWith(origine) && ['document', 'script', 'fetch', 'xhr'].includes(requete.resourceType()))
      recus.push(
        requete
          .response()
          .then((reponse) => reponse?.text() ?? '')
          .catch(() => ''),
      );
  });
  return async () => (await Promise.all(recus)).join('\n').replace(/[\u00a0\u202f]/g, ' ');
}

test('un quiz se répond au clavier, se garde, se corrige, se refait et s’efface, pour la personne seule', async ({
  browser,
  baseURL,
}, testInfo) => {
  testInfo.setTimeout(240_000);
  const a = await ouvrirMembre(browser, testInfo, 'quiz-a');
  const b = await ouvrirMembre(browser, testInfo, 'quiz-b');
  const page = a.page;
  try {
    // 1. Sans profil de coureur, le premier parcours s'ouvre déjà. Le menu mène à cette page.
    await page.goto('/mon-espace/academie');
    await expect(page.getByRole('heading', { name: 'Lire votre charge', level: 2 })).toBeVisible();
    await expect(page.getByText('Modules lus : 0 sur 3. Quiz sans erreur : 0 sur 3.')).toBeVisible();
    await verifierAccessibilite(page);

    // 2. Le quiz s'ouvre sans envoyer une seule explication, ni dans la page, ni dans les scripts.
    const recu = ecouter(page, String(baseURL));
    await page.getByRole('link', { name: 'Faire le quiz (Lire l’effort ressenti)' }).click();
    await expect(page).toHaveURL(new RegExp(`${QUIZ}$`));
    await expect(page.getByRole('heading', { name: 'Lire l’effort ressenti', level: 1 })).toBeVisible();
    await page.reload();
    await verifierAccessibilite(page);

    // 3. Au clavier : une réponse, puis l'envoi. Ce qui manque est nommé, et la réponse choisie reste.
    const calcul = page.getByRole('radiogroup', { name: /40 minutes/ });
    const facile = page.getByRole('radiogroup', { name: /^2\./ });
    const sansEffort = page.getByRole('radiogroup', { name: /^3\./ });
    await allerAuClavier(page, calcul.getByRole('radio').first());
    await page.keyboard.press('Space');
    await expect(calcul.getByRole('radio', { name: '45' })).toBeChecked();
    await allerAuClavier(page, page.getByRole('button', { name: 'Voir la correction' }));
    await page.keyboard.press('Enter');
    await expect(page.getByText('Il manque 2 réponses.')).toBeVisible();
    await expect(facile).toHaveAccessibleDescription('Choisissez une réponse.');
    await expect(calcul.getByRole('radio', { name: '45' })).toBeChecked();
    await verifierAccessibilite(page);

    // 4. Gardées, les réponses se retrouvent à la visite suivante.
    await page.getByRole('button', { name: 'Garder pour plus tard' }).click();
    await expect(statut(page, 'Réponses gardées.')).toBeVisible();
    await page.goto('/mon-espace/academie');
    await expect(page.getByText('Quiz commencé. Réponses gardées : 1 sur 3.')).toBeVisible();
    await page.getByRole('link', { name: 'Reprendre le quiz (Lire l’effort ressenti)' }).click();
    await expect(page.getByText(/^Vous avez commencé cet essai le/)).toBeVisible();
    await expect(calcul.getByRole('radio', { name: '45' })).toBeChecked();
    await verifierAccessibilite(page);
    const avant = await recu();
    expect(avant).toContain('Voir la correction');
    expect(avant).not.toContain('5 × 40 = 200');

    // 5. La correction : le résultat, puis la bonne réponse et son explication.
    await facile.getByRole('radio', { name: 'De 1 à 4' }).check();
    await sansEffort.getByRole('radio', { name: 'Elle reste au journal, sans charge.' }).check();
    await page.getByRole('button', { name: 'Voir la correction' }).click();
    await expect(statut(page, '2 bonnes réponses sur 3.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Correction de l’essai 1 : 2 sur 3' })).toBeVisible();
    await expect(page.getByText('Bonne réponse : 200')).toBeVisible();
    await expect(page.getByText('5 × 40 = 200')).toBeVisible();
    await expect(page.getByText('Ce n’est ni un certificat')).toBeVisible();
    await verifierAccessibilite(page);

    // 6. Un second essai, sans erreur. L'ancien résultat ne reste pas au-dessus des nouvelles questions.
    await page.getByRole('link', { name: 'Refaire le quiz' }).click();
    await expect(page).toHaveURL(/\?essai=2#quiz$/);
    await expect(calcul.getByRole('radio', { name: '200' })).not.toBeChecked();
    await expect(page.getByText('2 bonnes réponses sur 3.')).toHaveCount(0);
    await calcul.getByRole('radio', { name: '200' }).check();
    await facile.getByRole('radio', { name: 'De 1 à 4' }).check();
    await sansEffort.getByRole('radio', { name: 'Elle reste au journal, sans charge.' }).check();
    await page.getByRole('button', { name: 'Voir la correction' }).click();
    await expect(statut(page, '3 bonnes réponses sur 3.')).toBeVisible();
    await expect(page.getByText(/^Essai 1, le .*2 sur 3\.$/)).toBeVisible();
    await expect(page.getByText(/^Essai 2, le .*3 sur 3\.$/)).toBeVisible();

    // 7. Une autre personne ouvre la même adresse : un premier essai vide.
    await b.page.goto(`${QUIZ}?essai=2`);
    await expect(b.page.getByRole('radio', { checked: true })).toHaveCount(0);
    await expect(b.page.getByText('Vos essais', { exact: true })).toHaveCount(0);
    await expect(b.page.getByText('Correction de l’essai')).toHaveCount(0);

    // 8. L'export dit les deux essais en clair. Les effacer se confirme, puis tout repart du premier.
    const exporte = await (await page.request.get('/mon-espace/export')).json();
    expect(exporte.academieQuiz).toMatchObject([
      { module: 'Lire l’effort ressenti', essai: 1, bonnesReponses: 2 },
      { module: 'Lire l’effort ressenti', essai: 2, bonnesReponses: 3 },
    ]);
    await page.locator('summary', { hasText: 'Effacer mes essais' }).click();
    await verifierAccessibilite(page);
    await page.getByRole('button', { name: 'Effacer mes essais' }).click();
    await expect(statut(page, 'Vos essais de ce quiz sont effacés.')).toBeVisible();
    await expect(page.getByText('Vos essais', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('radio', { checked: true })).toHaveCount(0);
    expect((await (await page.request.get('/mon-espace/export')).json()).academieQuiz).toEqual([]);

    // 9. Un module d'un autre parcours se lit, sans quiz, et mène au profil. Un module inconnu n'existe pas.
    await page.goto('/mon-espace/academie/seance-piste');
    await expect(page.getByText('n’est pas proposé pour votre discipline')).toBeVisible();
    await expect(page.getByRole('radio')).toHaveCount(0);
    await verifierAccessibilite(page);
    expect((await page.goto('/mon-espace/academie/absent'))?.status()).toBe(404);
  } finally {
    await a.contexte.close();
    await b.contexte.close();
  }
});

test('le parcours débutant s’ouvre, le parcours intermédiaire reste fermé au forfait free', async ({
  browser,
}, testInfo) => {
  const membre = await ouvrirMembre(browser, testInfo, 'acad-debut');
  try {
    await membre.page.goto('/mon-espace/onboarding');
    await membre.page.locator('[name="niveau"]').selectOption('confirme');
    await membre.page.locator('[name="objectif"]').fill('Préparer une saison fictive');
    await membre.page.locator('[name="volumeHebdoMin"]').fill('150');
    await membre.page.getByRole('button', { name: 'Enregistrer le profil' }).click();
    await expect(membre.page.getByText('Profil de coureur enregistré.')).toBeVisible();
    await membre.page.goto('/mon-espace/academie');
    await expect(membre.page.getByRole('heading', { name: 'Parcours débutant', level: 2 })).toBeVisible();
    await expect(membre.page.getByRole('heading', { name: 'Observer sa foulée sans se forcer' })).toBeVisible();
    await expect(membre.page.getByText('Relecture professionnelle requise.').first()).toBeVisible();
    await expect(membre.page.getByText('Parcours intermédiaire')).toBeVisible();
    await expect(membre.page.getByText('Ce parcours demande le forfait PLUS.')).toBeVisible();
    await membre.page.goto('/mon-espace/academie/nutrition-autour-effort');
    await expect(membre.page.getByText('Ce module demande un forfait plus élevé.')).toBeVisible();
    await expect(membre.page.getByRole('radio')).toHaveCount(0);
    await verifierAccessibilite(membre.page);
  } finally {
    await membre.contexte.close();
  }
});

test('la présentation publique dit ce que l’Académie contient et ce qui n’existe pas, dans les deux langues', async ({
  page,
}) => {
  await page.goto('/espaces/academy');
  await refuserTemoins(page);
  await expect(page.getByRole('heading', { name: 'Cinq parcours, un quiz par module' })).toBeVisible();
  await expect(page.getByText('Relecture professionnelle requise.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Production humaine encore requise' })).toBeVisible();
  await expect(page.getByText('Aucune vidéo : elles ne sont pas tournées.')).toBeVisible();
  await expect(page.getByText('Aucun certificat et aucune formation reconnue.')).toBeVisible();
  await verifierAccessibilite(page);
  await page.goto(QUIZ);
  await expect(page).toHaveURL(/\/compte\/connexion\?suite=/);

  await page.goto(`${ANGLAIS}/espaces/academy`);
  await refuserTemoins(page, 'Reject all');
  await expect(page.getByText('No video: they have not been filmed.')).toBeVisible();
  await verifierAccessibilite(page);
});

test('en anglais, un quiz se corrige et s’explique', async ({ browser }, testInfo) => {
  const contexte = await browser.newContext({
    ...testInfo.project.use,
    extraHTTPHeaders: { 'x-forwarded-for': `203.0.113.${10 + (randomBytes(1).readUInt8(0) % 200)}` },
  });
  const page = await contexte.newPage();
  try {
    const pseudo = pseudoDeTest('quiz-en');
    await page.goto(`${ANGLAIS}/compte/inscription`);
    await refuserTemoins(page, 'Reject all');
    await page.getByLabel('Public username').fill(pseudo);
    await page.getByLabel('Email').fill(`${pseudo}@example.test`);
    await page.getByLabel('Password').fill(randomBytes(12).toString('base64url'));
    await page.getByLabel('Country or region of residence').selectOption('CA-QC');
    await page.getByLabel('Date of birth').fill('1990-05-20');
    await page.getByLabel(/I have read the privacy policy/).check();
    await page.getByRole('button', { name: 'Create my account' }).click();
    await expect(page).toHaveURL(/\/en\/mon-espace$/);

    await page.goto(`${ANGLAIS}/mon-espace/academie`);
    await verifierAccessibilite(page);
    await page.getByRole('link', { name: 'Take the quiz (Reading perceived effort)' }).click();
    await page.getByRole('radiogroup', { name: /^1\./ }).getByRole('radio', { name: '200' }).check();
    await page.getByRole('radiogroup', { name: /^2\./ }).getByRole('radio', { name: 'From 1 to 4' }).check();
    await page.getByRole('button', { name: 'See the correction' }).click();
    await expect(page.getByText('1 answer is missing.')).toBeVisible();
    await expect(page.getByRole('radiogroup', { name: /^3\./ })).toHaveAccessibleDescription('Choose an answer.');
    await verifierAccessibilite(page);
    await page.getByRole('radiogroup', { name: /^3\./ }).getByRole('radio').first().check();
    await page.getByRole('button', { name: 'See the correction' }).click();
    await expect(statut(page, /[23] right answers out of 3\./)).toBeVisible();
    await expect(page.getByRole('heading', { name: /^Correction of attempt 1: [23] of 3$/ })).toBeVisible();
    await verifierAccessibilite(page);
  } finally {
    await contexte.close();
  }
});
