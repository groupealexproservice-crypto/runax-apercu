import { describe, expect, it } from 'vitest';
import {
  calculerNutritionSportive,
  DOMAINE_NUTRITION_SPORTIVE,
  SOURCES_NUTRITION_SPORTIVE,
} from '@/lib/domain/nutrition-sportive';

const BASE = { masseKg: 70, dureeMin: 90, heuresAvant: 2, conditionMedicale: false };

describe('repères de nutrition sportive', () => {
  it('calcule les fourchettes publiées pour un adulte dans le domaine', () => {
    const resultat = calculerNutritionSportive(BASE);
    expect(resultat.etat).toBe('disponible');
    if (resultat.etat !== 'disponible') return;
    expect(resultat.glucidesAvantG).toEqual({ min: 70, max: 280, unite: 'g' });
    expect(resultat.glucidesPendantGParH).toEqual({ min: 30, max: 60, unite: 'g/h' });
    expect(resultat.glucidesApresGParH).toEqual({ min: 70, max: 84, unite: 'g/h' });
    expect(resultat.hydratation.perteMaxPourcent).toBe(2);
    expect(resultat.sources.map((source) => source.id)).toEqual(SOURCES_NUTRITION_SPORTIVE.map((source) => source.id));
    expect(resultat.domaine).toEqual(DOMAINE_NUTRITION_SPORTIVE);
  });

  it('adapte les glucides pendant l’effort à la durée', () => {
    const court = calculerNutritionSportive({ ...BASE, dureeMin: 30 });
    const moyen = calculerNutritionSportive({ ...BASE, dureeMin: 60 });
    const ultra = calculerNutritionSportive({ ...BASE, dureeMin: 180 });
    expect(court.etat === 'disponible' && court.glucidesPendantGParH).toEqual({ min: 0, max: 0, unite: 'g/h' });
    expect(moyen.etat === 'disponible' && moyen.glucidesPendantGParH).toEqual({ min: 0, max: 30, unite: 'g/h' });
    expect(ultra.etat === 'disponible' && ultra.glucidesPendantGParH).toEqual({ min: 60, max: 90, unite: 'g/h' });
    expect(court.etat === 'disponible' && court.glucidesApresGParH).toBeNull();
  });

  it('s’abstient hors domaine, si la saisie manque, ou si une condition médicale est déclarée', () => {
    expect(calculerNutritionSportive({ ...BASE, masseKg: 20 })).toEqual({ etat: 'abstention', raison: 'hors-domaine' });
    expect(calculerNutritionSportive({ ...BASE, dureeMin: null })).toEqual({
      etat: 'abstention',
      raison: 'saisie-invalide',
    });
    expect(calculerNutritionSportive({ ...BASE, conditionMedicale: true })).toEqual({
      etat: 'abstention',
      raison: 'condition-medicale',
    });
  });

  it('cite des sources publiques vérifiables', () => {
    for (const source of SOURCES_NUTRITION_SPORTIVE) {
      expect(source.url.startsWith('https://')).toBe(true);
      expect(source.doi.startsWith('https://doi.org/')).toBe(true);
    }
  });
});
