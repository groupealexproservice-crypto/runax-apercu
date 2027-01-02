import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { MenuEspace, PlusSansScript } from '@/components/espace/MenuEspace';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { ESPACES_MEMBRE, espaceDeLaPage, GROUPES_PLUS, groupesDePlus } from '@/lib/navigation-membre';

/** Menu des membres : cinq espaces et « Plus » rangé par usage, sans destination perdue, doublée ni morte. */

const chemin = vi.hoisted(() => ({ actuel: '/mon-espace' }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => chemin.actuel,
}));

/** Les 25 destinations du menu avant les cinq espaces (commit 284f85e), espace coach compris. */
const AVANT = [
  '/mon-espace',
  '/mon-espace/sorties',
  '/mon-espace/performance',
  '/mon-espace/coaching',
  '/mon-espace/messages',
  '/mon-espace/sorties/nouvelle',
  '/mon-espace/sorties/direct',
  '/mon-espace/recap',
  '/mon-espace/pilotage',
  '/mon-espace/intelligence',
  '/mon-espace/plans',
  '/mon-espace/calendrier',
  '/mon-espace/equipement',
  '/mon-espace/academie',
  '/clubs',
  '/mon-espace/notifications',
  '/communaute',
  '/mon-espace/profil',
  '/mon-espace/onboarding',
  '/mon-espace/connexions',
  '/mon-espace/confidentialite',
  '/mon-espace/moderation',
  '/mon-espace/securite',
  '/mon-espace/partenaire',
  '/mon-espace/coach',
];
const AJOUTEES = [
  '/outils/import',
  '/outils',
  '/mon-espace/objectifs',
  '/espaces/camps',
  '/administration',
  '/mon-espace/carriere',
  '/mon-espace/zones',
  '/mon-espace/recuperation',
  '/mon-espace/abonnement',
];
const RESERVEES = ['/mon-espace/coach', '/administration'];
const TOUT = { coach: true, administration: true };

const APP = join(process.cwd(), 'app');
/** Une page écrite dans app/, ou servie par la page des contenus (app/[...slug]). */
const existe = (adresse: string) => existsSync(join(APP, adresse, 'page.tsx')) || adresse === '/outils';

/** Pages de Mon espace sans paramètre d'adresse, d'après les fichiers. */
const pagesDeMonEspace = readdirSync(join(APP, 'mon-espace'), { recursive: true, encoding: 'utf8' })
  .filter((fichier) => fichier.endsWith('page.tsx') && !fichier.includes('['))
  .map((fichier) => `/mon-espace/${fichier}`.replace(/\/page\.tsx$/, ''));

const espaces = ESPACES_MEMBRE.map(({ href }) => href as string);
const liensDe = (reservees: Parameters<typeof groupesDePlus>[0]) =>
  groupesDePlus(reservees).flatMap(({ liens }) => liens.map(({ href }) => href));

/** Adresses d'une partie du menu telle qu'elle s'affiche. */
function adresses(html: string, partie: RegExp): string[] {
  return [...(partie.exec(html)?.[0] ?? '').matchAll(/href="([^"]*)"/g)].map(([, adresse]) => adresse!);
}
const COLONNE = /<details class="menu-plus".*?<\/details>/s;
const VOLET = /<dialog class="volet-plus".*?<\/dialog>/s;

describe('menu des membres', () => {
  it('garde les 25 destinations d’avant, une seule fois chacune, et en ajoute huit', () => {
    const apres = [...espaces, ...liensDe(TOUT)];
    expect(AVANT).toHaveLength(25);
    expect(AVANT.filter((adresse) => !apres.includes(adresse))).toEqual([]);
    expect(new Set(apres).size).toBe(apres.length);
    expect(apres.filter((adresse) => !AVANT.includes(adresse)).sort()).toEqual([...AJOUTEES].sort());
  });

  it('ne montre une page réservée qu’à la personne à qui elle s’ouvre', () => {
    const pourTous = liensDe({});
    expect(liensDe(TOUT).filter((adresse) => !pourTous.includes(adresse))).toEqual(expect.arrayContaining(RESERVEES));
    expect(pourTous.filter((adresse) => RESERVEES.includes(adresse))).toEqual([]);
    expect(liensDe({ coach: true })).toContain('/mon-espace/coach');
    expect(liensDe({ coach: true })).not.toContain('/administration');
  });

  it('un lien s’affiche si, et seulement si, sa page existe', () => {
    for (const { href, aVenir } of GROUPES_PLUS.flatMap(({ liens }) => liens)) {
      const conseil = aVenir ? 'la page est là : retirez `aVenir` dans lib/navigation-membre.ts' : 'lien mort';
      expect(existe(href), `${href}, ${conseil}`).toBe(!aVenir);
    }
    expect(espaces.filter((adresse) => !existe(adresse))).toEqual([]);
  });

  it('aucune page de Mon espace n’est oubliée : elle est dans le menu, ou sous une page qui y est', () => {
    const connues = [...espaces, ...liensDe(TOUT)].filter((adresse) => adresse !== '/mon-espace');
    expect(pagesDeMonEspace.length).toBeGreaterThan(20);
    expect(
      pagesDeMonEspace.filter(
        (page) =>
          page !== '/mon-espace' && !connues.some((adresse) => page === adresse || page.startsWith(`${adresse}/`)),
      ),
      'à ajouter dans lib/navigation-membre.ts',
    ).toEqual([]);
  });

  it('range une page sous un seul espace, et les autres sous « Plus »', () => {
    for (const [page, espace] of [
      ['/mon-espace', 'aujourdhui'],
      ['/mon-espace/plans/abc/calendrier', 'entrainement'],
      ['/mon-espace/objectifs/nouveau', 'entrainement'],
      ['/mon-espace/coach/athletes/abc', 'entrainement'],
      ['/mon-espace/sorties/direct', 'activites'],
      ['/mon-espace/recap/2026-12', 'analyse'],
      ['/mon-espace/recuperation', 'analyse'],
      ['/challenges/un-challenge/reglement', 'communaute'],
      ['/espaces/camps', 'communaute'],
      ['/mon-espace/profil', null],
      ['/mon-espace/securite', null],
      // Le début d'un nom ne suffit pas : « /clubs-amis » n'est pas dans « /clubs ».
      ['/clubs-amis', null],
    ] as const) {
      expect(espaceDeLaPage(page), page).toBe(espace);
    }
    const racines = ESPACES_MEMBRE.flatMap(({ sections }) => [...sections]);
    expect(new Set(racines).size).toBe(racines.length);
  });

  it('sur téléphone, le volet mène aux mêmes pages que la colonne de l’ordinateur, et la liste sans JavaScript aussi', () => {
    for (const reservees of [{}, TOUT]) {
      const html = renderToStaticMarkup(createElement(MenuEspace, reservees));
      expect(adresses(html, COLONNE)).toEqual(liensDe(reservees));
      expect(adresses(html, VOLET)).toEqual(liensDe(reservees));
      const sansScript = renderToStaticMarkup(createElement(PlusSansScript, reservees));
      expect(adresses(sansScript, /<noscript>.*<\/noscript>/s)).toEqual(liensDe(reservees));
    }
  });

  it('chaque groupe porte son nom, et chaque liste le prend', () => {
    const html = renderToStaticMarkup(createElement(MenuEspace));
    const { groupesPlus } = textesEspace.fr;
    for (const nom of Object.values(groupesPlus)) {
      const titres = [...html.matchAll(new RegExp(`<p id="([^"]*)" class="menu-plus__titre">${nom}</p>`, 'g'))];
      // Une fois dans la colonne, une fois dans le volet, chacune avec son identifiant.
      expect(new Set(titres.map(([, id]) => id)).size, nom).toBe(2);
      for (const [, id] of titres) expect(html).toContain(`<ul aria-labelledby="${id}">`);
    }
  });

  it('sur une page hors des cinq espaces, « Plus » est la section en cours', () => {
    const bouton = /<button type="button" aria-haspopup="dialog"[^>]*>/;
    chemin.actuel = '/mon-espace/securite';
    const reglages = renderToStaticMarkup(createElement(MenuEspace));
    expect(bouton.exec(reglages)?.[0]).toContain('aria-current="true"');
    expect(reglages).toContain('<a aria-current="page" href="/mon-espace/securite">');
    chemin.actuel = '/mon-espace';
    expect(bouton.exec(renderToStaticMarkup(createElement(MenuEspace)))?.[0]).not.toContain('aria-current');
  });
});
