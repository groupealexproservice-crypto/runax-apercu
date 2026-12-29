/**
 * Ce que le coach lit de la course visée : elle seule, et seulement quand l'athlète la montre. Sans rien à lire, la page
 * dit la même phrase, que l'athlète n'ait pas de course ou qu'elle ne soit pas partagée. Vraie page, vrais services et
 * stockage réel ; données fictives.
 */
import { createElement } from 'react';
import { renderToReadableStream } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChampsObjectif } from '@/lib/domain/objectifs';
import type { Locale } from '@/lib/i18n/locales';
import { textesEspaceCoach } from '@/lib/i18n/textes/espace-coach';
import type { OptionsStockage, Stockage } from '@/lib/serveur/depots';
import { textes } from './pages-rendues';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const [A, COACH, SUIVI] = ['visee-a', 'visee-coach', 'suivi-visee'] as const;
const RIEN = {
  fr: 'Aucune course visée à lire ici : l’athlète n’en a pas noté, ou ne la partage pas avec vous.',
  en: 'No target race to read here: the athlete has not entered one, or does not share it with you.',
} as const;

const etat = vi.hoisted(() => ({ langue: 'fr' as Locale, stockage: null as Stockage | null }));

vi.mock('@/lib/i18n/serveur', () => ({
  langueDeLaRequete: async () => etat.langue,
  adresseDansLaLangue: async (href: string) => href,
}));
vi.mock('@/lib/serveur/vue', () => ({ exigerUsager: async () => ({ id: COACH, prenom: '' }) }));
vi.mock('next/navigation', async (original) => ({
  ...(await original<typeof import('next/navigation')>()),
  usePathname: () => '/',
}));
vi.mock('@/lib/serveur/depots', async (original) => {
  const reel = await original<typeof import('@/lib/serveur/depots')>();
  return { ...reel, stockageDe: (options?: OptionsStockage) => options?.stockage ?? etat.stockage };
});

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const { default: Page } = await import('@/app/mon-espace/coach/athletes/[id]/page');
const { definirPartagesSuivi } = await import('@/lib/serveur/coaching');
const { ajouterObjectif, objectifsDe } = await import('@/lib/serveur/objectifs');

/** Ce que la page du coach écrit sous le titre de la course visée. */
async function lire(langue: Locale = 'fr'): Promise<string[]> {
  etat.langue = langue;
  const page = await Page({ params: Promise.resolve({ id: SUIVI }), searchParams: Promise.resolve({}) });
  const contenu = createElement(FournisseurLangue, { langue, langues: ['fr', 'en'] }, page);
  const html = await new Response(await renderToReadableStream(contenu)).text();
  const parties = html
    .replaceAll('<!-- -->', '')
    .replace(/[\u00a0\u202f]/g, ' ')
    .split(/<h2[^>]*>/);
  const [, ...lus] = textes(
    parties.find((partie) => partie.startsWith(textesEspaceCoach[langue].suivi.courseLab)) ?? '',
  );
  return lus;
}

export function suiteCoachCourseVisee(fabrique: FabriqueStockage): void {
  describe('la course visée, vue par le coach', () => {
    let base: StockageDeTest;
    let instant: Date;
    /** Chaque écriture une minute après la précédente. */
    const options = () => ({
      stockage: base.stockage,
      maintenant: (instant = new Date(instant.getTime() + 60_000)),
    });
    const viser = (champs: Partial<ChampsObjectif>) =>
      ajouterObjectif(
        A,
        {
          ...{ nature: 'course', titre: 'Nom-secret', note: 'Note-secrète', terrain: null, fuseau: 'America/Montreal' },
          ...{ date: '2027-05-02', distanceM: 10_000, priorite: 'A', objectifS: 2700 },
          ...champs,
        },
        options(),
      );

    beforeEach(async () => {
      instant = new Date('2027-03-10T15:00:00.000Z');
      vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-03-10T22:00:00.000Z') });
      base = await fabrique();
      etat.stockage = base.stockage;
      await insererUsagers(base.stockage, usagerDeTest(A), usagerDeTest(COACH));
      await base.stockage.transaction(async (d) => {
        const debut = instant.toISOString();
        await d.coachs.inserer({ usagerId: COACH, accordeLe: debut, accordeParId: COACH });
        await d.affectations.inserer({
          ...{ id: SUIVI, coachId: COACH, athleteId: A, statut: 'active' },
          ...{ proposeeLe: debut, proposeeParId: COACH, repondueLe: debut, termineeLe: null },
        });
      });
    });
    afterEach(async () => {
      vi.useRealTimers();
      etat.stockage = null;
      await base.fermer();
    });

    it('sans course, ou avec une course non partagée, la phrase est la même et n’affirme ni l’une ni l’autre', async () => {
      const sansCourse = { fr: await lire('fr'), en: await lire('en') };
      expect(sansCourse.fr.at(-1)).toBe(RIEN.fr);
      expect(sansCourse.en.at(-1)).toBe(RIEN.en);
      await viser({});
      const { coach, objectifs } = await objectifsDe(A, options());
      expect([coach, objectifs.length]).toEqual([{ voitLaCourse: false }, 1]);
      expect({ fr: await lire('fr'), en: await lire('en') }).toEqual(sansCourse);
    });

    it('partagée, la course du laboratoire se lit seule ; le choix retiré, la page redit la même phrase', async () => {
      await viser({});
      await viser({ date: '2027-09-12', distanceM: 21_097.5, objectifS: 6300 });
      await viser({ date: '2027-04-11', distanceM: 5000, priorite: 'B', objectifS: 1200 });
      await definirPartagesSuivi(A, SUIVI, ['objectif'], options());
      const lus = await lire();
      expect(lus).toContain('2 mai 2027 · 10 km · 45:00');
      expect(lus[0]).toContain('Une seule course se lit ici : celle que suit le laboratoire de performance.');
      expect(lus.join(' ')).not.toMatch(/secr|septembre|avril|21,1|1:45:00|20:00/);
      expect(lus).not.toContain(RIEN.fr);
      await definirPartagesSuivi(A, SUIVI, [], options());
      expect((await lire()).at(-1)).toBe(RIEN.fr);
    });
  });
}
