/**
 * `npm run courriels:apercu` : la vraie commande, lancée avec les réglages d'un serveur qui envoie et qui a une base.
 * Elle écrit ses pages dans le dossier choisi, n'envoie rien, et ne touche ni à la base ni aux données du serveur.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { COURRIELS, languesDe } from '../../scripts/courriels-exemples';
import { demarrerCapteur } from '../partages/capteur-smtp';

const EXPEDITEUR = 'RUNAX <ne-pas-repondre@courriel.runax.example>';
let temporaire = '';
let capteur: Awaited<ReturnType<typeof demarrerCapteur>>;

beforeEach(async () => {
  temporaire = await mkdtemp(path.join(os.tmpdir(), 'runax-apercu-'));
  capteur = await demarrerCapteur();
});
afterEach(async () => {
  await capteur.fermer();
  await rm(temporaire, { recursive: true, force: true });
});

const donnees = () => path.join(temporaire, 'donnees-du-serveur');

/** Lance la commande sans bloquer ce processus : le capteur doit pouvoir répondre si elle tentait d'envoyer. */
function lancer(...arguments_: string[]): Promise<{ code: number | null; sortie: string }> {
  const processus = spawn('npm', ['run', '--silent', 'courriels:apercu', '--', ...arguments_], {
    env: {
      ...process.env,
      NEXT_PUBLIC_SITE_URL: 'https://runax.example',
      RUNAX_LANGUES: 'fr,en',
      RUNAX_COURRIEL_EXPEDITEUR: EXPEDITEUR,
      RUNAX_COURRIEL_MODE: 'smtp',
      RUNAX_COURRIEL_DOMAINES_AUTORISES: 'example.test',
      RUNAX_SMTP_HOTE: '127.0.0.1',
      RUNAX_SMTP_PORT: String(capteur.port),
      RUNAX_SMTP_SECURITE: 'aucune',
      RUNAX_STOCKAGE: 'postgres',
      RUNAX_DATABASE_URL: 'postgres://personne@127.0.0.1:1/absente',
      RUNAX_DATA_DIR: donnees(),
    },
  });
  let sortie = '';
  for (const flux of [processus.stdout, processus.stderr]) flux.on('data', (morceau) => (sortie += String(morceau)));
  return new Promise((fin) => processus.on('close', (code) => fin({ code, sortie })));
}

describe('aperçu des courriels', () => {
  it('écrit chaque courriel en français et en anglais, sans rien envoyer ni toucher aux données', async () => {
    const dossier = path.join(temporaire, 'apercu');
    const { code, sortie } = await lancer('--dossier', dossier);
    expect(sortie).toContain('19 courriels écrits, aucun envoyé.');
    expect(code).toBe(0);
    expect(capteur.connexions()).toBe(0);
    expect(existsSync(donnees())).toBe(false);

    const textes = COURRIELS.flatMap((nom) => languesDe(nom).map((langue) => `${nom}.${langue}.txt`));
    const pages = COURRIELS.map((nom) => `${nom}.html`);
    expect((await readdir(dossier)).sort()).toEqual(['index.html', ...pages, ...textes].sort());
    const lire = (nom: string) => readFile(path.join(dossier, nom), 'utf8');
    const sommaire = await lire('index.html');
    for (const page of pages) expect(sommaire).toContain(`href="${page}"`);
    for (const texte of textes) expect(await lire(texte)).toContain(`De : ${EXPEDITEUR}\nÀ : `);

    const francais = await lire('verification.fr.txt');
    expect(francais).toContain('Objet : Confirmez votre adresse courriel RUNAX');
    expect(francais).toContain('https://runax.example/compte/verifier#jeton=');
    const page = await lire('verification.html');
    expect(page).toContain('<div lang="fr">');
    expect(page).toContain('<div lang="en">');
    // Ce qui vient d'un message ou d'un réglage est échappé.
    expect(page).toContain('RUNAX &lt;ne-pas-repondre@courriel.runax.example&gt;');
    // Rien n'est chargé d'ailleurs, et rien ne s'exécute.
    for (const nom of ['index.html', ...pages]) expect(await lire(nom)).not.toMatch(/<script|<img|<link|src=|@import/i);

    // Le même dossier se réécrit.
    expect((await lancer('--dossier', dossier)).code).toBe(0);
  }, 60_000);

  it('refuse un dossier qui contient autre chose, et n’y écrit rien', async () => {
    const dossier = path.join(temporaire, 'photos');
    await mkdir(dossier);
    await writeFile(path.join(dossier, 'famille.txt'), 'à garder');
    const { code, sortie } = await lancer('--dossier', dossier);
    expect(code).toBe(1);
    expect(sortie).toContain('contient déjà autre chose (« famille.txt »)');
    expect(await readdir(dossier)).toEqual(['famille.txt']);
  }, 60_000);

  it('demande un dossier quand il manque', async () => {
    const { code, sortie } = await lancer();
    expect(code).toBe(1);
    expect(sortie).toContain('npm run courriels:apercu -- --dossier <dossier>');
  }, 60_000);
});
