/** UX : vrai formulaire sur serveur jetable ; panne contrôlée du seul stockage dédié. */
import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createConnection, createServer, type Server, type Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as attendre } from 'node:timers/promises';
import { expect, test, type BrowserContext, type Request, type Response } from '@playwright/test';
import pg from 'pg';
import { POLITIQUE_VERSION } from '../../lib/domain/comptes';
import { dateDuJour } from '../../lib/domain/validation';
import { getT } from '../../lib/i18n/messages';
import { creerStockageJson } from '../../lib/serveur/depots/json';
import { creerPoolPostgres, creerStockagePostgres } from '../../lib/serveur/depots/postgres';
import type { Stockage } from '../../lib/serveur/depots/types';
import { DUREE_SESSION_MS, empreinteJeton, NOM_COOKIE, nouveauJeton } from '../../lib/serveur/sessions';
import { creerMagasin, NOM_FICHIER } from '../../lib/serveur/stockage';
import { appliquerMigrations } from '../../scripts/db-migrer.mjs';
import { insererUsagers, usagerDeTest } from '../partages/stockages';
import { refuserTemoins } from './controles';

type BaseEssai = {
  stockage: Stockage;
  env: Record<string, string>;
  interrompre: () => Promise<void>;
  reprendre: () => Promise<void>;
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

async function basePourPanne(dossier: string): Promise<BaseEssai> {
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

async function demarrer(dossier: string, env: Record<string, string>) {
  const sonde = createServer();
  const port = await ecouter(sonde, 0, 'localhost');
  await fermerEcoute(sonde);
  // Origine localhost indispensable aux réécritures FR/EN de Next.
  const baseURL = `http://localhost:${port}`;
  const processus = spawn(
    process.execPath,
    [resolve('node_modules/next/dist/bin/next'), 'start', '-H', 'localhost', '-p', String(port)],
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

test('UX panne réelle : le journal garde ses champs avant enregistrement et accepte un seul nouvel envoi, FR/EN', async ({
  browser,
}, testInfo) => {
  test.setTimeout(120_000);
  const dossier = await mkdtemp(join(tmpdir(), 'runax-panne-e2e-'));
  let base: BaseEssai | undefined;
  let serveur: Awaited<ReturnType<typeof demarrer>> | undefined;
  const contextes: BrowserContext[] = [];
  try {
    base = await basePourPanne(dossier);
    serveur = await demarrer(dossier, base.env);
    const { stockage } = base;
    for (const langue of ['fr', 'en'] as const) {
      const id = randomUUID();
      const date = dateDuJour(new Date());
      const titre = `Sortie fictive panne ${langue}`;
      const instant = new Date();
      const membre = {
        ...usagerDeTest(id, `test-panne-${randomBytes(4).toString('hex')}`, instant.toISOString()),
        politiqueVersion: POLITIQUE_VERSION,
      };
      await insererUsagers(stockage, membre);
      const jeton = nouveauJeton();
      await stockage.transaction((d) =>
        d.sessions.inserer({
          usagerId: id,
          empreinte: empreinteJeton(jeton),
          creeLe: instant.toISOString(),
          expireLe: new Date(instant.getTime() + DUREE_SESSION_MS).toISOString(),
        }),
      );
      const contexte = await browser.newContext({
        ...testInfo.project.use,
        baseURL: serveur.baseURL,
        timezoneId: 'America/Montreal',
      });
      contextes.push(contexte);
      await contexte.addCookies([
        { name: NOM_COOKIE, value: jeton, url: serveur.baseURL, httpOnly: true, sameSite: 'Lax' },
      ]);
      const page = await contexte.newPage();
      await page.goto((langue === 'en' ? '/en' : '') + '/mon-espace/sorties/nouvelle');
      await expect(page.locator('html')).toHaveAttribute('lang', langue === 'en' ? 'en-CA' : 'fr-CA');
      await refuserTemoins(page, langue === 'en' ? 'Reject all' : 'Tout refuser');
      const cible = page.locator('form').filter({ has: page.locator('input[name="distance"]') });
      const champs = {
        date,
        titre,
        distance: langue === 'fr' ? '2,5' : '2.5',
        duree: '12:30',
      };
      for (const [nom, valeur] of Object.entries(champs)) await cible.locator(`[name="${nom}"]`).fill(valeur);
      const bouton = cible.locator('button[type="submit"]');
      await expect(bouton).toBeEnabled();
      let soumissions = 0;
      // Diagnostic borné : ni URL, ni en-têtes, ni données de formulaire, ni corps, ni texte d'erreur.
      // Les événements observent le POST existant sans l'intercepter ou attendre une réponse supplémentaire.
      const posts = new Map<Request, { debut: number; statut?: number; finMs?: number; echec?: true }>();
      page.on('request', (requete) => {
        if (requete.method() === 'POST' && new URL(requete.url()).pathname.endsWith('/mon-espace/sorties/nouvelle')) {
          soumissions++;
        }
      });
      const observerPost = (requete: Request) => {
        if (
          posts.size < 5 &&
          requete.method() === 'POST' &&
          new URL(requete.url()).pathname.endsWith('/mon-espace/sorties/nouvelle')
        ) {
          posts.set(requete, { debut: performance.now() });
        }
      };
      const observerReponse = (reponse: Response) => {
        const post = posts.get(reponse.request());
        if (post) post.statut = reponse.status();
      };
      const observerFin = (requete: Request) => {
        const post = posts.get(requete);
        if (post) post.finMs = Math.round(performance.now() - post.debut);
      };
      const observerEchec = (requete: Request) => {
        const post = posts.get(requete);
        if (post) {
          post.finMs = Math.round(performance.now() - post.debut);
          post.echec = true;
        }
      };
      expect(await stockage.lire((d) => d.sorties.deAuteur(id))).toEqual([]);
      // Le navigateur reste en ligne : seule la connexion au stockage de SON serveur est interrompue.
      await base.interrompre();
      try {
        // En PG la base elle-même reste ouverte, via le contrôle qui ne passe pas par le relais coupé.
        if (base.env.RUNAX_STOCKAGE === 'postgres') {
          expect(await stockage.lire((d) => d.sorties.deAuteur(id))).toEqual([]);
        }
        const debutClic = performance.now();
        page.on('request', observerPost);
        page.on('response', observerReponse);
        page.on('requestfinished', observerFin);
        page.on('requestfailed', observerEchec);
        try {
          await bouton.click();
          await expect(
            cible.getByRole('alert').filter({ hasText: getT(langue)('run.save.storageUnavailable') }),
          ).toBeVisible();
        } catch (erreur) {
          // Capturer seulement des catégories fixes, sans lire/imprimer le texte du DOM.
          // Le diagnostic ne doit jamais remplacer l'échec original ni modifier l'assertion.
          try {
            const alertes = cible.getByRole('alert');
            const visible = async (message: 'run.save.storageUnavailable' | 'run.save.storageOutcomeUnknown') =>
              alertes
                .filter({ hasText: getT(langue)(message) })
                .first()
                .isVisible()
                .catch(() => null);
            const [indisponible, issueInconnue, alerte] = await Promise.all([
              visible('run.save.storageUnavailable'),
              visible('run.save.storageOutcomeUnknown'),
              alertes
                .first()
                .isVisible()
                .catch(() => null),
            ]);
            console.error(
              'runax:qa-panne-journal',
              JSON.stringify({
                stockage: base.env.RUNAX_STOCKAGE,
                langue,
                projet: testInfo.project.name,
                soumissions,
                clicMs: Math.round(performance.now() - debutClic),
                posts: [...posts.values()].map(({ debut, statut, finMs, echec }) => ({
                  statut: statut ?? null,
                  finMs: finMs ?? null,
                  echec: echec === true,
                  ageMs: Math.round(performance.now() - debut),
                })),
                alerte,
                indisponible,
                issueInconnue,
              }),
            );
          } catch {
            // Un diagnostic indisponible ne masque jamais l'échec initial.
          }
          throw erreur;
        } finally {
          page.off('request', observerPost);
          page.off('response', observerReponse);
          page.off('requestfinished', observerFin);
          page.off('requestfailed', observerEchec);
        }
        for (const [nom, valeur] of Object.entries(champs))
          await expect(cible.locator(`[name="${nom}"]`)).toHaveValue(valeur);
        expect(soumissions).toBe(1);
      } finally {
        await base.reprendre();
      }
      expect(await stockage.lire((d) => d.sorties.deAuteur(id))).toEqual([]);
      expect(soumissions).toBe(1);
      await bouton.click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(titre);
      expect(soumissions).toBe(2);
      expect(await stockage.lire((d) => d.sorties.deAuteur(id))).toEqual([
        expect.objectContaining({ titre, distanceM: 2500, dureeS: 750 }),
      ]);
      await contexte.close();
      contextes.pop();
    }
  } finally {
    try {
      try {
        for (const contexte of contextes) await contexte.close();
      } finally {
        await serveur?.fermer();
      }
    } finally {
      try {
        await base?.fermer();
      } finally {
        await rm(dossier, { recursive: true, force: true });
      }
    }
  }
});
