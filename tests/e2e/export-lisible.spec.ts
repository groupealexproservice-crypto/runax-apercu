import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { ajouterJoursIso, dateDuJour } from '../../lib/domain/validation';
import { noterSortie } from './gestes-athlete';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

const BASE = `http://localhost:${PORT_LANGUES_E2E}`;
const EXPORT = '/mon-espace/export/lisible';
const TITRE = 'Sortie privée fictive L06';

test('télécharge en FR et EN la copie privée fidèle au JSON', async ({ browser }, testInfo) => {
  testInfo.setTimeout(120_000);
  const { contexte, page, pseudo } = await ouvrirMembre(browser, testInfo, 'lisible', {
    baseURL: BASE,
    timezoneId: 'America/Montreal',
  });

  try {
    await noterSortie(page, {
      titre: TITRE,
      date: ajouterJoursIso(dateDuJour(new Date()), -1),
      km: '5',
      duree: '25:30',
      effort: '5',
    });
    const source = (await (await page.request.get('/mon-espace/export')).json()) as Record<string, unknown>;
    expect(source.sorties).toMatchObject([{ titre: TITRE, distanceM: 5000, fcMoyenne: null, fcMax: null }]);
    const document = await contexte.newPage();
    expect((await page.request.get(`/en${EXPORT}?lang=en`, { maxRedirects: 0 })).status()).toBe(404);

    for (const format of [
      { langue: 'fr', prefixe: '', lien: 'Télécharger la copie lisible (HTML)', fichier: 'runax-mes-donnees.html' },
      { langue: 'en', prefixe: '/en', lien: 'Download the readable copy (HTML)', fichier: 'runax-my-data.html' },
    ]) {
      await page.goto(`${format.prefixe}/mon-espace/confidentialite`);
      expect(await page.content()).not.toContain(TITRE);
      const lien = page.getByRole('link', { name: format.lien });
      const adresse = `${EXPORT}?lang=${format.langue}`;
      await expect(lien).toHaveAttribute('href', adresse);
      const [telechargement] = await Promise.all([page.waitForEvent('download'), lien.click()]);
      expect(telechargement.suggestedFilename()).toBe(format.fichier);
      expect(telechargement.url()).toBe(BASE + adresse);
      const html = await readFile(await telechargement.path(), 'utf8');
      await document.setContent(html);
      await expect(document.locator('html')).toHaveAttribute('lang', `${format.langue}-CA`);
      await expect(document.locator('script, iframe, form, img, link[rel=stylesheet]')).toHaveCount(0);
      await expect(document.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
      await expect(document.locator('meta[http-equiv=Content-Security-Policy]')).toHaveAttribute(
        'content',
        /default-src 'none'/,
      );

      // Chaque clé et chaque valeur est contrôlée à son emplacement dans le document, dans les deux langues.
      const verifications = await document.evaluate((attendues) => {
        const echecs: string[] = [];
        function comparer(valeur: unknown, noeud: Element | null, chemin: string): void {
          if (!noeud) {
            echecs.push(chemin);
            return;
          }
          if (valeur === null || valeur === '') {
            if (noeud.getAttribute('data-etat') !== (valeur === null ? 'nul' : 'vide')) echecs.push(chemin);
            return;
          }
          if (Array.isArray(valeur)) {
            if (valeur.length === 0) {
              if (noeud.getAttribute('data-etat') !== 'liste-vide') echecs.push(chemin);
              return;
            }
            if (noeud.children.length !== valeur.length) echecs.push(chemin);
            valeur.forEach((entree, index) =>
              comparer(entree, noeud.children[index]?.firstElementChild ?? null, `${chemin}[${index}]`),
            );
            return;
          }
          if (typeof valeur === 'object') {
            const champs = Object.entries(valeur);
            if (champs.length === 0) {
              if (noeud.getAttribute('data-etat') !== 'objet-vide') echecs.push(chemin);
              return;
            }
            if (noeud.children.length !== champs.length) echecs.push(chemin);
            champs.forEach(([cle, entree], index) => {
              // Le dessin a un ordre canonique de clés que JSONB ne garantit pas.
              const groupe = chemin.endsWith('.traceGps')
                ? [...noeud.children].find((enfant) => enfant.getAttribute('data-cle') === cle)
                : noeud.children[index];
              if (groupe?.getAttribute('data-cle') !== cle || !groupe.querySelector('dt')?.textContent) {
                echecs.push(`${chemin}.${cle}`);
              }
              comparer(entree, groupe?.querySelector(':scope > dd')?.firstElementChild ?? null, `${chemin}.${cle}`);
            });
            return;
          }
          const lu = noeud.textContent ?? '';
          const codeLibelle = typeof valeur === 'boolean' || chemin.endsWith('.causeFin');
          if (codeLibelle ? !lu.endsWith(`(${valeur})`) : lu !== String(valeur)) echecs.push(chemin);
        }
        const sections = [...window.document.querySelectorAll('main > section')];
        const cles = Object.keys(attendues);
        if (sections.length !== cles.length) echecs.push('sections');
        for (const [index, section] of sections.entries()) {
          const cle = section.getAttribute('data-cle') ?? '';
          if (cle !== cles[index] || !section.querySelector('h2')?.textContent) echecs.push(cle);
          const valeur = section.children[1] ?? null;
          // Les fichiers sont produits par deux requêtes distinctes.
          if (cle === 'exporteLe') {
            if (!Number.isFinite(Date.parse(valeur?.textContent ?? ''))) echecs.push(cle);
          } else {
            comparer(attendues[cle], valeur, cle);
          }
        }
        return echecs;
      }, source);
      expect(verifications).toEqual([]);

      for (const width of testInfo.project.name === 'mobile' ? [320, 390] : [768, 1280]) {
        await document.setViewportSize({ width, height: 800 });
        expect(await document.evaluate(() => window.document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      }
      const service = await page.request.get(adresse);
      expect(service.status()).toBe(200);
      expect(service.headers()['cache-control']).toBe('private, no-store');
      expect(service.headers()['x-robots-tag']).toContain('noindex');
      expect(service.headers()['content-language']).toBe(`${format.langue}-CA`);
      expect(service.headers()['content-disposition']).toBe(`attachment; filename="${format.fichier}"`);
      expect(service.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
      expect(service.headers()['x-content-type-options']).toBe('nosniff');
      expect((await page.request.get(`${adresse}&lang=${format.langue}`)).status()).toBe(400);
    }

    const autre = await ouvrirMembre(browser, testInfo, 'lisible-b', { baseURL: BASE });
    try {
      expect((await autre.page.request.get(`${EXPORT}?lang=fr&usagerId=${pseudo}`)).status()).toBe(400);
      const copieAutre = await autre.page.request.get(`${EXPORT}?lang=en`);
      expect(copieAutre.status()).toBe(200);
      expect(await copieAutre.text()).not.toContain(TITRE);
    } finally {
      await autre.contexte.close();
    }
    const visiteur = await browser.newContext({ baseURL: BASE });
    try {
      const refus = await visiteur.request.get(`${EXPORT}?lang=en`);
      expect(refus.status()).toBe(401);
      expect(await refus.text()).not.toContain(TITRE);
    } finally {
      await visiteur.close();
    }
  } finally {
    await contexte.close();
  }
});
