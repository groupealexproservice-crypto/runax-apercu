import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import { creerMagasin } from '@/lib/serveur/stockage';
import { suiteFraicheur } from '../partages/revocations-fraicheur';

suiteFraicheur(async () => {
  const dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-fraicheur-json-'));
  return {
    stockage: creerStockageJson(creerMagasin(dossier)),
    acces: { RUNAX_STOCKAGE: 'json', RUNAX_DATA_DIR: dossier },
    fermer: () => rm(dossier, { recursive: true, force: true }),
  };
});

it('les deux refus de fraîcheur sont expliqués à la personne de garde, tels que le serveur les écrit', async () => {
  const page = (await readFile('docs/mise-en-ligne.md', 'utf8')).replace(/\s+/g, ' ');
  for (const message of ['ancre périmée', 'aucune ancre dans les réglages', 'horloge reculée']) {
    expect(page.includes(message), message).toBe(true);
  }
});
