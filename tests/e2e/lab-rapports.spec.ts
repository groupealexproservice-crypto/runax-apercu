/**
 * Laboratoire : un rapport créé, montré au coach, lu par lui puis repris ; deux sorties, deux tests et deux périodes
 * comparés, ou refusés avec la raison. Un serveur à part, sur le jeu fictif : « chromium » en français, « mobile » en anglais.
 */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { ajouterJoursIso, dateDuJour } from '../../lib/domain/validation';
import { remplir } from '../../lib/i18n/remplir';
import { textesComparer } from '../../lib/i18n/textes/lab-comparer';
import { textesRapports } from '../../lib/i18n/textes/lab-rapports';
import type { SortieStockee } from '../../lib/serveur/modele';
import { NOM_COOKIE } from '../../lib/serveur/sessions';
import { jeuHttp } from '../partages/sec-p0a-lecteurs';
import { sujetsDesRetraits } from '../partages/sec-p0a-retraits';
import { refuserTemoins } from './controles';
import { controlerEcran } from './ecrans';
import { basePourHttp, demarrer } from './sec-p0a-serveur';

const COMPARER = '/mon-espace/performance/comparer';
const [ANCIENNE, RECENTE, SENTIER] = ['lab-ancienne', 'lab-recente', 'lab-sentier'];

test('Laboratoire : un rapport se montre et se reprend, une comparaison dit quand elle ne vaut pas', async ({
  browser,
}, info) => {
  const langue = info.project.name === 'mobile' ? 'en' : 'fr';
  // Les deux écrans à formulaire se contrôlent dans les deux langues, les quatre autres dans une : le parcours reste court.
  const enFrancais = langue === 'fr';
  const [r, c] = [textesRapports[langue], textesComparer[langue]];
  const maintenant = new Date();
  const jour = (avant: number) => ajouterJoursIso(dateDuJour(maintenant), -avant);
  const { donnees, lecteurs } = jeuHttp(maintenant);
  const { athlete, coach, suivi } = sujetsDesRetraits(donnees);
  const modele = donnees.sorties.find((s) => s.auteurId === athlete.id && s.origine === 'saisie')!;
  const ajouter = (id: string, date: string, champs: Partial<SortieStockee>) =>
    donnees.sorties.push({
      ...modele,
      ...{ id, date, titre: id, type: 'facile', sport: 'course', terrain: 'route', distanceM: 10_000, dureeS: 3000 },
      ...{ deniveleM: 40, rpe: 5, partage: 'prive', partageLe: null, debutLe: null, bravos: [], commentaires: [] },
      ...champs,
    } as SortieStockee);
  ajouter(ANCIENNE, jour(40), {});
  ajouter(RECENTE, jour(33), { dureeS: 2880 });
  ajouter(SENTIER, jour(36), { terrain: 'sentier' });
  for (const [id, protocole] of [
    ['lab-test-1', '10km'],
    ['lab-test-2', 'cooper'],
  ] as const) {
    const saisi = { contexte: '', date: jour(30), distanceM: 3000, dureeS: 720, valideHumain: false };
    const deLAthlete = { usagerId: athlete.id, saisiLe: maintenant.toISOString(), affectationId: null };
    donnees.labTests!.push({ id, protocole, ...saisi, ...deLAthlete });
  }

  const dossier = await mkdtemp(join(tmpdir(), 'runax-lab-'));
  const base = await basePourHttp(dossier, donnees);
  const serveur = await demarrer(dossier, base.env);
  try {
    const ouvrir = async (usagerId: string) => {
      const contexte = await browser.newContext({ ...info.project.use, baseURL: serveur.baseURL });
      const value = lecteurs.find(({ id }) => id === usagerId)!.jeton!;
      await contexte.addCookies([{ name: NOM_COOKIE, value, url: serveur.baseURL }]);
      const page = await contexte.newPage();
      const aller = (chemin: string) => page.goto(`${langue === 'en' ? '/en' : ''}${chemin}`);
      return { page, aller };
    };
    const bouton = (nom: string) => page.getByRole('button', { name: nom, exact: true });
    const titre = (nom: string, niveau = 2) => page.getByRole('heading', { name: nom, exact: true, level: niveau });

    // L'athlète crée un rapport, puis le montre à son coach.
    const { page, aller } = await ouvrir(athlete.id);
    const chezLeCoach = await ouvrir(coach.id);
    await aller('/mon-espace/performance/rapports');
    await refuserTemoins(page, langue === 'en' ? 'Reject all' : undefined);
    await controlerEcran(page, 'rapports');
    await page.getByLabel(r.liste.champs.titre).fill('Bloc fictif');
    await page.getByLabel(r.liste.champs.note).fill('note que le coach ne lit pas');
    await bouton(r.liste.creer).click();
    await expect(titre('Bloc fictif', 1)).toBeVisible();
    const chemin = new URL(page.url()).pathname.replace(/^\/en/, '');
    const pourLeCoach = `/mon-espace/coach/rapports/${chemin.split('/').at(-1)}`;
    expect((await chezLeCoach.aller(pourLeCoach))?.status()).toBe(404);
    await bouton(r.partage.partager).click();
    await expect(bouton(r.partage.reprendre)).toBeVisible();
    if (enFrancais) await controlerEcran(page, 'rapport');
    // À l'impression, il part seul, en noir sur blanc, même quand l'écran est sombre.
    await page.emulateMedia({ media: 'print', colorScheme: 'dark' });
    await expect(page.locator('.hdr')).toBeHidden();
    await expect(bouton(r.partage.reprendre)).toBeHidden();
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    await expect(titre(r.rapport.semaines)).toHaveCSS('color', 'rgb(0, 0, 0)');
    await page.emulateMedia({ media: null, colorScheme: null });

    // Le coach l'ouvre depuis l'espace de l'athlète suivi : les chiffres, jamais la note.
    await chezLeCoach.aller(`/mon-espace/coach/athletes/${suivi.id}`);
    await refuserTemoins(chezLeCoach.page, langue === 'en' ? 'Reject all' : undefined);
    await chezLeCoach.page.getByRole('link', { name: 'Bloc fictif' }).click();
    await expect(chezLeCoach.page.getByRole('heading', { name: 'Bloc fictif', level: 1 })).toBeVisible();
    await expect(chezLeCoach.page.getByText('note que le coach ne lit pas')).toHaveCount(0);
    if (!enFrancais) await controlerEcran(chezLeCoach.page, 'rapport-du-coach');

    // Repris, il se ferme à la lecture suivante. Puis l'athlète le supprime.
    await bouton(r.partage.reprendre).click();
    await expect(bouton(r.partage.partager)).toBeVisible();
    expect((await chezLeCoach.page.reload())?.status()).toBe(404);
    await page.getByText(r.rapport.supprimer.titre, { exact: true }).click();
    await bouton(r.rapport.supprimer.bouton).click();
    await expect(page).toHaveURL(/avis=supprime/);
    await expect(page.getByRole('link', { name: 'Bloc fictif' })).toHaveCount(0);

    // Deux sorties : rien n'est conclu tant que la température et le vent manquent.
    await aller(COMPARER);
    await page.getByLabel(c.sorties.premiere).selectOption(RECENTE);
    await page.getByLabel(c.sorties.seconde).selectOption(ANCIENNE);
    await bouton(c.voir).click();
    await expect(titre(c.sorties.niveaux['a-completer'])).toBeVisible();
    for (const rang of [0, 1]) {
      await page.getByLabel(c.conditions.temperature).nth(rang).fill('10');
      await page.getByLabel(c.conditions.vent, { exact: true }).nth(rang).selectOption('nul');
      await bouton(c.conditions.enregistrer).nth(rang).click();
      await expect(page.getByRole('cell', { name: /^10\s°C$/ })).toHaveCount(rang + 1);
    }
    await expect(titre(c.sorties.niveaux.comparables)).toBeVisible();
    await expect(page.getByText(c.sorties.constats['plus-vite-meme-effort'])).toBeVisible();
    await expect(page.getByText(remplir(c.sorties.allure.moins, { secondes: 12, pct: 4 }))).toBeVisible();
    await page.getByLabel(c.garder.note).fill('à refaire au printemps');
    await bouton(c.garder.bouton).click();
    await expect(page.getByRole('listitem').filter({ hasText: 'à refaire au printemps' })).toHaveCount(1);
    await controlerEcran(page, 'comparer');

    // Non comparables : la raison est dite, aucun écart n'est donné.
    await aller(`${COMPARER}?quoi=sorties&a=${ANCIENNE}&b=${SENTIER}`);
    await expect(titre(c.sorties.niveaux['non-comparables'])).toBeVisible();
    await expect(page.getByText(c.sorties.refus.terrain)).toBeVisible();
    await expect(page.getByText(c.sorties.prudence)).toHaveCount(0);
    await aller(`${COMPARER}?quoi=tests&a=lab-test-1&b=lab-test-2`);
    await expect(titre(c.tests.nonComparables)).toBeVisible();
    await expect(page.getByText(c.tests.refus.protocole)).toBeVisible();
    if (enFrancais) await controlerEcran(page, 'comparer-tests');
    await aller(`${COMPARER}?quoi=periodes`);
    await expect(page.getByRole('link', { name: c.periodes.garder })).toBeVisible();
    if (!enFrancais) await controlerEcran(page, 'comparer-periodes');

    // Une autre personne, même son coach, ne lit pas ses sorties par cette page.
    await chezLeCoach.aller(`${COMPARER}?quoi=sorties&a=${ANCIENNE}&b=${RECENTE}`);
    await expect(chezLeCoach.page.getByText(c.sorties.introuvable)).toBeVisible();
    await expect(chezLeCoach.page.getByText(ANCIENNE)).toHaveCount(0);
  } finally {
    await serveur.fermer();
    await base.fermer();
    await rm(dossier, { recursive: true, force: true });
  }
});
