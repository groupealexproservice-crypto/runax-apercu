/** Les mêmes écritures réelles s’intercalent dans les lectures JSON et PostgreSQL. */
import { afterEach, beforeEach, expect, it } from 'vitest';
import type { SortieValidee } from '@/lib/domain/sorties';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import type { Stockage } from '@/lib/serveur/depots';
import { creerSortie, journalDe, modifierSortie, supprimerSortie } from '@/lib/serveur/journal';
import { definirSelectionLab, lireVuePerformanceDe } from '@/lib/serveur/performance-lab';
import { enregistrerBilanDuJour } from '@/lib/serveur/recuperation';
import { lireContratIntelligenceDe, lireContratLabDe } from '@/lib/serveur/science';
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
      const avecEcriture: Stockage = {
        ...stockage,
        lire(action) {
          return stockage.lire((d) =>
            action({
              ...d,
              sorties: {
                ...d.sorties,
                async deAuteur(auteurId) {
                  const journal = await d.sorties.deAuteur(auteurId);
                  // L’écriture se termine après la requête du journal et avant celles de l’atelier.
                  if (suppression) await supprimerSortie(ATHLETE, id, options);
                  else await modifierSortie(ATHLETE, id, MODIFICATION, options);
                  return journal;
                },
              },
            }),
          );
        },
      };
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
