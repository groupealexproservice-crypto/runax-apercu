import { expect, test } from '@playwright/test';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';
import {
  DEFINITION,
  DONNEES,
  fit,
  GpxDebut,
  GpxPoints,
  GPX,
  TCXDebut,
  TCXPoints,
  TCX,
} from '../partages/ingest01-fixtures-imports';

test('INGEST-01 : un fichier tronqué remplace le résumé précédent par un refus, sans écriture au journal', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(120_000);
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'ingest01', { timezoneId: 'America/Montreal' });
  const corps = [...DEFINITION, ...DONNEES];
  const fixtures = [
    {
      extension: 'fit',
      mimeType: 'application/octet-stream',
      valide: Buffer.from(fit()),
      coupe: Buffer.from(fit(corps.slice(0, -3), corps.length, false)),
    },
    {
      extension: 'gpx',
      mimeType: 'application/gpx+xml',
      valide: Buffer.from(GPX),
      coupe: Buffer.from(GpxDebut + GpxPoints),
    },
    {
      extension: 'tcx',
      mimeType: 'application/xml',
      valide: Buffer.from(TCX),
      coupe: Buffer.from(TCXDebut + TCXPoints),
    },
  ];
  try {
    await page.goto('/outils/import');
    await page.getByLabel('Ne pas utiliser les positions', { exact: true }).check();
    const fichier = page.getByLabel('Choisir un fichier GPX, TCX ou FIT');
    const enregistrer = page.getByRole('button', { name: 'Enregistrer dans mon journal' });
    const erreur = page.getByRole('alert').filter({ hasText: "Ce fichier n'a pas pu être lu." });
    for (const { extension, mimeType, valide, coupe } of fixtures) {
      const nom = `valide.${extension}`;
      const resume = page.getByRole('heading', { name: `Résumé de ${nom}` });
      await fichier.setInputFiles({ name: nom, mimeType, buffer: valide });
      await expect(resume).toBeVisible();
      await expect(enregistrer).toBeVisible();
      await expect(erreur).toHaveCount(0);
      await fichier.setInputFiles({ name: `tronque.${extension}`, mimeType, buffer: coupe });
      await expect(erreur).toBeVisible();
      await expect(resume).toHaveCount(0);
      await expect(page.getByRole('heading', { name: `Résumé de tronque.${extension}` })).toHaveCount(0);
      await expect(enregistrer).toHaveCount(0);
    }
    // Même après trois refus, l'utilisateur peut choisir un autre fichier bien formé.
    await fichier.setInputFiles({
      name: 'reprise.fit',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from(fit()),
    });
    await expect(page.getByRole('heading', { name: 'Résumé de reprise.fit' })).toBeVisible();
    await expect(enregistrer).toBeVisible();
    await expect(erreur).toHaveCount(0);
    await page.goto('/mon-espace/sorties');
    await expect(
      page.getByText(
        'Aucune sortie pour l’instant. Ajoutez votre première sortie ou importez le résumé d’un fichier de montre.',
        { exact: true },
      ),
    ).toBeVisible();
  } finally {
    await contexte.close();
  }
});

test('le refus d’un fichier trop gros retire le résumé et le formulaire précédents en français et en anglais', async ({
  browser,
}, testInfo) => {
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'taille', {
    baseURL: `http://localhost:${PORT_LANGUES_E2E}`,
    timezoneId: 'America/Montreal',
  });
  const mimeType = 'application/xml';
  const valide = Buffer.from(TCX);
  const tropGros = Buffer.alloc(10 * 1024 * 1024 + 1);
  try {
    for (const langue of ['fr', 'en'] as const) {
      const fr = langue === 'fr';
      await page.goto(fr ? '/outils/import' : '/en/outils/import');
      await page.getByLabel(fr ? 'Ne pas utiliser les positions' : 'Do not use the positions', { exact: true }).check();
      const fichier = page.getByLabel(fr ? 'Choisir un fichier GPX, TCX ou FIT' : 'Choose a GPX, TCX or FIT file');
      const enregistrer = page.getByRole('button', { name: fr ? 'Enregistrer dans mon journal' : 'Save to my log' });
      const resume = (nom: string) =>
        page.getByRole('heading', { name: fr ? `Résumé de ${nom}` : `Summary of ${nom}` });
      const erreur = page.getByRole('alert').filter({
        hasText: fr ? 'Ce fichier dépasse 10 Mo.' : 'This file is larger than 10 MB.',
      });

      await fichier.setInputFiles({ name: 'precedent.tcx', mimeType, buffer: valide });
      await expect(resume('precedent.tcx')).toBeVisible();
      await expect(enregistrer).toBeVisible();

      await fichier.setInputFiles({ name: 'trop-gros.tcx', mimeType, buffer: tropGros });
      await expect(erreur).toBeVisible();
      await expect(resume('precedent.tcx')).toHaveCount(0);
      await expect(resume('trop-gros.tcx')).toHaveCount(0);
      await expect(enregistrer).toHaveCount(0);

      await fichier.setInputFiles({ name: 'reprise.tcx', mimeType, buffer: valide });
      await expect(resume('reprise.tcx')).toBeVisible();
      await expect(enregistrer).toBeVisible();
      await expect(erreur).toHaveCount(0);
    }

    await page.goto('/mon-espace/sorties');
    await expect(page.getByText('Aucune sortie pour l’instant.', { exact: false })).toBeVisible();
  } finally {
    await contexte.close();
  }
});
