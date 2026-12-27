/** Reprise d'une sauvegarde sans preuve des retraits, sur une vraie copie JSON en quarantaine (marquée). */
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import { donneesVides } from '@/lib/serveur/modele';
import { creerMagasinDeReprise, NOM_FICHIER_REPRISE } from '@/lib/serveur/stockage';
import { suiteFermetureReprise } from '../partages/fermeture-reprise';

suiteFermetureReprise(async () => {
  const dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-reprise-'));
  const copie = { ...donneesVides(), reprise: { sha256: 'a'.repeat(64) } };
  await writeFile(path.join(dossier, NOM_FICHIER_REPRISE), JSON.stringify(copie));
  return {
    stockage: creerStockageJson(creerMagasinDeReprise(dossier)),
    fermer: () => rm(dossier, { recursive: true, force: true }),
  };
});
