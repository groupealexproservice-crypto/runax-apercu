/**
 * Deux historiques jumeaux (registre n° 46, 8127196592) : les données autorisées au coach sont les mêmes, un seul contient
 * une sortie privée d'avant le suivi. Tout ce que le coach lit ou exporte doit être identique, sauf pendant un partage
 * explicite de l'ancien journal. Données fictives, services et stockages réels, l'un après l'autre.
 */
import { describe, expect, it } from 'vitest';
import { syntheseHebdo } from '@/lib/domain/pilotage';
import type { SortieValidee } from '@/lib/domain/sorties';
import * as coaching from '@/lib/serveur/coaching';
import { exporterDonnees } from '@/lib/serveur/comptes';
import { accorderConsentement } from '@/lib/serveur/consentements';
import type { Stockage } from '@/lib/serveur/depots';
import { creerSortie, journalDe, journalPourCoach } from '@/lib/serveur/journal';
import {
  coursePourCoach,
  definirSelectionLab,
  selectionPourCoach,
  testsPourCoach,
} from '@/lib/serveur/performance-lab';
import { alertesDesAthletes, deciderAlerte, posteDe, postePourCoach } from '@/lib/serveur/pilotage';
import { plansPourCoach } from '@/lib/serveur/plans-enregistres';
import { bilansPourCoach, enregistrerBilanDuJour } from '@/lib/serveur/recuperation';
import { insererUsagers, usagerDeTest, type FabriqueStockage } from './stockages';

const [A, C, N] = ['jumeau-athlete', 'jumeau-coach', 'jumeau-nouveau'] as const;

export function suiteConfidentialiteCharge(fabrique: FabriqueStockage): void {
  const le = (stockage: Stockage, jour: number, heure = 15) => ({
    stockage,
    maintenant: new Date(Date.UTC(2026, 11, jour, heure)),
  });
  const course = (jour: number, rpe: number | null, champs: Partial<SortieValidee> = {}): SortieValidee => ({
    date: `2026-12-${String(jour).padStart(2, '0')}`,
    type: 'facile',
    sport: 'course',
    terrain: null,
    titre: 'Sortie fictive',
    distanceM: 5000,
    dureeS: 1800,
    deniveleM: null,
    rpe,
    notes: '',
    ressenti: '',
    ...champs,
  });
  const suivre = async (stockage: Stockage, coach: string, jour: number, heure = 10) => {
    const quand = le(stockage, jour, heure);
    const paire = { coachPseudo: `test-${coach}`, athletePseudo: `test-${A}` };
    await coaching.proposerAffectation({ usagerId: C, estAdmin: true }, paire, quand);
    const id = (await coaching.coachingDeAthlete(A, quand)).propositions[0]?.id ?? '';
    await coaching.repondreAProposition(A, id, true, { ...quand, avertissementLu: true });
    return id;
  };
  /** Tout ce qu'un coach lit et exporte. Les identifiants tirés au hasard deviennent leur ordre d'apparition. */
  const vuPar = async (stockage: Stockage, coach: string, suivi: string, jour: number, heure = 15) => {
    const quand = le(stockage, jour, heure);
    const vu = {
      journal: await journalPourCoach(coach, A, quand),
      poste: await postePourCoach(coach, A, quand),
      liste: (await alertesDesAthletes(coach, quand)).get(suivi) ?? null,
      seancesLab: await selectionPourCoach(coach, A, quand),
      tests: await testsPourCoach(coach, A, quand),
      course: await coursePourCoach(coach, A, quand),
      sommeil: await bilansPourCoach(coach, A, quand),
      plans: await plansPourCoach(coach, suivi, quand),
      espace: await coaching.espaceCoachPour(coach, suivi, quand),
      athletes: await coaching.athletesDeCoach(coach, quand),
      export: await exporterDonnees(coach, quand),
    };
    const ordre = new Map<string, string>();
    return JSON.parse(
      JSON.stringify(vu).replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, (id) => {
        if (!ordre.has(id)) ordre.set(id, `id-${ordre.size + 1}`);
        return ordre.get(id)!;
      }),
    ) as typeof vu;
  };
  const codes = (vu: Awaited<ReturnType<typeof vuPar>>) => vu.poste?.alertes.map((a) => a.code).sort() ?? null;

  /** Alertes de l'athlète : code, portée (tout son journal, ou son suivi) et statut. */
  const siennes = async (stockage: Stockage, jour: number, heure = 15) =>
    (await posteDe(A, le(stockage, jour, heure))).alertes
      .map((a) => `${a.code} ${a.affectationId ? 'suivi' : 'journal'} ${a.statut}`)
      .sort();

  /** Joue le même scénario deux fois, sans puis avec la sortie privée. */
  async function jumeaux<T>(privee: SortieValidee, scenario: (s: Stockage) => Promise<T>): Promise<[T, T]> {
    const jouer = async (avec: boolean) => {
      const base = await fabrique();
      try {
        const { stockage } = base;
        await insererUsagers(stockage, ...[A, C, N].map((id) => usagerDeTest(id)));
        await stockage.transaction(async (d) => {
          for (const usagerId of [C, N]) {
            await d.coachs.inserer({ usagerId, accordeLe: '2026-12-01T10:00:00.000Z', accordeParId: C });
          }
        });
        // Avant le suivi, qui commence à 10 h : la sortie ne lui appartient pas.
        if (avec) await creerSortie(A, privee, 'fichier', le(stockage, Number(privee.date.slice(-2)), 8));
        return await scenario(stockage);
      } finally {
        await base.fermer();
      }
    };
    return [await jouer(false), await jouer(true)];
  }

  describe('charge et confidentialité : deux historiques jumeaux', () => {
    it('ancienne copie privée : avant, pendant et après le partage, puis avec un nouveau coach', async () => {
      // Même course que celle du 10, venue d'un fichier et notée 3 : dans le journal complet, c'est elle qui est gardée.
      const [sans, avec] = await jumeaux(course(10, 3), async (stockage) => {
        const suivi = await suivre(stockage, C, 10);
        const partagee = await creerSortie(A, course(10, 9), 'saisie', le(stockage, 10, 12));
        await creerSortie(A, course(11, 9, { distanceM: 8000, dureeS: 2700 }), 'saisie', le(stockage, 11, 12));
        await definirSelectionLab(A, [partagee], suivi, le(stockage, 11, 13));
        const avant = await vuPar(stockage, C, suivi, 12);
        await coaching.definirPartagesSuivi(A, suivi, ['journal'], le(stockage, 12, 16));
        const pendant = await vuPar(stockage, C, suivi, 12, 17);
        await coaching.definirPartagesSuivi(A, suivi, [], le(stockage, 12, 18));
        const apres = await vuPar(stockage, C, suivi, 12, 19);
        const sien = await journalDe(A, le(stockage, 12, 20));
        const poste = await posteDe(A, le(stockage, 12, 20));
        await coaching.terminerMonCoaching(A, suivi, le(stockage, 13));
        const ancien = await journalPourCoach(C, A, le(stockage, 13, 16));
        const suivant = await suivre(stockage, N, 14);
        const nouveau = await vuPar(stockage, N, suivant, 14);
        const export_ = await exporterDonnees(A, le(stockage, 14));
        return { avant, pendant, apres, sien, poste, ancien, nouveau, export_ };
      });

      expect(avec.avant).toEqual(sans.avant);
      expect(codes(sans.avant)).toEqual(['rpe-eleve']);
      expect(sans.avant.seancesLab).toHaveLength(1);
      expect(sans.avant.journal?.map((s) => s.doublonDe)).toEqual([null, null]);

      // Le partage est le choix de l'athlète : lui seul fait paraître la copie, et la marque sur la séance qu'elle répète.
      expect(sans.pendant.journal).toHaveLength(2);
      expect(avec.pendant.journal).toHaveLength(3);
      expect(avec.pendant.journal?.filter((s) => s.doublonDe !== null)).toHaveLength(1);

      expect(avec.apres).toEqual(sans.apres);
      expect([sans.ancien, avec.ancien]).toEqual([null, null]);
      expect(avec.nouveau).toEqual(sans.nouveau);
      expect(avec.nouveau.journal).toEqual([]);
      expect(codes(avec.nouveau)).toEqual([]);

      // L'athlète garde tout, et sa charge reste celle de son journal complet, copie comptée une fois.
      expect([sans.sien.length, avec.sien.length]).toEqual([2, 3]);
      expect(sans.poste.synthese).toMatchObject({ seancesRpe: 2, charge: 9 * 30 + 9 * 45, suffisant: true });
      expect(avec.poste.synthese).toMatchObject({ seancesRpe: 2, charge: 3 * 30 + 9 * 45, suffisant: true });
      expect((avec.export_.sorties as unknown[]).length).toBe(3);
    });

    it('ancienne charge privée : une hausse apparente en début de suivi ne dit rien au coach, ni par sa présence ni par son absence', async () => {
      const [sans, avec] = await jumeaux(course(9, 9, { dureeS: 9000 }), async (stockage) => {
        const suivi = await suivre(stockage, C, 10);
        for (const jour of [11, 12]) await creerSortie(A, course(jour, 3), 'saisie', le(stockage, jour, 12));
        for (const jour of [16, 18, 20]) await creerSortie(A, course(jour, 6), 'saisie', le(stockage, jour, 12));
        return { debut: await vuPar(stockage, C, suivi, 21), poste: await posteDe(A, le(stockage, 21, 16)) };
      });
      expect(avec.debut).toEqual(sans.debut);
      expect(codes(avec.debut)).toEqual([]);
      // L'athlète, elle, lit la règle sur tout son journal : une hausse sans la grosse sortie du 9, aucune avec.
      expect(sans.poste.alertes.map((a) => a.code)).toEqual(['charge-hausse']);
      expect(avec.poste.alertes).toEqual([]);
    });

    it('la hausse parvient au coach dès que son suivi couvre les deux semaines comparées', async () => {
      const [sans, avec] = await jumeaux(course(9, 9, { dureeS: 9000 }), async (stockage) => {
        const suivi = await suivre(stockage, C, 10);
        for (const jour of [13, 15]) await creerSortie(A, course(jour, 3), 'saisie', le(stockage, jour, 12));
        for (const jour of [20, 22, 24]) await creerSortie(A, course(jour, 6), 'saisie', le(stockage, jour, 12));
        return vuPar(stockage, C, suivi, 25);
      });
      expect(avec).toEqual(sans);
      expect(codes(avec)).toEqual(['charge-hausse']);
    });

    it('silence d’un programme publié : ni signalé trop tôt, ni expliqué par une sortie privée', async () => {
      const [sans, avec] = await jumeaux(course(9, 3), async (stockage) => {
        const suivi = await suivre(stockage, C, 10);
        const programme = await coaching.enregistrerProgramme(
          C,
          suivi,
          { titre: 'Bloc fictif', contenu: 'Footing facile, deux fois par semaine.' },
          le(stockage, 10, 11),
        );
        const { modifieLe } = (await coaching.espaceCoachPour(C, suivi, le(stockage, 10, 11)))!.programmes[0]!;
        await coaching.changerStatutProgramme(
          C,
          programme,
          { statut: 'publie', versionLue: modifieLe },
          le(stockage, 10, 12),
        );
        return [await vuPar(stockage, C, suivi, 11), await vuPar(stockage, C, suivi, 19)] as const;
      });
      expect(avec).toEqual(sans);
      expect(avec.map(codes)).toEqual([[], ['silence']]);
    });

    it('la décision du coach sur son suivi ne décide pas l’alerte du journal de l’athlète, et inversement', async () => {
      // La copie privée, notée 3, remplace la séance notée 9 dans le journal complet : l'effort élevé n'y est pas répété.
      const [sans, avec] = await jumeaux(course(10, 3), async (stockage) => {
        await suivre(stockage, C, 10);
        await creerSortie(A, course(10, 9), 'saisie', le(stockage, 10, 12));
        await creerSortie(A, course(11, 9, { distanceM: 8000, dureeS: 2700 }), 'saisie', le(stockage, 11, 12));
        const ouvertes = await siennes(stockage, 12);
        const alerte = (await postePourCoach(C, A, le(stockage, 12, 16)))?.alertes[0]?.id ?? '';
        await deciderAlerte(C, alerte, 'ignoree', 'Hors sujet', le(stockage, 12, 17));
        const decidees = await siennes(stockage, 12, 18);
        return { ouvertes, decidees, lendemain: await siennes(stockage, 13) };
      });
      expect(sans.ouvertes).toEqual(['rpe-eleve journal detectee', 'rpe-eleve suivi a_valider_coach']);
      expect(sans.decidees).toEqual(['rpe-eleve journal detectee', 'rpe-eleve suivi ignoree']);
      // Le lendemain, la condition dure : nouvelle alerte du suivi seulement, celle du journal est encore ouverte.
      expect(sans.lendemain).toEqual([...sans.decidees, 'rpe-eleve suivi a_valider_coach'].sort());
      expect(avec.ouvertes).toEqual(['rpe-eleve suivi a_valider_coach']);
      expect(avec.decidees).toEqual(['rpe-eleve suivi ignoree']);
    });

    it('suivi commencé tard le soir : le quatorzième jour se compte à Montréal, surcharge combinée comprise', async () => {
      const [sans, avec] = await jumeaux(course(9, 9, { dureeS: 9000 }), async (stockage) => {
        // Le 11 à 3 h UTC, il est 22 h le 10 à Montréal.
        const suivi = await suivre(stockage, C, 11, 3);
        await accorderConsentement(A, 'recuperation', 'fr', le(stockage, 11, 4));
        for (const jour of [13, 15]) await creerSortie(A, course(jour, 3), 'saisie', le(stockage, jour, 12));
        for (const jour of [19, 21, 23]) await creerSortie(A, course(jour, 6), 'saisie', le(stockage, jour, 12));
        const bilan = { fatigue: 5, sommeilMin: 480, qualiteSommeil: 3, note: '' };
        for (const jour of [22, 23]) await enregistrerBilanDuJour(A, bilan, le(stockage, jour, 13));
        const veille = await vuPar(stockage, C, suivi, 23);
        const personne = await siennes(stockage, 23, 16);
        // Le 24 à 4 h UTC, c'est encore le 23 à Montréal ; à 6 h, c'est le 24.
        const presque = await vuPar(stockage, C, suivi, 24, 4);
        return { veille, personne, presque, jourDit: await vuPar(stockage, C, suivi, 24, 6) };
      });
      expect(avec.veille).toEqual(sans.veille);
      expect(avec.jourDit).toEqual(sans.jourDit);
      expect(codes(avec.veille)).toEqual(['fatigue-elevee']);
      expect(codes(avec.presque)).toEqual(['fatigue-elevee']);
      expect(codes(avec.jourDit)).toEqual(['charge-hausse', 'fatigue-elevee', 'surcharge-combinee']);
      expect(avec.veille.espace?.debut).toBe('2026-12-10');
      expect(avec.personne).toEqual(
        expect.arrayContaining(['charge-hausse journal detectee', 'surcharge-combinee journal detectee']),
      );
    });

    it('charge nulle et données insuffisantes restent distinctes', () => {
      const seance = (dureeS: number, rpe: number | null) => ({
        date: '2026-12-10',
        rpe,
        dureeS,
        ressenti: '',
        notes: '',
        doublonDe: null,
      });
      // Deux efforts de quelques secondes : la charge mesurée s'arrondit à 0, elle est connue.
      expect(syntheseHebdo([seance(1, 1), seance(2, 1)], '2026-12-12')).toMatchObject({ charge: 0, suffisant: true });
      for (const manque of [[], [seance(1800, 5)], [seance(1800, 5), seance(1800, null)]]) {
        expect(syntheseHebdo(manque, '2026-12-12')).toMatchObject({ charge: null, suffisant: false });
      }
    });
  });
}
