import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locale } from '@/lib/i18n/locales';
import { comparerBlocs, periodesComparables, type SeanceDeBloc } from '@/lib/performance-lab/blocs';
import type * as Journal from '@/lib/serveur/journal';
import { liens, textes, verifierAnglais } from '../partages/pages-rendues';
import { suitePeriodesCoach } from '../partages/periodes-coach';
import { stockageJsonDeTest } from '../partages/stockages';

const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  lues: null as Awaited<ReturnType<typeof Journal.periodesPourCoach>>,
  choix: undefined as unknown,
}));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/i18n/serveur', () => ({
  langueDeLaRequete: async () => etat.langue,
  adresseDansLaLangue: async (href: string) => href,
}));
vi.mock('@/lib/serveur/vue', () => ({ exigerUsager: async () => ({ id: 'coach' }) }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
}));
vi.mock('@/lib/serveur/journal', async (importOriginal) => {
  const reel = await importOriginal<typeof Journal>();
  return {
    ...reel,
    // La page passe par ici ; les suites sur les stockages gardent la vraie lecture.
    periodesPourCoach: (...recus: Parameters<typeof reel.periodesPourCoach>) => {
      if (recus[3]?.stockage) return reel.periodesPourCoach(...recus);
      etat.choix = recus[2];
      return Promise.resolve(etat.lues);
    },
  };
});

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const { default: Page, generateMetadata } = await import('@/app/mon-espace/coach/athletes/[id]/periodes/page');

const course = (date: string, km: number, rpe: number | null = 5): SeanceDeBloc & { id: string } => ({
  ...{ id: `${date}-${km}`, date, sport: 'course', origine: 'saisie', doublonDe: null, rpe },
  ...{ distanceM: km * 1000, dureeS: km * 360 },
});
const JOURNAL = [course('2026-11-10', 10), course('2026-12-08', 14)];
const CHOIX = { debutA: '2026-11-09', debutB: '2026-12-07', semaines: 1 };

describe('périodes lues par un coach', () => {
  it('une période commencée avant le suivi ne se compare pas ; le jour où il commence, si', () => {
    const reserves = (depuis: string | null) => comparerBlocs(JOURNAL, CHOIX, '2026-12-28', depuis).reserves;
    expect(reserves(null)).toEqual([]);
    expect(reserves('2026-11-09')).toEqual([]);
    expect(reserves('2026-11-10')).toEqual(['avant-suivi']);
    expect(periodesComparables(['avant-suivi'])).toBe(false);
    expect(periodesComparables(['effort-incomplet'])).toBe(true);
  });
});

describe('page des périodes d’un athlète', () => {
  const rendre = async (langue: Locale, recherche: Record<string, string> = {}): Promise<string> => {
    etat.langue = langue;
    const page = (await Page({
      params: Promise.resolve({ id: 'suivi' }),
      searchParams: Promise.resolve(recherche),
    })) as ReactNode;
    const html = renderToStaticMarkup(createElement(FournisseurLangue, { langue, langues: ['fr', 'en'] }, page));
    if (langue === 'en') verifierAnglais(html);
    return html.replace(/[\u00a0\u202f]/g, ' ');
  };
  const lire = async (langue: Locale, recherche?: Record<string, string>) =>
    textes(await rendre(langue, recherche)).join(' | ');
  const DEMANDE = { debutA: '2026-11-11', debutB: '2026-12-07', semaines: '1' };

  beforeEach(() => {
    etat.lues = { pseudo: 'test-lea', blocs: comparerBlocs(JOURNAL, CHOIX, '2026-12-28') };
    etat.choix = undefined;
  });

  it('montre les deux périodes et leur écart, puis le chemin du retour', async () => {
    const texte = await lire('fr', DEMANDE);
    expect(etat.choix).toEqual(CHOIX);
    for (const attendu of ['L’entraînement de test-lea', '10 km', '14 km', '+4 km', 'Rien n’est gardé']) {
      expect(texte).toContain(attendu);
    }
    expect(liens(await rendre('fr', DEMANDE))).toContain('/mon-espace/coach/athletes/suivi');
    expect(await lire('en', DEMANDE)).toContain('How test-lea trained');
  });

  it('sans écart quand le suivi n’en couvre qu’une partie, et la page dit pourquoi', async () => {
    etat.lues = { pseudo: 'test-lea', blocs: comparerBlocs(JOURNAL, CHOIX, '2026-12-28', '2026-11-20') };
    const texte = await lire('fr', DEMANDE);
    expect(texte).toContain('commence avant votre suivi');
    expect(texte).not.toContain('+4 km');
    expect(await lire('en', DEMANDE)).toContain('starts before your coaching');
  });

  it('un choix impossible ne demande aucun chiffre, et garde ce qui était écrit', async () => {
    etat.lues = { pseudo: 'test-lea', blocs: null };
    const html = await rendre('fr', { ...DEMANDE, debutB: '2026-11-11' });
    expect(etat.choix).toBeNull();
    expect(html).toContain('aria-invalid');
    expect(html).toContain('value="2026-11-11"');
    expect(html).not.toContain('<table');
  });

  it('reste hors des moteurs de recherche', async () => {
    expect((await generateMetadata()).robots).toEqual({ index: false, follow: false });
  });

  it('n’existe pas sans suivi en cours', async () => {
    etat.lues = null;
    await expect(rendre('fr')).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK;404|NEXT_NOT_FOUND/);
  });
});

describe('JSON', () => suitePeriodesCoach(stockageJsonDeTest));
