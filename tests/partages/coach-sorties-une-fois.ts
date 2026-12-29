/**
 * Une sortie notée à la main, puis importée de la montre, donne deux enregistrements. Le coach et la personne la comptent
 * une fois : nombre de sorties, volume, semaine en cours et dernière sortie disent la même chose. Vraies pages, services et
 * stockage réels, données fictives.
 */
import { createElement, type ReactNode } from 'react';
import { renderToReadableStream } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OrigineSortie, SortieValidee } from '@/lib/domain/sorties';
import type { Locale } from '@/lib/i18n/locales';
import type { OptionsStockage, Stockage } from '@/lib/serveur/depots';
import { cartes, liens, textes } from './pages-rendues';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const [A, COACH, SUIVI] = ['fois-a', 'fois-coach', 'suivi-fois'] as const;
/** Le mercredi 10 mars 2027, à Montréal. */
const [MARDI, MERCREDI] = ['2027-03-09', '2027-03-10'] as const;

const etat = vi.hoisted(() => ({ langue: 'fr' as Locale, acteur: '', stockage: null as Stockage | null }));

vi.mock('@/lib/i18n/serveur', () => ({
  langueDeLaRequete: async () => etat.langue,
  adresseDansLaLangue: async (href: string) => href,
}));
vi.mock('@/lib/serveur/vue', () => {
  const usager = async () => ({ id: etat.acteur, prenom: '' });
  return { exigerUsager: usager, usagerCourant: usager };
});
vi.mock('next/navigation', async (original) => ({
  ...(await original<typeof import('next/navigation')>()),
  usePathname: () => '/',
}));
vi.mock('@/lib/serveur/depots', async (original) => {
  const reel = await original<typeof import('@/lib/serveur/depots')>();
  return { ...reel, stockageDe: (options?: OptionsStockage) => options?.stockage ?? etat.stockage };
});

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const { default: PageAccueil } = await import('@/app/mon-espace/page');
const { default: PageCoach } = await import('@/app/mon-espace/coach/page');
const { default: PageJournal } = await import('@/app/mon-espace/sorties/page');
const { creerSortie, definirPartage, definirSortieDistincte } = await import('@/lib/serveur/journal');
const { definirPartagesSuivi } = await import('@/lib/serveur/coaching');

async function rendre(acteur: string, langue: Locale, page: () => Promise<ReactNode>): Promise<string> {
  etat.acteur = acteur;
  etat.langue = langue;
  const contenu = createElement(FournisseurLangue, { langue, langues: ['fr', 'en'] }, await page());
  const html = await new Response(await renderToReadableStream(contenu)).text();
  return html.replaceAll('<!-- -->', '').replace(/[\u00a0\u202f]/g, ' ');
}

export function suiteCoachSortiesUneFois(fabrique: FabriqueStockage): void {
  describe('une sortie en deux enregistrements compte une fois', () => {
    let base: StockageDeTest;
    let instant: Date;
    const options = () => ({ stockage: base.stockage, maintenant: instant });
    /** Chaque écriture une minute après la précédente : l'ordre d'enregistrement est sûr. */
    const creer = async (origine: OrigineSortie, titre: string, champs: Partial<SortieValidee> = {}) => {
      instant = new Date(instant.getTime() + 60_000);
      const valeur: SortieValidee = {
        ...{ date: MERCREDI, type: 'facile', sport: 'course', terrain: null, titre },
        ...{ distanceM: 10_000, dureeS: 3000, deniveleM: null, notes: '', ressenti: '', rpe: null },
        ...champs,
      };
      return creerSortie(A, valeur, origine, options());
    };
    const suivre = () =>
      base.stockage.transaction(async (d) => {
        const debut = instant.toISOString();
        await d.coachs.inserer({ usagerId: COACH, accordeLe: debut, accordeParId: COACH });
        await d.affectations.inserer({
          ...{ id: SUIVI, coachId: COACH, athleteId: A, statut: 'active' },
          ...{ proposeeLe: debut, proposeeParId: COACH, repondueLe: debut, termineeLe: null },
        });
      });
    /** Ce que le coach lit : le nombre de sorties, le volume, le mercredi de la semaine et la dernière sortie. */
    const resume = async (langue: Locale = 'fr') => {
      const html = await rendre(COACH, langue, () => PageCoach({ searchParams: Promise.resolve({}) }));
      const partie = /<section [^>]*aria-labelledby="resume-titre"[\s\S]*$/.exec(html)?.[0] ?? '';
      const lus = textes(partie);
      const [sorties, volume, mercredi] =
        langue === 'fr'
          ? ['Sorties au journal', 'Volume des 7 derniers jours', 'mercredi']
          : ['Runs in the log', 'Volume over the last 7 days', 'Wednesday'];
      return {
        nombre: lus[lus.indexOf(sorties) - 1],
        volume: lus[lus.indexOf(volume) - 1],
        mercredi: lus[lus.indexOf(mercredi) + 1],
        derniere: liens(partie).find((href) => href.includes('/mon-espace/sorties/')),
      };
    };

    beforeEach(async () => {
      instant = new Date(`${MERCREDI}T15:00:00.000Z`);
      vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${MERCREDI}T22:00:00.000Z`) });
      base = await fabrique();
      etat.stockage = base.stockage;
      await insererUsagers(base.stockage, usagerDeTest(A), usagerDeTest(COACH));
    });
    afterEach(async () => {
      vi.useRealTimers();
      etat.stockage = null;
      await base.fermer();
    });

    it('le coach lit deux sorties, pas trois, et la semaine ne nomme pas deux fois la même', async () => {
      await suivre();
      await creer('saisie', 'Mardi', { date: MARDI, distanceM: 5000, dureeS: 1800 });
      await creer('saisie', 'Notée à la main', { rpe: 5 });
      const montre = await creer('fichier', 'Fichier de la montre');
      const attendu = { nombre: '2', volume: '15 km', mercredi: 'Fichier de la montre' };
      expect(await resume()).toEqual({ ...attendu, derniere: `/mon-espace/sorties/${montre}` });
      expect(await resume('en')).toEqual({ ...attendu, derniere: `/en/mon-espace/sorties/${montre}` });
    });

    it('la dernière sortie est celle que les totaux gardent, même si l’autre a été écrite après', async () => {
      await suivre();
      const montre = await creer('fichier', 'Fichier de la montre');
      await creer('saisie', 'Notée ensuite à la main', { rpe: 5 });
      expect(await resume()).toEqual({
        ...{ nombre: '1', volume: '10 km', mercredi: 'Fichier de la montre' },
        derniere: `/mon-espace/sorties/${montre}`,
      });
    });

    it('la personne dit que ce sont deux sorties : les deux comptent et se nomment', async () => {
      await suivre();
      const saisie = await creer('saisie', 'Le matin');
      const montre = await creer('fichier', 'Le soir');
      await definirSortieDistincte(A, saisie, true, options());
      expect(await resume()).toEqual({
        ...{ nombre: '2', volume: '20 km', mercredi: 'Le soir, Le matin' },
        derniere: `/mon-espace/sorties/${montre}`,
      });
    });

    it('une copie d’avant le suivi, non partagée, ne se devine pas ; partagée, elle ne s’ajoute pas', async () => {
      await creer('fichier', 'Fichier d’avant le suivi');
      await suivre();
      const saisie = await creer('saisie', 'Notée pendant le suivi');
      const seule = {
        ...{ nombre: '1', volume: '10 km', mercredi: 'Notée pendant le suivi' },
        derniere: `/mon-espace/sorties/${saisie}`,
      };
      expect(await resume()).toEqual(seule);
      await definirPartagesSuivi(A, SUIVI, ['journal'], options());
      expect(await resume()).toMatchObject({ nombre: '1', volume: '10 km', mercredi: 'Fichier d’avant le suivi' });
      instant = new Date(instant.getTime() + 60_000);
      await definirPartagesSuivi(A, SUIVI, [], options());
      expect(await resume()).toEqual(seule);
    });

    it('la personne lit le même nombre en tête de son journal, où les deux fiches restent', async () => {
      await creer('saisie', 'Mardi', { date: MARDI });
      await creer('saisie', 'Notée à la main');
      await creer('fichier', 'Fichier de la montre');
      for (const [langue, tete, marque] of [
        ['fr', '2 sorties. ', 'Répète une autre sortie : comptée une fois'],
        ['en', '2 runs. ', 'Repeats another run: counted once'],
      ] as const) {
        const html = await rendre(A, langue, () => PageJournal());
        expect(textes(html).some((texte) => texte.startsWith(tete))).toBe(true);
        expect(cartes(html)).toHaveLength(3);
        expect(textes(html).filter((texte) => texte === marque)).toHaveLength(1);
      }
    });

    /** Ce que la personne lit sur son accueil : ses sorties, celles qu'elle partage, la dernière et celle du jour. */
    const accueil = async (langue: Locale = 'fr') => {
      const html = await rendre(A, langue, () => PageAccueil());
      const lus = textes(html);
      const [titre, derniere] =
        langue === 'fr' ? ['Sorties au journal', 'Dernière sortie'] : ['Runs in your log', 'Latest run'];
      return {
        nombre: lus[lus.indexOf(titre) + 1],
        partagees: lus[lus.indexOf(titre) + 2],
        derniere: lus[lus.indexOf(derniere) + 1],
        fiches: liens(html).filter((href) => /\/mon-espace\/sorties\/[0-9a-f-]{36}$/.test(href)),
      };
    };

    it('l’accueil compte une fois, et montre la fiche que les totaux gardent', async () => {
      const montre = await creer('fichier', 'Fichier de la montre');
      await creer('saisie', 'Notée ensuite à la main');
      const lu = { nombre: '1', derniere: 'Fichier de la montre' };
      expect(await accueil()).toEqual({
        ...{ ...lu, partagees: '0 partagée avec les membres' },
        fiches: [`/mon-espace/sorties/${montre}`, `/mon-espace/sorties/${montre}`],
      });
      expect(await accueil('en')).toMatchObject({ ...lu, partagees: '0 shared with members' });
    });

    it('une sortie partagée par l’un de ses enregistrements compte comme partagée, une seule fois', async () => {
      await creer('saisie', 'Mardi, privée', { date: MARDI });
      const montre = await creer('fichier', 'Fichier de la montre');
      const saisie = await creer('saisie', 'Notée ensuite à la main');
      // Seule la fiche répétée est partagée : la sortie n'est pas privée, et l'accueil le dit.
      await definirPartage(A, saisie, 'membres', true, options());
      expect(await accueil()).toMatchObject({ nombre: '2', partagees: '1 partagée avec les membres' });
      await definirPartage(A, montre, 'membres', true, options());
      expect(await accueil()).toMatchObject({ nombre: '2', partagees: '1 partagée avec les membres' });
      await definirPartage(A, saisie, 'prive', false, options());
      expect(await accueil('en')).toMatchObject({ nombre: '2', partagees: '1 shared with members' });
      await definirPartage(A, montre, 'prive', false, options());
      expect(await accueil()).toMatchObject({ nombre: '2', partagees: '0 partagée avec les membres' });
    });
  });
}
