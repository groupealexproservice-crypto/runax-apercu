/**
 * SEC-P0-B — test de sécurité diagnostique, sur deux bases PostgreSQL jetables et données fictives uniquement.
 * Ne pas intégrer tant que la réconciliation des retraits n'est pas conçue et corrigée.
 * La restauration fidèle est attendue ; la non-réanimation après la procédure de reprise est le garde-fou.
 */
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { expect, it } from 'vitest';
import { accordEnCours } from '@/lib/domain/consentements';
import type { SortieValidee } from '@/lib/domain/sorties';
import { accorderConsentement, consentementsDe, retirerConsentement } from '@/lib/serveur/consentements';
import type { Stockage } from '@/lib/serveur/depots';
import { creerPoolPostgres, creerStockagePostgres } from '@/lib/serveur/depots/postgres';
import { creerSortie, journalDe } from '@/lib/serveur/journal';
import { bilansDe, bilansPourCoach, enregistrerBilanDuJour } from '@/lib/serveur/recuperation';
import { identifiantCle } from '@/lib/serveur/sauvegarde/chiffrement';
import { cheminSauvegarde } from '@/lib/serveur/sauvegarde/manifeste';
import { restaurerPostgres, sauvegarderPostgres } from '@/lib/serveur/sauvegarde/postgres';
import { appliquerMigrations } from '../../scripts/db-migrer.mjs';
import { COURSE, insererUsagers, usagerDeTest } from '../partages/stockages';
import { decrireSiPostgres, URL_TEST } from './aide';

const A = 'p0b-a';
const B = 'p0b-b';
const ACCORD = new Date('2026-12-25T15:00:00.000Z');
const SORTIE: SortieValidee = {
  ...COURSE,
  date: '2026-12-24',
  type: 'facile',
  titre: 'Fixture de reprise',
  distanceM: 5000,
  dureeS: 1800,
  deniveleM: null,
  notes: '',
  ressenti: '',
  rpe: null,
};
const FC = { fcMoyenne: 140, fcMax: 160 } as const;
const BILAN = { fatigue: 3, sommeilMin: 420, qualiteSommeil: 3, note: '' } as const;

const CONSENTI = {
  comptePresent: true,
  santeActif: true,
  recuperationActive: true,
  historiqueRetraits: 0,
  sorties: 1,
  sortiesAvecFc: 1,
  bilans: 1,
  projectionsCoach: 1,
};
const RETIRE = {
  comptePresent: true,
  santeActif: false,
  recuperationActive: false,
  historiqueRetraits: 2,
  sorties: 1,
  sortiesAvecFc: 0,
  bilans: 0,
  projectionsCoach: 0,
};

/** L'URL de test CI doit désigner exclusivement le conteneur loopback, jamais une instance réelle. */
function urlAdministration(): URL {
  if (!URL_TEST) throw new Error('URL de test PostgreSQL absente.');
  const url = new URL(URL_TEST);
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.pathname !== '/runax_test' ||
    url.search !== '' ||
    url.hash !== ''
  ) {
    throw new Error('SEC-P0-B exige une instance PostgreSQL jetable loopback nommée runax_test, sans paramètres.');
  }
  return url;
}

async function administrer(sql: string): Promise<void> {
  const client = new pg.Client({ connectionString: urlAdministration().href });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

/** Ne renvoie que des indicateurs agrégés de fixture, jamais de donnée de santé ou de contenu. */
async function etat(stockage: Stockage, compte: string) {
  const options = { stockage };
  const accords = await consentementsDe(compte, options);
  const sorties = await journalDe(compte, options);
  return {
    comptePresent: (await stockage.lire((d) => d.usagers.parId(compte))) !== null,
    santeActif: accordEnCours(accords, 'sante') !== null,
    recuperationActive: accordEnCours(accords, 'recuperation') !== null,
    historiqueRetraits: accords.filter((a) => a.retireLe !== null).length,
    sorties: sorties.length,
    sortiesAvecFc: sorties.filter((s) => s.fcMoyenne !== null || s.fcMax !== null).length,
    bilans: (await bilansDe(compte, options)).length,
    // Projection de service après accord, pas une preuve d'autorisation d'un coach particulier.
    projectionsCoach: (await bilansPourCoach(compte, options)).length,
  };
}

decrireSiPostgres('SEC-P0-B : reprise antérieure à un retrait, sans suppression du compte', () => {
  it('avant exposition, réconcilie les retraits de A en conservant son compte, son journal non sensible et les droits de B', async () => {
    const urlTest = urlAdministration();
    const dossier = await mkdtemp(path.join(tmpdir(), 'runax-p0b-reprise-'));
    const bases: string[] = [];
    const pools: pg.Pool[] = [];
    const nouvelleBase = async () => {
      const nom = `runax_p0b_${randomBytes(6).toString('hex')}_test`;
      await administrer(`CREATE DATABASE ${nom}`);
      bases.push(nom);
      const url = new URL(urlTest.href);
      url.pathname = `/${nom}`;
      return { nom, url: url.href };
    };
    const stockageDeBase = (url: string) => {
      const pool = creerPoolPostgres(url, { nomApplication: 'runax-test-p0b' });
      pools.push(pool);
      return creerStockagePostgres(pool);
    };
    try {
      const source = await nouvelleBase();
      const client = new pg.Client({ connectionString: source.url });
      await client.connect();
      try {
        await appliquerMigrations(client);
      } finally {
        await client.end();
      }
      const enService = stockageDeBase(source.url);
      await insererUsagers(enService, usagerDeTest(A), usagerDeTest(B));
      for (const compte of [A, B]) {
        const options = { stockage: enService, maintenant: ACCORD };
        await accorderConsentement(compte, 'sante', 'fr', options);
        await accorderConsentement(compte, 'recuperation', 'fr', options);
        await creerSortie(compte, SORTIE, 'fichier', options, FC);
        await enregistrerBilanDuJour(compte, BILAN, options);
        expect(await etat(enService, compte)).toEqual(CONSENTI);
      }

      // S représente les deux accords avant retrait. Clé de fixture éphémère, non publiée.
      const brute = randomBytes(32);
      const cle = { id: identifiantCle(brute), cle: brute };
      const manifeste = await sauvegarderPostgres({ url: source.url, dossier, cle, raison: 'manuelle' });
      expect(manifeste.tables['public.usagers']?.lignes).toBe(2);
      expect(manifeste.tables['public.consentements']?.lignes).toBe(4);
      expect(manifeste.tables['public.sorties']?.lignes).toBe(2);
      expect(manifeste.tables['public.bilans_recuperation']?.lignes).toBe(2);

      // Retraits réels du service applicatif, après S et sans supprimer A.
      const retrait = new Date(Math.max(Date.now(), Date.parse(manifeste.creeLe) + 1));
      expect(retrait.getTime()).toBeGreaterThan(Date.parse(manifeste.creeLe));
      const optionsRetrait = { stockage: enService, maintenant: retrait };
      expect(await retirerConsentement(A, 'sante', optionsRetrait)).toBe(true);
      expect(await retirerConsentement(A, 'recuperation', optionsRetrait)).toBe(true);
      expect(await etat(enService, A)).toEqual(RETIRE);
      expect(await etat(enService, B)).toEqual(CONSENTI);
      expect(await enService.lire((d) => d.audit.suppressionsDeComptes())).toHaveLength(0);

      const cible = await nouvelleBase();
      const rapport = await restaurerPostgres({
        fichier: cheminSauvegarde(dossier, manifeste.nom),
        url: cible.url,
        baseConfirmee: cible.nom,
        cles: [cle],
      });
      expect(rapport.tables).toBe(Object.keys(manifeste.tables).length);

      // Étape réelle documentée de réapplication des suppressions de comptes :
      // les deux sources sont disponibles, mais aucun compte n'a été supprimé.
      // Le journal est fictif et vide ; aucun journal d'hébergeur n'est consulté.
      const journal = path.join(dossier, 'journal-fixture.log');
      await writeFile(journal, '', { mode: 0o600 });
      const resultat = spawnSync(
        process.execPath,
        [
          '--import',
          './scripts/chargeur-ts.mjs',
          'scripts/sauvegarde.ts',
          'suppressions',
          '--base',
          cible.nom,
          '--journal',
          journal,
          '--ancienne-base',
        ],
        {
          env: {
            PATH: process.env.PATH ?? '',
            NODE_ENV: 'test',
            RUNAX_RESTAURATION_DATABASE_URL: cible.url,
            RUNAX_ANCIENNE_DATABASE_URL: source.url,
          },
          encoding: 'utf8',
          timeout: 30_000,
        },
      );
      // Ne jamais réémettre les traces ou les chaînes de connexion.
      expect(resultat.status).toBe(0);
      expect(resultat.stdout).toContain('0 suppression(s) distincte(s)');
      expect(resultat.stdout).toContain('0 compte(s) supprimé(s) à nouveau');

      const restauree = stockageDeBase(cible.url);
      expect(await etat(enService, A)).toEqual(RETIRE);
      expect(await etat(enService, B)).toEqual(CONSENTI);
      expect(await etat(restauree, B)).toEqual(CONSENTI);

      // PORTE DE SÉCURITÉ : après les étapes actuelles et AVANT exposition de la base,
      // A doit rester retiré sans supprimer son compte ni sa sortie.
      // Un rouge ici, après les témoins précédents, démontre une faille de la reprise.
      // Ne pas transformer cette assertion en acceptation de la réanimation.
      expect(await etat(restauree, A)).toEqual(RETIRE);
    } finally {
      try {
        for (const pool of pools) await pool.end();
      } finally {
        try {
          while (bases.length > 0) await administrer(`DROP DATABASE IF EXISTS ${bases.pop()} WITH (FORCE)`);
        } finally {
          await rm(dossier, { recursive: true, force: true });
        }
      }
    }
  }, 90_000);
});
