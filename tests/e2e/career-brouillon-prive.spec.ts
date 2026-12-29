import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { dateDuJour } from '../../lib/domain/validation';
import { careerText } from '../../lib/career/labels';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

const scenarios = [
  { locale: 'fr', prefix: '', baseURL: undefined },
  { locale: 'en', prefix: '/en', baseURL: `http://localhost:${PORT_LANGUES_E2E}` },
] as const;

for (const { locale, prefix, baseURL } of scenarios) {
  test(`CAREER-MVP-02 ${locale} : comptes fictifs isolés, choix et téléchargement réellement locaux`, async ({
    browser,
  }, testInfo) => {
    testInfo.setTimeout(150_000);
    const t = careerText(locale);
    const url = `${prefix}/mon-espace/carriere/brouillon`;
    const options = baseURL ? { baseURL } : {};

    const anonymousContext = await browser.newContext({ ...testInfo.project.use, ...options });
    try {
      const response = await anonymousContext.request.get(url, { maxRedirects: 0 });
      expect([302, 303, 307, 308]).toContain(response.status());
      expect(response.headers()['location']).toContain(`${prefix}/compte/connexion`);
      expect(await response.text()).not.toContain(t.prepare);
    } finally {
      await anonymousContext.close();
    }

    const a = await ouvrirMembre(browser, testInfo, 'cara', options);
    const b = await ouvrirMembre(browser, testInfo, 'carb', options);
    try {
      const route = await a.page.goto(`${prefix}/mon-espace/profil`);
      expect(route?.ok()).toBe(true);
      await a.page.getByRole('link', { name: t.link }).click();
      await expect(a.page.getByRole('heading', { level: 1 })).toHaveText(t.title);
      const direct = await a.page.goto(url);
      expect(direct?.ok()).toBe(true);
      expect(direct?.headers()['cache-control']).toContain('no-store');
      const form = a.page.getByTestId('career-draft-form');
      const preview = a.page.getByTestId('career-draft-preview');
      const download = a.page.getByRole('button', { name: t.download });
      await expect(form.getByLabel(t.nameField, { exact: true })).toHaveValue('');
      await expect(preview).toContainText(t.empty);
      await expect(download).toHaveCount(0);

      const marker = 'CAREERPRIVEFICTIF';
      const observed: string[] = [];
      a.page.on('request', (request) => observed.push(request.url() + '\n' + (request.postData() ?? '')));
      await form.getByLabel(t.nameField, { exact: true }).fill(`<svg>${marker}</svg>`);
      await form.getByRole('button', { name: t.prepare, exact: true }).click();
      await expect(form.getByRole('alert')).toContainText(t.errors.prepare);

      const preparation = form.getByLabel(t.preparation, { exact: true });
      await preparation.focus();
      await a.page.keyboard.press('Space');
      await expect(preparation).toBeChecked();
      await form.getByLabel(t.name, { exact: true }).check();
      await form.getByRole('button', { name: t.prepare, exact: true }).click();
      await expect(form.getByRole('alert')).toContainText(t.errors.name);
      await expect(download).toHaveCount(0);
      await form.getByLabel(t.name, { exact: true }).uncheck();
      // Les traces CI exposent les noms accessibles des combobox; getByLabel exact peut inclure le texte des options.
      async function choose(name: string, value: string) {
        const field = form.getByRole('combobox', { name, exact: true });
        await expect(field).toBeVisible({ timeout: 10000 });
        await field.selectOption(value, { timeout: 10000 });
        await expect(field).toHaveValue(value);
      }
      await form.getByLabel(t.result, { exact: true }).check();
      await choose(t.resultDiscipline, 'road-running');
      const eventDate = dateDuJour(new Date());
      await form.getByLabel(t.resultDate, { exact: true }).fill(eventDate);
      await form.getByLabel(t.resultDistance, { exact: true }).fill('10000');
      await form.getByLabel(t.resultTime, { exact: true }).fill('2700');
      await choose(t.method, 'self-timed');
      await choose(t.state, 'to-review');
      await choose(t.source, 'athlete-statement'); // non choisi.
      const submit = form.getByRole('button', { name: t.prepare, exact: true });
      await submit.focus();
      await a.page.keyboard.press('Enter');
      await expect(preview.locator('pre')).toBeVisible();
      const expected = {
        schemaVersion: 1,
        status: 'draft-not-published',
        results: [
          {
            discipline: 'road-running',
            date: eventDate,
            distanceMetres: 10000,
            durationSeconds: 2700,
            method: 'self-timed',
            state: 'to-review',
          },
        ],
      };
      expect(JSON.parse((await preview.locator('pre').textContent())!)).toEqual(expected);
      await expect(preview).not.toContainText(marker);

      const [file] = await Promise.all([a.page.waitForEvent('download', { timeout: 10000 }), download.click()]);
      expect(file.suggestedFilename()).toMatch(/^runax-(passport-draft|passeport-brouillon)-v1\.json$/);
      expect(JSON.parse(await readFile(await file.path(), 'utf8'))).toEqual(expected);
      expect(observed.some((request) => request.includes(marker))).toBe(false);
      expect(
        await a.page.evaluate(
          (value) =>
            Object.values(localStorage).some((item) => item.includes(value)) ||
            Object.values(sessionStorage).some((item) => item.includes(value)),
          marker,
        ),
      ).toBe(false);

      // Toute modification révoque l'ancien aperçu et son téléchargement; la désélection ne laisse aucune donnée.
      await form.getByLabel(t.result, { exact: true }).uncheck();
      await expect(preview).toContainText(t.empty);
      await expect(download).toHaveCount(0);
      await submit.click();
      await expect(form.getByRole('alert')).toContainText(t.errors.empty);

      // Le second compte dans un autre contexte ne récupère ni nom ni résultat, même si A a créé un brouillon.
      await b.page.goto(url);
      await expect(b.page.getByTestId('career-draft-preview')).toContainText(t.empty);
      await expect(b.page.getByTestId('career-draft-form').getByLabel(t.resultDistance, { exact: true })).toHaveValue(
        '',
      );
      await a.page.reload();
      await expect(a.page.getByTestId('career-draft-preview')).toContainText(t.empty);
      await expect(a.page.getByTestId('career-draft-form').getByLabel(t.nameField, { exact: true })).toHaveValue('');

      // Contrôle clavier et largeur du formulaire réel; aucun CSS global nouveau.
      for (const width of testInfo.project.name === 'mobile' ? [320, 390] : [768, 1280]) {
        await a.page.setViewportSize({ width, height: 850 });
        expect(await form.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
      }
      const axe = await new AxeBuilder({ page: a.page })
        .include('[data-testid="career-draft-form"]')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(axe.violations).toEqual([]);
      await a.contexte.clearCookies();
      await a.page.reload();
      await expect(a.page).toHaveURL(/\/compte\/connexion/);
      await expect(a.page.getByTestId('career-draft-form')).toHaveCount(0);
    } finally {
      await Promise.all([a.contexte.close(), b.contexte.close()]);
    }
  });
}
