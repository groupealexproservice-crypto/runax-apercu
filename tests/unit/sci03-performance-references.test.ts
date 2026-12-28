/**
 * SCI-03, recette 5 : les résultats déterministes publiés dans docs/operations/phase3-performance-fixtures.md, rejoués.
 * Le jeu synthétique suit la règle décrite dans ce document ; les comptages et les sommes attendus sont recalculés hors du
 * code (docs/science/sci03-scenarios-executables.md). Aucune durée n’est mesurée ici.
 */
import { describe, expect, it } from 'vitest';
import { assemblerIntelligenceEtContrat, type SortieIntelligence } from '@/lib/intelligence/moteur';
import { seancesAutorisees } from '@/lib/intelligence/filtres';
import { ajouterJoursIso } from '@/lib/domain/validation';

const JOUR = '2026-12-26';

function journal(taille: number): SortieIntelligence[] {
  return Array.from({ length: taille }, (_, i) => ({
    date: ajouterJoursIso(JOUR, -(i % 140)),
    distanceM: 4500 + (i % 1000),
    dureeS: (30 + (i % 10)) * 60,
    rpe: i % 13 === 0 ? null : 3 + (i % 6),
    doublonDe: i % 17 === 0 ? 'synthetique' : null,
    sport: i % 19 === 0 ? 'marche' : 'course',
    origine: i % 11 === 0 ? 'strava' : i % 3 === 0 ? 'fichier' : 'saisie',
  }));
}

describe('SCI-03 : jeux de 0 à 10 000 sorties, résultats publiés', () => {
  it.each([
    { taille: 0, retenues: 0, charge: null, etat: 'vide', connues: 0, inconnues: 0, volume: null, estimeS: null },
    {
      taille: 100,
      retenues: 80,
      charge: 1108,
      etat: 'complete',
      connues: 6,
      inconnues: 0,
      volume: 27_021,
      estimeS: 4109,
    },
    {
      taille: 1000,
      retenues: 811,
      charge: 7828,
      etat: 'partielle',
      connues: 45,
      inconnues: 2,
      volume: 235_015,
      estimeS: 3405,
    },
    {
      taille: 10_000,
      retenues: 8104,
      charge: 67_280,
      etat: 'partielle',
      connues: 376,
      inconnues: 32,
      volume: 2_039_762,
      estimeS: 3399,
    },
  ])('$taille sorties : $retenues retenues, charge $charge ($etat)', (attendu) => {
    const sorties = journal(attendu.taille);
    const { instantane, contrat } = assemblerIntelligenceEtContrat({
      aujourdhui: JOUR,
      sorties,
      accordRecuperation: false,
      bilans: [],
      distanceCibleM: 10_000,
      discipline: null,
      objectif: null,
      versionProfil: null,
      tests: [],
      seancesManquees: null,
    });
    const { charge, etat, connues, inconnues, volume } = attendu;
    expect(seancesAutorisees(sorties, JOUR)).toHaveLength(attendu.retenues);
    expect(contrat.charge7).toMatchObject({ valeur: charge, etat, connues, inconnues });
    expect(contrat.volume7.valeur).toBe(volume);
    expect(instantane.prediction.estimeS).toBe(attendu.estimeS);
    // Un effort ressenti manque toujours dans les 28 jours : aucun score, quelle que soit la taille.
    expect(contrat.score.valeur).toBeNull();
  });
});
