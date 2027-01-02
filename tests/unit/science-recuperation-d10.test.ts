import { describe, expect, it } from 'vitest';
import { assemblerIntelligence as assemblerContrat } from '@/lib/intelligence/assemblage';
import { assemblerIntelligence as assemblerPage } from '@/lib/intelligence/moteur';
import { entrainementAdaptatif, proposerAdaptation } from '@/lib/intelligence/adaptatif';
import { CONCEPT_FATIGUE_DECLAREE, indiceRecuperation as indiceFatigueDeclaree } from '@/lib/intelligence/recuperation';
import {
  CONCEPT_COMPOSITE_DERNIER_BILAN,
  STATUT_VALIDATION_RECUPERATION,
  indiceRecuperation as indiceComposite,
  lectureCanoniqueRecuperation,
} from '@/lib/intelligence/recovery-index';

const JOUR = '2026-12-26';

const bilans = [
  { date: '2026-12-20', fatigue: 2, sommeilMin: 450, qualiteSommeil: 4, note: null },
  { date: '2026-12-21', fatigue: 2, sommeilMin: 440, qualiteSommeil: 4, note: null },
  { date: '2026-12-22', fatigue: 3, sommeilMin: 420, qualiteSommeil: 3, note: null },
];

const bilansIndex = bilans.map(({ date, fatigue, sommeilMin, qualiteSommeil }) => ({
  date,
  fatigue,
  sommeilMin,
  qualiteSommeil,
}));

const sortiesJeuCombine = [
  {
    date: '2026-12-10',
    distanceM: 8_000,
    dureeS: 2_400,
    rpe: 4,
    doublonDe: null,
    sport: 'course',
    origine: 'saisie' as const,
  },
  {
    date: '2026-12-14',
    distanceM: 16_000,
    dureeS: 4_800,
    rpe: 5,
    doublonDe: null,
    sport: 'course',
    origine: 'fichier' as const,
  },
  {
    date: '2026-12-18',
    distanceM: 10_000,
    dureeS: 3_000,
    rpe: 6,
    doublonDe: null,
    sport: 'course',
    origine: 'direct' as const,
  },
  {
    date: '2026-12-20',
    distanceM: 10_000,
    dureeS: 3_000,
    rpe: 5,
    doublonDe: 'doublon-20',
    sport: 'course',
    origine: 'saisie' as const,
  },
  {
    date: '2026-12-22',
    distanceM: 12_000,
    dureeS: 3_600,
    rpe: 5,
    doublonDe: null,
    sport: 'course',
    origine: 'connecteur' as const,
  },
  {
    date: '2026-12-23',
    distanceM: 5_000,
    dureeS: 1_800,
    rpe: 3,
    doublonDe: null,
    sport: 'marche',
    origine: 'saisie' as const,
  },
  {
    date: '2026-12-24',
    distanceM: 21_000,
    dureeS: 6_300,
    rpe: 6,
    doublonDe: null,
    sport: 'course',
    origine: 'strava' as const,
  },
  {
    date: '2026-12-25',
    distanceM: 9_000,
    dureeS: 2_700,
    rpe: 5,
    doublonDe: null,
    sport: 'course',
    origine: 'saisie' as const,
  },
];

describe('D10 — deux lectures de récupération, jeu combiné du 26 décembre 2026', () => {
  it('décompose l’indice composite jusqu’à 45, sans choisir 67', () => {
    const historiqueFatigue = (2 + 2) / 2;
    const historiqueSommeil = (450 + 440) / 2;
    expect(historiqueFatigue).toBe(2);
    expect(historiqueSommeil).toBe(445);
    expect(3 > historiqueFatigue + 0.5).toBe(true);
    expect(420 + 30 < historiqueSommeil).toBe(false);
    expect(420 >= 420).toBe(true);
    expect(525 > 700 * 1.3).toBe(false);

    const points = 50 - 15 + 10;
    expect(points).toBe(45);

    const composite = indiceComposite({
      accord: true,
      bilans: bilansIndex,
      aujourdhui: JOUR,
      chargeRecente: 525,
      chargePrecedente: 700,
    });
    expect(composite.valeur).toBe(45);
    expect(composite.facteurs).toEqual(['fatigue-au-dessus-de-la-reference', 'sommeil-suffisant']);
    expect(composite.appellation).toBe(CONCEPT_COMPOSITE_DERNIER_BILAN.appellation);
    expect(composite.concept).toBe('composite-dernier-bilan');
    expect(composite.statutValidation).toBe(STATUT_VALIDATION_RECUPERATION);
  });

  it('décompose l’indice de fatigue déclarée jusqu’à 67, sans le retenir parce qu’il est plus haut', () => {
    const fatigueRecente = (2 + 2 + 3) / 3;
    const moyenne = (2 + 2 + 3) / 3;
    const brut = 100 - ((fatigueRecente - 1) / 4) * 100;
    const ajuste = brut + (moyenne - fatigueRecente) * 10;
    expect(fatigueRecente).toBeCloseTo(7 / 3);
    expect(brut).toBeCloseTo(200 / 3);
    expect(ajuste).toBeCloseTo(200 / 3);
    expect(Math.round(ajuste)).toBe(67);

    const fatigue = indiceFatigueDeclaree(bilans, JOUR, true);
    expect(fatigue.indice).toBe(67);
    expect(fatigue.appellation).toBe(CONCEPT_FATIGUE_DECLAREE.appellation);
    expect(fatigue.concept).toBe('fatigue-declaree');
    expect(fatigue.statutValidation).toBe(STATUT_VALIDATION_RECUPERATION);
    expect(fatigue.indice).toBeGreaterThan(45);
  });

  it('refuse de converger 45 et 67 et refuse la source canonique unique tant que la validation est en attente', () => {
    const composite = indiceComposite({
      accord: true,
      bilans: bilansIndex,
      aujourdhui: JOUR,
      chargeRecente: 525,
      chargePrecedente: 700,
    });
    const fatigue = indiceFatigueDeclaree(bilans, JOUR, true);
    expect(composite.valeur).not.toBe(fatigue.indice);
    expect(composite.appellation).not.toBe(fatigue.appellation);

    const canonique = lectureCanoniqueRecuperation(composite.valeur, fatigue.indice);
    expect(canonique.statut).toBe('en-attente-validation-personne-qualifiee');
    expect(canonique.valeur).toBeNull();
    expect(canonique.source).toBeNull();
    expect(canonique.valeur).not.toBe(Math.max(composite.valeur ?? 0, fatigue.indice ?? 0));
  });

  it('rejoue le jeu combiné de huit sorties : page 45, contrat 67, adaptation aucune', () => {
    const page = assemblerPage({
      aujourdhui: JOUR,
      sorties: sortiesJeuCombine,
      accordRecuperation: true,
      bilans: bilansIndex,
      distanceCibleM: 10_000,
      discipline: 'route',
      objectif: '10 km',
      versionProfil: 1,
      tests: [],
      seancesManquees: 0,
    });
    expect(page.recuperation.valeur).toBe(45);
    expect(page.recuperation.appellation).toBe('Indice composite du dernier bilan');
    expect(page.adaptation.code).toBe('aucune');
    expect(page.adaptation.appliquee).toBe(false);

    const contrat = assemblerContrat({
      aujourdhui: JOUR,
      effort: { distanceM: 16_000, dureeS: 4_800, date: '2026-12-14' },
      distanceCibleM: 10_000,
      chargeRecente: 525,
      chargePrecedente: 700,
      seancesRpeEleve: 0,
      fatigueDeclaree: 3,
      joursJournal: 16,
      discipline: 'route',
      objectif: '10 km',
      versionProfil: 1,
      sorties: sortiesJeuCombine,
      tests: [],
      bilans,
      accordRecuperation: true,
      joursSansSeance: 1,
      seancesManquees: 0,
    });
    expect(contrat.recoveryIndex.indice).toBe(67);
    expect(contrat.recoveryIndex.appellation).toBe('Indice de fatigue déclarée');
    expect(contrat.adaptiveTraining.code).toBe('aucune');
    expect(contrat.adaptiveTraining.appliquee).toBe(false);
  });

  it('montre qu’injecter 45 ou 67 comme fatigue déclarée changerait l’adaptation, donc les indices restent hors de ce moteur', () => {
    const avecFatigueBrute = proposerAdaptation({
      seancesManquees: 0,
      chargeRecente: 525,
      chargePrecedente: 700,
      fatigueDeclaree: 3,
      joursSansSeance: 1,
    });
    expect(avecFatigueBrute.code).toBe('aucune');

    const siCompositeInjecte = proposerAdaptation({
      seancesManquees: 0,
      chargeRecente: 525,
      chargePrecedente: 700,
      fatigueDeclaree: 45,
      joursSansSeance: 1,
    });
    const siFatigueDeclareeInjectee = proposerAdaptation({
      seancesManquees: 0,
      chargeRecente: 525,
      chargePrecedente: 700,
      fatigueDeclaree: 67,
      joursSansSeance: 1,
    });
    expect(siCompositeInjecte.code).toBe('recuperer');
    expect(siFatigueDeclareeInjectee.code).toBe('recuperer');

    const contrat = entrainementAdaptatif({
      chargeRecente: 525,
      chargePrecedente: 700,
      fatigueDeclaree: 3,
      joursSansSeance: 1,
      seancesManquees: 0,
    });
    expect(contrat.code).toBe('aucune');
    expect(contrat.appliquee).toBe(false);
  });

  it('laisse les deux lectures vides sans accord, sans substituer 67 à 45', () => {
    const composite = indiceComposite({
      accord: false,
      bilans: bilansIndex,
      aujourdhui: JOUR,
      chargeRecente: 525,
      chargePrecedente: 700,
    });
    const fatigue = indiceFatigueDeclaree(bilans, JOUR, false);
    expect(composite.valeur).toBeNull();
    expect(fatigue.indice).toBeNull();
    expect(lectureCanoniqueRecuperation(composite.valeur, fatigue.indice).valeur).toBeNull();
  });
});
