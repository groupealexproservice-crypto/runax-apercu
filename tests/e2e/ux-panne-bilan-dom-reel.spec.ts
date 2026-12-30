/** UX bilan : vraie indisponibilité du seul stockage dédié.
 * Harnais validé du journal (be367624) reproduit à l’identique dans ce lot autonome pour ne pas modifier son spec figé.
 * Une extraction commune ultérieure est possible après rapprochement coordonné.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createConnection, createServer, type Server, type Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as attendre } from 'node:timers/promises';
import { expect, test, type BrowserContext } from '@playwright/test';
import pg from 'pg';
import { POLITIQUE_VERSION } from '../../lib/domain/comptes';
import { TEXTES_CONSENTEMENT } from '../../lib/domain/consentements';
import { getT } from '../../lib/i18n/messages';
import { textesConfidentialite } from '../../lib/i18n/textes/confidentialite';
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

test('UX bilan récupération : vraie panne, conservation DOM, reprise volontaire ou retrait intervenu, FR/EN', async ({
  browser,
}, testInfo) => {
  test.setTimeout(150_000);
  const dossier = await mkdtemp(join(tmpdir(), 'runax-panne-bilan-e2e-'));
  let base: BaseEssai | undefined;
  let serveur: Awaited<ReturnType<typeof demarrer>> | undefined;
  const contextes: BrowserContext[] = [];
  try {
    base = await basePourPanne(dossier);
    serveur = await demarrer(dossier, base.env);
    const { stockage } = base;
    for (const langue of ['fr', 'en'] as const) {
      const prefix = langue === 'en' ? '/en' : '';
      const pageBilan = prefix + '/mon-espace/recuperation';
      // Un compte fictif par variante : le retrait ne touche aucune donnée réelle, ni le bilan réussi de l'autre cas.
      for (const retirerAvantReessai of [false, true]) {
        const id = randomUUID();
        const instant = new Date();
        const membre = {
          ...usagerDeTest(id, `test-bilan-${randomBytes(4).toString('hex')}`, instant.toISOString()),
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
        await page.goto(pageBilan);
        await expect(page.locator('html')).toHaveAttribute('lang', langue === 'en' ? 'en-CA' : 'fr-CA');
        await refuserTemoins(page, langue === 'en' ? 'Reject all' : 'Tout refuser');
        const cible = page.locator('form').filter({ has: page.locator('select[name="fatigue"]') });
        const section = page.locator('section[aria-labelledby="bilan-du-jour"]');
        await expect(cible).toHaveCount(0);
        expect(await stockage.lire((d) => d.consentements.de(id))).toEqual([]);
        // Geste volontaire sur le texte présenté dans la langue réelle, pas d'accord injecté dans une fixture.
        const accordForm = section.locator('form').filter({ has: page.locator('input[name="accord"]') });
        const texteAccord = textesConfidentialite[langue].accordRecuperation;
        await accordForm.getByRole('checkbox').check();
        await accordForm.getByRole('button', { name: texteAccord.donner, exact: true }).click();
        await expect(cible).toBeVisible();
        const accordsAvant = await stockage.lire((d) => d.consentements.de(id));
        expect(accordsAvant).toHaveLength(1);
        expect(accordsAvant[0]).toMatchObject({
          type: 'recuperation',
          version: TEXTES_CONSENTEMENT.recuperation.version,
          langue,
          retireLe: null,
        });

        const note = 'Note entièrement fictive ' + randomBytes(3).toString('hex');
        const champs = { fatigue: '3', qualite: '4', sommeil: '7:30', note };
        await cible.locator('select[name="fatigue"]').selectOption(champs.fatigue);
        await cible.locator('select[name="qualite"]').selectOption(champs.qualite);
        await cible.locator('input[name="sommeil"]').fill(champs.sommeil);
        await cible.locator('textarea[name="note"]').fill(champs.note);
        const bouton = cible.locator('button[type="submit"]');
        await expect(bouton).toBeEnabled();
        const rienEnNavigateur = async () => {
          // Ne journaliser/renvoyer aucune valeur de stockage ou de cookie : seulement un booléen.
          const trace = await page.evaluate((marqueur) => {
            const contient = (s: Storage) =>
              Array.from({ length: s.length }, (_, i) => s.key(i) ?? '').some(
                (cle) => cle.includes(marqueur) || (s.getItem(cle) ?? '').includes(marqueur),
              );
            return contient(localStorage) || contient(sessionStorage);
          }, note);
          expect(trace).toBe(false);
          expect((await contexte.cookies()).some((cookie) => cookie.value.includes(note))).toBe(false);
        };
        let soumissions = 0;
        page.on('request', (requete) => {
          if (requete.method() === 'POST' && new URL(requete.url()).pathname.endsWith('/mon-espace/recuperation')) {
            soumissions++;
          }
        });
        expect(await stockage.lire((d) => d.bilansRecuperation.deAthlete(id))).toEqual([]);
        // Le consentement n'est pas le formulaire en panne : seule la connexion au stockage du serveur jetable est coupée.
        await base.interrompre();
        try {
          if (base.env.RUNAX_STOCKAGE === 'postgres') {
            expect(await stockage.lire((d) => d.bilansRecuperation.deAthlete(id))).toEqual([]);
          }
          await bouton.click();
          await expect(
            section.getByRole('alert').filter({ hasText: getT(langue)('forms.storageUnavailable') }),
          ).toBeVisible();
          for (const [nom, valeur] of Object.entries(champs)) {
            await expect(cible.locator(`[name="${nom}"]`)).toHaveValue(valeur);
          }
          await rienEnNavigateur();
          expect(soumissions).toBe(1);
        } finally {
          await base.reprendre();
        }
        expect(await stockage.lire((d) => d.bilansRecuperation.deAthlete(id))).toEqual([]);
        expect(await stockage.lire((d) => d.consentements.de(id))).toEqual(accordsAvant);
        expect(soumissions).toBe(1);

        if (retirerAvantReessai) {
          // Second onglet du même compte fictif : véritable retrait exprès de l'accord, pendant que l'ancien formulaire
          // reste affiché. Aucun bilan n'existait en base pour ce compte, donc aucun bilan réel ou fictif à effacer.
          const autre = await contexte.newPage();
          try {
            await autre.goto(prefix + '/mon-espace/confidentialite');
            await expect(autre.locator('html')).toHaveAttribute('lang', langue === 'en' ? 'en-CA' : 'fr-CA');
            await autre.getByRole('button', { name: texteAccord.retirer, exact: true }).click();
            await expect(autre.getByRole('button', { name: texteAccord.retirer, exact: true })).toHaveCount(0);
          } finally {
            await autre.close();
          }
          const retiresAvant = await stockage.lire((d) => d.consentements.de(id));
          expect(retiresAvant).toHaveLength(1);
          expect(retiresAvant[0]).toMatchObject({ id: accordsAvant[0]!.id, causeFin: 'retrait' });
          expect(retiresAvant[0]?.retireLe).not.toBeNull();
          await bouton.click();
          await expect(
            section.getByRole('alert').filter({ hasText: getT(langue)('recovery.consentRequired') }),
          ).toBeVisible();
          expect(soumissions).toBe(2);
          expect(await stockage.lire((d) => d.bilansRecuperation.deAthlete(id))).toEqual([]);
          expect(await stockage.lire((d) => d.consentements.de(id))).toEqual(retiresAvant);
          await rienEnNavigateur();
          // La page relue ne propose plus le formulaire avant nouvel accord volontaire.
          await page.reload();
          await expect(cible).toHaveCount(0);
          await expect(section.locator('input[name="accord"]')).toBeVisible();
        } else {
          await bouton.click();
          await expect(section.getByRole('status').filter({ hasText: getT(langue)('recovery.saved') })).toBeVisible();
          expect(soumissions).toBe(2);
          expect(await stockage.lire((d) => d.bilansRecuperation.deAthlete(id))).toEqual([
            expect.objectContaining({
              fatigue: 3,
              qualiteSommeil: 4,
              sommeilMin: 450,
              note,
              consentementId: accordsAvant[0]!.id,
            }),
          ]);
          expect(await stockage.lire((d) => d.consentements.de(id))).toEqual(accordsAvant);
          await rienEnNavigateur();
        }
        await contexte.close();
        contextes.pop();
      }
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
