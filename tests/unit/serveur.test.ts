import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { calculFictif, hacherMotDePasse, verifierMotDePasse } from '@/lib/serveur/mots-de-passe';
import { autoriser } from '@/lib/serveur/limitation';
import { donneesVides } from '@/lib/serveur/modele';
import { creerMagasin } from '@/lib/serveur/stockage';

const PHRASE = 'une phrase de passe assez longue';

describe('mots de passe', () => {
  it('accepte le bon mot de passe et refuse un autre', async () => {
    const stocke = await hacherMotDePasse(PHRASE);
    expect(await verifierMotDePasse(PHRASE, stocke)).toBe(true);
    expect(await verifierMotDePasse('une autre phrase de passe', stocke)).toBe(false);
  });

  it('ne garde jamais le mot de passe en clair et sale chaque hachage', async () => {
    const premier = await hacherMotDePasse(PHRASE);
    const second = await hacherMotDePasse(PHRASE);
    expect(premier).not.toContain(PHRASE);
    expect(premier).not.toBe(second);
  });

  it('refuse sans lever d’erreur un hachage stocké de forme inconnue', async () => {
    expect(await verifierMotDePasse(PHRASE, 'n-importe-quoi')).toBe(false);
  });

  it('calcul fictif répond toujours faux', async () => {
    expect(await calculFictif(PHRASE)).toBe(false);
  });
});

describe('limitation des tentatives', () => {
  it('refuse au-delà du maximum dans la fenêtre', () => {
    const cle = `test-maximum-${Math.random()}`;
    expect(autoriser(cle, 2, 1000, 0)).toBe(true);
    expect(autoriser(cle, 2, 1000, 10)).toBe(true);
    expect(autoriser(cle, 2, 1000, 20)).toBe(false);
  });

  it('rouvre quand les tentatives sortent de la fenêtre', () => {
    const cle = `test-fenetre-${Math.random()}`;
    expect(autoriser(cle, 1, 1000, 0)).toBe(true);
    expect(autoriser(cle, 1, 1000, 500)).toBe(false);
    expect(autoriser(cle, 1, 1000, 1001)).toBe(true);
  });

  it('compte chaque clé séparément', () => {
    const une = `test-cle-a-${Math.random()}`;
    const deux = `test-cle-b-${Math.random()}`;
    expect(autoriser(une, 1, 1000, 0)).toBe(true);
    expect(autoriser(deux, 1, 1000, 0)).toBe(true);
  });
});

describe('magasin local', () => {
  let dossier = '';

  beforeEach(async () => {
    dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-test-'));
  });

  afterEach(async () => {
    await rm(dossier, { recursive: true, force: true });
  });

  it('lit un magasin vide tant que le fichier n’existe pas', async () => {
    expect(await creerMagasin(dossier).lire()).toEqual(donneesVides());
  });

  it('conserve les modifications d’une transaction réussie', async () => {
    await creerMagasin(dossier).transaction((d) => {
      d.blocages.push({ auteurId: 'a', cibleId: 'b', creeLe: '2026-01-01T00:00:00.000Z' });
    });
    const relu = await creerMagasin(dossier).lire();
    expect(relu.blocages).toHaveLength(1);
  });

  it('n’écrit rien quand la transaction échoue', async () => {
    const magasin = creerMagasin(dossier);
    await expect(
      magasin.transaction((d) => {
        d.blocages.push({ auteurId: 'a', cibleId: 'b', creeLe: '2026-01-01T00:00:00.000Z' });
        throw new Error('refus volontaire');
      }),
    ).rejects.toThrow('refus volontaire');
    expect((await magasin.lire()).blocages).toHaveLength(0);
  });

  it('refuse un fichier illisible sans jamais l’écraser', async () => {
    const chemin = path.join(dossier, 'donnees.json');
    await writeFile(chemin, '{ pas du json', 'utf8');
    const magasin = creerMagasin(dossier);
    await expect(magasin.lire()).rejects.toThrow(/illisible/);
    await expect(magasin.transaction(() => undefined)).rejects.toThrow(/illisible/);
    expect(await readFile(chemin, 'utf8')).toBe('{ pas du json');
  });

  it('sérialise les transactions simultanées sans perdre de données', async () => {
    const magasin = creerMagasin(dossier);
    await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        magasin.transaction(async (d) => {
          await new Promise((resolve) => setTimeout(resolve, 1));
          d.blocages.push({ auteurId: `auteur-${i}`, cibleId: 'cible', creeLe: '2026-01-01T00:00:00.000Z' });
        }),
      ),
    );
    expect((await magasin.lire()).blocages).toHaveLength(20);
  });

  it('deux magasins du même dossier partagent la file d’écriture (exemplaires multiples du module)', async () => {
    // Next.js compile ce module en plusieurs exemplaires (tâches planifiées, pages, actions) : chacun crée son magasin.
    const taches = creerMagasin(dossier);
    const pages = creerMagasin(dossier);
    await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        (i % 2 === 0 ? taches : pages).transaction(async (d) => {
          await new Promise((resolve) => setTimeout(resolve, 1));
          d.blocages.push({ auteurId: `auteur-${i}`, cibleId: 'cible', creeLe: '2026-01-01T00:00:00.000Z' });
        }),
      ),
    );
    expect((await pages.lire()).blocages).toHaveLength(20);
  });

  it('une transaction qui ne change rien ne réécrit pas le fichier', async () => {
    const magasin = creerMagasin(dossier);
    await magasin.transaction(() => undefined);
    await expect(stat(path.join(dossier, 'donnees.json'))).rejects.toThrow();
    await magasin.transaction((d) => {
      d.blocages.push({ auteurId: 'a', cibleId: 'b', creeLe: '2026-01-01T00:00:00.000Z' });
    });
    const avant = (await stat(path.join(dossier, 'donnees.json'))).mtimeMs;
    await new Promise((resolve) => setTimeout(resolve, 20));
    await magasin.transaction((d) => d.blocages.length);
    expect((await stat(path.join(dossier, 'donnees.json'))).mtimeMs).toBe(avant);
  });
});
