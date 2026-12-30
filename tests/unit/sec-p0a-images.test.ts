/**
 * Verdict SEC-P0-A, images (docs/securite/acces-autrui.md) : chaque image que le serveur dessine, sur le jeu marqué. Elle ne
 * contient que ce qu'un visiteur lit déjà : le titre d'un challenge publié. Rien d'un membre, rien d'un brouillon.
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { NOM_FICHIER } from '@/lib/serveur/stockage';
import { donneesDuTexte, jeuHttp } from '../partages/sec-p0a-lecteurs';

const { dossier, dessins } = vi.hoisted(() => {
  // Avant tout import : lib/config.ts lit ces variables une seule fois.
  const dossier = `${process.env.TMPDIR ?? '/tmp'}/runax-images-p0a-${process.pid}`;
  vi.stubEnv('RUNAX_DATA_DIR', dossier);
  vi.stubEnv('RUNAX_STOCKAGE', 'json');
  vi.stubEnv('RUNAX_LANGUES', 'fr,en');
  return { dossier, dessins: [] as ReactElement[] };
});
vi.mock('server-only', () => ({}));
vi.mock('next/og', () => ({
  ImageResponse: class {
    constructor(dessin: ReactElement) {
      dessins.push(dessin);
    }
    arrayBuffer = () => Promise.resolve(new ArrayBuffer(8));
  },
}));

const jeu = jeuHttp(new Date());
beforeAll(() => {
  mkdirSync(dossier, { recursive: true });
  writeFileSync(path.join(dossier, NOM_FICHIER), JSON.stringify(jeu.donnees));
});
afterAll(() => {
  vi.unstubAllEnvs();
  rmSync(dossier, { recursive: true, force: true });
});

/** Ce qui est dessiné par une demande, et les données du jeu qui s'y lisent. */
async function dessiner(demande: () => Promise<Response>) {
  dessins.length = 0;
  const { status } = await demande();
  const texte = dessins.map((dessin) => renderToStaticMarkup(dessin)).join(' ');
  return { status, texte, lues: [...donneesDuTexte(texte, jeu, '/').values()] };
}

it.each(['fr', 'en'])(
  'l’image du site et celle de chaque challenge ne montrent rien d’un membre (%s)',
  async (langue) => {
    const site = await import('@/app/partage.png/route');
    const adresse = `http://localhost/partage.png?langue=${langue}`;
    const duSite = await dessiner(() => site.GET(new Request(adresse)));
    expect(duSite).toMatchObject({ status: 200, lues: [] });
    expect(duSite.texte.replace(/<[^>]*>/g, '')).toContain(langue === 'fr' ? 'course à pied' : 'running');

    const challenge = await import('@/app/challenges/[slug]/partage.png/route');
    const vus: string[] = [];
    for (const campagne of jeu.donnees.campagnes!) {
      const params = Promise.resolve({ slug: campagne.slug });
      const { status, lues } = await dessiner(() => challenge.GET(new Request(adresse), { params }));
      vus.push(campagne.statut);
      if (campagne.statut === 'brouillon') expect([status, dessins.length]).toEqual([404, 0]);
      else
        expect([status, lues.map(({ champ, ligne }) => [champ, ligne.id])]).toEqual([
          200,
          [['campagnes.titre', campagne.id]],
        ]);
    }
    expect(new Set(vus)).toEqual(new Set(['brouillon', 'publiee']));
  },
);

it('aucune autre image n’est dessinée par le serveur', () => {
  const fichiers = ['app', 'components', 'lib'].flatMap((racine) =>
    readdirSync(racine, { recursive: true, encoding: 'utf8' }).map((nom) => `${racine}/${nom}`),
  );
  // L'image du récapitulatif (components/recap/ImageRecap.tsx) se dessine dans le navigateur de sa personne.
  const dessine = /from '(next\/og|@\/lib\/serveur\/image-partage|sharp|@napi-rs\/canvas|canvas)'/;
  const vus = fichiers.filter((nom) => /\.(ts|tsx)$/.test(nom) && dessine.test(readFileSync(nom, 'utf8')));
  expect(vus.sort()).toEqual([
    'app/challenges/[slug]/partage.png/route.tsx',
    'app/partage.png/route.tsx',
    'components/campagnes/ImageDuChallenge.tsx',
    'components/partage/ImageDuSite.tsx',
    'lib/serveur/image-partage.tsx',
  ]);
});
