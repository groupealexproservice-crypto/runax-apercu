/**
 * Appartenance de chaque donnée à un suivi et à un accord, par identifiant (registre n° 46, 8125686571 ; décisions du
 * fondateur du 27 décembre 2026). Un nouveau coach ne reçoit rien d'avant son suivi sans un choix de l'athlète, et une
 * ancienne note ne revient pas parce qu'on corrige autre chose. Données fictives, services et stockages réels.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ParametresPlan } from '@/lib/domain/plan';
import * as coaching from '@/lib/serveur/coaching';
import { exporterDonnees } from '@/lib/serveur/comptes';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import type { Stockage } from '@/lib/serveur/depots';
import { creerSortie, journalPourCoach, modifierSortie, sortiePourLecteur } from '@/lib/serveur/journal';
import {
  coursePourCoach,
  enregistrerCourseLab,
  enregistrerTestLab,
  testsPourCoach,
  validerTestLab,
} from '@/lib/serveur/performance-lab';
import { alertesDesAthletes, deciderAlerte, posteDe, postePourCoach } from '@/lib/serveur/pilotage';
import { enregistrerPlanPour, plansPourCoach } from '@/lib/serveur/plans-enregistres';
import { bilansDe, bilansPourCoach, enregistrerBilanDuJour } from '@/lib/serveur/recuperation';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const [A, C, N] = ['ident-athlete', 'ident-coach', 'ident-nouveau'] as const;
const BILAN = { fatigue: 5, sommeilMin: 300, qualiteSommeil: 1, note: '' };
const DOULEUR = 'Une douleur au mollet.';
const PLAN: ParametresPlan = {
  discipline: 'route',
  objectif: '10km',
  niveau: 'intermediaire',
  semaines: 8,
  joursDisponibles: [1, 3, 5, 6],
  sortieLongueJour: 6,
  dureeDepartMin: 60,
};

export function suiteIdentitesSuivi(fabrique: FabriqueStockage): void {
  describe('données rattachées à leur suivi et à leur accord', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    const le = (jour: number, heure = 15, minute = 0) => ({
      stockage,
      maintenant: new Date(Date.UTC(2026, 11, jour, heure, minute)),
    });
    type Quand = ReturnType<typeof le>;
    const course = (jour: number, champs: { notes?: string; ressenti?: string; distanceM?: number } = {}) => ({
      date: `2026-12-${jour}`,
      type: 'facile' as const,
      sport: 'course' as const,
      terrain: null,
      titre: 'Sortie fictive',
      distanceM: 5000,
      dureeS: 1500,
      deniveleM: null,
      rpe: null,
      notes: '',
      ressenti: '',
      ...champs,
    });
    const suivre = async (coach: string, quand: Quand): Promise<string> => {
      const equipe = { usagerId: C, estAdmin: true };
      const paire = { coachPseudo: `test-${coach}`, athletePseudo: `test-${A}` };
      await coaching.proposerAffectation(equipe, paire, quand);
      const id = (await coaching.coachingDeAthlete(A, quand)).propositions[0]?.id ?? '';
      await coaching.repondreAProposition(A, id, true, { ...quand, avertissementLu: true });
      return id;
    };
    const accorder = (quand: Quand) => accorderConsentement(A, 'recuperation', 'fr', quand);
    /** Le texte de l'accord change : celui de la personne porte désormais une version ancienne, sans autre changement. */
    const changerLeTexte = () =>
      stockage.transaction(async (d) => {
        const accords = await d.consentements.de(A);
        await d.consentements.supprimerDe(A);
        for (const accord of accords) {
          await d.consentements.inserer(accord.type === 'recuperation' ? { ...accord, version: '2026-01-01' } : accord);
        }
      });
    const codes = async (coach: string, quand: Quand) =>
      (await postePourCoach(coach, A, quand))?.alertes.map((a) => a.code) ?? null;
    /** Tout ce qu'un coach lit d'une personne, page par page. */
    const lu = async (coach: string, suivi: string, quand: Quand) => ({
      journal: (await journalPourCoach(coach, A, quand))?.map((s) => s.date) ?? null,
      plans: (await plansPourCoach(coach, suivi, quand)).length,
      tests: (await testsPourCoach(coach, A, quand)).length,
      course: (await coursePourCoach(coach, A, quand))?.distanceM ?? null,
      sommeil: (await bilansPourCoach(coach, A, quand)).map((b) => b.date),
      alertes: await codes(coach, quand),
      liste: (await alertesDesAthletes(coach, quand)).get(suivi)?.map((a) => a.code) ?? null,
    });
    const RIEN = { journal: [], plans: 0, tests: 0, course: null, sommeil: [], alertes: [], liste: [] };

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      await insererUsagers(stockage, ...[A, C, N].map((id) => usagerDeTest(id)));
      await stockage.transaction(async (d) => {
        for (const usagerId of [C, N]) {
          await d.coachs.inserer({ usagerId, accordeLe: '2026-12-19T10:00:00.000Z', accordeParId: C });
        }
      });
    });
    afterEach(() => base.fermer());

    describe('note de santé et nouvel accord', () => {
      let sortie: string;
      beforeEach(async () => {
        await suivre(C, le(20, 10));
        await accorder(le(20, 11));
        sortie = await creerSortie(A, course(22, { notes: DOULEUR }), 'saisie', le(22, 10));
        expect(await codes(C, le(22))).toEqual(['mots-cles']);
        await changerLeTexte();
        await accorder(le(23, 8));
      });

      for (const [nom, champs] of [
        ['la distance', { notes: DOULEUR, distanceM: 5200 }],
        ['le ressenti, sans mot de santé', { notes: DOULEUR, ressenti: 'Beau temps.' }],
      ] as const) {
        it(`corriger ${nom} ne ramène pas l’ancienne note`, async () => {
          await modifierSortie(A, sortie, course(22, champs), le(23, 9));
          expect(await codes(C, le(23))).toEqual([]);
          expect((await posteDe(A, le(23))).alertes).toEqual([]);
        });
      }

      it('récrire la note est une nouvelle saisie : l’alerte s’ouvre', async () => {
        await modifierSortie(A, sortie, course(22, { notes: 'La douleur est revenue.' }), le(23, 9));
        expect(await codes(C, le(23))).toEqual(['mots-cles']);
      });
    });

    it('tout premier accord : une note déjà écrite pendant le suivi sert, comme le texte le dit', async () => {
      await suivre(C, le(20, 10));
      await creerSortie(A, course(21, { notes: DOULEUR }), 'saisie', le(21));
      expect(await codes(C, le(21, 16))).toEqual([]);
      await accorder(le(22));
      expect(await codes(C, le(22, 16))).toEqual(['mots-cles']);
    });

    it('même jour, même code : le nouvel accord ouvre sa propre alerte, sans attendre le lendemain', async () => {
      await suivre(C, le(20, 10));
      await accorder(le(20, 11));
      await creerSortie(A, course(22, { notes: DOULEUR }), 'saisie', le(22, 10));
      const ancienne = (await postePourCoach(C, A, le(22, 11)))?.alertes[0]?.id;
      await changerLeTexte();
      await accorder(le(22, 12));
      expect(await codes(C, le(22, 13))).toEqual([]);
      await creerSortie(A, course(22, { notes: 'Autre douleur.', distanceM: 7000 }), 'saisie', le(22, 14));
      const [nouvelle, ...reste] = (await postePourCoach(C, A, le(22, 15)))?.alertes ?? [];
      expect(reste).toEqual([]);
      expect(nouvelle?.code).toBe('mots-cles');
      expect(nouvelle?.id).not.toBe(ancienne);
      // Un second calcul ne la double pas.
      expect(await codes(C, le(22, 16))).toEqual(['mots-cles']);
      await expect(deciderAlerte(C, ancienne ?? '', 'validee', '', le(22, 17))).rejects.toMatchObject({
        cle: 'coaching.alert.notFound',
      });
      await deciderAlerte(C, nouvelle?.id ?? '', 'validee', '', le(22, 17));
    });

    for (const [nom, heure] of [
      ['fixe', 15],
      ['reculée d’une heure', 14],
    ] as const) {
      it(`horloge ${nom} : le nouvel accord est accepté, à sa vraie date, et rien d’ancien ne revient`, async () => {
        await suivre(C, le(20, 10));
        await accorder(le(20, 11));
        for (const jour of [21, 22]) await enregistrerBilanDuJour(A, BILAN, le(jour, 15));
        expect(await codes(C, le(22))).toContain('fatigue-elevee');
        await changerLeTexte();
        await accorder(le(22, heure));
        expect(await bilansPourCoach(C, A, le(22, heure))).toEqual([]);
        expect(await codes(C, le(22, heure))).toEqual([]);
        const enCours = (await stockage.lire((d) => d.consentements.de(A))).find(
          (c) => c.type === 'recuperation' && c.retireLe === null,
        );
        expect(enCours?.accordeLe).toBe(le(22, heure).maintenant.toISOString());
        expect(await bilansDe(A, le(22))).toHaveLength(2);
      });
    }

    describe('nouveau coach, accord inchangé', () => {
      let suivi: string;
      let ancienne: string;
      let test: string;
      beforeEach(async () => {
        const premier = await suivre(C, le(20, 10));
        await accorder(le(20, 11));
        ancienne = await creerSortie(A, course(21, { notes: DOULEUR }), 'saisie', le(21));
        for (const jour of [21, 22]) await enregistrerBilanDuJour(A, BILAN, le(jour));
        await enregistrerPlanPour(A, PLAN, le(21));
        const champs = { protocole: '10km', contexte: '', date: '2026-12-20', distanceM: 10_000, dureeS: 3000 };
        test = (await enregistrerTestLab(A, { ...champs, valideHumain: false }, le(21))).id;
        await enregistrerCourseLab(
          A,
          { date: '2027-03-01', distanceM: 10_000, objectifS: 3000, resultatS: null },
          le(21),
        );
        expect(await lu(C, premier, le(22))).toMatchObject({
          journal: ['2026-12-21'],
          plans: 1,
          tests: 1,
          course: 10_000,
          sommeil: ['2026-12-21', '2026-12-22'],
        });
        await coaching.terminerMonCoaching(A, premier, le(22, 18));
        suivi = await suivre(N, le(22, 20));
      });

      it('rien d’avant son suivi : journal, plans, tests, course visée, sommeil, alertes', async () => {
        expect(await lu(N, suivi, le(22, 21))).toEqual(RIEN);
        expect(await sortiePourLecteur({ id: N, estAdmin: false }, ancienne, le(22, 21))).toBeNull();
        await expect(validerTestLab(N, A, test, le(22, 21))).rejects.toMatchObject({ name: 'ErreurMetier' });
      });

      it('ce qui est saisi pendant son suivi lui parvient ; les anciens bilans ne complètent pas le compte', async () => {
        await enregistrerBilanDuJour(A, BILAN, le(23));
        await creerSortie(A, course(23), 'saisie', le(23));
        expect(await lu(N, suivi, le(23, 16))).toMatchObject({
          journal: ['2026-12-23'],
          sommeil: ['2026-12-23'],
          alertes: [],
        });
        await enregistrerBilanDuJour(A, BILAN, le(24));
        await enregistrerPlanPour(A, PLAN, le(24));
        const apres = await lu(N, suivi, le(24, 16));
        expect(apres).toMatchObject({ plans: 1, tests: 0, sommeil: ['2026-12-23', '2026-12-24'] });
        expect(apres.alertes).toContain('fatigue-elevee');
        expect(apres.alertes).not.toContain('mots-cles');
      });

      it('l’athlète partage une catégorie, et elle seule, puis la retire', async () => {
        const attendus = {
          journal: { journal: ['2026-12-21'] },
          plans: { plans: 1 },
          tests: { tests: 1 },
          objectif: { course: 10_000 },
          sommeil: { sommeil: ['2026-12-21', '2026-12-22'] },
        } as const;
        for (const [categorie, attendu] of Object.entries(attendus)) {
          await coaching.definirPartagesSuivi(A, suivi, [categorie], le(23));
          expect(await lu(N, suivi, le(23, 16))).toEqual({ ...RIEN, ...attendu });
        }
        await coaching.definirPartagesSuivi(A, suivi, [], le(23, 17));
        expect(await lu(N, suivi, le(23, 18))).toEqual(RIEN);
        // La preuve de chaque choix, et de son retrait, reste à l'athlète.
        const donnees = JSON.parse(JSON.stringify(await exporterDonnees(A, le(24)))) as {
          partagesAuCoach: { categorie: string; retireLe: string | null }[];
        };
        expect(donnees.partagesAuCoach).toHaveLength(5);
        expect(donnees.partagesAuCoach.every((p) => p.retireLe !== null)).toBe(true);
      });

      it('le sommeil partagé suit encore l’accord de récupération', async () => {
        await coaching.definirPartagesSuivi(A, suivi, ['sommeil'], le(23));
        expect(await bilansPourCoach(N, A, le(23))).toHaveLength(2);
        await changerLeTexte();
        expect(await bilansPourCoach(N, A, le(23))).toEqual([]);
        await accorder(le(23, 16));
        expect(await bilansPourCoach(N, A, le(23, 17))).toEqual([]);
        await retirerConsentement(A, 'recuperation', le(23, 18));
        expect(await bilansPourCoach(N, A, le(23, 19))).toEqual([]);
      });

      it('un choix ne vaut que pour ce suivi, et seule l’athlète le fait', async () => {
        await coaching.definirPartagesSuivi(A, suivi, ['journal', 'tests'], le(23));
        for (const [qui, id, categories] of [
          [N, suivi, ['plans']],
          [A, 'suivi-inconnu', ['plans']],
          [A, suivi, ['tout']],
        ] as const) {
          await expect(coaching.definirPartagesSuivi(qui, id, categories, le(23))).rejects.toMatchObject({
            name: 'ErreurMetier',
          });
        }
        await coaching.terminerMonCoaching(A, suivi, le(24));
        await expect(coaching.definirPartagesSuivi(A, suivi, ['plans'], le(24))).rejects.toMatchObject({
          name: 'ErreurMetier',
        });
        const suivant = await suivre(N, le(25));
        expect(await lu(N, suivant, le(25, 16))).toEqual(RIEN);
      });

      it('l’athlète garde tout : journal, bilans, tests et alertes', async () => {
        expect(await bilansDe(A, le(23))).toHaveLength(2);
        expect((await posteDe(A, le(22, 21))).alertes.map((a) => a.code)).toEqual(
          expect.arrayContaining(['mots-cles', 'fatigue-elevee']),
        );
        expect(JSON.stringify(await exporterDonnees(A, le(23)))).toContain(DOULEUR);
      });
    });
  });
}
