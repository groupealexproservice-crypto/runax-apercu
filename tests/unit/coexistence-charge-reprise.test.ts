import { randomBytes } from 'node:crypto';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import type { Donnees } from '@/lib/serveur/modele';
import { identifiantCle } from '@/lib/serveur/sauvegarde/chiffrement';
import { restaurerFichier, sauvegarderFichier } from '@/lib/serveur/sauvegarde/fichier';
import { cheminSauvegarde } from '@/lib/serveur/sauvegarde/manifeste';
import { creerMagasin, creerMagasinDeReprise, NOM_FICHIER, NOM_FICHIER_REPRISE } from '@/lib/serveur/stockage';
import { suiteAccordVersionJournal } from '../partages/accord-version-journal';
import {
  donneesEnService,
  essayerServeur,
  suiteCoexistenceChargeReprise,
  type EnService,
} from '../partages/coexistence-charge-reprise';

const lancer = async (): Promise<EnService> => {
  const dossier = await mkdtemp(path.join(tmpdir(), 'runax-coexistence-'));
  const vers = (nom: string) => path.join(dossier, nom);
  const lire = async (chemin: string) => JSON.parse(await readFile(chemin, 'utf8')) as Donnees;
  const secret = randomBytes(32);
  const cle = { id: identifiantCle(secret), cle: secret };
  let sauvegarde = '';
  await mkdir(vers('service'));
  await writeFile(path.join(vers('service'), NOM_FICHIER), JSON.stringify(donneesEnService()));

  return {
    stockage: creerStockageJson(creerMagasin(vers('service'))),
    brut: () => lire(path.join(vers('service'), NOM_FICHIER)),
    async sauvegarder() {
      const manifeste = await sauvegarderFichier({
        ...{ dossierDonnees: vers('service'), dossier: vers('sauvegardes'), cle, raison: 'manuelle' },
      });
      sauvegarde = cheminSauvegarde(vers('sauvegardes'), manifeste.nom);
    },
    async restaurer() {
      await restaurerFichier({ fichier: sauvegarde, versDossier: vers('copie'), cles: [cle] });
      const copie = path.join(vers('copie'), NOM_FICHIER_REPRISE);
      return {
        stockage: creerStockageJson(creerMagasinDeReprise(vers('copie'))),
        brut: () => lire(copie),
        // Un serveur ne lit pas ce nom de fichier. Le cas à craindre est celui d'une personne qui le renomme.
        async servir() {
          const renommee = await mkdtemp(vers('renommee-'));
          await copyFile(copie, path.join(renommee, NOM_FICHIER));
          return essayerServeur(creerStockageJson(creerMagasin(renommee)));
        },
      };
    },
    fermer: () => rm(dossier, { recursive: true, force: true }),
  };
};

suiteCoexistenceChargeReprise(lancer);
suiteAccordVersionJournal(lancer);
