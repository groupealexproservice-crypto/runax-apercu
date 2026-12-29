import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locale } from '@/lib/i18n/locales';

/**
 * Référencement prêt pour le domaine officiel, et fermé par défaut. Une règle par essai ; ce que les pages publiées en
 * montrent vraiment est lu dans tests/e2e/referencement.spec.ts.
 */
const DOMAINE = 'https://runax.ca';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/serveur/campagnes', () => ({ catalogueCampagnes: async () => [] }));
vi.mock('@/lib/serveur/stages', () => ({ catalogueStages: async () => [] }));

/** Le site tel qu'il démarre avec ces réglages : `lib/config.ts` lit l'environnement au chargement. */
async function siteAvec(reglages: Record<string, string>) {
  for (const [nom, valeur] of Object.entries(reglages)) vi.stubEnv(nom, valeur);
  const [plan, robots, image] = await Promise.all([
    import('@/app/sitemap'),
    import('@/app/robots'),
    import('@/app/partage.png/route'),
  ]);
  return { plan: plan.default, robots: robots.default, image: image.GET };
}

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', DOMAINE);
  vi.stubEnv('NEXT_PUBLIC_INDEXABLE', undefined);
  vi.stubEnv('RUNAX_LANGUES', 'fr,en');
});
afterEach(() => vi.unstubAllEnvs());

describe('indexation', () => {
  it('fermée tant que personne ne l’ouvre : tout est interdit, le plan du site est vide', async () => {
    const { plan, robots } = await siteAvec({});
    expect(robots()).toEqual({ rules: [{ userAgent: '*', disallow: '/' }] });
    expect(await plan()).toEqual([]);
  });

  it('ouverte, chaque adresse du plan du site et de robots.txt est sur le domaine officiel, une seule fois', async () => {
    const { plan, robots } = await siteAvec({ NEXT_PUBLIC_INDEXABLE: 'true' });
    const entrees = await plan();
    const adresses = entrees.map(({ url }) => url);
    expect(adresses.length).toBeGreaterThan(50);
    expect(new Set(adresses).size).toBe(adresses.length);
    const liees = entrees.flatMap(({ alternates }) => Object.values(alternates?.languages ?? {}));
    for (const adresse of [...adresses, ...liees]) expect(new URL(String(adresse)).origin).toBe(DOMAINE);
    // Une version liée est elle-même au plan : sinon un moteur ignore le lien.
    for (const adresse of liees) expect(adresses).toContain(adresse);
    expect(robots().sitemap).toBe(`${DOMAINE}/sitemap.xml`);
  });
});

/** Formes d'un dessin SVG, sans les couleurs : ce qui ne doit jamais changer dans le logo. */
const formes = (svg: string) =>
  [...svg.matchAll(/<(?:circle|rect|path|g)\b[^>]*>/g)].map(([balise]) =>
    balise.replace(/ (?:fill|stroke)="[^"]*"/g, ''),
  );

describe('image de partage', () => {
  const dimensions = (octets: Buffer) => [octets.readUInt32BE(16), octets.readUInt32BE(20)];

  it('un PNG de 1 200 × 630 par langue servie ; toute autre langue rend l’image française', async () => {
    const { image } = await siteAvec({});
    const lire = async (suite: string) => {
      const reponse = await image(new Request(`${DOMAINE}/partage.png${suite}`));
      expect(reponse.headers.get('content-type')).toBe('image/png');
      return Buffer.from(await reponse.arrayBuffer());
    };
    const [francaise, anglaise, inconnue] = [await lire(''), await lire('?langue=en'), await lire('?langue=xx')];
    for (const octets of [francaise, anglaise]) expect(dimensions(octets)).toEqual([1200, 630]);
    expect(anglaise.equals(francaise)).toBe(false);
    expect(inconnue.equals(francaise)).toBe(true);
  });

  it('porte le logo officiel, tracés inchangés', async () => {
    const { LogoDImage } = await import('@/components/partage/ImageDuSite');
    const source = /base64,([^"]+)"/.exec(renderToStaticMarkup(LogoDImage({ largeur: 360 })))?.[1] ?? '';
    const dessin = Buffer.from(source, 'base64').toString('utf8');
    expect(formes(dessin)).toEqual(formes(readFileSync('docs/archives/runax-logo-officiel.svg', 'utf8')));
    expect(formes(dessin).length).toBeGreaterThan(10);
    expect(dessin).not.toContain('currentColor');
  });

  it.each(['fr', 'en'] satisfies Locale[])('est celle de toute page qui n’a pas la sienne (%s)', async (langue) => {
    const { apercuDePartage } = await import('@/lib/seo');
    const { signatureDe } = await import('@/lib/ecosysteme/marque');
    expect(apercuDePartage(langue).images).toEqual([
      { url: `/partage.png?langue=${langue}`, width: 1200, height: 630, alt: `RUNAX. ${signatureDe(langue)}` },
    ]);
  });
});

describe('données structurées', () => {
  it('chaque adresse est sur le domaine officiel, et le logo annoncé existe', async () => {
    const { siteEtOrganisationJsonLd } = await import('@/lib/donnees-structurees');
    for (const langue of ['fr', 'en'] satisfies Locale[]) {
      const texte = JSON.stringify(siteEtOrganisationJsonLd(DOMAINE, langue));
      const adresses = [...texte.matchAll(/https?:\/\/[^"]+/g)].map(([adresse]) => adresse);
      expect(new Set(adresses.map((adresse) => new URL(adresse).origin))).toEqual(
        new Set(['https://schema.org', DOMAINE]),
      );
      const logo = adresses.find((adresse) => adresse.endsWith('.png')) ?? '';
      expect(
        readFileSync(`public${new URL(logo).pathname}`)
          .subarray(1, 4)
          .toString(),
      ).toBe('PNG');
    }
  });
});
