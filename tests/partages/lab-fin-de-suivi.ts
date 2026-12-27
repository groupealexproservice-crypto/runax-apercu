/** Avis du Performance Lab à la fin d'un suivi : données fictives, vraies transactions sur chaque stockage. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { proposerAffectation, repondreAProposition, terminerMonCoaching } from '@/lib/serveur/coaching';
import type { Stockage } from '@/lib/serveur/depots';
import {
  avisLabPourCoach,
  enregistrerTestLab,
  proposerAvisLab,
  publierAvisLab,
  validerTestLab,
} from '@/lib/serveur/performance-lab';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const ATHLETE = 'lab-athlete';
const COACH = 'lab-coach';
const TEXTE = 'Avis fictif, sans conseil réel.';

export function suiteLabFinDeSuivi(fabrique: FabriqueStockage, coursesReelles = false): void {
  describe('avis du Performance Lab à la fin du suivi', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    const le = (jour: number, heure = 15, autre = stockage) => ({
      stockage: autre,
      maintenant: new Date(Date.UTC(2026, 11, jour, heure)),
    });
    const suivre = (id: string, jour: number) =>
      stockage.transaction((d) =>
        d.affectations.inserer({
          id,
          coachId: COACH,
          athleteId: ATHLETE,
          statut: 'active',
          proposeeLe: le(jour).maintenant.toISOString(),
          proposeeParId: COACH,
          repondueLe: le(jour).maintenant.toISOString(),
          termineeLe: null,
        }),
      );
    const avis = () => stockage.lire((d) => d.labAvis.liste({ athleteId: ATHLETE }));
    /** La fin du suivi se valide juste après la première lecture du lien, avant l'écriture. */
    const finPendantLaLecture = (): Stockage => {
      let fini = false;
      return {
        ...stockage,
        transaction: (travail) =>
          stockage.transaction((d) =>
            travail({
              ...d,
              affectations: {
                ...d.affectations,
                deAthlete: async (id) => {
                  const lues = await d.affectations.deAthlete(id);
                  if (!fini) {
                    fini = true;
                    await terminerMonCoaching(ATHLETE, 'suivi-1', le(22));
                  }
                  return lues;
                },
              },
            }),
          ),
      };
    };

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      await insererUsagers(stockage, usagerDeTest(ATHLETE), usagerDeTest(COACH));
      await stockage.transaction((d) =>
        d.coachs.inserer({ usagerId: COACH, accordeLe: le(19).maintenant.toISOString(), accordeParId: COACH }),
      );
      await suivre('suivi-1', 20);
    });
    afterEach(() => base.fermer());

    it('un ancien brouillon ne se publie pas avec un nouveau suivi ; un nouveau, oui', async () => {
      const ancien = await proposerAvisLab(COACH, ATHLETE, TEXTE, '2026-12-21', le(21));
      await terminerMonCoaching(ATHLETE, 'suivi-1', le(22));
      await suivre('suivi-2', 23);
      await expect(publierAvisLab(COACH, ancien.id, le(24))).rejects.toMatchObject({ name: 'ErreurMetier' });
      expect(await avis()).toEqual([ancien]);
      // Gardé en base et dans l'export du coach, mais absent de la fiche du nouveau suivi.
      expect(await avisLabPourCoach(COACH, ATHLETE, le(24))).toEqual([]);
      const nouveau = await proposerAvisLab(COACH, ATHLETE, TEXTE, '2026-12-24', le(24));
      expect((await publierAvisLab(COACH, nouveau.id, le(24, 16))).statut).toBe('publie');
    });

    it('fin et reprise dans la même milliseconde : l’ancien brouillon reste fermé, le nouveau se publie', async () => {
      const ancien = await proposerAvisLab(COACH, ATHLETE, TEXTE, '2026-12-22', le(22));
      await terminerMonCoaching(ATHLETE, 'suivi-1', le(22));
      const vue = { usagerId: COACH, estAdmin: true };
      await proposerAffectation(vue, { coachPseudo: `test-${COACH}`, athletePseudo: `test-${ATHLETE}` }, le(22));
      const suivis = await stockage.lire((d) => d.affectations.deAthlete(ATHLETE));
      const propose = suivis.find((a) => a.statut === 'proposee')?.id ?? '';
      await repondreAProposition(ATHLETE, propose, true, { ...le(22), avertissementLu: true });
      await expect(publierAvisLab(COACH, ancien.id, le(22))).rejects.toMatchObject({ name: 'ErreurMetier' });
      const nouveau = await proposerAvisLab(COACH, ATHLETE, TEXTE, '2026-12-22', le(22));
      expect((await publierAvisLab(COACH, nouveau.id, le(22))).statut).toBe('publie');
    });

    if (coursesReelles) {
      it('suivi terminé entre la lecture et l’écriture : ni proposition ni publication', async () => {
        await expect(
          proposerAvisLab(COACH, ATHLETE, TEXTE, '2026-12-21', le(21, 15, finPendantLaLecture())),
        ).rejects.toMatchObject({ name: 'ErreurMetier' });
        expect(await avis()).toEqual([]);
      });

      it('suivi terminé pendant la validation d’un test : le test reste non validé', async () => {
        const test = await enregistrerTestLab(
          ATHLETE,
          {
            protocole: '10 km',
            contexte: 'fictif',
            date: '2026-12-20',
            distanceM: 10_000,
            dureeS: 3000,
            valideHumain: false,
          },
          le(21),
        );
        await expect(validerTestLab(COACH, ATHLETE, test.id, le(21, 16, finPendantLaLecture()))).rejects.toMatchObject({
          name: 'ErreurMetier',
        });
        const lus = await stockage.lire((d) => d.labTests.liste({ usagerId: ATHLETE }));
        expect(lus.map((t) => t.valideHumain)).toEqual([false]);
      });

      it('suivi terminé pendant la publication : le brouillon reste un brouillon', async () => {
        const brouillon = await proposerAvisLab(COACH, ATHLETE, TEXTE, '2026-12-21', le(21));
        await expect(publierAvisLab(COACH, brouillon.id, le(21, 16, finPendantLaLecture()))).rejects.toMatchObject({
          name: 'ErreurMetier',
        });
        expect(await avis()).toEqual([brouillon]);
      });
    }
  });
}
