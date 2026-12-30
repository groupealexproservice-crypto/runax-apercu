/**
 * Rapports du laboratoire sur les deux stockages : figés, à une seule personne, montrés à son coach par un geste, et
 * fermés par tout ce qui ferme un accès.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  proposerAffectation,
  repondreAProposition,
  retirerRoleCoach,
  terminerAffectationParEquipe,
  terminerMonCoaching,
} from '@/lib/serveur/coaching';
import { bloquer, debloquer, exporterDonnees, supprimerCompte } from '@/lib/serveur/comptes';
import { empreinteAcces, fermerPartagesRapports } from '@/lib/serveur/acces-coach';
import type { Stockage } from '@/lib/serveur/depots';
import { journalDe, supprimerSortie } from '@/lib/serveur/journal';
import {
  creerRapport,
  partagerRapport,
  rapportDe,
  rapportPourCoach,
  rapportsDe,
  rapportsPourCoach,
  retirerPartageRapport,
  supprimerRapport,
} from '@/lib/serveur/lab-rapports';
import type { SortieStockee } from '@/lib/serveur/modele';
import { deriverCles, pseudonyme } from '@/lib/serveur/revocations/journal';
import { appliquerOrpheline } from '@/lib/serveur/revocations/effets';
import { revocationsNotees } from '@/lib/serveur/revocations/noter';
import { fermerAcces } from '@/lib/serveur/sauvegarde/fermeture';
import { RAPPORTS_MAX } from '@/lib/performance-lab/rapports-bornes';
import { insererUsagers, SAISIE_MAIN, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const [A, B, C, N, T, E] = [
  'rapport-a',
  'rapport-b',
  'rapport-coach',
  'rapport-coach-2',
  'rapport-tiers',
  'rapport-eq',
];
const PRIVE = 'phrase-privee-du-journal';

export const sortie = (id: string, auteurId: string, champs: Partial<SortieStockee>): SortieStockee => ({
  id,
  auteurId,
  date: '2026-12-15',
  type: 'course',
  ...SAISIE_MAIN,
  titre: `${PRIVE} titre`,
  distanceM: 5000,
  dureeS: 1500,
  deniveleM: null,
  notes: `${PRIVE} notes`,
  ressenti: `${PRIVE} ressenti`,
  rpe: 4,
  fcMoyenne: null,
  fcMax: null,
  origine: 'saisie',
  partage: 'prive',
  partageLe: null,
  bravos: [],
  commentaires: [],
  masquee: false,
  creeLe: '2026-12-15T15:00:00.000Z',
  modifieLe: '2026-12-15T15:00:00.000Z',
  ...champs,
});

export function suiteRapportsLab(fabrique: FabriqueStockage): void {
  describe('rapports du laboratoire', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    let suivi = '';
    let rapport = '';
    const le = (jour: number, heure = 15) => ({ stockage, maintenant: new Date(Date.UTC(2026, 11, jour, heure)) });
    const DEMANDE = { titre: 'Trois semaines fictives', note: `${PRIVE} note`, debut: '2026-12-14', semaines: 1 };

    const suivre = async (coach: string, athlete: string, jour: number) => {
      await proposerAffectation(
        { usagerId: E, estAdmin: true },
        { coachPseudo: `test-${coach}`, athletePseudo: `test-${athlete}` },
        le(jour),
      );
      const ouverte = await stockage.lire((d) => d.affectations.deAthlete(athlete));
      const id = ouverte.find((a) => a.statut === 'proposee')!.id;
      await repondreAProposition(athlete, id, true, { ...le(jour), avertissementLu: true });
      return id;
    };
    /** Ce que ce compte lit du rapport par les deux portes du coach. */
    const lu = async (lecteur: string, jour = 23) => ({
      liste: (await rapportsPourCoach(lecteur, suivi, le(jour))).map((r) => r.id),
      ouvert: (await rapportPourCoach(lecteur, rapport, le(jour)))?.titre ?? null,
    });
    const lignes = () => stockage.lire((d) => d.labRapportsPartages.liste());
    const FERME = { liste: [], ouvert: null };

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      await insererUsagers(stockage, ...[A, B, C, N, T, E].map((id) => usagerDeTest(id)));
      const accordeLe = le(10).maintenant.toISOString();
      await stockage.transaction(async (d) => {
        for (const usagerId of [C, N]) await d.coachs.inserer({ usagerId, accordeLe, accordeParId: E });
        await d.sorties.inserer(sortie('mesuree', A, { origine: 'fichier', distanceM: 10_000, dureeS: 3000, rpe: 5 }));
        await d.sorties.inserer(sortie('declaree', A, { date: '2026-12-17' }));
        await d.sorties.inserer(
          sortie('strava', A, { origine: 'strava', date: '2026-12-18', distanceM: 21_100, dureeS: 6600 }),
        );
        await d.sorties.inserer(sortie('autre-personne', B, { distanceM: 42_195, dureeS: 14_000 }));
      });
      suivi = await suivre(C, A, 20);
      rapport = await creerRapport(A, DEMANDE, le(21));
    });
    afterEach(() => base.fermer());

    it('est figé : ni une correction du journal, ni une suppression ne changent ses chiffres', async () => {
      const avant = await rapportDe(A, rapport, le(21));
      expect(avant?.contenu?.blocs.apres).toMatchObject({ courses: 2, distanceM: 15_000, declarees: 1 });
      await stockage.transaction(async (d) => {
        await d.sorties.supprimerDeAuteur(A);
        await d.sorties.inserer(sortie('nouvelle', A, { distanceM: 30_000, dureeS: 9000 }));
      });
      expect(await rapportDe(A, rapport, le(22))).toEqual(avant);
      const second = await creerRapport(A, DEMANDE, le(22));
      expect((await rapportDe(A, second, le(22)))?.contenu?.blocs.apres.distanceM).toBe(30_000);
    });

    it('laisse Strava dehors, même quand elle double une sortie du journal', async () => {
      await stockage.transaction((d) =>
        d.sorties.inserer(
          sortie('strava-double', A, {
            origine: 'strava',
            distanceM: 10_000,
            dureeS: 3000,
            creeLe: '2026-12-14T10:00:00.000Z',
          }),
        ),
      );
      const id = await creerRapport(A, DEMANDE, le(22));
      expect((await rapportDe(A, id, le(22)))?.contenu?.blocs.apres).toMatchObject({ courses: 2, distanceM: 15_000 });
    });

    it('n’a ni texte du journal, ni fréquence cardiaque, ni effort sortie par sortie', async () => {
      await stockage.transaction((d) =>
        d.sorties.inserer(sortie('coeur', A, { origine: 'fichier', date: '2026-12-16', fcMoyenne: 171, fcMax: 189 })),
      );
      const id = await creerRapport(A, DEMANDE, le(22));
      const texte = JSON.stringify((await rapportDe(A, id, le(22)))?.contenu);
      expect(texte).not.toContain(PRIVE);
      expect(texte).not.toMatch(/\b(171|189)\b/);
      expect(texte).not.toMatch(/"(fc\w*|rpe|titre|notes?|ressenti|passages|trace\w*)"/);
    });

    it('n’est lu, partagé ni supprimé par personne d’autre', async () => {
      for (const lecteur of [B, C, N, T, E]) {
        expect(await rapportDe(lecteur, rapport, le(22))).toBeNull();
        expect((await rapportsDe(lecteur, le(22))).map((r) => r.id)).toEqual([]);
        for (const acte of [
          () => supprimerRapport(lecteur, rapport, le(22)),
          () => partagerRapport(lecteur, rapport, suivi, le(22)),
          () => retirerPartageRapport(lecteur, rapport, le(22)),
        ]) {
          await expect(acte()).rejects.toMatchObject({ name: 'ErreurMetier' });
        }
      }
      expect((await rapportsDe(A, le(22))).map((r) => r.id)).toEqual([rapport]);
      expect(await lignes()).toEqual([]);
    });

    it('s’arrête à la limite, même pour deux demandes en même temps', async () => {
      await stockage.transaction(async (d) => {
        const modele = (await d.labRapports.trouver({ id: rapport }))!;
        for (let i = 0; i < RAPPORTS_MAX - 2; i += 1) await d.labRapports.inserer({ ...modele, id: `rapport-${i}` });
      });
      const essais = await Promise.allSettled([creerRapport(A, DEMANDE, le(22)), creerRapport(A, DEMANDE, le(22))]);
      expect(essais.map((e) => e.status).sort()).toEqual(['fulfilled', 'rejected']);
      expect(await rapportsDe(A, le(22))).toHaveLength(RAPPORTS_MAX);
    });

    describe('partagé avec le coach du suivi', () => {
      beforeEach(async () => {
        expect(await lu(C, 21)).toEqual(FERME);
        await partagerRapport(A, rapport, suivi, le(22));
        expect(await lu(C, 22)).toEqual({ liste: [rapport], ouvert: DEMANDE.titre });
      });

      it('montre au coach le titre, la période et les chiffres, jamais la note', async () => {
        const recu = await rapportPourCoach(C, rapport, le(22));
        const mien = await rapportDe(A, rapport, le(22));
        expect(recu).toEqual({
          id: rapport,
          titre: DEMANDE.titre,
          debut: '2026-12-14',
          fin: '2026-12-20',
          creeLe: le(21).maintenant.toISOString(),
          affectationId: suivi,
          athletePseudo: `test-${A}`,
          contenu: mien?.contenu,
        });
        expect(mien?.note).toBe(DEMANDE.note);
        expect(JSON.stringify(await rapportsPourCoach(C, suivi, le(22)))).not.toContain(PRIVE);
        expect(mien?.partageLe).toBe(le(22).maintenant.toISOString());
      });

      it('reste fermé à un tiers, à un autre coach, à l’équipe et à un autre athlète suivi', async () => {
        await suivre(C, B, 22);
        for (const lecteur of [A, B, N, T, E]) expect(await lu(lecteur), lecteur).toEqual(FERME);
      });

      it('un seul rapport à la fois : les autres restent à la personne', async () => {
        const second = await creerRapport(A, { ...DEMANDE, titre: 'Gardé pour soi' }, le(22));
        expect(await rapportPourCoach(C, second, le(22))).toBeNull();
        expect((await rapportsPourCoach(C, suivi, le(22))).map((r) => r.id)).toEqual([rapport]);
      });

      it('repartager ne double pas la ligne', async () => {
        await partagerRapport(A, rapport, suivi, le(23));
        expect(await lignes()).toHaveLength(1);
      });

      it('l’empreinte d’accès change au partage et au retrait : une page du coach en cours se relit', async () => {
        const partagee = await empreinteAcces(C, suivi, le(22));
        await retirerPartageRapport(A, rapport, le(23));
        const retiree = await empreinteAcces(C, suivi, le(23));
        await partagerRapport(A, rapport, suivi, le(23, 16));
        expect(new Set([partagee, retiree, await empreinteAcces(C, suivi, le(23, 17))]).size).toBe(3);
      });

      it('le retrait se note au journal des révocations et garde la ligne, même avec une horloge en retard', async () => {
        const [ligne] = await lignes();
        await retirerPartageRapport(A, rapport, le(1));
        expect(await lu(C)).toEqual(FERME);
        expect(await lignes()).toEqual([{ ...ligne, retireLe: le(1).maintenant.toISOString() }]);
        await partagerRapport(A, rapport, suivi, le(24));
        const ouverte = (await lignes()).find((p) => p.retireLe === null)!;
        const notees = await stockage.transaction(async (d) => {
          await d.usagers.verrouiller(A);
          await fermerPartagesRapports(d, { rapportId: rapport }, le(24).maintenant.toISOString());
          return revocationsNotees(d);
        });
        expect(notees).toEqual([{ type: 'partage', compteId: A, objetId: ouverte.id }]);
      });

      for (const [nom, fermer] of [
        ['retrait du partage', () => retirerPartageRapport(A, rapport, le(23, 12))],
        ['suppression du rapport', () => supprimerRapport(A, rapport, le(23, 12))],
        ['fin du suivi par l’athlète', () => terminerMonCoaching(A, suivi, le(23, 12))],
        [
          'fin du suivi par l’équipe',
          () => terminerAffectationParEquipe({ usagerId: E, estAdmin: true }, suivi, le(23, 12)),
        ],
        ['rôle de coach retiré', () => retirerRoleCoach({ usagerId: E, estAdmin: true }, C, le(23, 12))],
        ['compte du coach supprimé', () => supprimerCompte(C, { ...le(23, 12), journal: { info: () => undefined } })],
        ['coach bloqué par l’athlète', () => bloquer(A, C, le(23, 12))],
        ['athlète bloqué par le coach', () => bloquer(C, A, le(23, 12))],
        ['reprise d’une sauvegarde', () => fermerAcces(stockage, le(23, 12))],
      ] as const) {
        it(`${nom} : le coach ne lit plus rien et aucune ligne ne reste ouverte`, async () => {
          await fermer();
          expect(await lu(C)).toEqual(FERME);
          expect((await lignes()).filter((p) => p.retireLe === null)).toEqual([]);
          expect((await rapportsDe(A, le(23))).every((r) => r.partageLe === null)).toBe(true);
        });
      }

      it('supprimer une sortie, reprendre le rapport, supprimer le rapport : trois gestes, trois effets', async () => {
        const mien = await rapportDe(A, rapport, le(22));
        const recu = await rapportPourCoach(C, rapport, le(22));
        // La sortie quitte le journal. Le rapport déjà créé garde ses totaux, pour la personne et pour son coach.
        await supprimerSortie(A, 'mesuree', le(23));
        expect((await journalDe(A, le(23))).map((s) => s.id)).not.toContain('mesuree');
        expect(await rapportDe(A, rapport, le(23))).toEqual(mien);
        expect(await rapportPourCoach(C, rapport, le(23))).toEqual(recu);
        // Le partage repris ferme la lecture du coach et n'efface rien chez la personne.
        await retirerPartageRapport(A, rapport, le(23));
        expect(await lu(C)).toEqual(FERME);
        expect(await rapportDe(A, rapport, le(23))).toEqual({ ...mien, partageLe: null });
        // Le rapport supprimé disparaît pour tout le monde ; le reste du journal ne change pas.
        const journal = await journalDe(A, le(23));
        await supprimerRapport(A, rapport, le(24));
        expect(await rapportDe(A, rapport, le(24))).toBeNull();
        expect(await lu(C, 24)).toEqual(FERME);
        expect(await stockage.lire((d) => d.labRapports.liste())).toEqual([]);
        expect(await journalDe(A, le(24))).toEqual(journal);
      });

      it('débloquer le coach ne rouvre rien ; bloqué, il ne reçoit aucun nouveau rapport', async () => {
        await bloquer(A, C, le(23));
        await expect(partagerRapport(A, rapport, suivi, le(23))).rejects.toMatchObject({ name: 'ErreurMetier' });
        await debloquer(A, C, le(23));
        expect(await lu(C, 24)).toEqual(FERME);
        await partagerRapport(A, rapport, suivi, le(24));
        expect(await lu(C, 24)).toEqual({ liste: [rapport], ouvert: DEMANDE.titre });
      });

      it('un nouveau suivi, avec le même coach ou un autre, ne reprend aucun partage de l’ancien', async () => {
        const ancien = suivi;
        await terminerMonCoaching(A, ancien, le(23));
        for (const coach of [C, N]) {
          suivi = await suivre(coach, A, 24);
          expect(await lu(coach, 24), coach).toEqual(FERME);
          await expect(partagerRapport(A, rapport, ancien, le(24))).rejects.toMatchObject({ name: 'ErreurMetier' });
          await terminerMonCoaching(A, suivi, le(24, 18));
        }
      });

      it.each(['fin du suivi', 'blocage'] as const)(
        'un partage lancé en même temps que : %s, ne reste jamais ouvert derrière',
        async (geste) => {
          const autre = await creerRapport(A, { ...DEMANDE, titre: 'En même temps' }, le(22));
          await Promise.allSettled([
            partagerRapport(A, autre, suivi, le(23)),
            geste === 'blocage' ? bloquer(A, C, le(23)) : terminerMonCoaching(A, suivi, le(23)),
            partagerRapport(A, rapport, suivi, le(23)),
          ]);
          expect((await lignes()).filter((p) => p.retireLe === null)).toEqual([]);
          expect(await rapportPourCoach(C, autre, le(24))).toBeNull();
        },
      );

      it('un retrait que seul le témoin a reçu est appliqué à la base', async () => {
        const cles = deriverCles(Buffer.alloc(32, 7));
        const [ligne] = await lignes();
        const entree = {
          id: 'entree-fictive',
          numero: 2,
          type: 'partage' as const,
          compte: pseudonyme(cles, 'compte', A, 'entree-fictive'),
          objet: pseudonyme(cles, 'partage', ligne!.id, 'entree-fictive'),
          le: le(23).maintenant.toISOString(),
          precedente: '',
          empreinte: '',
          finLot: 2,
        };
        await stockage.transaction((d) => appliquerOrpheline(d, cles, entree, le(23).maintenant));
        expect(await lu(C)).toEqual(FERME);
      });
    });

    it('entre dans l’export de la personne, et part avec son compte', async () => {
      await partagerRapport(A, rapport, suivi, le(22));
      const { performanceLab } = (await exporterDonnees(A, le(22))) as { performanceLab: Record<string, unknown[]> };
      expect(performanceLab.rapports).toMatchObject([{ id: rapport, titre: DEMANDE.titre, note: DEMANDE.note }]);
      expect(performanceLab.partagesRapports).toMatchObject([{ rapportId: rapport, affectationId: suivi }]);
      expect(JSON.stringify(await exporterDonnees(C, le(22)))).not.toContain(rapport);
      await supprimerCompte(A, { ...le(23), journal: { info: () => undefined } });
      expect(await stockage.lire((d) => d.labRapports.liste())).toEqual([]);
      expect(await lignes()).toEqual([]);
    });
  });
}
