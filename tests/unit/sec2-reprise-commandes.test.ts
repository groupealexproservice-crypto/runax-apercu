/** Contre-lecture de SEC-P0-B : les commandes de reprise, lancées comme un exploitant les lance, sur le stockage fichier. */
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NOM_FICHIER_REPRISE } from '@/lib/serveur/stockage';
import { genererDonneesFictives } from '../../scripts/donnees-fictives';

let dossier: string;
beforeEach(async () => {
  dossier = await mkdtemp(path.join(tmpdir(), 'runax-sec2-'));
});
afterEach(() => rm(dossier, { recursive: true, force: true }));

function lancer(...args: string[]): { code: number | null; sortie: string } {
  const resultat = spawnSync(
    process.execPath,
    ['--import', './scripts/chargeur-ts.mjs', 'scripts/sauvegarde.ts', ...args],
    { env: { PATH: process.env.PATH ?? '' } as unknown as NodeJS.ProcessEnv, encoding: 'utf8' },
  );
  return { code: resultat.status, sortie: `${resultat.stdout}${resultat.stderr}` };
}

describe('SEC-P0-B, contre-lecture : commandes de reprise', () => {
  it('sans rien à supprimer, la commande refuse quand même des données qui ne sont pas une copie restaurée', async () => {
    // Des données en service, sous le nom de la quarantaine mais sans sa marque.
    const texte = JSON.stringify(genererDonneesFictives(3));
    await writeFile(path.join(dossier, NOM_FICHIER_REPRISE), texte);
    const journal = path.join(dossier, 'vide.log');
    await writeFile(journal, '');
    for (const mode of ['--essai', '--appliquer']) {
      const resultat = lancer('suppressions', '--journal', journal, '--dossier', dossier, mode);
      expect(resultat).toMatchObject({ code: 1, sortie: expect.stringContaining('ne porte pas la marque') });
      expect(resultat.sortie).not.toContain('terminée');
    }
    expect(await readFile(path.join(dossier, NOM_FICHIER_REPRISE), 'utf8')).toBe(texte);
  }, 30_000);
});
