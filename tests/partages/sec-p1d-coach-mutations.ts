/** SEC-P1-D : fixtures synthétiques, vraies transactions JSON / PostgreSQL. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ParametresPlan } from '@/lib/domain/plan';
import {
  changerStatutProgramme,
  enregistrerProgramme,
  espaceCoachPour,
  modifierProgramme,
  programmesPubliesPour,
  retirerRoleCoach,
  terminerMonCoaching,
} from '@/lib/serveur/coaching';
import type { Depots, Stockage } from '@/lib/serveur/depots';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import {
  ajouterSeanceStructuree,
  deciderAllure,
  enregistrerPlanPour,
  planDe,
  proposerAllure,
} from '@/lib/serveur/plans-enregistres';
import { repereLu } from './plans-enregistres';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const A = 'p1d-athlete-a';
const B = 'p1d-athlete-b';
const C = 'p1d-coach-c';
const D = 'p1d-coach-d';
const E = 'p1d-equipe';
const AFF = 'p1d-aff';
const AFF_B = 'p1d-aff-b';
const T0 = new Date('2026-12-20T15:00:00Z');
/** Création des programmes : une minute après le début du suivi, daté de T0. */
const CREATION = new Date('2026-12-20T15:01:00Z');
const T1 = new Date('2026-12-21T15:00:00Z');
const T2 = new Date('2026-12-21T15:01:00Z');
const CHAMPS = { titre: 'Programme fictif P1D', contenu: 'Texte synthétique de validation, sans conseil réel.' };
const MODIF = { titre: 'Programme fictif modifié', contenu: 'Autre texte synthétique, sans conseil réel.' };
const PARAMETRES: ParametresPlan = {
  discipline: 'route',
  objectif: '10km',
  niveau: 'intermediaire',
  semaines: 8,
  joursDisponibles: [1, 3, 5, 6],
  sortieLongueJour: 6,
  dureeDepartMin: 60,
};

type Action = 'publication' | 'edition' | 'allure';
type Retrait = 'affectation' | 'role';
const ACTIONS = ['publication', 'edition', 'allure'] as const;
const RETRAITS = ['affectation', 'role'] as const;

export function suiteSecP1dCoachMutations(fabrique: FabriqueStockage, testerCoursesPg = false): void {
  describe('SEC-P1-D — mutations coach après révocation', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    let programmeId: string;
    let programmeBId: string;
    let planId: string;
    let planBId: string;
    const options = (maintenant = T1, autre = stockage) => ({ stockage: autre, maintenant });
    const programme = (id = programmeId) => stockage.lire((d) => d.programmes.parId(id));
    const plan = (id = planId, sujet = A) => planDe(sujet, id, options());
    const affectation = () => stockage.lire((d) => d.affectations.parId(AFF));
    const retirer = (mode: Retrait, autre = stockage) =>
      mode === 'affectation'
        ? terminerMonCoaching(A, AFF, options(T2, autre))
        : retirerRoleCoach({ usagerId: E, estAdmin: true }, C, options(T2, autre));

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      await insererUsagers(stockage, ...[A, B, C, D, E].map((id) => usagerDeTest(id)));
      await stockage.transaction(async (d) => {
        for (const [coachId, athleteId, id] of [
          [C, A, AFF],
          [D, B, AFF_B],
        ] as const) {
          await d.coachs.inserer({ usagerId: coachId, accordeLe: T0.toISOString(), accordeParId: E });
          await d.affectations.inserer({
            id,
            coachId,
            athleteId,
            statut: 'active',
            proposeeLe: T0.toISOString(),
            proposeeParId: E,
            repondueLe: T0.toISOString(),
            termineeLe: null,
          });
        }
      });
      programmeId = await enregistrerProgramme(C, AFF, CHAMPS, options(CREATION));
      programmeBId = await enregistrerProgramme(D, AFF_B, CHAMPS, options(CREATION));
      for (const id of [A, B]) {
        const p = await enregistrerPlanPour(id, PARAMETRES, options(T0));
        for (const localDay of ['2026-12-20', '2026-12-23']) {
          await ajouterSeanceStructuree(
            id,
            p.id,
            { localDay, count: '2', metres: '1000', recoverySeconds: '90', target: '5:00' },
            options(T0),
          );
        }
        if (id === A) planId = p.id;
        else planBId = p.id;
      }
      expect((await programme())?.statut).toBe('brouillon');
      expect((await plan())?.plan.seancesStructurees).toHaveLength(2);
    });
    afterEach(() => base.fermer());

    async function executer(action: Action, autre = stockage, acteur = C, versionLue = CREATION.toISOString()) {
      switch (action) {
        case 'publication':
          return changerStatutProgramme(acteur, programmeId, { statut: 'publie', versionLue }, options(T1, autre));
        case 'edition':
          return modifierProgramme(acteur, programmeId, { ...MODIF, versionLue }, options(T1, autre));
        case 'allure':
          return proposerAllure(
            acteur,
            AFF,
            planId,
            { deltaSecKm: 7, raison: 'Raison fictive.', vu: await repereLu(A, planId, stockage) },
            options(T1, autre),
          );
      }
    }

    async function refus(appel: Promise<unknown>) {
      const resultat = await appel.then(
        () => null,
        (erreur: unknown) => erreur,
      );
      return resultat;
    }

    function gardeRefusee(erreur: unknown) {
      expect(erreur).toBeInstanceOf(ErreurMetier);
      expect((erreur as ErreurMetier | null)?.cle).toMatch(/^coaching\.(?:notCoach|program\.(?:notActive|ended))$/);
    }

    /** Hook juste après la lecture réelle du lien, avant la mutation métier. Pas de faux état injecté. */
    function intercaler(action: Action, apresGarde: () => Promise<void>): Stockage {
      let declenchee = false;
      return {
        ...stockage,
        transaction: (faire) =>
          stockage.transaction(async (d) => {
            const ancien = d.affectations;
            const interposer = async () => {
              if (declenchee) return;
              declenchee = true;
              await apresGarde();
            };
            const affectations: Depots['affectations'] = {
              ...ancien,
              deAthlete: async (id) => {
                const resultat = await ancien.deAthlete(id);
                if (action !== 'allure' && id === A && resultat.some((a) => a.id === AFF && a.statut === 'active'))
                  await interposer();
                return resultat;
              },
              parId: async (id, opt) => {
                const resultat = await ancien.parId(id, opt);
                if (action === 'allure' && id === AFF && !opt?.verrouiller && resultat?.statut === 'active')
                  await interposer();
                return resultat;
              },
            };
            return faire({ ...d, affectations });
          }),
      };
    }

    async function controlesTemoin() {
      expect((await programme(programmeBId))?.statut).toBe('brouillon');
      expect((await plan(planBId, B))?.plan.proposition ?? null).toBeNull();
      expect(await espaceCoachPour(D, AFF_B, options())).not.toBeNull();
      await expect(espaceCoachPour(C, AFF_B, options())).resolves.toBeNull();
    }

    it('autorisé : édition puis publication, version lue obligatoire, A/B isolés', async () => {
      const v = await executer('edition');
      expect((await programme())?.titre).toBe(MODIF.titre);
      expect(typeof v).toBe('string');
      await expect(executer('publication')).rejects.toBeInstanceOf(ErreurMetier);
      await executer('publication', stockage, C, String(v));
      expect((await programmesPubliesPour(A, options()))[0]?.id).toBe(programmeId);
      expect(await programmesPubliesPour(B, options())).toEqual([]);
      await controlesTemoin();
    });

    it('autorisé : vraie proposition et acceptation propriétaire, pas de changement séance passée ni plan B', async () => {
      await executer('allure');
      const avant = await plan();
      expect(avant?.plan.proposition).toMatchObject({ coachId: C, deltaSecKm: 7, statut: 'proposee' });
      const decision = { accepter: true, vu: await repereLu(A, planId, stockage) };
      await expect(deciderAllure(B, planId, decision, options())).rejects.toBeInstanceOf(ErreurMetier);
      const accepte = await deciderAllure(A, planId, decision, options());
      const passee = accepte.plan.seancesStructurees?.[0]?.blocks[0];
      const future = accepte.plan.seancesStructurees?.[1]?.blocks[0];
      expect(passee?.phase === 'work' ? passee.targetSecKm : null).toBe(300);
      expect(future?.phase === 'work' ? future.targetSecKm : null).toBe(307);
      await controlesTemoin();
    });

    for (const mode of RETRAITS) {
      it('retrait ' + mode + ' déjà commis : trois actes et création refusés, absence de mutation', async () => {
        const avantProgramme = await programme(),
          avantPlan = await plan();
        await retirer(mode);
        for (const action of ACTIONS) gardeRefusee(await refus(executer(action)));
        gardeRefusee(await refus(enregistrerProgramme(C, AFF, CHAMPS, options())));
        expect(await programme()).toEqual(avantProgramme);
        expect(await plan()).toEqual(avantPlan);
        expect(await programmesPubliesPour(A, options())).toEqual([]);
        expect(await espaceCoachPour(C, AFF, options())).toBeNull();
        await controlesTemoin();
      });

      it('acteur croisé : un coach ne peut agir sur le programme ou plan du compte A', async () => {
        const avantProgramme = await programme(),
          avantPlan = await plan();
        for (const action of ACTIONS) await expect(executer(action, stockage, D)).rejects.toBeInstanceOf(ErreurMetier);
        expect(await programme()).toEqual(avantProgramme);
        expect(await plan()).toEqual(avantPlan);
      });
    }

    if (testerCoursesPg) {
      for (const action of ACTIONS)
        for (const mode of RETRAITS) {
          it(
            'PG réel : ' + action + ', retrait ' + mode + ' commis après lecture du lien avant mutation',
            async () => {
              const avantProgramme = await programme(),
                avantPlan = await plan();
              let retraitCommis = false;
              const trace: string[] = [];
              const baseBarriere = intercaler(action, async () => {
                trace.push('garde-lue-active');
                await retirer(mode);
                expect((await affectation())?.statut).toBe('terminee');
                retraitCommis = true;
                trace.push('retrait-commis');
              });
              const erreur = await refus(executer(action, baseBarriere));
              trace.push('mutation-terminee');
              expect(retraitCommis).toBe(true);
              expect(trace).toEqual(['garde-lue-active', 'retrait-commis', 'mutation-terminee']);
              // Vérifier le résultat et l'état réel même si le défaut laisse la mutation réussir.
              expect.soft(erreur).toBeInstanceOf(ErreurMetier);
              expect
                .soft((erreur as ErreurMetier | null)?.cle)
                .toMatch(/^coaching\.(?:notCoach|program\.(?:notActive|ended))$/);
              expect.soft(await programme()).toEqual(avantProgramme);
              expect.soft(await plan()).toEqual(avantPlan);
              expect(await programmesPubliesPour(A, options())).toEqual([]);
              expect(await espaceCoachPour(C, AFF, options())).toBeNull();
              await controlesTemoin();
            },
            15000,
          );
        }
      // Cas positif : la mutation a pris le lien en premier. La révocation essaie de prendre cette même ligne,
      // mais on ne l'attend pas depuis le verrou détenu ; le programme publié est édité puis archivé par le retrait.
      for (const mode of RETRAITS) {
        it(
          'PG sérialisation positive : édition publiée puis retrait ' + mode + ' (ordre lien → programme)',
          async () => {
            const versionPubliee = String(await executer('publication'));
            let annoncer!: () => void;
            const retraitArrive = new Promise<void>((resolve) => {
              annoncer = resolve;
            });
            let retraitPromis: Promise<void> | undefined;
            let prise = false;
            const stockageRetrait: Stockage = {
              ...stockage,
              transaction: (faire) =>
                stockage.transaction(async (d) => {
                  const ancien = d.affectations;
                  return faire({
                    ...d,
                    affectations: {
                      ...ancien,
                      parId: async (id, opt) => {
                        if (mode === 'affectation' && id === AFF && opt?.verrouiller) annoncer();
                        return ancien.parId(id, opt);
                      },
                      modifier: async (id, champs) => {
                        if (mode === 'role' && id === AFF && champs.statut === 'terminee') annoncer();
                        return ancien.modifier(id, champs);
                      },
                    },
                  });
                }),
            };
            const stockageMutation: Stockage = {
              ...stockage,
              transaction: (faire) =>
                stockage.transaction(async (d) => {
                  const ancien = d.affectations;
                  return faire({
                    ...d,
                    affectations: {
                      ...ancien,
                      parId: async (id, opt) => {
                        const resultat = await ancien.parId(id, opt);
                        if (id === AFF && opt?.verrouiller && !prise) {
                          prise = true;
                          retraitPromis = retirer(mode, stockageRetrait);
                          // Le retrait est arrivé à l'opération qui prend la ligne, sinon le test échoue.
                          // Ne jamais attendre son COMMIT dans cette transaction.
                          await Promise.race([
                            retraitArrive,
                            retraitPromis.then(() => {
                              throw new Error('Le retrait a fini avant la barrière attendue.');
                            }),
                          ]);
                        }
                        return resultat;
                      },
                    },
                  });
                }),
            };
            try {
              await executer('edition', stockageMutation, C, versionPubliee);
              expect(prise).toBe(true);
              expect(retraitPromis).toBeDefined();
            } finally {
              await retraitPromis;
            }
            expect((await affectation())?.statut).toBe('terminee');
            expect(await programme()).toMatchObject({
              statut: 'archive',
              titre: MODIF.titre,
              contenu: MODIF.contenu,
              modifieLe: T2.toISOString(),
            });
            expect(await programmesPubliesPour(A, options())).toEqual([]);
            await controlesTemoin();
          },
          15000,
        );
      }
    } else {
      // JSON mono-processus : la deuxième transaction attend la première. Ne jamais l'attendre depuis le hook.
      for (const action of ['publication', 'allure'] as const) {
        it('JSON file sérialisée : ' + action + ' avant retrait ; refetch après interdit', async () => {
          let retraitPromis: Promise<void> | undefined;
          const autre = intercaler(action, async () => {
            retraitPromis = retirer('affectation');
          });
          await executer(action, autre);
          expect(retraitPromis).toBeDefined();
          await retraitPromis;
          expect((await affectation())?.statut).toBe('terminee');
          if (action === 'publication') expect((await programme())?.statut).toBe('archive');
          else expect((await plan())?.plan.proposition).toMatchObject({ coachId: C, statut: 'proposee' });
          expect(await programmesPubliesPour(A, options())).toEqual([]);
          expect(await espaceCoachPour(C, AFF, options())).toBeNull();
          for (const suivante of ACTIONS) {
            const v = (await programme())?.modifieLe ?? '';
            gardeRefusee(await refus(executer(suivante, stockage, C, v)));
          }
          await controlesTemoin();
        });
      }
    }
  });
}
