/** Une adresse sans page répond 404 avec une page écrite par le serveur ; une page qui existe n'est jamais prise pour elle. */
import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contenus } from '@/lib/contenu';
import { adresseInconnue, pageTraduite } from '@/lib/i18n/pages';
import { sitePages } from '@/lib/navigation';

const DEUX = ['fr', 'en'] as const;

/** Adresses des pages et des téléchargements écrits dans app/, sauf les interfaces de app/api, hors du proxy. */
const routes = readdirSync('app', { recursive: true, encoding: 'utf8' })
  .map((chemin) => chemin.replaceAll('\\', '/'))
  .filter((chemin) => /(?:^|\/)(?:page|route)\.tsx?$/.test(chemin) && !/^api\/|\[\.\.\./.test(chemin))
  .map((chemin) => `/${chemin.replace(/\/?(?:page|route)\.tsx?$/, '')}`);

/** Un segment variable reçoit une valeur quelconque. */
const visite = (route: string) => route.replace(/\[[^\]]+\]/g, 'exemple-1');

describe('adresse sans page', () => {
  it('aucune page de l’application ni du contenu n’est prise pour une adresse inconnue', () => {
    expect(routes.length).toBeGreaterThan(80);
    const pages = [...new Set([...routes, ...contenus.map((c) => c.href), ...sitePages.map((p) => p.href)])];
    expect(pages.filter((page) => adresseInconnue(visite(page), DEUX))).toEqual([]);
    expect(pages.filter((page) => adresseInconnue(visite(page), ['fr']))).toEqual([]);
  });

  it('en anglais, une page est inconnue tant qu’elle n’est pas traduite, ou que l’anglais n’est pas publié', () => {
    for (const route of routes) {
      const adresse = `/en${route === '/' ? '' : visite(route)}`;
      expect(adresseInconnue(adresse, DEUX), adresse).toBe(!pageTraduite('en', visite(route)));
      expect(adresseInconnue(adresse, ['fr']), adresse).toBe(true);
    }
  });

  it.each([
    '/cette-page-nexiste-pas',
    '/apprendre/cours/inconnu',
    '/mon-espace/inconnue',
    '/clubs/a/b/c',
    '/en/inconnue',
  ])('%s est inconnue', (adresse) => expect(adresseInconnue(adresse, DEUX)).toBe(true));

  it('les fichiers, les interfaces et l’administration restent jugés par leur route', () => {
    for (const adresse of [
      '/sw.js',
      '/icones/absente.png',
      '/challenges/exemple/partage.png',
      '/administration/inconnue',
      // Hors du proxy : le statut 404 n'y serait jamais posé.
      '/api/inconnue',
      '/apiculture',
    ]) {
      expect(adresseInconnue(adresse, DEUX), adresse).toBe(false);
    }
  });
});
