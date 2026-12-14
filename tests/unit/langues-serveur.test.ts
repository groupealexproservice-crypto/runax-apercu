import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Langue côté serveur, plan du site et robots.txt selon les langues servies. La configuration et les en-têtes de la
 * requête sont simulés : RUNAX_LANGUES est lu au démarrage (lib/config.ts), l'en-tête est posé par le proxy.
 */
const etat = vi.hoisted(() => ({
  entetes: new Map<string, string>(),
  config: { langues: ['fr'] as string[], indexable: true, siteUrl: 'https://runax.example.test' },
}));

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  headers: async () => ({ get: (nom: string) => etat.entetes.get(nom) ?? null }),
}));
vi.mock('@/lib/config', () => ({ config: etat.config }));

const { langueDeLaRequete, adresseDansLaLangue } = await import('@/lib/i18n/serveur');
const { default: sitemap } = await import('@/app/sitemap');
const { default: robots } = await import('@/app/robots');
const { CHEMINS_HORS_INDEX } = await import('@/lib/seo');

const URL_SITE = etat.config.siteUrl;

beforeEach(() => {
  etat.entetes.clear();
  etat.config.langues = ['fr'];
  etat.config.indexable = true;
});

describe('langue de la requête', () => {
  it('le français sans en-tête, ou pour une langue non servie', async () => {
    expect(await langueDeLaRequete()).toBe('fr');
    etat.entetes.set('x-runax-langue', 'en');
    expect(await langueDeLaRequete()).toBe('fr');
    etat.entetes.set('x-runax-langue', 'de');
    etat.config.langues = ['fr', 'en'];
    expect(await langueDeLaRequete()).toBe('fr');
  });

  it('l’anglais seulement s’il est servi', async () => {
    etat.config.langues = ['fr', 'en'];
    etat.entetes.set('x-runax-langue', 'en');
    expect(await langueDeLaRequete()).toBe('en');
    expect(await adresseDansLaLangue('/')).toBe('/en');
    expect(await adresseDansLaLangue('/apprendre')).toBe('/apprendre');
  });
});

describe('plan du site et robots.txt', () => {
  it('français seul : aucune adresse anglaise, aucune version liée', () => {
    const entrees = sitemap();
    // « /entrainement » commence aussi par « /en » : seul le préfixe entier compte.
    expect(entrees.some((e) => e.url === `${URL_SITE}/en` || e.url.startsWith(`${URL_SITE}/en/`))).toBe(false);
    expect(entrees.every((e) => e.alternates === undefined)).toBe(true);
    expect(entrees.find((e) => e.url === `${URL_SITE}/`)).toBeDefined();
    expect(robots().rules).toEqual([{ userAgent: '*', allow: '/', disallow: [...CHEMINS_HORS_INDEX] }]);
  });

  it('anglais publié : la page traduite figure dans les deux langues, liées entre elles', () => {
    etat.config.langues = ['fr', 'en'];
    const entrees = sitemap();
    const versions = { languages: { 'fr-CA': `${URL_SITE}/`, 'en-CA': `${URL_SITE}/en` } };
    expect(entrees.find((e) => e.url === `${URL_SITE}/`)?.alternates).toEqual(versions);
    expect(entrees.find((e) => e.url === `${URL_SITE}/en`)?.alternates).toEqual(versions);
    // Une page non traduite reste seule, en français.
    expect(entrees.find((e) => e.url === `${URL_SITE}/apprendre`)?.alternates).toBeUndefined();
    expect(entrees.some((e) => e.url === `${URL_SITE}/en/apprendre`)).toBe(false);
    // Une seule entrée de plus qu'en français seul : l'accueil anglais.
    etat.config.langues = ['fr'];
    expect(entrees.length).toBe(sitemap().length + 1);
    etat.config.langues = ['fr', 'en'];
    const regle = robots().rules;
    const interdits = Array.isArray(regle) ? regle[0]?.disallow : regle.disallow;
    expect(interdits).toContain('/compte');
    expect(interdits).toContain('/en/compte');
  });

  it('rien n’est ouvert à l’indexation tant que l’aperçu n’est pas validé', () => {
    etat.config.langues = ['fr', 'en'];
    etat.config.indexable = false;
    expect(sitemap()).toEqual([]);
    expect(robots().rules).toEqual([{ userAgent: '*', disallow: '/' }]);
  });
});
