/**
 * Audit d’accessibilité WCAG 2.1 AA des pages principales, bureau et mobile (projets Playwright).
 * N’échoue que sur une nouvelle violation critique absente de audit-accessibilite-base.json,
 * pour ne pas bloquer les autres agents. GROK-49.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { refuserTemoins } from './controles';
import { ouvrirMembre } from './membres';

const PAGES_PUBLIQUES = [
  '/',
  '/espaces',
  '/apprendre',
  '/abonnement',
  '/compte/connexion',
  '/compte/inscription',
  '/faq',
  '/contact',
  '/legal/confidentialite',
  '/communaute',
] as const;

const PAGES_MEMBRE = [
  '/mon-espace',
  '/mon-espace/sorties',
  '/mon-espace/profil',
  '/mon-espace/confidentialite',
  '/mon-espace/plans',
] as const;

interface ViolationAxe {
  id: string;
  impact?: string | null;
  help: string;
  tags: string[];
  nodes: { target: unknown[] }[];
}

interface Releve {
  page: string;
  projet: string;
  violations: { id: string; impact: string; help: string; cibles: string[] }[];
}

const BASE = JSON.parse(
  readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'audit-accessibilite-base.json'), 'utf8'),
) as {
  violations: string[];
};

function cle(projet: string, page: string, id: string, cible: string): string {
  return `${projet} ${page} ${id} ${cible}`;
}

async function analyser(page: Page): Promise<ViolationAxe[]> {
  const resultat = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  return resultat.violations as ViolationAxe[];
}

function ecrireRapport(projet: string, releves: Releve[]): void {
  const dossier = path.join(process.cwd(), 'test-results');
  mkdirSync(dossier, { recursive: true });
  writeFileSync(path.join(dossier, `audit-accessibilite-${projet}.json`), JSON.stringify(releves, null, 2));
}

test.describe('audit accessibilité WCAG 2.1 AA', () => {
  test('pages publiques : aucune nouvelle violation critique', async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    const releves: Releve[] = [];
    const nouvelles: string[] = [];
    await page.goto('/');
    await refuserTemoins(page);
    for (const href of PAGES_PUBLIQUES) {
      const reponse = await page.goto(href);
      expect(reponse?.ok(), href).toBeTruthy();
      const violations = await analyser(page);
      releves.push({
        page: href,
        projet: testInfo.project.name,
        violations: violations.map((v) => ({
          id: v.id,
          impact: v.impact ?? 'inconnu',
          help: v.help,
          cibles: v.nodes.map((n) => n.target.join(' ')),
        })),
      });
      for (const v of violations.filter((x) => x.impact === 'critical')) {
        for (const n of v.nodes) {
          const k = cle(testInfo.project.name, href, v.id, n.target.join(' '));
          if (!BASE.violations.includes(k)) nouvelles.push(k);
        }
      }
    }
    ecrireRapport(`${testInfo.project.name}-public`, releves);
    expect(nouvelles, 'nouvelles violations critiques').toEqual([]);
  });

  test('pages membre : aucune nouvelle violation critique', async ({ browser }, testInfo) => {
    test.setTimeout(120_000);
    const membre = await ouvrirMembre(browser, testInfo, 'a11y');
    const releves: Releve[] = [];
    const nouvelles: string[] = [];
    try {
      for (const href of PAGES_MEMBRE) {
        const reponse = await membre.page.goto(href);
        expect(reponse?.ok(), href).toBeTruthy();
        const violations = await analyser(membre.page);
        releves.push({
          page: href,
          projet: testInfo.project.name,
          violations: violations.map((v) => ({
            id: v.id,
            impact: v.impact ?? 'inconnu',
            help: v.help,
            cibles: v.nodes.map((n) => n.target.join(' ')),
          })),
        });
        for (const v of violations.filter((x) => x.impact === 'critical')) {
          for (const n of v.nodes) {
            const k = cle(testInfo.project.name, href, v.id, n.target.join(' '));
            if (!BASE.violations.includes(k)) nouvelles.push(k);
          }
        }
      }
    } finally {
      await membre.contexte.close();
    }
    ecrireRapport(`${testInfo.project.name}-membre`, releves);
    expect(nouvelles, 'nouvelles violations critiques').toEqual([]);
  });
});
