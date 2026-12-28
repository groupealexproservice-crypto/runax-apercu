/**
 * La même sortie sert au journal, au résultat d'un objectif et à la lecture du coach. Sa charge se relève trois fois, sur
 * chaque stockage : avant de relier la sortie à l'objectif, après, puis après le retrait du partage (registre nº 46,
 * commentaire 8139935557). Services réels, données fictives.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { semainesDe } from '@/lib/domain/fenetres';
import type { OrigineSortie } from '@/lib/domain/sorties';
import { definirPartagesSuivi } from '@/lib/serveur/coaching';
import type { Stockage } from '@/lib/serveur/depots';
import { lireIntelligenceDe } from '@/lib/serveur/intelligence';
import { creerSortie, journalDe, journalPourCoach, sortiePourLecteur } from '@/lib/serveur/journal';
import { ajouterObjectif, objectifDe, objectifsDe, noterResultat } from '@/lib/serveur/objectifs';
import { coursePourCoach } from '@/lib/serveur/performance-lab';
import { posteDe } from '@/lib/serveur/pilotage';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const [A, COACH, SUIVI] = ['liaison-a', 'liaison-coach', 'suivi-liaison'] as const;
const JOUR = '2027-03-10';

export function suiteChargeObjectifPartage(fabrique: FabriqueStockage): void {
  describe('charge d’une sortie reliée à un objectif, puis retirée au coach', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    let instant: Date;
    const options = () => ({ stockage, maintenant: instant });
    const plusTard = () => {
      instant = new Date(instant.getTime() + 60_000);
    };
    const creer = async (
      origine: OrigineSortie,
      champs: { date: string; distanceM: number; dureeS: number; rpe: number | null },
    ) => {
      plusTard();
      const commun = { type: 'course', sport: 'course', terrain: null, titre: `Sortie ${origine}` } as const;
      return creerSortie(A, { ...commun, deniveleM: null, notes: '', ressenti: '', ...champs }, origine, options());
    };
    /** Les sept derniers jours : ce que lit la personne sur trois écrans, et ce que lit son coach. */
    const relever = async () => {
      const lues = (await journalPourCoach(COACH, A, options())) ?? [];
      return {
        journal: semainesDe(await journalDe(A, options()), JOUR, 1)[0]?.charge,
        intelligence: (await lireIntelligenceDe(A, options())).charge7,
        pilotage: (await posteDe(A, options())).synthese.charge,
        coach: semainesDe(lues, JOUR, 1)[0]?.charge,
        sortiesLues: lues.length,
      };
    };

    beforeEach(async () => {
      instant = new Date(`${JOUR}T15:00:00.000Z`);
      base = await fabrique();
      stockage = base.stockage;
      await insererUsagers(stockage, usagerDeTest(A), usagerDeTest(COACH));
    });
    afterEach(() => base.fermer());

    it('520 points avant la liaison, 520 après ; après le retrait, 520 pour la personne et rien pour son coach', async () => {
      // La veille : 4 × 30 = 120. Le jour de la course : 8 × 50 = 400, notée à la main puis importée de la montre.
      await creer('saisie', { date: '2027-03-09', distanceM: 5000, dureeS: 1800, rpe: 4 });
      await creer('saisie', { date: JOUR, distanceM: 10_000, dureeS: 3000, rpe: 8 });
      const course = await creer('fichier', { date: JOUR, distanceM: 10_000, dureeS: 3000, rpe: null });
      const objectif = await ajouterObjectif(
        A,
        {
          ...{ nature: 'course', titre: 'Course fictive', date: JOUR, fuseau: 'America/Montreal' },
          ...{ distanceM: 10_000, terrain: null, objectifS: 3300, priorite: 'A', note: '' },
        },
        options(),
      );
      plusTard();
      await stockage.transaction(async (d) => {
        const debut = instant.toISOString();
        await d.coachs.inserer({ usagerId: COACH, accordeLe: debut, accordeParId: COACH });
        await d.affectations.inserer({
          ...{ id: SUIVI, coachId: COACH, athleteId: A, statut: 'active' },
          ...{ proposeeLe: debut, proposeeParId: COACH, repondueLe: debut, termineeLe: null },
        });
      });
      await definirPartagesSuivi(A, SUIVI, ['journal'], options());

      // Avant la liaison.
      const montree = { journal: 520, intelligence: 520, pilotage: 520, coach: 520, sortiesLues: 3 };
      expect(await relever()).toEqual(montree);

      // Après : la sortie porte le résultat, sa charge ne compte qu'une fois, et l'objectif reste à la personne.
      const version = (await objectifsDe(A, options())).objectifs.find((o) => o.id === objectif)?.version ?? '';
      await noterResultat(A, objectif, version, { resultatS: null, sortieId: course }, options());
      expect(await objectifDe(A, objectif, options())).toMatchObject({ sortie: { id: course } });
      expect(await relever()).toEqual(montree);
      expect(await coursePourCoach(COACH, A, options())).toBeNull();

      // Partage retiré : rien ne change pour la personne, il ne reste rien au coach.
      plusTard();
      await definirPartagesSuivi(A, SUIVI, [], options());
      expect(await relever()).toEqual({
        ...{ journal: 520, intelligence: 520, pilotage: 520, coach: null, sortiesLues: 0 },
      });
      expect(await sortiePourLecteur({ id: COACH, estAdmin: false }, course, options())).toBeNull();
      expect(await objectifDe(A, objectif, options())).toMatchObject({ sortie: { id: course } });
    });
  });
}
