/**
 * Tests de terrain de la page des zones : une ligne pour 30 minutes, trois pour la vitesse critique, écrites ou effacées
 * ensemble ; le coach d'un suivi les lit et les valide, comme les autres tests. Données fictives.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { exporterDonnees, supprimerCompte } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import { lireIntelligenceDe } from '@/lib/serveur/intelligence';
import {
  enregistrerCourseLab,
  lireMoteursDe,
  retirerTestLab,
  testsPourCoach,
  validerTestLab,
} from '@/lib/serveur/performance-lab';
import { ajouterTestTerrain, supprimerTestTerrain, testsTerrainDe } from '@/lib/serveur/tests-terrain';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const [A, B, COACH] = ['terrain-a', 'terrain-b', 'terrain-coach'] as const;
const TEST_30 = { methode: 'test30', date: '2026-12-10', distanceM: 7200, conditions: 'Piste, 8 °C' } as const;
const ESSAIS = {
  methode: 'vitesseCritique',
  date: '2026-12-10',
  conditions: '',
  essais: [
    { distanceM: 3600, dureeS: 814 },
    { distanceM: 2400, dureeS: 529 },
    { distanceM: 1200, dureeS: 243 },
  ],
} as const;

export function suiteTestsTerrain(fabrique: FabriqueStockage): void {
  describe('tests de terrain', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    const le = (instant = '2026-12-26T15:00:00.000Z') => ({ stockage, maintenant: new Date(instant) });
    const lignes = (usagerId: string) => stockage.lire((d) => d.labTests.liste({ usagerId }));

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      await insererUsagers(stockage, usagerDeTest(A), usagerDeTest(B), usagerDeTest(COACH));
    });
    afterEach(() => base.fermer());

    it('garde le test de 30 minutes et la série de trois essais, du plus court au plus long, pour la seule personne', async () => {
      await ajouterTestTerrain(A, TEST_30, le());
      await ajouterTestTerrain(A, ESSAIS, le());
      expect(await testsTerrainDe(A, le())).toEqual([
        {
          id: expect.any(String),
          methode: 'test30',
          date: '2026-12-10',
          essais: [{ distanceM: 7200, dureeS: 1800 }],
          conditions: 'Piste, 8 °C',
          valide: false,
        },
        {
          id: expect.any(String),
          methode: 'vitesseCritique',
          date: '2026-12-10',
          essais: [...ESSAIS.essais].reverse(),
          conditions: '',
          valide: false,
        },
      ]);
      expect(await testsTerrainDe(B, le())).toEqual([]);
      expect((await lignes(A)).map((ligne) => [ligne.protocole, ligne.valideHumain, ligne.affectationId])).toEqual([
        ['30min', false, null],
        ['vitesse-critique', false, null],
        ['vitesse-critique', false, null],
        ['vitesse-critique', false, null],
      ]);
    });

    it.each([
      ['une date future', { ...TEST_30, date: '2026-12-27' }, 'dateFuture'],
      ['une date illisible', { ...TEST_30, date: '2026-02-30' }, 'date'],
      ['une distance impossible en 30 minutes', { ...TEST_30, distanceM: 20_000 }, 'distance30'],
      ['des conditions trop longues', { ...TEST_30, conditions: 'x'.repeat(501) }, 'conditions'],
      ['deux essais', { ...ESSAIS, essais: ESSAIS.essais.slice(0, 2) }, 'nombreEssais'],
      [
        'un essai plus long couru plus vite',
        { ...ESSAIS, essais: [...ESSAIS.essais.slice(0, 2), { distanceM: 1200, dureeS: 300 }] },
        'vitesseNeBaissePas',
      ],
    ])('refuse %s, sans rien écrire', async (_nom, saisie, refus) => {
      await expect(ajouterTestTerrain(A, saisie, le())).rejects.toMatchObject({ refus });
      expect(await lignes(A)).toEqual([]);
    });

    it('à minuit passé en temps universel, le jour de Montréal n’est pas encore demain', async () => {
      await expect(
        ajouterTestTerrain(A, { ...TEST_30, date: '2026-12-27' }, le('2026-12-27T03:00:00.000Z')),
      ).rejects.toMatchObject({ refus: 'dateFuture' });
    });

    it('un seul test de chaque sorte par date, même envoyé deux fois en même temps', async () => {
      for (const saisie of [TEST_30, ESSAIS]) {
        const envois = await Promise.allSettled([1, 2].map(() => ajouterTestTerrain(A, saisie, le())));
        expect(envois.map((envoi) => envoi.status).sort()).toEqual(['fulfilled', 'rejected']);
        expect(envois.find((envoi) => envoi.status === 'rejected')).toMatchObject({
          reason: { refus: 'testDejaCetteDate' },
        });
      }
      expect(await lignes(A)).toHaveLength(4);
    });

    it('la suppression efface toute la série ; celle d’une autre personne est introuvable', async () => {
      await ajouterTestTerrain(A, TEST_30, le());
      await ajouterTestTerrain(A, ESSAIS, le());
      const [trente, serie] = await testsTerrainDe(A, le());
      for (const [personne, id] of [
        [B, serie!.id],
        [A, 'inconnu'],
      ] as const) {
        await expect(supprimerTestTerrain(personne, id, le())).rejects.toMatchObject({ refus: 'introuvable' });
      }
      expect(await lignes(A)).toHaveLength(4);
      await supprimerTestTerrain(A, serie!.id, le());
      expect((await lignes(A)).map((ligne) => ligne.id)).toEqual([trente!.id]);
      await supprimerTestTerrain(A, trente!.id, le());
      expect(await lignes(A)).toEqual([]);
    });

    it('un essai retiré depuis le laboratoire laisse une série incomplète, que la suppression efface encore', async () => {
      await ajouterTestTerrain(A, ESSAIS, le());
      await retirerTestLab(A, (await lignes(A))[0]!.id, le());
      const [serie] = await testsTerrainDe(A, le());
      expect(serie!.essais).toHaveLength(2);
      await supprimerTestTerrain(A, serie!.id, le());
      expect(await lignes(A)).toEqual([]);
    });

    it('le coach du suivi lit et valide ; seul un test de 30 minutes validé sert à l’estimation de course', async () => {
      await stockage.transaction(async (d) => {
        await d.coachs.inserer({ usagerId: COACH, accordeLe: '2026-12-01T00:00:00.000Z', accordeParId: B });
        await d.affectations.inserer({
          id: 'aff-terrain',
          coachId: COACH,
          athleteId: A,
          statut: 'active',
          proposeeLe: '2026-12-01T00:00:00.000Z',
          proposeeParId: B,
          repondueLe: '2026-12-02T00:00:00.000Z',
          termineeLe: null,
        });
      });
      await enregistrerCourseLab(A, { date: '2027-02-01', distanceM: 10_000, objectifS: null, resultatS: null }, le());
      const estimation = async () => [
        (await lireIntelligenceDe(A, le())).prediction.estimeS,
        (await lireMoteursDe(A, le())).prediction.estimeS,
      ];
      await ajouterTestTerrain(A, ESSAIS, le());
      expect(await testsPourCoach(B, A, le())).toEqual([]);
      const vus = await testsPourCoach(COACH, A, le());
      expect(vus).toHaveLength(3);

      await validerTestLab(COACH, A, vus[0]!.id, le());
      expect((await testsTerrainDe(A, le()))[0]!.valide).toBe(false);
      for (const essai of vus.slice(1)) await validerTestLab(COACH, A, essai.id, le());
      expect((await testsTerrainDe(A, le()))[0]!.valide).toBe(true);
      // Les essais enchaînés n'estiment aucune course.
      expect(await estimation()).toEqual([null, null]);

      await ajouterTestTerrain(A, TEST_30, le());
      expect(await estimation()).toEqual([null, null]);
      const trente = (await testsPourCoach(COACH, A, le())).find((test) => test.protocole === '30min');
      await validerTestLab(COACH, A, trente!.id, le());
      // 1 800 s × (10 ÷ 7,2)^1,06 = 2 549,76 s.
      for (const secondes of await estimation()) expect(secondes).toBeCloseTo(2549.8, 0);
      await supprimerTestTerrain(A, trente!.id, le());
      expect(await estimation()).toEqual([null, null]);
    });

    it('l’export donne les tests, et la suppression du compte les efface sans toucher ceux des autres', async () => {
      await ajouterTestTerrain(A, ESSAIS, le());
      await ajouterTestTerrain(B, TEST_30, le());
      expect(JSON.stringify(await exporterDonnees(A, le()))).toContain('vitesse-critique');
      await supprimerCompte(A, le());
      expect(await lignes(A)).toEqual([]);
      expect(await lignes(B)).toHaveLength(1);
    });
  });
}
