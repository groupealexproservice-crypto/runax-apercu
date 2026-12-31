/** Gestes d'un athlète que plusieurs parcours refont : noter une sortie, viser une course, garder un plan d'exemple. */
import { expect, type Page } from '@playwright/test';
import { NOMS_JOURS } from '../../lib/domain/plan';

/** Note une sortie au journal, à la main ; renvoie son adresse. */
export async function noterSortie(
  page: Page,
  sortie: { titre: string; date: string; km: string; duree: string; effort?: string },
): Promise<string> {
  await page.goto('/mon-espace/sorties/nouvelle');
  await page.getByLabel('Date').fill(sortie.date);
  await page.getByLabel('Titre').fill(sortie.titre);
  await page.getByLabel('Distance (km)').fill(sortie.km);
  await page.getByLabel('Durée', { exact: true }).fill(sortie.duree);
  if (sortie.effort) await page.getByLabel('Effort ressenti, de 1 à 10 (facultatif)').fill(sortie.effort);
  await page.getByRole('button', { name: 'Enregistrer la sortie' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(sortie.titre);
  return new URL(page.url()).pathname;
}

/** Ajoute une course à ses objectifs ; renvoie l'adresse de sa fiche. */
export async function viserUneCourse(
  page: Page,
  course: { titre: string; distance: string; date: string; temps?: string; priorite?: 'A' | 'B' | 'C' },
): Promise<string> {
  await page.goto('/mon-espace/objectifs/nouveau');
  await page.getByLabel('Distance', { exact: true }).selectOption({ label: course.distance });
  await page.getByLabel('Nom').fill(course.titre);
  await page.getByLabel('Date').fill(course.date);
  // Les dates de ces fixtures sont celles du site, à Montréal, pas celles de l’appareil de CI.
  await page.getByLabel('Fuseau horaire du lieu').selectOption('America/Montreal');
  if (course.temps) await page.getByLabel('Temps visé').fill(course.temps);
  if (course.priorite) await page.getByLabel('Priorité').selectOption(course.priorite);
  await page.getByRole('button', { name: 'Ajouter l’objectif' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(course.titre);
  return new URL(page.url()).pathname;
}

/** Génère un plan d'exemple, le garde dans Mon espace et l'ouvre ; renvoie son adresse. */
export async function garderUnPlan(page: Page, jours?: readonly number[]): Promise<string> {
  await page.goto('/mon-espace/plans');
  await page.getByRole('link', { name: 'Créer un plan d’exemple' }).click();
  await page.getByRole('button', { name: 'Continuer', exact: true }).click();
  // D'abord cocher, puis décocher : le générateur demande toujours au moins deux jours.
  for (const coche of jours ? [true, false] : []) {
    for (const [index, nom] of NOMS_JOURS.entries()) {
      if (jours?.includes(index) !== coche) continue;
      await page.getByRole('checkbox', { name: nom, exact: true }).setChecked(coche);
    }
  }
  await page.getByRole('button', { name: "Générer le plan d'exemple", exact: true }).click();
  await page.getByRole('button', { name: 'Enregistrer dans Mon espace', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Plan enregistré dans Mon espace.' })).toBeVisible();
  await page.goto('/mon-espace/plans');
  await page.getByRole('main').getByRole('article').getByRole('link').first().click();
  await expect(page.getByRole('heading', { name: 'Séances à répétitions' })).toBeVisible();
  return new URL(page.url()).pathname;
}
