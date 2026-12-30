/**
 * Outils des parcours « panne réelle » : un serveur jetable, son propre stockage, et une vraie coupure de ce seul stockage.
 * Le fichier JSON devient illisible ; PostgreSQL passe par un relais local que le test ferme.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { createConnection, createServer, type Server, type Socket } from 'node:net';
import { join, resolve } from 'node:path';
import { setTimeout as attendre } from 'node:timers/promises';
import { expect } from '@playwright/test';
import pg from 'pg';
import { creerStockageJson } from '../../lib/serveur/depots/json';
import { creerPoolPostgres, creerStockagePostgres } from '../../lib/serveur/depots/postgres';
import type { Stockage } from '../../lib/serveur/depots/types';
import { creerMagasin, NOM_FICHIER } from '../../lib/serveur/stockage';
import { appliquerMigrations } from '../../scripts/db-migrer.mjs';

export type BaseEssai = {
  stockage: Stockage;
  env: Record<string, string>;
  interrompre: () => Promise<void>;
  reprendre: () => Promise<void>;
  /**
   * PostgreSQL seulement : coupe juste après l'enregistrement qui suit `marque` (un texte envoyé à la base), avant que le
   * serveur d'essai ne reçoive la confirmation. C'est fait, mais il ne peut pas le savoir. La promesse attend la coupure.
   */
  couperApresEnregistrement?: (marque: string) => Promise<void>;
  fermer: () => Promise<void>;
};

async function ecouter(serveur: Server, port: number, hote: string): Promise<number> {
  await new Promise<void>((rendre, refuser) => {
    serveur.once('error', refuser);
    serveur.listen(port, hote, () => {
      serveur.removeListener('error', refuser);
      rendre();
    });
  });
  const adresse = serveur.address();
  if (!adresse || typeof adresse === 'string') throw new Error('Port de test indisponible.');
  return adresse.port;
}

async function fermerEcoute(serveur: Server) {
  if (!serveur.listening) return;
  await new Promise<void>((rendre, refuser) => serveur.close((e) => (e ? refuser(e) : rendre())));
}

/** Uniquement le trafic de l'instance jetable traverse ce relais loopback. L'admin et le contrôle indépendant
 * ne l'empruntent jamais : couper le relais provoque un véritable refus TCP, sans arrêter PostgreSQL ni un autre test. */
async function relaisLocal(hote: string, port: number) {
  const connexions = new Set<Socket>();
  let coupure: { marque: string; faite: () => void } | undefined;
  const serveur = createServer((entree) => {
    const sortie = createConnection({ host: hote, port });
    for (const socket of [entree, sortie]) {
      connexions.add(socket);
      socket.on('error', () => {
        entree.destroy();
        sortie.destroy();
      });
      socket.on('close', () => {
        connexions.delete(socket);
        entree.destroy();
        sortie.destroy();
      });
    }
    let marquee = false;
    entree.on('data', (bloc: Buffer) => {
      if (!coupure) return;
      marquee ||= bloc.includes(coupure.marque);
      if (!marquee || !bloc.includes('COMMIT')) return;
      const { faite } = coupure;
      coupure = undefined;
      // La base répond « enregistré » au relais ; cette réponse n'est jamais transmise.
      sortie.unpipe(entree);
      sortie.once('data', () => void arreter().then(faite));
      sortie.resume();
    });
    entree.pipe(sortie);
    sortie.pipe(entree);
  });
  const local = await ecouter(serveur, 0, '127.0.0.1');
  const arreter = async () => {
    for (const s of connexions) s.destroy();
    await fermerEcoute(serveur);
  };
  return {
    port: local,
    arreter,
    couperApresEnregistrement: (marque: string) =>
      new Promise<void>((faite) => {
        coupure = { marque, faite };
      }),
    couper: async () => {
      await arreter();
      // Sonde indépendante : pendant le POST, le port du serveur d'essai doit être réellement inaccessible.
      const refus = await new Promise<string | undefined>((rendre, refuser) => {
        const sonde = createConnection({ host: '127.0.0.1', port: local });
        sonde.once('connect', () => {
          sonde.destroy();
          refuser(new Error('Le relais de test répond toujours.'));
        });
        sonde.once('error', (erreur: NodeJS.ErrnoException) => rendre(erreur.code));
      });
      expect(refus).toBe('ECONNREFUSED');
    },
    retablir: async () => {
      if (!serveur.listening) await ecouter(serveur, local, '127.0.0.1');
    },
  };
}

export async function basePourPanne(dossier: string): Promise<BaseEssai> {
  if (process.env.RUNAX_STOCKAGE?.trim() !== 'postgres') {
    const fichier = join(dossier, NOM_FICHIER);
    const stockage = creerStockageJson(creerMagasin(dossier));
    let avant: Buffer | undefined;
    const reprendre = async () => {
      if (!avant) return;
      const lu = await readFile(fichier, 'utf8');
      await writeFile(fichier, avant);
      expect(await readFile(fichier)).toEqual(avant);
      avant = undefined;
      expect(lu).toBe('{:');
    };
    return {
      stockage,
      env: { RUNAX_STOCKAGE: 'json' },
      interrompre: async () => {
        avant = await readFile(fichier);
        await writeFile(fichier, '{:');
      },
      reprendre,
      fermer: async () => {
        try {
          await reprendre();
        } finally {
          await stockage.fermer();
        }
      },
    };
  }

  // Uniquement le DSN exact du service PostgreSQL de test local prévu par la CI. Aucun secret, option,
  // hôte externe, autre utilisateur ou autre base ne sont acceptés. Ne jamais agir sur la base d'un autre test.
  let adresse: URL;
  try {
    adresse = new URL(process.env.RUNAX_DATABASE_URL ?? '');
  } catch {
    throw new Error('Le banc de panne exige le service PostgreSQL local et fictif de CI.');
  }
  if (
    !['postgres:', 'postgresql:'].includes(adresse.protocol) ||
    !['localhost', '127.0.0.1'].includes(adresse.hostname) ||
    adresse.port !== '5432' ||
    !['/runax_test', '/runax_e2e'].includes(adresse.pathname) ||
    adresse.username !== 'postgres' ||
    adresse.password ||
    adresse.search ||
    adresse.hash
  ) {
    throw new Error('Le banc de panne exige le service PostgreSQL local et fictif de CI.');
  }
  const admin = new pg.Client({ connectionString: adresse.toString() });
  const nom = `runax_panne_${randomBytes(6).toString('hex')}_test`;
  const cible = new URL(adresse);
  cible.pathname = '/' + nom;
  let cree = false;
  let direct: Stockage | undefined;
  let relais: Awaited<ReturnType<typeof relaisLocal>> | undefined;
  const fermer = async () => {
    try {
      try {
        await relais?.arreter();
      } finally {
        try {
          await direct?.fermer();
        } finally {
          if (cree) await admin.query(`DROP DATABASE ${nom} WITH (FORCE)`);
        }
      }
    } finally {
      await admin.end();
    }
  };
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE ${nom}`);
    cree = true;
    const migration = new pg.Client({ connectionString: cible.toString() });
    if (migration.database !== nom || !['localhost', '127.0.0.1'].includes(migration.host)) {
      throw new Error('La cible du banc n’est pas sa propre base fictive.');
    }
    await migration.connect();
    try {
      await appliquerMigrations(migration);
    } finally {
      await migration.end();
    }
    direct = creerStockagePostgres(creerPoolPostgres(cible.toString()));
    relais = await relaisLocal(adresse.hostname, Number(adresse.port));
    const via = new URL(cible);
    via.hostname = '127.0.0.1';
    via.port = String(relais.port);
    return {
      stockage: direct,
      env: { RUNAX_STOCKAGE: 'postgres', RUNAX_DATABASE_URL: via.toString() },
      interrompre: relais.couper,
      reprendre: relais.retablir,
      couperApresEnregistrement: relais.couperApresEnregistrement,
      fermer,
    };
  } catch (erreur) {
    await fermer();
    throw erreur;
  }
}

async function arreter(processus: ChildProcess) {
  if (!processus.pid || processus.exitCode !== null || processus.signalCode !== null) return;
  const sorti = new Promise<void>((rendre) => processus.once('exit', () => rendre()));
  processus.kill('SIGTERM');
  await Promise.race([sorti, attendre(4000)]);
  if (processus.exitCode === null && processus.signalCode === null) {
    processus.kill('SIGKILL');
    await sorti;
  }
}

export async function demarrer(
  dossier: string,
  env: Record<string, string>,
  essais = 3,
): Promise<{ baseURL: string; fermer: () => Promise<void> }> {
  const sonde = createServer();
  const port = await ecouter(sonde, 0, 'localhost');
  await fermerEcoute(sonde);
  // Origine localhost indispensable aux réécritures FR/EN de Next.
  const baseURL = `http://localhost:${port}`;
  const processus = spawn(
    process.execPath,
    [
      resolve('node_modules/next/dist/bin/next'),
      'start',
      '--keepAliveTimeout',
      '100000',
      '-H',
      'localhost',
      '-p',
      String(port),
    ],
    {
      env: {
        PATH: process.env.PATH ?? '',
        HOME: process.env.HOME ?? '',
        NODE_ENV: 'production',
        NEXT_TELEMETRY_DISABLED: '1',
        RUNAX_ENVIRONNEMENT: 'essai',
        RUNAX_LANGUES: 'fr,en',
        RUNAX_DATA_DIR: dossier,
        RUNAX_TACHES_INTERVALLE_S: '0',
        RUNAX_COURRIEL_MODE: 'console',
        ...env,
      },
      // Consommer les sorties sans les afficher : jamais de journal de saisie, de session ou de DSN.
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  processus.stdout?.resume();
  processus.stderr?.resume();
  let lancementImpossible = false;
  processus.once('error', () => (lancementImpossible = true));
  try {
    for (let i = 0; i < 120; i++) {
      // Le port trouvé libre a pu être pris avant que le serveur ne l'ouvre : on en cherche un autre.
      if (processus.exitCode !== null && essais > 1) return await demarrer(dossier, env, essais - 1);
      if (lancementImpossible || processus.exitCode !== null || processus.signalCode !== null) break;
      try {
        const r = await fetch(baseURL + '/mon-espace/export', { redirect: 'manual', signal: AbortSignal.timeout(500) });
        await r.arrayBuffer();
        if (r.status === 401) return { baseURL, fermer: () => arreter(processus) };
      } catch {
        // Démarrage en cours.
      }
      await attendre(250);
    }
    throw new Error('Serveur fictif de panne indisponible.');
  } catch (erreur) {
    await arreter(processus);
    throw erreur;
  }
}
