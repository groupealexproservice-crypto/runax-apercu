/**
 * Passeport de carrière sur chaque stockage : lu pour sa propriétaire seule, à jour après une correction ou une
 * suppression, et sans aucune donnée de Strava dans ce que la personne peut emporter. Données fictives.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { OrigineSortie } from '@/lib/domain/sorties';
import { lirePasseport } from '@/lib/serveur/carriere';
import { supprimerCompte } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import { creerSortie, supprimerSortie } from '@/lib/serveur/journal';
import { ajouterObjectif, noterResultat, objectifsDe } from '@/lib/serveur/objectifs';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const [ANA, BEA] = ['carriere-ana', 'carriere-bea'] as const;

export function suitePasseport(fabrique: FabriqueStockage): void {
  describe('passeport de carrière d’une personne', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    const options = () => ({ stockage, maintenant: new Date('2027-06-15T15:00:00.000Z') });
    const courir = (date: string, dureeS: number, origine: OrigineSortie, qui: string = ANA, distanceM = 10_000) =>
      creerSortie(
        qui,
        {
          ...{ date, type: 'course', sport: 'course', terrain: null, titre: `Sortie du ${date}`, distanceM, dureeS },
          ...{ deniveleM: null, rpe: null, notes: 'note privée', ressenti: '' },
        },
        origine,
        options(),
      );
    /** Une course déjà passée, reliée à une sortie. */
    const relier = async (date: string, sortieId: string | null, resultatS: number | null) => {
      const champs = { nature: 'course', titre: '', date, fuseau: 'America/Montreal', distanceM: 10_000 } as const;
      const id = await ajouterObjectif(
        ANA,
        { ...champs, priorite: 'B', objectifS: 2700, terrain: null, note: '' },
        options(),
      );
      const { version } = (await objectifsDe(ANA, options())).objectifs.find((o) => o.id === id)!;
      await noterResultat(ANA, id, version, { resultatS, sortieId }, options());
      return id;
    };

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      await insererUsagers(stockage, usagerDeTest(ANA), usagerDeTest(BEA));
    });
    afterEach(() => base.fermer());

    it('ne lit que son journal et ses objectifs, et suit chaque suppression', async () => {
      const premiere = await courir('2026-05-10', 2800, 'saisie');
      const meilleure = await courir('2027-05-10', 2690, 'fichier');
      await courir('2027-05-11', 2000, 'saisie', BEA);
      const course = await relier('2027-05-10', meilleure, null);
      const { passeport, horsDocument } = await lirePasseport(ANA, options());
      expect(horsDocument).toBe(0);
      expect(passeport.marques.map(({ distance, sortie }) => [distance, sortie.id])).toEqual([['10km', meilleure]]);
      expect(passeport.saisons.map(({ annee, courues }) => [annee, courues?.metres])).toEqual([
        ['2027', 10_000],
        ['2026', 10_000],
      ]);
      expect(passeport.progression[0]?.saisons.map(({ ecartS }) => ecartS)).toEqual([-110, null]);
      expect(passeport.atteints.map(({ objectif }) => objectif.id)).toEqual([course]);

      // La sortie supprimée, sa marque et son résultat partent avec elle ; la course reste terminée, sans temps.
      await supprimerSortie(ANA, meilleure, options());
      const apres = (await lirePasseport(ANA, options())).passeport;
      expect(apres.marques.map(({ sortie }) => sortie.id)).toEqual([premiere]);
      expect(apres.progression).toEqual([]);
      expect(apres.atteints).toEqual([]);
      expect(apres.courses).toMatchObject([{ objectif: { id: course }, sortie: null, resultat: { tempsS: null } }]);

      await supprimerCompte(ANA, options());
      expect((await lirePasseport(ANA, options())).passeport.saisons).toEqual([]);
      expect((await lirePasseport(BEA, options())).passeport.marques).toHaveLength(1);
      expect((await lirePasseport('inconnu', options())).passeport.saisons).toEqual([]);
    });

    it('la personne voit ses sorties Strava ; ce qu’elle emporte se calcule sans elles', async () => {
      const deStrava = await courir('2027-05-10', 2600, 'strava');
      const lente = await courir('2027-04-10', 2900, 'saisie');
      const reliee = await relier('2027-05-10', deStrava, null);
      const ecrite = await relier('2027-05-11', await courir('2027-05-11', 2660, 'strava'), 2650);
      const { passeport, montrable, horsDocument } = await lirePasseport(ANA, options());
      expect(horsDocument).toBe(2);
      expect(passeport.marques[0]?.sortie.id).toBe(deStrava);
      expect(passeport.saisons[0]).toMatchObject({ courues: { sorties: 3 }, objectifsAtteints: 2 });
      expect(montrable.marques[0]?.sortie.id).toBe(lente);
      expect(montrable.saisons[0]).toMatchObject({ courues: { sorties: 1, metres: 10_000, dureeS: 2900 } });
      // Le temps écrit par la personne reste ; celui que la sortie seule donnait n'y est pas.
      expect(montrable.courses.map(({ objectif, resultat, sortie }) => [objectif.id, resultat.tempsS, sortie])).toEqual(
        [
          [ecrite, 2650, null],
          [reliee, null, null],
        ],
      );
      expect(JSON.stringify(montrable.marques) + JSON.stringify(montrable.progression)).not.toContain(deStrava);
    });

    it('une course reçue de Strava n’efface pas la même, écrite à la main', async () => {
      await courir('2027-05-10', 2600, 'strava');
      const aLaMain = await courir('2027-05-10', 2610, 'saisie');
      const { passeport, montrable } = await lirePasseport(ANA, options());
      expect(passeport.saisons[0]?.courues?.sorties).toBe(1);
      expect(montrable.marques.map(({ sortie }) => sortie.id)).toEqual([aLaMain]);
      expect(montrable.saisons[0]?.courues?.sorties).toBe(1);
    });
  });
}
