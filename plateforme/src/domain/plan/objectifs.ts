import type { DisciplinePlan, NiveauPlan, ObjectifId, Phase } from './types';

export interface Objectif {
  id: ObjectifId;
  discipline: DisciplinePlan;
  nom: string;
  /** Distance de l'épreuve, pour estimer une allure ; absente en trail (le terrain décide). */
  distanceM: number | null;
  semaines: Record<NiveauPlan, number>;
  /** Plafond de la sortie longue, en minutes. */
  longueMax: Record<NiveauPlan, number>;
}

const o = (
  id: ObjectifId,
  discipline: DisciplinePlan,
  nom: string,
  distanceM: number | null,
  semaines: [number, number, number],
  longueMax: [number, number, number],
): Objectif => ({
  id,
  discipline,
  nom,
  distanceM,
  semaines: { debuter: semaines[0], progresser: semaines[1], performer: semaines[2] },
  longueMax: { debuter: longueMax[0], progresser: longueMax[1], performer: longueMax[2] },
});

export const objectifs: readonly Objectif[] = [
  o('1500m', 'piste', '1500 m', 1500, [8, 8, 10], [50, 60, 75]),
  o('3000m-steeple', 'piste', '3000 m steeple', 3000, [10, 10, 12], [55, 70, 80]),
  o('5000m', 'piste', '5000 m', 5000, [8, 10, 10], [60, 70, 85]),
  o('5km', 'route', '5 km', 5000, [8, 8, 8], [55, 65, 75]),
  o('10km', 'route', '10 km', 10000, [10, 10, 10], [65, 80, 95]),
  o('semi', 'route', 'Semi-marathon', 21097.5, [12, 12, 12], [100, 110, 120]),
  o('marathon', 'route', 'Marathon', 42195, [16, 16, 16], [150, 165, 180]),
  o('trail-court', 'trail', 'Trail court (jusqu’à 30 km)', null, [12, 12, 12], [110, 130, 150]),
  o('trail-long', 'trail', 'Trail long (plus de 30 km)', null, [16, 16, 16], [180, 210, 240]),
];

export function objectifParId(id: ObjectifId): Objectif {
  const trouve = objectifs.find((x) => x.id === id);
  if (!trouve) throw new RangeError(`Objectif inconnu : ${id}`);
  return trouve;
}

export const objectifsDe = (d: DisciplinePlan) => objectifs.filter((x) => x.discipline === d);

/**
 * Découpage en phases : une semaine d'affûtage (deux à partir de 14 semaines), puis environ
 * 35 % de fondation, 35 % de développement et le reste en travail spécifique.
 */
export function phases(total: number): Phase[] {
  const affutage = total >= 14 ? 2 : 1;
  const reste = total - affutage;
  const fondation = Math.round(reste * 0.35);
  const developpement = Math.round(reste * 0.35);
  const specifique = reste - fondation - developpement;
  return [
    ...Array<Phase>(fondation).fill('fondation'),
    ...Array<Phase>(developpement).fill('developpement'),
    ...Array<Phase>(specifique).fill('specifique'),
    ...Array<Phase>(affutage).fill('affutage'),
  ];
}

/** Une semaine allégée toutes les quatre semaines, hors affûtage. */
export const estAllegee = (index: number, phase: Phase) =>
  phase !== 'affutage' && (index + 1) % 4 === 0;

export const textesPhases: Record<Phase, { nom: string; but: string }> = {
  fondation: {
    nom: 'Fondation',
    but: 'construire l’endurance et l’habitude de courir régulièrement',
  },
  developpement: {
    nom: 'Développement',
    but: 'monter le moteur : vitesse et capacité à tenir un effort soutenu',
  },
  specifique: {
    nom: 'Spécifique',
    but: 'apprendre l’allure et les efforts de votre objectif',
  },
  affutage: {
    nom: 'Affûtage',
    but: 'réduire le volume pour arriver frais, en gardant un peu de rythme',
  },
};
