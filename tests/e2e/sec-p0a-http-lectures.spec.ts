/** SEC-P0-A : parcours des réponses HTTP entières, dans deux stockages et serveurs jetables séparés du harnais. */
import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as attendre } from 'node:timers/promises';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import pg from 'pg';
import { POLITIQUE_VERSION } from '../../lib/domain/comptes';
import { TEXTES_CONSENTEMENT } from '../../lib/domain/consentements';
import { texteMessageAutomatique } from '../../lib/domain/messages-coach';
import { libelleAlerte } from '../../lib/domain/pilotage';
import { ajouterJoursIso, dateDuJour } from '../../lib/domain/validation';
import { creerStockageJson } from '../../lib/serveur/depots/json';
import { creerPoolPostgres, creerStockagePostgres } from '../../lib/serveur/depots/postgres';
import type { Stockage } from '../../lib/serveur/depots/types';
import { DUREE_SESSION_MS, empreinteJeton, NOM_COOKIE, nouveauJeton } from '../../lib/serveur/sessions';
import { creerMagasin } from '../../lib/serveur/stockage';
import { appliquerMigrations } from '../../scripts/db-migrer.mjs';
import { insererUsagers, usagerDeTest } from '../partages/stockages';
import { refuserTemoins } from './controles';

const NOTE = 'HTTP-BILAN-FICTIF-SEC-P0-A';
const MESSAGE_SANTE = 'HTTP-MESSAGE-SANTE-FICTIF-SEC-P0-A';
const ALERTE = 'HTTP-ALERTE-ANCIEN-ACCORD-FICTIF';
const MESSAGE_NEUTRE = 'HTTP-MESSAGE-ORDINAIRE-FICTIF';
const VERSION_ANTERIEURE = '2026-01-01';
const TYPE = 'recuperation' as const;
const CODE = 'fatigue-elevee' as const;
const EXPORT = '/mon-espace/export';
const CONFIDENTIALITE = '/mon-espace/confidentialite';

/** Aucune modification du JSON partagé des parcours. Sur PG, jamais de base autre que locale et jetable. */
async function basePourHttp(dossier: string): Promise<{
  stockage: Stockage;
  env: Record<string, string>;
  fermer: () => Promise<void>;
}> {
  if (process.env.RUNAX_STOCKAGE?.trim() !== 'postgres') {
    const stockage = creerStockageJson(creerMagasin(dossier));
    return { stockage, env: { RUNAX_STOCKAGE: 'json' }, fermer: () => stockage.fermer() };
  }
  const url = process.env.RUNAX_DATABASE_URL?.trim() ?? '';
  const admin = new pg.Client({ connectionString: url });
  if (!url || !['localhost', '127.0.0.1', '::1'].includes(admin.host) || !/_(test|e2e)$/.test(admin.database ?? '')) {
    throw new Error('Le banc HTTP exige une adresse PostgreSQL locale de test.');
  }
  const nom = `runax_http_${randomBytes(6).toString('hex')}_test`;
  const cible = new URL(url);
  cible.pathname = `/${nom}`;
  let cree = false;
  const supprimer = async () => {
    if (cree) await admin.query(`DROP DATABASE ${nom} WITH (FORCE)`);
  };
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE ${nom}`);
    cree = true;
    const migration = new pg.Client({ connectionString: cible.toString() });
    if (migration.database !== nom || !['localhost', '127.0.0.1', '::1'].includes(migration.host)) {
      throw new Error('La base HTTP n’est pas celle créée pour cet essai.');
    }
    await migration.connect();
    try {
      await appliquerMigrations(migration);
    } finally {
      await migration.end();
    }
    const stockage = creerStockagePostgres(creerPoolPostgres(cible.toString()));
    return {
      stockage,
      env: { RUNAX_STOCKAGE: 'postgres', RUNAX_DATABASE_URL: cible.toString() },
      fermer: async () => {
        try {
          await stockage.fermer();
          await supprimer();
        } finally {
          await admin.end();
        }
      },
    };
  } catch (erreur) {
    try {
      await supprimer();
    } finally {
      await admin.end();
    }
    throw erreur;
  }
}

async function portLibre(): Promise<number> {
  const sonde = createServer();
  await new Promise<void>((rendre, refuser) => {
    sonde.once('error', refuser);
    sonde.listen(0, 'localhost', rendre);
  });
  const adresse = sonde.address();
  if (adresse === null || typeof adresse === 'string') throw new Error('Port de test indisponible.');
  await new Promise<void>((rendre, refuser) => sonde.close((e) => (e ? refuser(e) : rendre())));
  return adresse.port;
}

async function arreter(processus: ChildProcess): Promise<void> {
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
  const port = await portLibre();
  // Même origine que les réécritures Next.js (sinon le proxy est traversé une deuxième fois en français).
  // localhost reste strictement local, comme le harnais FR/EN officiel.
  const baseURL = `http://localhost:${port}`;
  const processus = spawn(
    process.execPath,
    [resolve('node_modules/next/dist/bin/next'), 'start', '-H', 'localhost', '-p', String(port)],
    {
      // Pas de configuration réelle héritée : courriels console, aucune tâche automatique, aucun paiement.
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
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  let sorties = '';
  let erreurLancement: Error | undefined;
  processus.once('error', (erreur) => {
    erreurLancement = erreur;
  });
  processus.stdout?.on('data', (texte: Buffer) => (sorties = (sorties + texte.toString()).slice(-8000)));
  processus.stderr?.on('data', (texte: Buffer) => (sorties = (sorties + texte.toString()).slice(-8000)));
  try {
    for (let i = 0; i < 120; i++) {
      if (erreurLancement) throw erreurLancement;
      if (processus.exitCode !== null || processus.signalCode !== null) break;
      try {
        const r = await fetch(baseURL + EXPORT, { redirect: 'manual', signal: AbortSignal.timeout(500) });
        const statut = r.status;
        await r.arrayBuffer();
        if (statut === 401) return { baseURL, fermer: () => arreter(processus) };
      } catch {
        // Serveur en démarrage.
      }
      await attendre(250);
    }
    throw new Error(`Serveur HTTP fictif indisponible : ${sorties}`);
  } catch (erreur) {
    await arreter(processus);
    throw erreur;
  }
}

async function ouvrirDirect(page: Page, chemin: string, statut: number): Promise<string> {
  const reponse = await page.goto(chemin, { waitUntil: 'domcontentloaded' });
  expect(reponse?.status(), chemin).toBe(statut);
  expect(reponse!.headers()['cache-control']).toContain('no-store');
  if (statut === 200) {
    await expect(page.locator('html')).toHaveAttribute('lang', chemin.startsWith('/en/') ? 'en-CA' : 'fr-CA');
  }
  return reponse!.text();
}

test('SEC-P0-A HTTP : changement de version, nouvel accord et retrait sans retour des anciennes données (FR/EN)', async ({
  browser,
}, testInfo) => {
  test.setTimeout(180_000);
  const dossier = await mkdtemp(join(tmpdir(), 'runax-http-p0a-'));
  let base: Awaited<ReturnType<typeof basePourHttp>> | undefined;
  let serveur: Awaited<ReturnType<typeof demarrer>> | undefined;
  const contextes: BrowserContext[] = [];
  const fermerContextes = async () => {
    for (const contexte of contextes.splice(0)) await contexte.close();
  };
  try {
    base = await basePourHttp(dossier);
    const { stockage } = base;
    const maintenant = new Date();
    const jour = ajouterJoursIso(dateDuJour(maintenant), -1);
    const instant = `${jour}T12:00:00.000Z`;
    const suffixe = randomBytes(4).toString('hex');
    const [athlete, coach, tiers] = ['a', 'c', 't'].map((role) => ({
      ...usagerDeTest(randomUUID(), `test-http-${role}-${suffixe}`, instant),
      politiqueVersion: POLITIQUE_VERSION,
    }));
    const a = athlete!;
    const c = coach!;
    const t = tiers!;
    const suivi = randomUUID();
    const accord = {
      id: randomUUID(),
      usagerId: a.id,
      type: TYPE,
      version: TEXTES_CONSENTEMENT[TYPE].version,
      langue: 'fr' as const,
      accordeLe: instant,
      retireLe: null,
      causeFin: null,
    };
    const jetons = [a, c, t].map(() => nouveauJeton());
    await insererUsagers(stockage, a, c, t);
    await stockage.transaction(async (d) => {
      await d.coachs.inserer({ usagerId: c.id, accordeLe: instant, accordeParId: c.id });
      await d.affectations.inserer({
        id: suivi,
        coachId: c.id,
        athleteId: a.id,
        statut: 'active',
        proposeeLe: instant,
        proposeeParId: c.id,
        repondueLe: instant,
        termineeLe: null,
      });
      await d.consentements.inserer(accord);
      await d.bilansRecuperation.enregistrer({
        athleteId: a.id,
        dateBilan: jour,
        fatigue: 5,
        sommeilMin: 300,
        qualiteSommeil: 1,
        note: NOTE,
        saisiLe: instant,
        affectationId: suivi,
        consentementId: accord.id,
      });
      await d.alertesSuivi.inserer({
        id: randomUUID(),
        athleteId: a.id,
        code: CODE,
        detail: ALERTE,
        statut: 'a_valider_coach',
        fenetreFin: jour,
        detecteeLe: instant,
        decideeLe: null,
        affectationId: suivi,
        consentementId: accord.id,
      });
      for (const [texte, alerteCode] of [
        [MESSAGE_SANTE, CODE],
        [MESSAGE_NEUTRE, null],
      ] as const) {
        await d.messagesCoach.inserer({
          id: randomUUID(),
          athleteId: a.id,
          coachId: c.id,
          auteurId: c.id,
          texte,
          creeLe: instant,
          alerteCode,
          affectationId: suivi,
          consentementId: alerteCode ? accord.id : null,
        });
      }
      // L'authentification a ses propres parcours : ici, 3 vraies sessions synthétiques pour tester l'autorisation.
      for (const [i, u] of [a, c, t].entries()) {
        await d.sessions.inserer({
          usagerId: u.id,
          empreinte: empreinteJeton(jetons[i]!),
          creeLe: maintenant.toISOString(),
          expireLe: new Date(maintenant.getTime() + DUREE_SESSION_MS).toISOString(),
        });
      }
    });
    const ouvrir = async () => {
      if (!serveur) throw new Error('Serveur de test absent.');
      const pages: Page[] = [];
      for (const jeton of [...jetons, null]) {
        const contexte = await browser.newContext({
          ...testInfo.project.use,
          baseURL: serveur.baseURL,
          timezoneId: 'America/Montreal',
        });
        contextes.push(contexte);
        if (jeton)
          await contexte.addCookies([{ name: NOM_COOKIE, value: jeton, url: serveur.baseURL, httpOnly: true }]);
        pages.push(await contexte.newPage());
      }
      return pages as [Page, Page, Page, Page];
    };
    const filCoach = `/mon-espace/messages/${a.id}`;
    const filAthlete = `/mon-espace/messages/${c.id}`;
    const suiviCoach = `/mon-espace/coach/athletes/${suivi}`;
    const exporter = async (page: Page, pseudo: string) => {
      const r = await page.request.get(`${EXPORT}?usagerId=${a.id}`, { maxRedirects: 0 });
      expect(r.status()).toBe(200);
      expect(r.headers()['cache-control']).toContain('no-store');
      const contenu = (await r.json()) as {
        compte: { pseudo: string };
        consentements: { version: string; causeFin: string | null }[];
        bilansRecuperation: unknown[];
      };
      expect(contenu.compte.pseudo).toBe(pseudo);
      return contenu;
    };
    serveur = await demarrer(dossier, base.env);
    let pages = await ouvrir();
    const verifierPages = async (accordActuel: boolean, purgee = false) => {
      const [proprietaire, entraineur, autre, visiteur] = pages;
      for (const langue of ['fr', 'en'] as const) {
        const prefixe = langue === 'en' ? '/en' : '';
        const signal = libelleAlerte({ code: CODE, detail: ALERTE }, langue);
        const auto = texteMessageAutomatique(CODE, MESSAGE_SANTE, langue);
        const fil = await ouvrirDirect(entraineur, prefixe + filCoach, 200);
        await expect(entraineur.getByText(MESSAGE_NEUTRE, { exact: true })).toBeVisible();
        await expect(entraineur.getByText(auto, { exact: true })).toHaveCount(accordActuel ? 1 : 0);
        const poste = await ouvrirDirect(entraineur, prefixe + suiviCoach, 200);
        await expect(entraineur.getByText(signal, { exact: true })).toHaveCount(accordActuel ? 1 : 0);
        expect(fil).not.toContain(NOTE);
        expect(poste).not.toContain(NOTE);
        if (!accordActuel) {
          expect(fil).not.toContain(MESSAGE_SANTE);
          expect(poste).not.toContain(ALERTE);
        }
        await ouvrirDirect(proprietaire, prefixe + filAthlete, 200);
        await expect(proprietaire.getByText(MESSAGE_NEUTRE, { exact: true })).toBeVisible();
        await expect(proprietaire.getByText(auto, { exact: true })).toHaveCount(purgee ? 0 : 1);
        for (const chemin of [filCoach, filAthlete, suiviCoach]) {
          const refuse = await ouvrirDirect(autre, prefixe + chemin, 404);
          for (const marque of [NOTE, MESSAGE_SANTE, ALERTE, MESSAGE_NEUTRE]) expect(refuse).not.toContain(marque);
        }
        const posteRefuse = await ouvrirDirect(proprietaire, prefixe + suiviCoach, 404);
        expect(posteRefuse).not.toContain(ALERTE);
        for (const chemin of [filCoach, suiviCoach]) {
          const r = await visiteur.request.get(prefixe + chemin, { maxRedirects: 0 });
          expect(r.status()).toBe(307);
          expect(r.headers()['location']).toContain('/compte/connexion');
          const corps = await r.text();
          for (const marque of [NOTE, MESSAGE_SANTE, ALERTE, MESSAGE_NEUTRE]) expect(corps).not.toContain(marque);
        }
      }
      expect((await visiteur.request.get(EXPORT, { maxRedirects: 0 })).status()).toBe(401);
      const donneesA = await exporter(proprietaire, a.pseudo);
      const donneesC = await exporter(entraineur, c.pseudo);
      const donneesT = await exporter(autre, t.pseudo);
      expect(donneesC.bilansRecuperation).toEqual([]);
      expect(donneesT.bilansRecuperation).toEqual([]);
      expect(JSON.stringify(donneesC)).not.toContain(NOTE);
      expect(JSON.stringify(donneesC)).not.toContain(ALERTE);
      if (accordActuel) expect(JSON.stringify(donneesC)).toContain(MESSAGE_SANTE);
      else expect(JSON.stringify(donneesC)).not.toContain(MESSAGE_SANTE);
      for (const marque of [NOTE, ALERTE, MESSAGE_SANTE, MESSAGE_NEUTRE])
        expect(JSON.stringify(donneesT)).not.toContain(marque);
      expect(JSON.stringify(donneesC)).toContain(MESSAGE_NEUTRE);
      if (!purgee) {
        expect(donneesA.bilansRecuperation).toHaveLength(1);
        for (const marque of [NOTE, MESSAGE_SANTE, ALERTE]) expect(JSON.stringify(donneesA)).toContain(marque);
      } else {
        expect(donneesA.bilansRecuperation).toEqual([]);
        for (const marque of [NOTE, MESSAGE_SANTE, ALERTE]) expect(JSON.stringify(donneesA)).not.toContain(marque);
      }
      return donneesA;
    };

    // Témoin positif avant changement du texte : l'ancien contenu est effectivement présent dans les pages autorisées.
    await verifierPages(true);
    await fermerContextes();
    await serveur.fermer();
    serveur = undefined;
    // Aucun serveur ne peut écrire en même temps : on représente l'accord donné sur la précédente version du texte.
    await stockage.transaction(async (d) => {
      await d.consentements.supprimerDe(a.id);
      await d.consentements.inserer({ ...accord, version: VERSION_ANTERIEURE });
    });
    serveur = await demarrer(dossier, base.env);
    pages = await ouvrir();
    const [proprietaire] = pages;
    const avant = await verifierPages(false);
    expect(avant.consentements).toContainEqual(
      expect.objectContaining({ version: VERSION_ANTERIEURE, causeFin: null }),
    );

    await ouvrirDirect(proprietaire, CONFIDENTIALITE, 200);
    await refuserTemoins(proprietaire);
    await expect(proprietaire.getByText(/Le texte a changé depuis votre accord/)).toBeVisible();
    const donner = proprietaire.getByRole('button', { name: 'Accepter les bilans de récupération' });
    const accepter = async () => {
      await proprietaire.getByLabel(/J’accepte que RUNAX garde mes bilans de récupération/).check();
      await donner.click();
      await expect(proprietaire.getByRole('status').filter({ hasText: 'Accord enregistré.' })).toBeVisible();
    };
    await accepter();
    const renouvelle = await verifierPages(false);
    expect(renouvelle.consentements).toContainEqual(
      expect.objectContaining({
        version: VERSION_ANTERIEURE,
        causeFin: 'renouvellement',
      }),
    );
    expect(renouvelle.consentements).toHaveLength(2);
    await ouvrirDirect(proprietaire, CONFIDENTIALITE, 200);
    await expect(proprietaire.getByRole('row').filter({ hasText: VERSION_ANTERIEURE })).toContainText('Remplacé le');
    await ouvrirDirect(proprietaire, '/en' + CONFIDENTIALITE, 200);
    await expect(proprietaire.getByRole('row').filter({ hasText: VERSION_ANTERIEURE })).toContainText('Replaced on');
    await ouvrirDirect(proprietaire, CONFIDENTIALITE, 200);
    await proprietaire.getByRole('button', { name: 'Retirer l’accord des bilans' }).click();
    await expect(proprietaire.getByRole('status').filter({ hasText: 'Accord retiré. Vos bilans' })).toBeVisible();
    const retire = await verifierPages(false, true);
    expect(retire.consentements).toContainEqual(expect.objectContaining({ causeFin: 'retrait' }));
    await ouvrirDirect(proprietaire, CONFIDENTIALITE, 200);
    await accepter();
    await verifierPages(false, true);
  } finally {
    try {
      await fermerContextes();
    } finally {
      try {
        await serveur?.fermer();
      } finally {
        try {
          await base?.fermer();
        } finally {
          await rm(dossier, { recursive: true, force: true });
        }
      }
    }
  }
});
