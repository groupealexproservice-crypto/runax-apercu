import { describe, expect, it } from 'vitest';
import { libelleChargeEtat, libelleScoreEtat } from '@/lib/science';
import { assemblerIntelligence } from '@/lib/intelligence/moteur';
import { textesIntelligence } from '@/lib/i18n/textes/intelligence';

const JOUR = '2026-12-26';

describe('rendu des quatre états du contrat', () => {
  it('traduit chaque état de charge sans masquer une indisponibilité', () => {
    expect(libelleChargeEtat(null, 'vide', 'fr')).toBe('aucune séance enregistrée');
    expect(libelleChargeEtat(null, 'indisponible', 'fr')).toBe('charge indisponible');
    expect(libelleChargeEtat(520, 'partielle', 'fr')).toBe('520 (charge partielle connue)');
    expect(libelleChargeEtat(520, 'complete', 'fr')).toBe('520');
    expect(libelleChargeEtat(null, 'vide', 'en')).toBe('no logged session');
    expect(libelleChargeEtat(520, 'partielle', 'en')).toBe('520 (known partial load)');
  });

  it('n’affiche jamais un score artificiel hors de l’état complete', () => {
    expect(libelleScoreEtat(null, 'vide', 'insuffisante', 'fr')).toMatch(/Score vide/);
    expect(libelleScoreEtat(null, 'indisponible', 'insuffisante', 'fr')).toMatch(/Aucun score artificiel/);
    expect(libelleScoreEtat(72, 'complete', 'moyenne', 'fr')).toBe('Score estimé : 72/100. Confiance : moyenne.');
    expect(libelleScoreEtat(78, 'indisponible', 'moyenne', 'fr')).not.toMatch(/78/);
    expect(textesIntelligence.fr.scoreVide).toMatch(/Aucun score artificiel/);
    expect(textesIntelligence.en.scoreVide).toMatch(/No artificial score/);
  });

  it('expose les états natifs que l’interface Intelligence doit lire', () => {
    const vide = assemblerIntelligence({
      aujourdhui: JOUR,
      sorties: [],
      accordRecuperation: false,
      bilans: [],
      distanceCibleM: null,
      discipline: null,
      objectif: null,
      versionProfil: null,
      tests: [],
      seancesManquees: null,
    });
    expect(vide.score.etat).toBe('vide');
    expect(vide.charge7Etat).toBe('vide');
    expect(vide.score.valeur).toBeNull();

    const partiel = assemblerIntelligence({
      aujourdhui: JOUR,
      sorties: [
        {
          date: '2026-12-24',
          distanceM: 10_000,
          dureeS: 2400,
          rpe: 7,
          doublonDe: null,
          sport: 'course',
          origine: 'saisie',
        },
        {
          date: '2026-12-22',
          distanceM: 10_000,
          dureeS: 3600,
          rpe: 4,
          doublonDe: null,
          sport: 'course',
          origine: 'saisie',
        },
        {
          date: '2026-12-20',
          distanceM: 8000,
          dureeS: 2400,
          rpe: null,
          doublonDe: null,
          sport: 'course',
          origine: 'saisie',
        },
      ],
      accordRecuperation: false,
      bilans: [],
      distanceCibleM: null,
      discipline: null,
      objectif: null,
      versionProfil: null,
      tests: [],
      seancesManquees: null,
    });
    expect(partiel.charge7).toBe(520);
    expect(partiel.charge7Etat).toBe('partielle');
    expect(partiel.score.valeur).toBeNull();
    expect(partiel.score.etat).not.toBe('complete');
  });
});
