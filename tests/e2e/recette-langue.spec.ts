/**
 * Recette servie sur runax.ca : derrière son portail, l'application est lancée par la commande même de la recette, et chaque
 * page garde sa langue. Vu en ligne le 31 décembre 2026 : /en répondait 200, en français. Sans navigateur, une fois par série.
 */
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { request, type Server } from 'node:http';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { commandeNext, creerPortail } from '../../infra/preproduction/railway/recette.mjs';

const DOMAINE = 'recette-fictive.up.railway.app';

async function portLibre(): Promise<number> {
  const sonde = createServer().listen(0, '127.0.0.1');
  await once(sonde, 'listening');
  const { port } = sonde.address() as AddressInfo;
  await new Promise((fini) => sonde.close(fini));
  return port;
}

test('recette : derrière le portail, chaque page garde sa langue', async ({}, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Aucun navigateur ici : un seul gabarit suffit.');
  const dossier = await mkdtemp(join(tmpdir(), 'runax-recette-langue-'));
  const acces = `essai:${randomBytes(24).toString('base64url')}`;
  const backendPort = await portLibre();
  // Aucun réglage de la série (base, courriels, administrateurs) ne passe à ce serveur.
  const machine = Object.entries(process.env).filter(([nom]) => !nom.startsWith('RUNAX_'));
  const next = spawn(process.execPath, commandeNext(backendPort), {
    env: {
      ...Object.fromEntries(machine),
      NODE_ENV: 'production',
      RUNAX_ENVIRONNEMENT: 'essai',
      RUNAX_STOCKAGE: 'json',
      RUNAX_DATA_DIR: dossier,
      RUNAX_LANGUES: 'fr,en',
      RUNAX_COURRIEL_MODE: 'console',
      RUNAX_TACHES_INTERVALLE_S: '0',
      NEXT_PUBLIC_SITE_URL: `https://${DOMAINE}`,
    },
    stdio: 'ignore',
  });
  let portail: Server | undefined;
  try {
    await expect
      .poll(async () => (await fetch(`http://127.0.0.1:${backendPort}/api/sante`).catch(() => null))?.status, {
        timeout: 30_000,
      })
      .toBe(200);
    const digest = createHash('sha256').update(acces).digest();
    const ouvert = creerPortail({ domaine: DOMAINE, digest, backendPort }).listen(0, '127.0.0.1');
    portail = ouvert;
    await once(ouvert, 'listening');
    const { port } = ouvert.address() as AddressInfo;
    const lire = (chemin: string) =>
      new Promise<{ statut?: number; corps: string }>((rendre, refuser) => {
        const headers = {
          host: DOMAINE,
          'x-forwarded-proto': 'https',
          authorization: `Basic ${Buffer.from(acces).toString('base64')}`,
        };
        request({ hostname: '127.0.0.1', port, path: chemin, headers }, (reponse) => {
          let corps = '';
          reponse.setEncoding('utf8').on('data', (bloc: string) => (corps += bloc));
          reponse.on('end', () => rendre({ statut: reponse.statusCode, corps }));
        })
          .on('error', refuser)
          .end();
      });
    for (const [chemin, langue, titre] of [
      ['/', 'fr-CA', 'Apprendre à courir'],
      ['/en', 'en-CA', 'Learn to run'],
      ['/espaces', 'fr-CA', 'Espaces'],
      ['/en/espaces', 'en-CA', 'Spaces'],
    ] as const) {
      const { statut, corps } = await lire(chemin);
      expect(statut, `${chemin} : ${corps.slice(0, 120)}`).toBe(200);
      expect(/<html lang="([^"]+)"/.exec(corps)?.[1], chemin).toBe(langue);
      expect(/<title>([^<]*)/.exec(corps)?.[1], chemin).toContain(titre);
    }
  } finally {
    portail?.close();
    next.kill('SIGKILL');
    if (next.exitCode === null && next.signalCode === null) await once(next, 'exit');
    await rm(dossier, { recursive: true, force: true });
  }
});
