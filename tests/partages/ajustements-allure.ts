/**
 * Écarts d'allure proposés par un coach (lib/serveur/plans-enregistres.ts, migration 0041), joués sur chaque stockage :
 * raison, allures avant et après, décision, historique et retour exact.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { alluresVisees, RAISON_ECART_MAX, type SeanceFusion } from '@/lib/domain/entrainement-fusion';
import { repereDuPlan } from '@/lib/domain/plans-enregistres';
import { terminerMonCoaching } from '@/lib/serveur/coaching';
import { exporterDonnees, supprimerCompte } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import type { ErreurMetier } from '@/lib/serveur/erreurs';
import { deciderAlerte } from '@/lib/serveur/pilotage';
import {
  ajouterSeanceStructuree,
  alluresDe,
  deciderAllure,
  enregistrerPlanPour,
  planDe,
  plansPourCoach,
  proposerAllure,
  revenirAllure,
  supprimerPlanDe,
} from '@/lib/serveur/plans-enregistres';
import { PARAMETRES } from './plans-enregistres';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const JOUR = '2026-01-12';
const RAISON = 'Deux semaines chargées : gardez de la marge.';

export function suiteAjustementsAllure(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;
  let planId: string;

  const le = (jour = JOUR) => ({ stockage, maintenant: new Date(`${jour}T15:00:00Z`) });
  const suivre = (id: string, coachId: string) =>
    stockage.transaction((d) =>
      d.affectations.inserer({
        ...{ id, coachId, athleteId: 'a', statut: 'active', proposeeParId: 'equipe', termineeLe: null },
        ...{ proposeeLe: '2026-01-05T15:00:00.000Z', repondueLe: '2026-01-05T15:00:00.000Z' },
      }),
    );
  const ajouter = (localDay: string, target: string) =>
    ajouterSeanceStructuree('a', planId, { localDay, count: '2', metres: '1000', recoverySeconds: '90', target }, le());

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(stockage, ...['a', 'b', 'coach', 'autre'].map((id) => usagerDeTest(id)));
    await stockage.transaction(async (d) => {
      for (const usagerId of ['coach', 'autre'])
        await d.coachs.inserer({ usagerId, accordeLe: '2026-01-01T15:00:00.000Z', accordeParId: 'equipe' });
    });
    await suivre('suivi', 'coach');
    planId = (await enregistrerPlanPour('a', PARAMETRES, le())).id;
    // Une séance passée, deux à venir.
    await ajouter('2026-01-10', '5:00');
    await ajouter('2026-01-20', '5:00');
    await ajouter('2026-02-03', '4:30');
  });
  afterEach(() => base.fermer());

  const allures = async (jour?: string) => (await alluresDe('a', le(jour))).find((plan) => plan.planId === planId)!;
  const plan = async () => (await planDe('a', planId, le()))!.plan;
  /** Allure visée de chaque séance : les deux répétitions d'une séance visent la même. */
  const visees = async () => (await plan()).seancesStructurees!.map((seance) => alluresVisees(seance)[0]);
  const vuDuCoach = async () => {
    const [lu] = await plansPourCoach('coach', 'suivi', le());
    return lu ? repereDuPlan(lu.plan) : '';
  };
  const proposer = async (deltaSecKm: number, { raison = RAISON, vu = '', jour = JOUR } = {}) =>
    proposerAllure('coach', 'suivi', planId, { deltaSecKm, raison, vu: vu || (await vuDuCoach()) }, le(jour));
  const decider = async (accepter: boolean, jour?: string) =>
    deciderAllure('a', planId, { accepter, vu: (await allures(jour)).vu }, le(jour));
  const revenir = async (jour?: string, rang = 0) => {
    const { vu, historique } = await allures(jour);
    return revenirAllure('a', planId, { ajustementId: historique[rang]?.id ?? '', vu }, le(jour));
  };
  const refus = async (geste: Promise<unknown>, cle: string) => {
    const erreur = await geste.then(
      () => null,
      (e: unknown) => e as ErreurMetier,
    );
    expect(erreur?.cle, erreur?.message).toBe(`plan.sessions.${cle}`);
  };
  /** Un geste passe, l'autre lit un plan qui a changé : jamais deux effets. */
  const unSeulPasse = async (gestes: Promise<unknown>[]) => {
    const issues = await Promise.allSettled(gestes);
    expect(issues.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
    const rejete = issues.find((issue) => issue.status === 'rejected');
    expect((rejete?.reason as ErreurMetier).cle).toBe('plan.sessions.changed');
  };
  /** Récrit le plan tel quel, comme une donnée d'une version plus ancienne. */
  const recrire = async (seances: SeanceFusion[], proposition: Awaited<ReturnType<typeof plan>>['proposition']) => {
    const garde = await plan();
    await stockage.transaction((d) =>
      d.plans.modifier(planId, { titre: 'Plan de test', plan: { ...garde, seancesStructurees: seances, proposition } }),
    );
  };

  describe('Écarts d’allure : raison, historique et retour', () => {
    it('la raison est obligatoire, et l’athlète la lit avec les allures avant et après de chaque séance à venir', async () => {
      for (const raison of ['', '  \n ', 'x'.repeat(RAISON_ECART_MAX + 1)])
        await refus(proposer(5, { raison }), 'reason');
      expect((await allures()).proposition).toBeNull();
      // La longueur se compte en caractères, comme en base : un pictogramme en vaut un.
      await proposer(4, { raison: '🏃'.repeat(RAISON_ECART_MAX) });
      await proposer(5, { raison: `  ${RAISON}\n` });
      expect((await allures()).proposition).toEqual({
        ...{ deltaSecKm: 5, raison: RAISON, coachPseudo: 'test-coach', creeLe: `${JOUR}T15:00:00.000Z` },
        seances: [
          { index: 1, localDay: '2026-01-20', avant: [300, 300], apres: [305, 305] },
          { index: 2, localDay: '2026-02-03', avant: [270, 270], apres: [275, 275] },
        ],
        empechement: null,
      });
      expect(await visees()).toEqual([300, 300, 270]);
      // La raison reste dans l'historique : le plan que chacun relit n'en porte que l'identifiant.
      expect(JSON.stringify(await plan())).not.toContain(RAISON);
    });

    it('accepter change les seules séances à venir, refuser ne change rien ; l’historique dit qui, quand et pourquoi', async () => {
      await proposer(5);
      await decider(false);
      expect(await visees()).toEqual([300, 300, 270]);
      await proposer(-7.3, { raison: 'Test réussi.' });
      await decider(true, '2026-01-13');
      expect(await visees()).toEqual([300, 292.7, 262.7]);
      const { proposition, historique } = await allures('2026-01-13');
      expect(proposition).toBeNull();
      const { version } = await plan();
      expect(historique).toEqual([
        {
          ...{ id: expect.any(String), statut: 'acceptee', deltaSecKm: -7.3, raison: 'Test réussi.' },
          ...{ coachPseudo: 'test-coach', proposeeLe: `${JOUR}T15:00:00.000Z`, decideeLe: '2026-01-13T15:00:00.000Z' },
          seances: [
            { index: 1, localDay: '2026-01-20', avant: [300, 300], apres: [292.7, 292.7] },
            { index: 2, localDay: '2026-02-03', avant: [270, 270], apres: [262.7, 262.7] },
          ],
          ...{ versionApres: version, annuleeLe: null, versionRetour: null, retour: 'possible' },
        },
        expect.objectContaining({ statut: 'refusee', deltaSecKm: 5, versionApres: null, seances: [], retour: null }),
      ]);
      // Le coach relit la réponse à ce qu'il a proposé, et rien d'autre.
      const [lu] = await plansPourCoach('coach', 'suivi', le());
      expect(lu?.ecarts.map(({ statut, raison }) => [statut, raison])).toEqual([
        ['acceptee', 'Test réussi.'],
        ['refusee', RAISON],
      ]);
      expect(await alluresDe('b', le())).toEqual([]);
    });

    it('le retour remet exactement les allures d’avant aux séances encore à venir ; une séance passée ne bouge pas', async () => {
      await proposer(-7.3);
      await decider(true);
      const { version: apres = 0 } = await plan();
      // Le 21, la séance du 20 est passée : elle garde l'allure avec laquelle elle a été faite.
      await revenir('2026-01-21');
      expect(await visees()).toEqual([300, 292.7, 270]);
      const { version } = await plan();
      expect(version).toBe(apres + 1);
      const [ecart] = (await allures('2026-01-21')).historique;
      expect(ecart).toMatchObject({
        statut: 'acceptee',
        annuleeLe: '2026-01-21T15:00:00.000Z',
        versionRetour: version,
      });
      expect(ecart?.retour).toBeNull();
      await refus(revenir('2026-01-21'), 'undoNotLast');
    });

    it('les retours se font du plus récent au plus ancien, et s’arrêtent quand plus aucune séance n’est à venir', async () => {
      for (const ecart of [3, 4]) {
        await proposer(ecart);
        await decider(true);
      }
      expect(await visees()).toEqual([300, 307, 277]);
      await refus(revenir(JOUR, 1), 'undoNotLast');
      expect((await allures()).historique.map(({ retour }) => retour)).toEqual(['possible', null]);
      await revenir();
      expect(await visees()).toEqual([300, 303, 273]);
      // L'écart annulé reste dans l'historique ; celui d'avant redevient le dernier en vigueur.
      expect((await allures()).historique.map(({ retour }) => retour)).toEqual([null, 'possible']);
      expect((await allures('2026-02-04')).historique[1]?.retour).toBe('undoNone');
      await refus(revenir('2026-02-04', 1), 'undoNone');
      await revenir(JOUR, 1);
      expect(await visees()).toEqual([300, 300, 270]);
      await refus(revenir('2026-01-13', 1), 'undoNotLast');
    });

    it('une séance faite garde ses allures, à l’acceptation comme au retour', async () => {
      const faite = (seances: SeanceFusion[]) =>
        seances.map((seance, rang) => (rang === 2 ? { ...seance, status: 'done' as const } : seance));
      await proposer(5);
      await decider(true);
      await recrire(faite((await plan()).seancesStructurees!), null);
      await revenir();
      expect(await visees()).toEqual([300, 300, 275]);
      await proposer(5);
      expect((await allures()).proposition?.seances.map(({ index }) => index)).toEqual([1]);
      await decider(true);
      expect(await visees()).toEqual([300, 305, 275]);
    });

    it('personne ne décide de ce qu’il n’a pas vu : proposition remplacée, plan changé, page du coach périmée', async () => {
      const ouverte = await vuDuCoach();
      await proposer(5);
      const { vu } = await allures();
      await proposer(-40);
      await refus(deciderAllure('a', planId, { accepter: true, vu }, le()), 'changed');
      await refus(proposer(3, { vu: ouverte }), 'changed');
      expect(await visees()).toEqual([300, 300, 270]);
      // Une séance ajoutée ferme la proposition : ce qu'elle changeait n'est plus ce que la personne lisait.
      const lue = (await allures()).vu;
      await ajouter('2026-02-10', '5:10');
      await refus(deciderAllure('a', planId, { accepter: true, vu: lue }, le()), 'changed');
      const { proposition, historique } = await allures();
      expect(proposition).toBeNull();
      expect(historique.map(({ statut, deltaSecKm }) => [statut, deltaSecKm])).toEqual([
        ['perimee', -40],
        ['remplacee', 5],
      ]);
      await refus(decider(true), 'noProposal');
      await expect(deciderAllure('b', planId, { accepter: true, vu: lue }, le())).rejects.toMatchObject({
        cle: 'plan.notFound',
      });
    });

    it('deux gestes au même moment : un seul passe', async () => {
      const vuCoach = await vuDuCoach();
      await unSeulPasse([proposer(3, { vu: vuCoach }), proposer(4, { vu: vuCoach })]);
      const { vu } = await allures();
      await unSeulPasse([true, false].map((accepter) => deciderAllure('a', planId, { accepter, vu }, le())));
      await proposer(6);
      if ((await allures()).proposition) await decider(true);
      const { vu: apres, historique } = await allures();
      const retour = { ajustementId: historique[0]?.id ?? '', vu: apres };
      await unSeulPasse([retour, retour].map((geste) => revenirAllure('a', planId, geste, le())));
    });

    it('suivi terminé : l’écart ne peut plus être accepté, seulement refusé ; un autre suivi n’en lit rien', async () => {
      await proposer(5);
      await terminerMonCoaching('a', 'suivi', le());
      expect((await allures()).proposition).toMatchObject({ raison: RAISON, empechement: 'ended' });
      await refus(decider(true), 'ended');
      // Même coach ou autre coach, même plan montré : la proposition d'un suivi terminé n'est lue par personne d'autre.
      await suivre('suivi-2', 'autre');
      await stockage.transaction((d) =>
        d.partagesSuivi.inserer({
          ...{ id: 'partage', usagerId: 'a', affectationId: 'suivi-2', categorie: 'plans' },
          ...{ accordeLe: `${JOUR}T15:00:00.000Z`, retireLe: null },
        }),
      );
      const [lu] = await plansPourCoach('autre', 'suivi-2', le());
      expect(lu).toMatchObject({ id: planId, ecarts: [], plan: { proposition: null } });
      await decider(false);
      expect(await visees()).toEqual([300, 300, 270]);
      expect((await allures()).historique[0]).toMatchObject({ statut: 'refusee', raison: RAISON });
    });

    it('une alerte de suivi ouverte fait attendre une allure plus rapide, jamais une allure plus lente', async () => {
      const alerter = (id: string, affectationId: string | null) =>
        stockage.transaction((d) =>
          d.alertesSuivi.inserer({
            ...{
              id,
              athleteId: 'a',
              code: 'rpe-eleve',
              statut: 'a_valider_coach',
              fenetreFin: JOUR,
              detail: 'Fictif.',
            },
            ...{ detecteeLe: `${JOUR}T15:00:00.000Z`, decideeLe: null, affectationId },
          }),
        );
      // Une alerte hors de ce suivi n'attend pas la décision de ce coach.
      await alerter('ailleurs', null);
      await proposer(-5);
      await alerter('ouverte', 'suivi');
      expect((await allures()).proposition?.empechement).toBe('alertAthlete');
      await refus(decider(true), 'alertAthlete');
      await refus(proposer(-4), 'alertCoach');
      await proposer(5);
      await decider(true);
      expect(await visees()).toEqual([300, 305, 275]);
      // Revenir sur un ralentissement accélère : ce retour attend aussi.
      expect((await allures()).historique[0]?.retour).toBe('alertAthlete');
      await refus(revenir(), 'alertAthlete');
      await deciderAlerte('coach', 'ouverte', 'validee', '', le());
      await revenir();
      expect(await visees()).toEqual([300, 300, 270]);
    });

    it('un écart impossible ou sans effet ne se propose pas ; une proposition sans raison écrite ne peut qu’être refusée', async () => {
      await refus(proposer(5, { jour: '2026-02-03' }), 'noneAhead');
      const seances = (await plan()).seancesStructurees!;
      const rapides = seances.map((seance) => ({
        ...seance,
        blocks: seance.blocks.map((bloc) => (bloc.phase === 'work' ? { ...bloc, targetSecKm: 40 } : bloc)),
      }));
      await recrire(rapides, null);
      await refus(proposer(-40), 'tooFast');
      const { version = 0 } = await plan();
      const ancienne = { ...{ coachId: 'coach', deltaSecKm: 3, version }, creeLe: `${JOUR}T09:00:00.000Z` };
      await recrire(seances, { ...ancienne, statut: 'proposee' });
      expect((await allures()).proposition).toMatchObject({ raison: null, coachPseudo: null, empechement: 'noReason' });
      await refus(decider(true), 'noReason');
      await decider(false);
      expect(await allures()).toMatchObject({ proposition: null, historique: [] });
      expect(await visees()).toEqual([300, 300, 270]);
    });

    it('l’export rend chaque écart à l’athlète, et au coach ce qu’il a écrit, sans les allures de l’athlète', async () => {
      await proposer(5);
      await decider(true);
      await proposer(6, { raison: 'Encore un peu.' });
      const { plansEnregistres } = await exporterDonnees('a', le());
      expect(plansEnregistres).toMatchObject([
        {
          ecartsAllure: [
            { statut: 'acceptee', raison: RAISON, seances: [{ avant: [300, 300], apres: [305, 305] }, {}] },
            { statut: 'proposee', raison: 'Encore un peu.', seances: [], decideeLe: null },
          ],
        },
      ]);
      const { coaching } = (await exporterDonnees('coach', le())) as { coaching: { ecartsProposes: object[] } };
      expect(coaching.ecartsProposes).toEqual([
        {
          ...{ affectationId: 'suivi', deltaSecKm: 5, raison: RAISON, statut: 'acceptee' },
          ...{ proposeeLe: `${JOUR}T15:00:00.000Z`, decideeLe: `${JOUR}T15:00:00.000Z` },
        },
        expect.objectContaining({ raison: 'Encore un peu.', statut: 'proposee', decideeLe: null }),
      ]);
    });

    it('compte du coach supprimé : sa raison et son nom partent, l’athlète garde ses allures et le retour', async () => {
      await proposer(5);
      await decider(true);
      await proposer(6);
      await supprimerCompte('coach', { ...le(), journal: { info: () => undefined } });
      const { proposition, historique } = await allures();
      expect(proposition).toMatchObject({ raison: null, coachPseudo: null, empechement: 'noReason' });
      expect(historique).toMatchObject([{ raison: null, coachPseudo: null, retour: 'possible' }]);
      await revenir();
      expect(await visees()).toEqual([300, 300, 270]);
    });

    it('supprimer le plan ou le compte de l’athlète efface les écarts', async () => {
      const lignes = () => stockage.lire((d) => d.ajustementsAllure.compter({}));
      await proposer(5);
      expect(await lignes()).toBe(1);
      await supprimerPlanDe('a', planId, le());
      expect(await lignes()).toBe(0);
      planId = (await enregistrerPlanPour('a', PARAMETRES, le())).id;
      await ajouter('2026-01-20', '5:00');
      await proposer(5);
      await supprimerCompte('a', { ...le(), journal: { info: () => undefined } });
      expect(await lignes()).toBe(0);
    });
  });
}
