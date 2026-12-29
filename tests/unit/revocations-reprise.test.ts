/** Preuve des retraits lue par la vraie commande, sur un fichier JSON réellement sauvegardé puis restauré. */
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import { identifiantCle } from '@/lib/serveur/sauvegarde/chiffrement';
import { restaurerFichier, sauvegarderFichier } from '@/lib/serveur/sauvegarde/fichier';
import { cheminSauvegarde } from '@/lib/serveur/sauvegarde/manifeste';
import { creerMagasin, creerMagasinDeReprise, NOM_FICHIER } from '@/lib/serveur/stockage';
import { genererDonneesFictives } from '../../scripts/donnees-fictives';
import { suitePreuveReprise } from '../partages/revocations-reprise';

const CLE = randomBytes(32);

suitePreuveReprise(async () => {
  const dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-service-'));
  const [service, sauvegardes, copie] = ['service', 'sauvegardes', 'copie'].map((nom) => path.join(dossier, nom)) as [
    string,
    string,
    string,
  ];
  for (const d of [service, sauvegardes, copie]) await mkdir(d);
  await writeFile(path.join(service, NOM_FICHIER), JSON.stringify(genererDonneesFictives(5)));
  return {
    service: creerStockageJson(creerMagasin(service)),
    async copier() {
      const cle = { id: identifiantCle(CLE), cle: CLE };
      const manifeste = await sauvegarderFichier({
        dossierDonnees: service,
        dossier: sauvegardes,
        cle,
        raison: 'manuelle',
      });
      await restaurerFichier({
        fichier: cheminSauvegarde(sauvegardes, manifeste.nom),
        versDossier: copie,
        cles: [cle],
      });
      return {
        lancer(args, env) {
          const r = spawnSync(
            process.execPath,
            [
              '--import',
              './scripts/chargeur-ts.mjs',
              'scripts/sauvegarde.ts',
              'fermer-acces',
              '--dossier',
              copie,
            ].concat(args),
            { env: { PATH: process.env.PATH ?? '', ...env } as unknown as NodeJS.ProcessEnv, encoding: 'utf8' },
          );
          return { code: r.status, sortie: `${r.stdout}${r.stderr}` };
        },
        // Un magasin neuf à chaque lecture : la commande vient d'un autre processus.
        lire: (action) => creerStockageJson(creerMagasinDeReprise(copie)).lire(action),
      };
    },
    fermer: () => rm(dossier, { recursive: true, force: true }),
  };
});
