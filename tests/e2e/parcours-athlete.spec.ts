import { expect, test, type Page } from '@playwright/test';
import { lundiDe } from '../../lib/domain/performance';
import { ajouterJoursIso, dateDuJour, formaterDateLongue } from '../../lib/domain/validation';
import { controlerEcran } from './ecrans';
import { confirmerAdresseMembre, ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

/**
 * De l'inscription au coach, par les vrais écrans : objectif, plan, séance, sortie notée puis importée, analyse,
 * adaptation acceptée par la personne, et ce que son coach lit avant, pendant et après un partage. Comptes et sorties
 * fictifs. Le premier serveur seul envoie les courriels sur les deux stockages ; l'anglais se lit sur le second.
 */
const APPAREIL = { timezoneId: 'America/Montreal' };

/** Fichier de montre fictif : 5 km en 30 minutes, sans effort ressenti, un point par minute. */
function gpxDe(depart: Date): Buffer {
  const points = Array.from({ length: 31 }, (_, i) => {
    const heure = new Date(depart.getTime() + i * 60_000).toISOString().replace(/\.\d+Z$/, 'Z');
    return `<trkpt lat="${(45.5 + i * 0.0014989).toFixed(7)}" lon="-73.6000"><ele>30</ele><time>${heure}</time></trkpt>`;
  });
  return Buffer.from(
    `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="RUNAX essai" xmlns="http://www.topografix.com/GPX/1/1">
  <trk><name>Montre fictive</name><type>running</type><trkseg>${points.join('')}</trkseg></trk>
</gpx>`,
    'utf8',
  );
}

async function noterSortie(
  page: Page,
  sortie: { titre: string; date: string; km: string; duree: string; effort: string },
): Promise<string> {
  await page.goto('/mon-espace/sorties/nouvelle');
  await page.getByLabel('Date').fill(sortie.date);
  await page.getByLabel('Titre').fill(sortie.titre);
  await page.getByLabel('Distance (km)').fill(sortie.km);
  await page.getByLabel('Durée', { exact: true }).fill(sortie.duree);
  await page.getByLabel('Effort ressenti, de 1 à 10 (facultatif)').fill(sortie.effort);
  await page.getByRole('button', { name: 'Enregistrer la sortie' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(sortie.titre);
  return new URL(page.url()).pathname;
}

/** Importe la sortie de la montre, sans rien ajouter au formulaire. */
async function importerDeLaMontre(page: Page, depart: Date): Promise<string> {
  await page.goto('/outils/import');
  await page.getByLabel('Utiliser les positions, dans ce navigateur seulement', { exact: true }).check();
  await page
    .getByLabel('Choisir un fichier GPX, TCX ou FIT')
    .setInputFiles({ name: 'montre-fictive.gpx', mimeType: 'application/gpx+xml', buffer: gpxDe(depart) });
  await expect(page.getByLabel('Date de la sortie')).toHaveValue(dateDuJour(depart));
  await page.getByRole('button', { name: 'Enregistrer dans mon journal' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('montre-fictive');
  return new URL(page.url()).pathname;
}

async function viserUneCourse(
  page: Page,
  course: { titre: string; distance: string; date: string; temps: string },
): Promise<string> {
  await page.goto('/mon-espace/objectifs/nouveau');
  await page.getByLabel('Distance', { exact: true }).selectOption({ label: course.distance });
  await page.getByLabel('Nom').fill(course.titre);
  await page.getByLabel('Date').fill(course.date);
  await page.getByLabel('Temps visé').fill(course.temps);
  await page.getByRole('button', { name: 'Ajouter l’objectif' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(course.titre);
  return new URL(page.url()).pathname;
}

test('de l’inscription au coach : ce que la personne note compte partout, et son coach ne lit que ce qu’elle montre', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(300_000);
  // La sortie du jour a commencé il y a trois quarts d'heure : son jour est celui de Montréal, même près de minuit.
  const depart = new Date(Date.now() - 45 * 60_000);
  const jour = dateDuJour(depart);
  const demain = ajouterJoursIso(dateDuJour(new Date()), 1);
  const { contexte, page, pseudo } = await ouvrirMembre(browser, testInfo, 'parcours', APPAREIL);
  const coach = await ouvrirMembre(browser, testInfo, 'coach', APPAREIL);
  const equipe = `admin-athlete-${testInfo.project.name}-r${testInfo.retry}@example.test`;
  const admin = await ouvrirMembre(browser, testInfo, 'equipe', APPAREIL, equipe);

  /** La charge des sept derniers jours, sur chaque écran de la personne : la même partout, et complète. */
  const verifierSaCharge = async (points: number, efforts: number) => {
    await page.goto('/mon-espace/intelligence');
    await expect(page.getByTestId('charge-etat')).toContainText(`Charge enregistrée : ${points}.`);
    await expect(page.getByTestId('charge-etat')).toHaveAttribute('data-etat', 'complete');
    await page.goto('/mon-espace/pilotage');
    await expect(
      page.getByText(`${efforts} séances avec un effort ressenti. Charge : ${points} points.`),
    ).toBeVisible();
    // Ce résumé suit la semaine civile : les sorties d'hier soir n'y sont plus le lundi après minuit.
    await page.goto('/espaces/performance');
    const dansLaSemaine = lundiDe(jour) === lundiDe(dateDuJour(new Date()));
    const semaine = dansLaSemaine ? String(points) : 'aucune activité admissible au calcul';
    await expect(page.getByText(`Charge RPE estimée (points) : ${semaine}.`, { exact: true })).toBeVisible();
  };
  /** Le résumé de cette personne chez son coach. */
  const verifierLectureDuCoach = async (charge: string, km: string, sorties: number) => {
    await coach.page.goto('/mon-espace/coach');
    const cases = coach.page.getByRole('region', { name: pseudo }).getByRole('listitem');
    await expect(cases.filter({ hasText: 'Charge des 7 derniers jours' }).locator('strong')).toHaveText(charge);
    await expect(cases.filter({ hasText: 'Volume des 7 derniers jours' }).locator('strong')).toHaveText(`${km} km`);
    await expect(cases.filter({ hasText: 'Sorties au journal' }).locator('strong')).toHaveText(String(sorties));
  };
  /** Coche ou décoche ce que le coach voit d'avant le suivi, puis attend la réponse du serveur. */
  const choisirPartages = async (choix: Readonly<Record<string, boolean>>) => {
    await page.goto('/mon-espace/coaching');
    const groupe = page.getByRole('group', { name: 'Ce que mon coach voit d’avant ce suivi' });
    for (const [nom, coche] of Object.entries(choix)) {
      await groupe.getByRole('checkbox', { name: new RegExp(`^${nom}`) }).setChecked(coche);
    }
    await page.getByRole('button', { name: 'Enregistrer mes choix' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Vos choix sont enregistrés' })).toBeVisible();
  };
  /** Pour ce coach, ces pages n'existent pas : ni titre, ni indice. */
  const refuseAuCoach = async (...chemins: string[]) => {
    for (const chemin of chemins) expect((await coach.page.goto(chemin))?.status(), chemin).toBe(404);
  };

  try {
    // 1. Objectif : une course de 10 km, dans 30 jours.
    const objectif = await viserUneCourse(page, {
      ...{ titre: 'Course fictive du parcours', distance: '10 km', temps: '55:00' },
      date: ajouterJoursIso(dateDuJour(new Date()), 30),
    });
    await page.goto('/mon-espace/calendrier');
    await expect(page.getByText('Course visée · 10 km · objectif 55:00')).toHaveCount(1);

    // 2. Plan : un exemple enregistré, puis deux séances datées, aujourd'hui et demain.
    await page.goto('/mon-espace/plans');
    await page.getByRole('link', { name: 'Créer un plan d’exemple' }).click();
    await page.getByRole('button', { name: 'Continuer', exact: true }).click();
    await page.getByRole('button', { name: "Générer le plan d'exemple", exact: true }).click();
    await page.getByRole('button', { name: 'Enregistrer dans Mon espace', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Plan enregistré dans Mon espace.' })).toBeVisible();
    await page.goto('/mon-espace/plans');
    await page.getByRole('main').getByRole('article').getByRole('link').first().click();
    await expect(page.getByRole('heading', { name: 'Séances à répétitions' })).toBeVisible();
    const plan = new URL(page.url()).pathname;
    const seance = (date: string) =>
      page.getByRole('listitem').filter({ hasText: `${formaterDateLongue(date)} · Prévue` });
    for (const date of [dateDuJour(new Date()), demain]) {
      await page.goto(plan);
      await page.getByLabel('Date de la séance').fill(date);
      await page.getByLabel('Nombre de répétitions').fill('4');
      await page.getByRole('button', { name: 'Ajouter la séance' }).click();
      await expect(seance(date)).toContainText('4 répétitions de 1000 m · allure visée 5:00');
    }

    // 3. Entraînement du jour : l'accueil l'annonce et mène au plan.
    await page.goto('/mon-espace');
    await expect(page.getByText(/^Séance à répétitions prévue aujourd’hui dans le plan/)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Course fictive du parcours' })).toBeVisible();

    // 4. Activité : notée à la main avec son effort, puis importée de la montre. Une autre sortie le même jour.
    const saisie = await noterSortie(page, {
      ...{ titre: 'Sortie du parcours', date: jour, km: '5', duree: '30:00', effort: '7' },
    });
    const longue = await noterSortie(page, {
      ...{ titre: 'Seconde sortie du parcours', date: jour, km: '8', duree: '48:00', effort: '5' },
    });
    const importee = await importerDeLaMontre(page, depart);
    const effort = page.getByRole('listitem').filter({ hasText: 'Effort ressenti' });
    await expect(effort).toContainText('7/10');
    await expect(page.getByText(/^Effort ressenti\s: noté sur l’autre enregistrement de cette sortie\./)).toBeVisible();
    await controlerEcran(page, 'sortie-importee');

    // 5. Analyse : 7 × 30 + 5 × 48 points, chaque sortie une fois. L'adaptation reste une proposition.
    await verifierSaCharge(450, 2);
    await page.goto('/mon-espace/intelligence');
    await expect(page.getByRole('heading', { name: 'Adaptation proposée' })).toBeVisible();
    await expect(page.getByText('Aucun de ces moteurs n’est terminé.')).toBeVisible();

    // La même sortie devient le résultat d'une course du jour : sa charge ne compte toujours qu'une fois.
    const duJour = await viserUneCourse(page, {
      ...{ titre: 'Course fictive du jour', distance: '5 km', date: jour, temps: '31:00' },
    });
    await page.goto(importee);
    await page.getByRole('button', { name: 'Oui, relier cette sortie' }).click();
    // La question nomme déjà la course : seule cette phrase dit que le lien est écrit.
    await expect(page.getByText('Cette sortie est le résultat de l’objectif Course fictive du jour.')).toBeVisible();
    await page.goto(duJour);
    await expect(page.getByRole('link', { name: 'montre-fictive' })).toBeVisible();
    await verifierSaCharge(450, 2);

    // 6. Coach : sans accord, rien n'existe pour lui. L'équipe propose, la personne accepte.
    await refuseAuCoach('/mon-espace/coach', saisie, importee, plan, objectif, duJour);
    await confirmerAdresseMembre(admin.page, admin.pseudo, equipe);
    await admin.page.goto('/administration/coachs');
    await admin.page.getByLabel('Pseudo du compte').fill(coach.pseudo);
    await admin.page.getByRole('button', { name: 'Accorder le rôle coach' }).click();
    await expect(admin.page.getByRole('status').filter({ hasText: 'Rôle coach accordé' })).toBeVisible();
    await admin.page.getByLabel('Pseudo du coach').fill(coach.pseudo);
    await admin.page.getByLabel('Pseudo de l’athlète').fill(pseudo);
    await admin.page.getByRole('button', { name: 'Proposer l’affectation' }).click();
    await expect(admin.page.getByRole('status').filter({ hasText: 'Proposition envoyée' })).toBeVisible();
    await refuseAuCoach(saisie, importee, plan, objectif, duJour);
    await page.goto('/mon-espace/coaching');
    await page.getByLabel('J’ai lu cet avertissement et je l’accepte.').check();
    await page.getByRole('button', { name: 'Accepter' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Coaching accepté' })).toBeVisible();

    // Accepter ne montre rien d'avant : ni charge, ni sortie, ni plan, ni course visée.
    await verifierLectureDuCoach('aucune séance enregistrée', '0', 0);
    await refuseAuCoach(saisie, importee, longue, plan, objectif, duJour);
    await coach.page.goto('/mon-espace/coach');
    await coach.page.getByRole('link', { name: 'Ouvrir le suivi' }).click();
    await expect(coach.page.getByRole('heading', { level: 1 })).toHaveText(`Suivi de ${pseudo}`);
    const suivi = new URL(coach.page.url()).pathname;
    await expect(coach.page.getByText('Aucune course visée enregistrée.')).toBeVisible();
    await expect(coach.page.getByText('Aucune séance à répétitions dans les plans de cette personne.')).toBeVisible();

    // Une sortie notée pendant le suivi se lit, elle seule.
    const pendant = await noterSortie(page, {
      ...{ titre: 'Sortie pendant le suivi', date: jour, km: '3', duree: '20:00', effort: '4' },
    });
    await verifierSaCharge(530, 3);
    await verifierLectureDuCoach('80', '3', 1);

    // 7. Partage, puis retrait : la charge du coach suit, celle de la personne ne bouge pas.
    await choisirPartages({ 'Mes sorties plus anciennes': true });
    await verifierLectureDuCoach('530', '16', 4);
    await controlerEcran(coach.page, 'coach-resume');
    await coach.page.goto(importee);
    await expect(coach.page.getByRole('listitem').filter({ hasText: 'Effort ressenti' })).toContainText('7/10');
    await expect(coach.page.getByText(/noté sur l’autre enregistrement de cette sortie\.$/)).toBeVisible();
    await expect(coach.page.getByRole('link', { name: 'Modifier' })).toHaveCount(0);
    await choisirPartages({ 'Mes sorties plus anciennes': false });
    await verifierLectureDuCoach('80', '3', 1);
    await refuseAuCoach(saisie, importee, longue);
    await verifierSaCharge(530, 3);

    // 8. Adaptation : le plan montré, le coach propose un écart ; rien ne change sans l'accord de la personne.
    await choisirPartages({ 'Mes plans enregistrés plus anciens': true, 'Ma course visée': true });
    await coach.page.goto(suivi);
    await expect(coach.page.getByText(/· 10 km · 55:00$/)).toBeVisible();
    await expect(coach.page.getByText('Course fictive du parcours')).toHaveCount(0);
    await coach.page.getByLabel('Écart, en secondes par kilomètre').fill('10');
    await coach.page.getByRole('button', { name: 'Proposer l’écart' }).click();
    await expect(coach.page.getByRole('status').filter({ hasText: 'Proposition envoyée.' })).toBeVisible();
    await page.goto(plan);
    await expect(page.getByText(/Votre coach propose de ralentir de 10\ss par kilomètre/)).toBeVisible();
    await expect(seance(demain)).toContainText('allure visée 5:00');
    await controlerEcran(page, 'plan-proposition');
    await page.getByRole('button', { name: 'Accepter l’écart' }).click();
    await expect(page.getByText('Écart appliqué aux séances prévues après aujourd’hui.')).toBeVisible();
    await expect(seance(demain)).toContainText('allure visée 5:10');
    await expect(seance(dateDuJour(new Date()))).toContainText('allure visée 5:00');
    await choisirPartages({ 'Mes plans enregistrés plus anciens': false, 'Ma course visée': false });
    await coach.page.goto(suivi);
    await expect(coach.page.getByText('Aucune séance à répétitions dans les plans de cette personne.')).toBeVisible();
    await expect(coach.page.getByText('Aucune course visée enregistrée.')).toBeVisible();

    // 9. Fin du suivi : même la sortie notée pendant n'existe plus pour lui. La personne garde tout.
    await page.goto('/mon-espace/coaching');
    await page.getByRole('button', { name: 'Mettre fin au suivi' }).click();
    await expect(page.getByText('Aucun coach rattaché pour l’instant.')).toBeVisible();
    await refuseAuCoach(suivi, pendant, importee);
    await verifierSaCharge(530, 3);
  } finally {
    for (const session of [contexte, coach.contexte, admin.contexte]) await session.close().catch(() => undefined);
  }
});

test('en anglais : un effort noté à la main reste après l’import de la montre, et la page dit d’où il vient', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(120_000);
  const depart = new Date(Date.now() - 45 * 60_000);
  const bilingue = { ...APPAREIL, baseURL: `http://localhost:${PORT_LANGUES_E2E}` };
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'effort-en', bilingue);
  try {
    const titre = 'Parc X 5K';
    await noterSortie(page, { titre, date: dateDuJour(depart), km: '5', duree: '30:00', effort: '7' });
    const importee = await importerDeLaMontre(page, depart);
    await page.goto(`/en${importee}`);
    await expect(page.getByRole('listitem').filter({ hasText: 'Perceived effort' })).toContainText('7/10');
    await expect(page.getByRole('listitem').filter({ hasText: 'Load (effort × minutes)' })).toContainText('210');
    await expect(page.getByText(/^Perceived effort: rated on the other record of this run\./)).toBeVisible();
    await controlerEcran(page, 'sortie-importee-en');
    await page.getByRole('link', { name: 'the other record of this run' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(titre);
    await page.goto('/en/mon-espace/intelligence');
    await expect(page.getByTestId('charge-etat')).toHaveAttribute('data-etat', 'complete');
    await expect(page.getByTestId('charge-etat')).toContainText('210');
  } finally {
    await contexte.close();
  }
});
