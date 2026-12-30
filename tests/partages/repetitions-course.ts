/**
 * Répétitions d'une course, sur chaque stockage : quelle sortie peut en devenir une, une seule propriétaire, gestes répétés ou
 * simultanés, notes, export et effacement. Données fictives.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ChampsObjectif } from '@/lib/domain/objectifs';
import type { PassagesStockes } from '@/lib/domain/passages';
import type { OrigineSortie, SportSortie } from '@/lib/domain/sorties';
import { REPETITIONS_MAX, type NotesRepetition } from '@/lib/performance-lab/repetitions-bornes';
import { exporterDonnees, supprimerCompte } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import { creerSortie, supprimerSortie } from '@/lib/serveur/journal';
import { ajouterObjectif, modifierObjectif, objectifDe, supprimerObjectif } from '@/lib/serveur/objectifs';
import { enregistrerCourseLab } from '@/lib/serveur/performance-lab';
import {
  modifierRepetition,
  noterRepetition,
  repetitionsDe,
  supprimerRepetition,
} from '@/lib/serveur/repetitions-course';
import { strategiesDe } from '@/lib/serveur/strategies-course';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const [A, B] = ['repetition-a', 'repetition-b'] as const;
const NOTES: NotesRepetition = {
  essais: ['allure', 'ravitaillement'],
  ravitaillement: 'Eau, 200 ml',
  bilan: 'À refaire',
};

export function suiteRepetitionsCourse(fabrique: FabriqueStockage): void {
  describe('répétitions d’une course', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    const maintenant = new Date('2027-03-20T17:00:00.000Z');
    const options = () => ({ stockage, maintenant });
    /** 10 km en 50:00, le 28 mars 2027. */
    const champs = (change: Partial<ChampsObjectif> = {}): ChampsObjectif => ({
      ...{ nature: 'course', titre: '', date: '2027-03-28', fuseau: 'America/Montreal', distanceM: 10_000 },
      ...{ priorite: 'A', objectifS: 3000, terrain: null, note: '', ...change },
    });
    const course = (qui: string, change: Partial<ChampsObjectif> = {}) =>
      ajouterObjectif(qui, champs(change), options());
    const courir = (
      qui: string,
      date: string,
      change: { origine?: OrigineSortie; sport?: SportSortie; passages?: PassagesStockes } = {},
    ) =>
      creerSortie(
        qui,
        {
          ...{ date, type: 'facile', titre: `Sortie du ${date}`, sport: change.sport ?? 'course', terrain: null },
          ...{ distanceM: 5000, dureeS: 1530, rpe: null, deniveleM: null, ressenti: '', notes: '' },
        },
        change.origine ?? (change.passages ? 'fichier' : 'saisie'),
        options(),
        undefined,
        undefined,
        change.passages && {
          ...{ cadenceMoyenne: null, empreinteFichier: null, tours: null, passages: change.passages },
        },
      );
    const noter = (qui: string, objectifId: string, sortieId: string, notes: Partial<NotesRepetition> = {}) =>
      noterRepetition(qui, { objectifId, sortieId, notes: { ...NOTES, ...notes } }, options());
    const lire = async (qui: string, id: string) => (await repetitionsDe(qui, id, options()))!;
    const compter = (id: string) =>
      stockage.lire(async (d) => (await d.repetitionsCourse.liste({ objectifId: id })).length);

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      await insererUsagers(stockage, usagerDeTest(A), usagerDeTest(B));
    });
    afterEach(() => base.fermer());

    it('propose les courses à pied d’avant le jour de la course, sans Strava, et une seule fois chacune', async () => {
      const objectif = await course(A, { date: '2027-03-19' });
      const [ancienne, recente] = [await courir(A, '2027-03-01'), await courir(A, '2027-03-12')];
      const refusees = [
        await courir(A, '2027-03-19'),
        await courir(A, '2027-03-11', { origine: 'strava' }),
        await courir(A, '2027-03-10', { sport: 'marche' }),
        await courir(B, '2027-03-09'),
      ];
      expect((await lire(A, objectif)).candidates.map(({ id }) => id)).toEqual([recente, ancienne]);
      for (const sortie of [...refusees, 'inconnue', '']) {
        await expect(noter(A, objectif, sortie)).rejects.toThrow(/Choisissez une course à pied/);
      }
      await noter(A, objectif, recente);
      const lues = await lire(A, objectif);
      expect(lues.candidates.map(({ id }) => id)).toEqual([ancienne]);
      expect(lues.repetitions).toMatchObject([{ ...NOTES, sortie: { id: recente, distanceM: 5000 } }]);
    });

    it('compte les kilomètres à l’allure visée dans la sortie, et suit un temps visé qui change', async () => {
      const objectif = await course(A);
      const passages = { v: 1 as const, secondes: [294, 300, 306, 307, 322] };
      const [mesuree, saisie] = [await courir(A, '2027-03-12', { passages }), await courir(A, '2027-03-13')];
      await noter(A, objectif, mesuree);
      await noter(A, objectif, saisie);
      const allures = async () => (await lire(A, objectif)).repetitions.map(({ allure }) => allure);
      expect(await allures()).toEqual(['sansPassages', { tenus: 3, mesures: 5, viseeSKm: 300 }]);
      const { version } = (await objectifDe(A, objectif, options()))!.objectif;
      await modifierObjectif(A, objectif, version, champs({ objectifS: null }), options());
      expect(await allures()).toEqual(['sansTemps', 'sansTemps']);
    });

    it('le même envoi reçu deux fois n’en garde qu’une ; une autre note demande de modifier', async () => {
      const [objectif, sortie] = [await course(A), await courir(A, '2027-03-12')];
      const [un, deux] = await Promise.all([noter(A, objectif, sortie), noter(A, objectif, sortie)]);
      expect(un).toBe(deux);
      await expect(noter(A, objectif, sortie, { bilan: 'Autre' })).rejects.toThrow(/déjà une répétition/);
      expect(await compter(objectif)).toBe(1);
      // La même sortie peut servir à deux courses.
      const autre = await course(A, { date: '2027-04-04' });
      await noter(A, autre, sortie, { bilan: 'Autre' });
      expect((await lire(A, autre)).repetitions).toMatchObject([{ bilan: 'Autre' }]);
    });

    it('des notes changées ailleurs ne s’écrasent pas', async () => {
      const [objectif, sortie] = [await course(A), await courir(A, '2027-03-12')];
      const id = await noter(A, objectif, sortie);
      const { version } = (await lire(A, objectif)).repetitions[0]!;
      const notes = { essais: ['parcours' as const], ravitaillement: '', bilan: 'Côte au km 3' };
      await modifierRepetition(A, { id, version }, notes, options());
      await modifierRepetition(A, { id, version }, notes, options());
      await expect(modifierRepetition(A, { id, version }, NOTES, options())).rejects.toThrow(/ont changé/);
      expect((await lire(A, objectif)).repetitions).toMatchObject([notes]);
    });

    it('s’arrête au nombre prévu par course', async () => {
      const objectif = await course(A);
      for (let i = 0; i < REPETITIONS_MAX; i++) {
        await noter(A, objectif, await courir(A, `2027-02-${String(i + 1).padStart(2, '0')}`));
      }
      await expect(noter(A, objectif, await courir(A, '2027-03-12'))).rejects.toThrow(/déjà 20 répétitions/);
    });

    it('personne d’autre ne la lit, ne la change ni ne l’efface ; un but personnel n’en a pas', async () => {
      const [objectif, sortie, deB] = [await course(A), await courir(A, '2027-03-12'), await courir(B, '2027-03-12')];
      const id = await noter(A, objectif, sortie);
      const { version } = (await lire(A, objectif)).repetitions[0]!;
      expect(await repetitionsDe(B, objectif, options())).toBeNull();
      await expect(noter(B, objectif, deB)).rejects.toThrow(/course est introuvable/);
      await expect(modifierRepetition(B, { id, version }, NOTES, options())).rejects.toThrow(/introuvable/);
      await expect(supprimerRepetition(B, id, options())).rejects.toThrow(/introuvable/);
      const but = await course(A, { nature: 'personnel', titre: 'Courir en forêt' });
      expect(await repetitionsDe(A, but, options())).toBeNull();
      await expect(noter(A, but, sortie)).rejects.toThrow(/course est introuvable/);
      expect(await compter(objectif)).toBe(1);
    });

    it('la course visée du laboratoire reçoit une répétition sans être recopiée deux fois', async () => {
      const visee = { date: '2027-04-10', distanceM: 21_097.5, objectifS: 6300, resultatS: null };
      await enregistrerCourseLab(A, visee, options());
      const id = (await strategiesDe(A, options())).courses[0]?.id;
      const sortie = await courir(A, '2027-03-12');
      await noter(A, id!, sortie);
      expect((await lire(A, id!)).repetitions).toHaveLength(1);
      expect(await stockage.lire(async (d) => (await d.objectifsCourse.liste({ usagerId: A })).length)).toBe(1);
    });

    it('part dans l’export, et s’efface seule, avec la sortie, avec la course ou avec le compte', async () => {
      const objectif = await course(A);
      const sorties = [await courir(A, '2027-03-12'), await courir(A, '2027-03-13'), await courir(A, '2027-03-14')];
      const [seule] = [await noter(A, objectif, sorties[0]!), await noter(A, objectif, sorties[1]!)];
      await noter(A, objectif, sorties[2]!);
      const { repetitionsCourse } = (await exporterDonnees(A, options())) as { repetitionsCourse: unknown[] };
      expect(repetitionsCourse).toHaveLength(3);
      expect(repetitionsCourse[0]).toMatchObject({ ...NOTES, objectifId: objectif, sortieId: sorties[0] });
      expect(JSON.stringify(await exporterDonnees(B, options()))).not.toContain(NOTES.ravitaillement);
      await supprimerRepetition(A, seule, options());
      expect(await compter(objectif)).toBe(2);
      await supprimerSortie(A, sorties[1]!, options());
      expect(await compter(objectif)).toBe(1);
      await supprimerObjectif(A, objectif, options());
      expect(await compter(objectif)).toBe(0);
      expect(await stockage.lire((d) => d.sorties.parId(sorties[2]!))).not.toBeNull();
      const autre = await course(A);
      await noter(A, autre, sorties[2]!);
      await supprimerCompte(A, options());
      expect(await compter(autre)).toBe(0);
    });
  });
}
