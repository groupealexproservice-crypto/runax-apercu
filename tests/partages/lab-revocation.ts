import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  proposerAffectation,
  repondreAProposition,
  retirerRoleCoach,
  terminerMonCoaching,
} from '@/lib/serveur/coaching';
import type { Stockage } from '@/lib/serveur/depots';
import {
  avisLabPourCoach,
  coursePourCoach,
  definirSelectionLab,
  enregistrerCourseLab,
  enregistrerTestLab,
  proposerAvisLab,
  publierAvisLab,
  selectionPourCoach,
  testsPourCoach,
  validerTestLab,
} from '@/lib/serveur/performance-lab';
import { insererUsagers, SAISIE_MAIN, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';
const A = 'rev-athlete',
  C = 'rev-coach',
  N = 'rev-coach-2';
export function suiteRevocationLab(fabrique: FabriqueStockage): void {
  describe('révocation du partage du laboratoire', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    let test = '',
      avis = '';
    const le = (j: number, h = 15) => ({ stockage, maintenant: new Date(Date.UTC(2026, 11, j, h)) });
    const suivre = async (coach: string, j: number) => {
      await proposerAffectation(
        { usagerId: C, estAdmin: true },
        { coachPseudo: `test-${coach}`, athletePseudo: `test-${A}` },
        le(j),
      );
      const p = (await stockage.lire((d) => d.affectations.deAthlete(A))).find((a) => a.statut === 'proposee')!;
      await repondreAProposition(A, p.id, true, { ...le(j), avertissementLu: true });
      return p.id;
    };
    const lu = async (coach: string, j: number) => ({
      seances: (await selectionPourCoach(coach, A, le(j)))?.map((s) => s.id) ?? null,
      course: (await coursePourCoach(coach, A, le(j)))?.distanceM ?? null,
      tests: (await testsPourCoach(coach, A, le(j))).length,
      avis: (await avisLabPourCoach(coach, A, le(j))).length,
    });
    const FERME = { seances: null, course: null, tests: 0, avis: 0 };
    let suivi = '';
    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      await insererUsagers(stockage, ...[A, C, N].map((id) => usagerDeTest(id)));
      const creeLe = le(19).maintenant.toISOString();
      await stockage.transaction(async (d) => {
        for (const usagerId of [C, N]) await d.coachs.inserer({ usagerId, accordeLe: creeLe, accordeParId: C });
        await d.sorties.inserer({
          id: 's',
          auteurId: A,
          date: '2026-12-19',
          type: 'course',
          ...SAISIE_MAIN,
          titre: 'Fictive',
          distanceM: 5000,
          dureeS: 1500,
          deniveleM: null,
          notes: '',
          ressenti: '',
          rpe: null,
          fcMoyenne: null,
          fcMax: null,
          origine: 'saisie',
          partage: 'prive',
          partageLe: null,
          bravos: [],
          commentaires: [],
          masquee: false,
          creeLe,
          modifieLe: creeLe,
        });
      });
      suivi = await suivre(C, 20);
      await definirSelectionLab(A, ['s'], suivi, le(21));
      await enregistrerCourseLab(
        A,
        { date: '2027-03-01', distanceM: 10_000, objectifS: 3000, resultatS: null },
        le(21),
      );
      test = (
        await enregistrerTestLab(
          A,
          { protocole: '10km', contexte: '', date: '2026-12-20', distanceM: 10_000, dureeS: 3000, valideHumain: false },
          le(21),
        )
      ).id;
      avis = (await proposerAvisLab(C, A, 'Avis fictif.', '2026-12-21', le(21))).id;
      expect(await lu(C, 21)).toEqual({ seances: ['s'], course: 10_000, tests: 1, avis: 1 });
    });
    afterEach(() => base.fermer());
    it('l’athlète décoche ses séances : le coach ne les lit plus', async () => {
      await definirSelectionLab(A, [], suivi, le(22));
      expect((await lu(C, 22)).seances).toEqual([]);
    });
    for (const [nom, fin] of [
      ['fin du suivi', () => terminerMonCoaching(A, suivi, le(22))],
      ['rôle coach retiré', () => retirerRoleCoach({ usagerId: C, estAdmin: true }, C, le(22))],
    ] as const)
      it(`${nom} : ni lecture, ni publication, ni validation, ni nouvel avis`, async () => {
        await fin();
        expect(await lu(C, 23)).toEqual(FERME);
        // Un acte à la fois, chaque refus observé aussitôt : lancés ensemble, un refus arrivait avant d'être attendu.
        for (const acte of [
          () => publierAvisLab(C, avis, le(23)),
          () => validerTestLab(C, A, test, le(23)),
          () => proposerAvisLab(C, A, 'Après.', '2026-12-23', le(23)),
        ])
          await expect(acte()).rejects.toMatchObject({ name: 'ErreurMetier' });
        expect((await stockage.lire((d) => d.labAvis.liste({ athleteId: A }))).map((x) => x.statut)).toEqual([
          'brouillon',
        ]);
        expect((await stockage.lire((d) => d.labTests.liste({ usagerId: A }))).map((x) => x.valideHumain)).toEqual([
          false,
        ]);
      });
    it('un autre coach suit ensuite : ni ancien partage, ni course ou test d’avant, ni avis du précédent ; un nouveau choix fonctionne', async () => {
      await terminerMonCoaching(A, suivi, le(22));
      const nouveau = await suivre(N, 23);
      expect(await lu(N, 24)).toEqual({ seances: [], course: null, tests: 0, avis: 0 });
      expect(await lu(C, 24)).toEqual(FERME);
      await expect(definirSelectionLab(A, ['s'], suivi, le(24))).rejects.toMatchObject({ name: 'ErreurMetier' });
      expect((await lu(N, 24)).seances).toEqual([]);
      await definirSelectionLab(A, ['s'], nouveau, le(24));
      expect((await lu(N, 24)).seances).toEqual(['s']);
    });
  });
}
