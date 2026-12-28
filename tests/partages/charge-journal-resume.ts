import { createElement } from 'react';
import { renderToReadableStream } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locale } from '@/lib/i18n/locales';
import type { Stockage } from '@/lib/serveur/depots';
import type { SortieValidee } from '@/lib/domain/sorties';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';
import { textes } from './pages-rendues';

const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  usager: 'ana' as string | null,
  stockage: null as Stockage | null,
}));
vi.mock('@/lib/i18n/serveur', () => ({
  langueDeLaRequete: async () => etat.langue,
  adresseDansLaLangue: async (href: string) => href,
}));
vi.mock('@/lib/serveur/vue', () => ({ usagerCourant: async () => (etat.usager ? { id: etat.usager } : null) }));
vi.mock('@/lib/serveur/journal', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/lib/serveur/journal')>();
  return {
    ...original,
    journalEtActivitesChargeDe: (id: string) => original.journalEtActivitesChargeDe(id, { stockage: etat.stockage! }),
  };
});
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
}));

const { creerSortie, modifierSortie } = await import('@/lib/serveur/journal');
const { FournisseurLangue } = await import('@/components/i18n/Langue');
const { default: Page } = await import('@/app/espaces/performance/page');

const COURSE: SortieValidee = {
  date: '2026-12-27',
  type: 'facile',
  sport: 'course',
  terrain: null,
  titre: 'Course actuelle',
  distanceM: 5000,
  dureeS: 1800,
  deniveleM: null,
  notes: '',
  ressenti: '',
  rpe: 5,
};
const MARCHE: SortieValidee = {
  ...COURSE,
  date: '2026-12-21',
  sport: 'marche',
  titre: 'Marche actuelle',
  distanceM: 2500,
  rpe: null,
};
const PRECEDENTE: SortieValidee = { ...COURSE, date: '2026-12-20', titre: 'Course précédente', rpe: 10 };

async function rendre(langue: Locale, usager: string | null = 'ana') {
  etat.langue = langue;
  etat.usager = usager;
  const stream = await renderToReadableStream(
    createElement(FournisseurLangue, { langue, langues: ['fr', 'en'] }, await Page()),
  );
  const html = await new Response(stream).text();
  return textes(html.replace(/[\u00a0\u202f]/g, ' '));
}

export function suiteChargeJournalResume(fabrique: FabriqueStockage): void {
  describe('résumé charge de la semaine civile, rendu de la vraie page et stockage réel', () => {
    let base: StockageDeTest;
    const options = () => ({ stockage: base.stockage, maintenant: new Date('2026-12-27T15:00:00Z') });
    const ajouter = (s: SortieValidee, origine: 'saisie' | 'fichier' | 'strava' = 'saisie', id = 'ana') =>
      creerSortie(id, s, origine, options());
    beforeEach(async () => {
      base = await fabrique();
      etat.stockage = base.stockage;
      await insererUsagers(base.stockage, usagerDeTest('ana'), usagerDeTest('bo'));
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-12-28T03:00:00Z')); // Montréal : dimanche 27.
    });
    afterEach(async () => {
      vi.useRealTimers();
      await base.fermer();
    });

    it('vide, aucune charge artificielle, et visite non connectée sans résumé', async () => {
      expect(await rendre('fr')).toContain('Durée enregistrée (toutes activités admissibles) : 0:00.');
      expect(await rendre('en')).toContain('Estimated RPE load (points): no activity eligible for calculation.');
      expect(await rendre('en')).toContain('Activities with calculable load: 0/0.');
      expect(await rendre('fr', null)).not.toContain('Durée enregistrée (toutes activités admissibles) : 0:00.');
    });

    it('partielle, complète, retirée, indisponible après relecture, et compte B isolé', async () => {
      await ajouter(PRECEDENTE);
      const marche = await ajouter(MARCHE);
      const course = await ajouter(COURSE, 'fichier');
      const copie = await ajouter({ ...COURSE, titre: 'Copie de la course' });
      await ajouter({ ...COURSE, dureeS: 60, rpe: 10 }, 'saisie', 'bo');
      let fr = await rendre('fr');
      expect(fr).toContain('Durée enregistrée (toutes activités admissibles) : 1:00:00.');
      expect(fr).toContain('Charge RPE estimée (points) : 150 (charge partielle connue).');
      expect(fr).toContain('Activités avec charge calculable : 1/2.');
      expect(await rendre('en')).toContain('Estimated RPE load (points): 150 (known partial load).');
      await modifierSortie('ana', marche, { ...MARCHE, rpe: 3 }, options());
      expect(await rendre('en')).toContain('Estimated RPE load (points): 240.');
      expect(await rendre('fr')).toContain('Activités avec charge calculable : 2/2.');
      await modifierSortie('ana', marche, MARCHE, options());
      expect(await rendre('fr')).toContain('Charge RPE estimée (points) : 150 (charge partielle connue).');
      await modifierSortie('ana', course, { ...COURSE, rpe: null }, options());
      // La copie porte encore l'effort que la personne a noté : il compte, une seule fois.
      expect(await rendre('fr')).toContain('Charge RPE estimée (points) : 150 (charge partielle connue).');
      await modifierSortie('ana', copie, { ...COURSE, titre: 'Copie de la course', rpe: null }, options());
      fr = await rendre('fr');
      expect(fr).toContain('Charge RPE estimée (points) : charge indisponible.');
      expect(fr).toContain('Activités avec charge calculable : 0/2.');
      expect(fr).toContain('Durée enregistrée (toutes activités admissibles) : 1:00:00.');
      expect(await rendre('en', 'bo')).toContain('Estimated RPE load (points): 10.');
      expect(await rendre('en', 'bo')).toContain('Activities with calculable load: 1/1.');
    });

    it('une sortie Strava seule ne nourrit pas le nouveau résumé et ne masque pas une saisie autorisée', async () => {
      await ajouter({ ...COURSE, rpe: 10 }, 'strava');
      expect(await rendre('en')).toContain('Estimated RPE load (points): no activity eligible for calculation.');
      expect(await rendre('en')).toContain('Recorded duration (all eligible activities): 0:00.');
      await ajouter(COURSE);
      expect(await rendre('fr')).toContain('Charge RPE estimée (points) : 150.');
      expect(await rendre('fr')).toContain('Activités avec charge calculable : 1/1.');
      expect(await rendre('fr')).toContain('Durée enregistrée (toutes activités admissibles) : 30:00.');
    });

    it('zéro mesuré par arrondi existant, puis changement de lundi Montréal', async () => {
      await ajouter({ ...COURSE, dureeS: 1, rpe: 1 });
      expect(await rendre('fr')).toContain('Charge RPE estimée (points) : 0.');
      expect(await rendre('fr')).toContain('Activités avec charge calculable : 1/1.');
      vi.setSystemTime(new Date('2026-12-28T05:00:00Z')); // lundi 00:00 à Montréal.
      expect(await rendre('en')).toContain('Estimated RPE load (points): no activity eligible for calculation.');
      expect(await rendre('en')).toContain('Recorded duration (all eligible activities): 0:00.');
    });
  });
}
