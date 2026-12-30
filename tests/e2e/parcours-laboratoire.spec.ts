/**
 * Le laboratoire d'un bout à l'autre, à deux : un test relu par le coach, une allure de référence demandée puis acceptée une
 * fois les alertes examinées, un écart d'allure accepté puis annulé au chiffre près, deux périodes comparées par chacun, un rapport montré, une course
 * préparée, répétée, courue et comparée à son plan. L'export dit tout ; le suivi fini, le coach ne lit plus rien. Un serveur à
 * part, sur un compte fictif.
 */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { intervals } from '../../lib/domain/entrainement-fusion';
import { formaterKm } from '../../lib/domain/formats';
import { lundiDe } from '../../lib/domain/performance';
import { ajouterJoursIso, dateDuJour, formaterDateLongue } from '../../lib/domain/validation';
import { adresseStrategie } from '../../lib/performance-lab/strategie';
import type { SortieStockee } from '../../lib/serveur/modele';
import { NOM_COOKIE } from '../../lib/serveur/sessions';
import { jeuHttp } from '../partages/sec-p0a-lecteurs';
import { sujetsDesRetraits } from '../partages/sec-p0a-retraits';
import { refuserTemoins } from './controles';
import { controlerEcran } from './ecrans';
import { noterSortie, viserUneCourse } from './gestes-athlete';
import { basePourHttp, demarrer } from './sec-p0a-serveur';

test('le laboratoire d’un bout à l’autre : l’athlète note, son coach relit, rien ne change sans accord', async ({
  browser,
}, info) => {
  info.setTimeout(240_000);
  const maintenant = new Date();
  const aujourdhui = dateDuJour(maintenant);
  const lundi = lundiDe(aujourdhui)!;
  const { donnees, lecteurs } = jeuHttp(maintenant);
  const { athlete, coach, suivi } = sujetsDesRetraits(donnees);

  // L'athlète repart d'un laboratoire vide, d'un plan à une séance de 5 fois 1 km à 5:00, et de trois courses notées.
  const [premiere, seconde] = [ajouterJoursIso(lundi, -14), ajouterJoursIso(lundi, -7)];
  for (const nom of ['labTests', 'labCourses', 'referencesAllure', 'ajustementsAllure'] as const) {
    const lignes = donnees[nom] as { usagerId: string }[];
    lignes.splice(0, lignes.length, ...lignes.filter(({ usagerId }) => usagerId !== athlete.id));
  }
  const siens = donnees.plans!.filter(({ usagerId }) => usagerId === athlete.id);
  for (const { plan } of siens) Object.assign(plan, { version: 1, seancesStructurees: [], proposition: undefined });
  const [plan] = siens;
  plan!.titre = 'Plan du laboratoire';
  const blocks = intervals({ count: 5, metres: 1000, recoverySeconds: 90, targetSecKm: 300 });
  plan!.plan.seancesStructurees = [{ status: 'planned', localDay: ajouterJoursIso(aujourdhui, 5), blocks }];
  const modele = donnees.sorties.find((s) => s.auteurId === athlete.id && s.origine === 'saisie')!;
  const courses = [
    {
      id: 'lab-longue',
      titre: 'Sortie longue',
      date: ajouterJoursIso(premiere, 2),
      distanceM: 12_000,
      dureeS: 4320,
      rpe: 4,
    },
    { id: 'lab-repere', titre: 'Repère', date: ajouterJoursIso(premiere, 4), distanceM: 5000, dureeS: 1560, rpe: 8 },
    {
      id: 'lab-chrono',
      titre: 'Contre la montre',
      date: ajouterJoursIso(seconde, 2),
      distanceM: 5000,
      dureeS: 1500,
      rpe: 9,
    },
  ];
  for (const course of courses) {
    donnees.sorties.push({
      ...modele,
      ...{ type: 'course', sport: 'course', terrain: 'route', deniveleM: 10, partage: 'prive', partageLe: null },
      ...{ debutLe: null, bravos: [], commentaires: [] },
      ...course,
    } as SortieStockee);
  }

  // Une seconde personne suivie, qui n'a rien noté : la vue d'ensemble du coach commence à deux.
  const autre = lecteurs.find(({ role }) => role === 'membre sans lien')!;
  donnees.affectations!.push({ ...suivi, id: 'suivi-du-laboratoire', athleteId: autre.id });

  const dossier = await mkdtemp(join(tmpdir(), 'runax-labo-'));
  const base = await basePourHttp(dossier, donnees);
  const serveur = await demarrer(dossier, base.env);
  try {
    const ouvrir = async (usagerId: string): Promise<Page> => {
      const contexte = await browser.newContext({ ...info.project.use, baseURL: serveur.baseURL });
      const value = lecteurs.find(({ id }) => id === usagerId)!.jeton!;
      contexte.setDefaultTimeout(20_000);
      await contexte.addCookies([{ name: NOM_COOKIE, value, url: serveur.baseURL }]);
      return contexte.newPage();
    };
    const [page, chezLeCoach] = [await ouvrir(athlete.id), await ouvrir(coach.id)];
    const duSuivi = `/mon-espace/coach/athletes/${suivi.id}`;
    const region = (ou: Page, name: string) => ou.getByRole('region', { name, exact: true });
    const cliquer = (ou: Page, name: string) => ou.getByRole('button', { name, exact: true }).click();

    // 1. Un test noté n'entre dans aucune lecture avant que le coach l'ait relu.
    await page.goto('/mon-espace/performance');
    await refuserTemoins(page);
    const essai = region(page, 'Résultat de test');
    await essai.getByLabel('Distance du test (km)').fill('10');
    await essai.getByLabel('Durée du test').fill('52:00');
    await essai.getByRole('button', { name: 'Enregistrer le test' }).click();
    await expect(essai).toContainText('En attente de validation humaine');
    await chezLeCoach.goto(duSuivi);
    await refuserTemoins(chezLeCoach);
    const aRelire = region(chezLeCoach, 'Tests saisis par l’athlète');
    await expect(aRelire).toContainText('52:00');
    await aRelire.getByRole('button', { name: 'Valider ce test' }).click();
    await expect(aRelire.getByRole('listitem').filter({ hasText: '52:00' })).toContainText('Validé');
    await page.reload();
    await expect(essai).toContainText('52:00');
    await expect(essai).not.toContainText('En attente de validation humaine');

    // 2. La première référence est un choix de l'athlète ; une plus rapide attend l'accord du coach.
    const adressePlan = `/mon-espace/plans/${plan!.id}`;
    await page.goto(adressePlan);
    const choix = page.getByLabel('Performance de référence');
    const adopter = async (titre: string) => {
      const option = choix.getByRole('option', { name: new RegExp(` · ${titre} · `) });
      await choix.selectOption({ label: await option.innerText() });
      await cliquer(page, 'Adopter cette référence');
    };
    await expect(page.getByText('Aucune référence choisie : aucune allure n’est calculée.')).toBeVisible();
    await adopter('Repère');
    await expect(page.getByText('Référence en vigueur : 5 km en 26:00')).toBeVisible();
    await adopter('Contre la montre');
    await expect(page.getByText(/^Demandée à votre coach le .*\s:\s5\skm en 25:00/)).toBeVisible();
    await expect(page.getByText('Référence en vigueur : 5 km en 26:00')).toBeVisible();
    await chezLeCoach.goto(duSuivi);
    await expect(region(chezLeCoach, 'Allure de référence demandée')).toContainText(
      'L’athlète demande une référence plus rapide : 5 km en 25:00',
    );
    // Une alerte de suivi attend encore : une allure plus rapide attend aussi, et la page dit pourquoi.
    await cliquer(chezLeCoach, 'Accepter cette référence');
    await expect(chezLeCoach.getByText(/^Une alerte de suivi attend votre décision\./)).toBeVisible();
    const alertes = chezLeCoach.getByRole('button', { name: 'Valider', exact: true });
    for (let reste = await alertes.count(); reste > 0; reste -= 1) {
      await alertes.first().click();
      await expect(alertes).toHaveCount(reste - 1);
    }
    await cliquer(chezLeCoach, 'Accepter cette référence');
    await expect(chezLeCoach.getByText(/^Référence acceptée\./)).toBeVisible();
    await expect(chezLeCoach.getByRole('button', { name: 'Accepter cette référence' })).toHaveCount(0);
    await page.goto(adressePlan);
    await expect(page.getByText('Référence en vigueur : 5 km en 25:00')).toBeVisible();
    await expect(page.getByText(/^Demandée à votre coach/)).toHaveCount(0);

    // 3. L'écart proposé dit sa raison et les deux allures. Accepté, il change la séance ; annulé, il la rend telle quelle.
    const proposition = region(chezLeCoach, 'Proposer un écart d’allure');
    await proposition.getByLabel('Plan').selectOption({ label: 'Plan du laboratoire' });
    await proposition.getByLabel('Écart, en secondes par kilomètre').fill('10');
    await proposition.getByLabel('Raison de l’écart').fill('Chaleur annoncée cette semaine.');
    await cliquer(chezLeCoach, 'Proposer l’écart');
    await expect(proposition).toContainText('en attente de réponse');
    const seances = region(page, 'Séances à répétitions');
    const visee = (allure: string) => seances.getByText(`5 répétitions de 1000 m · allure visée ${allure}`);
    await page.goto(adressePlan);
    await expect(seances).toContainText('Votre coach propose de ralentir de 10 s par kilomètre');
    await expect(seances).toContainText('Chaleur annoncée cette semaine.');
    await expect(seances).toContainText('de 5:00 /km à 5:10 /km');
    await expect(visee('5:00')).toBeVisible();
    await cliquer(page, 'Accepter l’écart');
    await expect(visee('5:10')).toBeVisible();
    await expect(seances).toContainText('Version du plan : 2.');
    await page.getByText('Revenir aux allures d’avant', { exact: true }).click();
    await cliquer(page, 'Remettre les allures d’avant');
    await expect(visee('5:00')).toBeVisible();
    await expect(seances).toContainText('Version du plan : 3.');
    await page.getByText('Historique des allures', { exact: true }).click();
    await expect(seances).toContainText(/Retour aux allures d’avant le .*\s:\splan en version 3\./);
    await chezLeCoach.reload();
    await expect(proposition).toContainText(/Accepté le .*Retour aux allures d’avant le /s);

    // 4. Deux semaines comparées par l'athlète, puis par son coach : les mêmes chiffres, sans qu'il ait à demander un rapport.
    const comparer = async (ou: Page, adresse: string) => {
      await ou.goto(adresse);
      await ou.getByLabel('Début de la première période').fill(premiere);
      await ou.getByLabel('Début de la seconde période').fill(seconde);
      await ou.getByLabel('Durée').selectOption('1');
      await cliquer(ou, 'Comparer');
      const tableau = ou.getByRole('table');
      await expect(tableau.getByRole('row').filter({ hasText: 'Distance courue' })).toHaveText(/17\skm\s*5\skm/);
      return tableau.innerText();
    };
    const chezLAthlete = await comparer(page, '/mon-espace/performance/comparer?quoi=periodes');
    await chezLeCoach.getByRole('link', { name: 'Comparer deux périodes' }).click();
    await expect(chezLeCoach).toHaveURL(new RegExp(`${duSuivi}/periodes$`));
    expect(await comparer(chezLeCoach, `${duSuivi}/periodes`)).toBe(chezLAthlete);
    for (const { titre } of courses) await expect(chezLeCoach.getByRole('main')).not.toContainText(titre);
    if (info.project.name === 'mobile') {
      await chezLeCoach.goto(chezLeCoach.url().replace(serveur.baseURL, `${serveur.baseURL}/en`));
      await expect(chezLeCoach.getByRole('heading', { level: 1 })).toHaveText('Compare two periods');
    }
    await controlerEcran(chezLeCoach, 'periodes-du-coach');

    // 5. L'athlète garde la seconde semaine dans un rapport et le montre ; le coach en lit les mêmes nombres.
    await page.getByRole('link', { name: 'Garder la seconde période dans un rapport' }).click();
    await page.getByLabel('Titre (facultatif)').fill('Bloc du laboratoire');
    await cliquer(page, 'Créer le rapport');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bloc du laboratoire');
    await cliquer(page, 'Partager ce rapport');
    await expect(page.getByRole('button', { name: 'Reprendre ce rapport' })).toBeVisible();
    await chezLeCoach.goto(duSuivi);
    await chezLeCoach.getByRole('link', { name: 'Bloc du laboratoire' }).click();
    await expect(chezLeCoach.getByRole('heading', { level: 1 })).toHaveText('Bloc du laboratoire');
    const rapportMontre = new URL(chezLeCoach.url()).pathname;
    expect(await chezLeCoach.getByRole('table').first().innerText()).toBe(
      await page.getByRole('table').first().innerText(),
    );

    // 6. La course du jour : une stratégie gardée, une répétition notée, puis le résultat à côté du temps prévu.
    const course = await viserUneCourse(page, {
      ...{
        titre: 'Course du laboratoire',
        distance: '10 km',
        date: aujourdhui,
        temps: '50:00',
        priorite: 'A' as const,
      },
    });
    const parcours = { distance: '10', temps: '50:00', terrain: 'route', fin1: '5', montee1: '40', monteeArrivee: '0' };
    await page.goto(adresseStrategie(parcours));
    await page.getByLabel('Nom du scénario').fill('Départ prudent');
    await cliquer(page, 'Garder cette stratégie');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Départ prudent');
    const strategie = new URL(page.url()).pathname;
    await page.goto(course);
    const repetitions = region(page, 'Répétitions');
    await repetitions.getByText('Noter une répétition').click();
    const sortie = repetitions.getByLabel('Sortie du journal');
    await sortie.selectOption({ label: await sortie.getByRole('option', { name: /Sortie longue/ }).innerText() });
    await repetitions.getByLabel('Matériel').check();
    await cliquer(page, 'Enregistrer la répétition');
    await expect(repetitions.getByRole('listitem').filter({ hasText: '12 km en 1:12:00' })).toBeVisible();
    await noterSortie(page, { titre: 'Course courue', date: aujourdhui, km: '10', duree: '49:30', effort: '9' });
    await cliquer(page, 'Oui, relier cette sortie');
    await expect(page.getByText('Cette sortie est le résultat de l’objectif Course du laboratoire.')).toBeVisible();
    await page.goto(strategie);
    await expect(region(page, 'Prévu et réalisé').getByRole('row').filter({ hasText: 'arrivée' })).toHaveText(
      /50:00\s*49:30/,
    );

    // 7. La vue d'ensemble du coach suit : la course du jour, dans les totaux des sept derniers jours.
    const recentes = [...courses, { date: aujourdhui, distanceM: 10_000 }].filter(
      ({ date }) => date > ajouterJoursIso(aujourdhui, -7),
    );
    const km = formaterKm(
      recentes.reduce((somme, { distanceM }) => somme + distanceM, 0),
      'fr',
    );
    await chezLeCoach.goto('/mon-espace/coach');
    const ligne = region(chezLeCoach, 'Vue d’ensemble')
      .getByRole('row')
      .filter({ has: chezLeCoach.getByRole('link', { name: athlete.pseudo, exact: true }) });
    await expect(ligne).toContainText(new RegExp(`${km}\\skm`));
    await expect(ligne).toContainText(formaterDateLongue(aujourdhui, 'fr'));

    // 8. L'export de l'athlète dit la même chose que les écrans.
    const exporte = await (await page.request.get('/mon-espace/export')).json();
    const dans = (champ: string) => exporte[champ] as Record<string, unknown>[];
    expect(exporte.performanceLab.tests).toMatchObject([{ distanceM: 10_000, dureeS: 3120, valideHumain: true }]);
    expect(exporte.performanceLab.partagesRapports).toContainEqual(
      expect.objectContaining({ affectationId: suivi.id }),
    );
    expect(JSON.stringify(exporte.performanceLab.rapports)).toContain('Bloc du laboratoire');
    expect(dans('referencesAllure').map(({ version, dureeS, statut }) => [version, dureeS, statut])).toEqual(
      expect.arrayContaining([
        [1, 1560, 'remplacee'],
        [2, 1500, 'en-vigueur'],
      ]),
    );
    const { ecartsAllure } = dans('plansEnregistres').find(({ titre }) => titre === 'Plan du laboratoire')!;
    expect(ecartsAllure).toMatchObject([
      { deltaSecKm: 10, statut: 'acceptee', versionApres: 2, versionRetour: 3, annuleeLe: expect.any(String) },
    ]);
    expect(dans('strategiesCourse')).toMatchObject([{ nom: 'Départ prudent', tempsS: 3000 }]);
    expect(dans('repetitionsCourse')).toMatchObject([{ sortieId: 'lab-longue', essais: ['materiel'] }]);
    expect(dans('objectifs')).toContainEqual(
      expect.objectContaining({ titre: 'Course du laboratoire', etat: 'couru', sortieId: expect.any(String) }),
    );

    // 9. Le suivi fini, le coach ne lit plus rien : ni la personne, ni ses périodes, ni le rapport montré.
    await page.goto('/mon-espace/coaching');
    await cliquer(page, 'Mettre fin au suivi');
    await expect(page.getByRole('status').first()).toBeVisible();
    for (const adresse of [duSuivi, `${duSuivi}/periodes`, rapportMontre]) {
      expect((await chezLeCoach.goto(adresse))?.status(), adresse).toBe(404);
    }
  } finally {
    await serveur.fermer();
    await base.fermer();
    await rm(dossier, { recursive: true, force: true });
  }
});
