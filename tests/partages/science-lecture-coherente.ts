/** Les mêmes écritures réelles s’intercalent dans les lectures JSON et PostgreSQL. */
import { randomBytes } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import type { SortieValidee } from '@/lib/domain/sorties';
import { proposerAffectation, repondreAProposition } from '@/lib/serveur/coaching';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import type { Stockage } from '@/lib/serveur/depots';
import { lireIntelligenceDe } from '@/lib/serveur/intelligence';
import { creerSortie, journalDe, modifierSortie, supprimerSortie } from '@/lib/serveur/journal';
import {
  definirSelectionLab,
  lireMoteursDe,
  lireVuePerformanceDe,
  selectionPourCoach,
} from '@/lib/serveur/performance-lab';
import { enregistrerBilanDuJour } from '@/lib/serveur/recuperation';
import { deriverCles, pseudonyme } from '@/lib/serveur/revocations/journal';
import { objetSeanceLab } from '@/lib/serveur/revocations/noter';
import { creerStockageJournalise } from '@/lib/serveur/revocations/stockage';
import { creerTemoinDossier } from '@/lib/serveur/revocations/temoin';
import { lireContratDomaineDe, lireContratIntelligenceDe, lireContratLabDe } from '@/lib/serveur/science';
import { COURSE, insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const JOUR = '2026-12-26';
const ATHLETE = 'science-coherence-athlete';
const TEMOIN = 'science-coherence-temoin';
const SORTIE: SortieValidee = {
  ...COURSE,
  date: JOUR,
  titre: 'Sortie fictive du prétest',
  type: 'facile',
  distanceM: 5000,
  dureeS: 1800,
  deniveleM: null,
  notes: '',
  ressenti: '',
  rpe: 5,
};
const MODIFICATION = { ...SORTIE, distanceM: 9000, dureeS: 3600, rpe: 6 };
const le = (stockage: Stockage) => ({ stockage, maintenant: new Date(`${JOUR}T17:00:00.000Z`) });

/** La première lecture a rendu son instantané, et l’écriture se termine avant de le livrer au service. */
function intercalerEcriture(stockage: Stockage, ecrire: () => Promise<void>): Stockage {
  let premiere = true;
  return {
    ...stockage,
    async lire(action) {
      const resultat = await stockage.lire(action);
      if (premiere) {
        premiere = false;
        await ecrire();
      }
      return resultat;
    },
  };
}

/** L’écriture se termine après la requête du journal et avant celles de l’atelier. */
function ecrireApresJournal(stockage: Stockage, ecrire: () => Promise<void>): Stockage {
  return {
    ...stockage,
    lire(action) {
      return stockage.lire((d) =>
        action({
          ...d,
          sorties: {
            ...d.sorties,
            async deAuteur(auteurId) {
              const journal = await d.sorties.deAuteur(auteurId);
              await ecrire();
              return journal;
            },
          },
        }),
      );
    },
  };
}

const lecteurs = [
  {
    nom: 'Intelligence',
    async lire(stockage: Stockage) {
      const { instantane, canonique, chargeNative, score } = await lireContratIntelligenceDe(ATHLETE, le(stockage));
      return { metres: instantane.metres7, charge: canonique.charge7, volume: canonique.volume7, chargeNative, score };
    },
  },
  {
    nom: 'Lab',
    async lire(stockage: Stockage) {
      const { lab } = await lireContratLabDe(ATHLETE, le(stockage));
      return {
        metres: lab.moteurs.athlete.metresConnus,
        charge: lab.charge7,
        volume: lab.volume7,
        moteurs: lab.moteurs,
      };
    },
  },
];

export function suiteScienceLectureCoherente(fabrique: FabriqueStockage) {
  let base: StockageDeTest;
  let id: string;
  beforeEach(async () => {
    base = await fabrique();
    const { stockage } = base;
    await insererUsagers(stockage, usagerDeTest(ATHLETE), usagerDeTest(TEMOIN));
    id = await creerSortie(ATHLETE, SORTIE, 'saisie', le(stockage));
    await creerSortie(TEMOIN, { ...SORTIE, distanceM: 12000, dureeS: 7200 }, 'saisie', le(stockage));
  });
  afterEach(() => base.fermer());

  it.each(lecteurs.flatMap((lecteur) => [false, true].map((suppression) => ({ ...lecteur, suppression }))))(
    '$nom conserve son premier instantané (suppression : $suppression)',
    async ({ lire, suppression }) => {
      const { stockage } = base;
      const avant = await lire(stockage);
      expect(avant).toMatchObject({
        metres: 5000,
        charge: { valeur: 150, etat: 'complete', sources: { manuelles: 1 } },
        volume: { valeur: 5000 },
      });
      // Une seule course : le score reste absent, avant, pendant et après l’écriture.
      if ('score' in avant) expect(avant.score).toMatchObject({ valeur: null, etat: 'indisponible' });
      const pendant = await lire(
        intercalerEcriture(stockage, () =>
          suppression
            ? supprimerSortie(ATHLETE, id, le(stockage))
            : modifierSortie(ATHLETE, id, MODIFICATION, le(stockage)),
        ),
      );

      const journal = await journalDe(ATHLETE, le(stockage));
      expect(journal.map(({ distanceM, rpe }) => ({ distanceM, rpe }))).toEqual(
        suppression ? [] : [{ distanceM: 9000, rpe: 6 }],
      );
      expect(await lire(stockage)).toMatchObject({
        metres: suppression ? 0 : 9000,
        charge: {
          valeur: suppression ? null : 360,
          etat: suppression ? 'vide' : 'complete',
          sources: { manuelles: suppression ? 0 : 1 },
        },
        volume: { valeur: suppression ? null : 9000 },
      });
      expect(pendant).toEqual(avant);
      if ('score' in pendant) expect(pendant.score).toMatchObject({ valeur: null, etat: 'indisponible' });
    },
  );

  it.each([false, true])(
    'une écriture entre Intelligence et le Lab ne mélange pas les deux lectures (suppression : %s)',
    async (suppression) => {
      const { stockage } = base;
      const options = le(stockage);
      const intel = await lireIntelligenceDe(ATHLETE, options);
      expect(intel.metres7).toBe(5000);
      expect(intel.score).toMatchObject({
        valeur: null,
        etat: 'indisponible',
        facteurs: expect.arrayContaining(['journal-insuffisant']),
      });
      expect(intel.prediction.nature).toBe('estimation');

      if (suppression) await supprimerSortie(ATHLETE, id, options);
      else await modifierSortie(ATHLETE, id, MODIFICATION, options);

      const lab = await lireMoteursDe(ATHLETE, options);
      expect(lab.athlete.metresConnus).toBe(suppression ? 0 : 9000);
      expect(lab.prediction.nature).toBe('estimation');
      const intelApres = await lireIntelligenceDe(ATHLETE, options);
      expect(intelApres.metres7).toBe(suppression ? 0 : 9000);
      expect(intelApres.score.valeur).toBeNull();
      expect(intelApres.score.etat).toBe(suppression ? 'vide' : 'indisponible');
      expect(intel.metres7).toBe(5000);
    },
  );

  it.each([false, true])(
    'la vue Performance reste cohérente avec le journal (suppression : %s)',
    async (suppression) => {
      const { stockage } = base;
      const options = le(stockage);
      await definirSelectionLab(ATHLETE, [id], null, options);
      const avant = await lireVuePerformanceDe(ATHLETE, options);
      expect(avant).toMatchObject({
        sorties: [{ id, distanceM: 5000 }],
        lab: { semaine: { metres: 5000 } },
        moteurs: { athlete: { metresConnus: 5000 } },
        atelier: { selection: [id] },
      });
      const avecEcriture = ecrireApresJournal(stockage, () =>
        suppression ? supprimerSortie(ATHLETE, id, options) : modifierSortie(ATHLETE, id, MODIFICATION, options),
      );
      const pendant = await lireVuePerformanceDe(ATHLETE, le(avecEcriture));
      expect(pendant).toEqual(avant);
      const apres = await lireVuePerformanceDe(ATHLETE, options);
      expect(apres.sorties).toEqual(await journalDe(ATHLETE, options));
      expect(apres).toMatchObject({
        lab: { semaine: { metres: suppression ? 0 : 9000 } },
        moteurs: { athlete: { metresConnus: suppression ? 0 : 9000 } },
        atelier: { selection: suppression ? [] : [id] },
      });
    },
  );

  it.each([false, true])(
    'la vue Performance et le journal des révocations coexistent (suppression : %s)',
    async (suppression) => {
      const dossier = await mkdtemp(join(tmpdir(), 'runax-science-temoin-'));
      try {
        const cles = deriverCles(randomBytes(32));
        const temoin = creerTemoinDossier(dossier, cles);
        const stockage = creerStockageJournalise(base.stockage, {
          cles,
          temoin,
          horloge: () => le(base.stockage).maintenant,
          journal: { info: () => undefined, error: () => undefined },
        });
        const options = le(stockage);
        await stockage.battre();
        await stockage.transaction((d) =>
          d.coachs.inserer({
            usagerId: TEMOIN,
            accordeLe: options.maintenant.toISOString(),
            accordeParId: TEMOIN,
          }),
        );
        await proposerAffectation(
          { usagerId: TEMOIN, estAdmin: true },
          { coachPseudo: `test-${TEMOIN}`, athletePseudo: `test-${ATHLETE}` },
          options,
        );
        const suivi = (await stockage.lire((d) => d.affectations.deAthlete(ATHLETE)))[0]!;
        await repondreAProposition(ATHLETE, suivi.id, true, { ...options, avertissementLu: true });
        await definirSelectionLab(ATHLETE, [id], suivi.id, options);
        expect(await selectionPourCoach(TEMOIN, ATHLETE, options)).toEqual([
          { id, date: JOUR, metres: 5000, dureeS: 1800 },
        ]);

        const avant = await lireVuePerformanceDe(ATHLETE, options);
        const avecEcriture = ecrireApresJournal(stockage, async () => {
          if (suppression) await supprimerSortie(ATHLETE, id, options);
          else {
            await modifierSortie(ATHLETE, id, { ...MODIFICATION, rpe: null }, options);
            expect(await selectionPourCoach(TEMOIN, ATHLETE, options)).toEqual([
              { id, date: JOUR, metres: 9000, dureeS: 3600 },
            ]);
            await definirSelectionLab(ATHLETE, [], suivi.id, options);
          }
        });
        expect(await lireVuePerformanceDe(ATHLETE, le(avecEcriture))).toEqual(avant);
        expect(await selectionPourCoach(TEMOIN, ATHLETE, options)).toEqual([]);

        const apres = await lireVuePerformanceDe(ATHLETE, options);
        expect(apres.sorties).toMatchObject(suppression ? [] : [{ id, distanceM: 9000, rpe: null }]);
        expect(apres.atelier.selection).toEqual([]);
        expect(apres.lab.semaine.metres).toBe(suppression ? 0 : 9000);
        expect(apres.moteurs.athlete.metresConnus).toBe(suppression ? 0 : 9000);
        const domaine = await lireContratDomaineDe(ATHLETE, options);
        const intelligence = await lireContratIntelligenceDe(ATHLETE, options);
        const lab = await lireContratLabDe(ATHLETE, options);
        for (const charge of [
          domaine.chargeNative,
          intelligence.chargeNative,
          intelligence.canonique.charge7,
          lab.lab.charge7,
        ]) {
          expect(charge).toMatchObject({
            valeur: null,
            etat: suppression ? 'vide' : 'indisponible',
            sources: { manuelles: suppression ? 0 : 1 },
          });
        }

        const entrees = await stockage.lire((d) => d.revocations.liste());
        expect(entrees.map(({ type }) => type)).toEqual(['ouverture', 'partage']);
        const retrait = entrees[1]!;
        expect(retrait.objet).toBe(pseudonyme(cles, 'partage', objetSeanceLab(id), retrait.id));
        const preuve = await temoin.toutLire();
        expect(preuve).toMatchObject({ confirme: retrait.numero, illisibles: [] });
        expect(preuve.entrees.at(-1)).toMatchObject({ numero: retrait.numero, empreinte: retrait.empreinte });
        expect(await stockage.controler()).toBeNull();
      } finally {
        await rm(dossier, { recursive: true, force: true });
      }
    },
  );

  it('isole les comptes et reprend les droits de récupération à chaque nouvelle lecture', async () => {
    const { stockage } = base;
    const options = le(stockage);
    await expect(modifierSortie(TEMOIN, id, MODIFICATION, options)).rejects.toThrow();
    await expect(lireContratIntelligenceDe('science-coherence-absent', options)).rejects.toThrow('Accès refusé.');
    await expect(lireContratLabDe('science-coherence-absent', options)).rejects.toThrow('Accès refusé.');
    await expect(lireVuePerformanceDe('science-coherence-absent', options)).rejects.toThrow('Accès refusé.');
    const labAvant = await lireContratLabDe(ATHLETE, options);
    await accorderConsentement(ATHLETE, 'recuperation', 'fr', options);
    await enregistrerBilanDuJour(ATHLETE, { fatigue: 4, sommeilMin: 360, qualiteSommeil: 3, note: null }, options);
    expect((await lireContratIntelligenceDe(ATHLETE, options)).instantane.recuperation.dateBilan).toBe(JOUR);
    const temoin = await lireContratIntelligenceDe(TEMOIN, options);
    expect(temoin.instantane.metres7).toBe(12000);
    expect(temoin.instantane.recuperation.dateBilan).toBeNull();
    await retirerConsentement(ATHLETE, 'recuperation', options);
    const apres = await lireContratIntelligenceDe(ATHLETE, options);
    expect(apres.instantane.recuperation).toMatchObject({
      valeur: null,
      dateBilan: null,
      facteurs: ['accord-recuperation-absent'],
    });
    expect(await lireContratLabDe(ATHLETE, options)).toEqual(labAvant);
  });
}
