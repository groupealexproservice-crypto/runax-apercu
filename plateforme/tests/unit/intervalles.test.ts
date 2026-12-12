import { describe, expect, it } from 'vitest';
import {
  construireEtapes,
  dureeTotaleMs,
  erreursDefinition,
  lireParametresSeance,
  parametresSeance,
  position,
  seanceParDefaut,
  signauxEntre,
  type DefinitionSeance,
} from '@/domain/intervalles';

const seance: DefinitionSeance = {
  echauffementS: 60,
  repetitions: 3,
  effortS: 30,
  recupS: 15,
  series: 2,
  recupSeriesS: 90,
  retourAuCalmeS: 60,
};

describe('construction de la séance', () => {
  it('enchaîne échauffement, efforts, récupérations, séries et retour au calme', () => {
    const etapes = construireEtapes(seance);
    expect(etapes.map((e) => e.type)).toEqual([
      'echauffement',
      'effort',
      'recup',
      'effort',
      'recup',
      'effort',
      'recupSeries',
      'effort',
      'recup',
      'effort',
      'recup',
      'effort',
      'retourAuCalme',
    ]);
    expect(dureeTotaleMs(etapes)).toBe((60 + 2 * (3 * 30 + 2 * 15) + 90 + 60) * 1000);
  });

  it('omet les étapes de durée nulle', () => {
    const etapes = construireEtapes({
      ...seance,
      echauffementS: 0,
      recupS: 0,
      series: 1,
      retourAuCalmeS: 0,
    });
    expect(etapes.map((e) => e.type)).toEqual(['effort', 'effort', 'effort']);
  });

  it('valide les bornes', () => {
    expect(erreursDefinition(seanceParDefaut)).toEqual([]);
    expect(erreursDefinition({ ...seance, repetitions: 0 })).toHaveLength(1);
    expect(erreursDefinition({ ...seance, effortS: 0 })).toHaveLength(1);
    expect(() => construireEtapes({ ...seance, series: 99 })).toThrow(RangeError);
  });
});

describe('position dans la séance', () => {
  const etapes = construireEtapes(seance);

  it('trouve l’étape en cours et le temps restant', () => {
    const p = position(etapes, 75000);
    expect(p.etape?.type).toBe('effort');
    expect(p.etape?.repetition).toBe(1);
    expect(p.restantEtapeMs).toBe(15000);
  });

  it('reste juste après un long passage en arrière-plan', () => {
    // 60 + 30 + 15 + 30 + 15 + 30 = 180 s : début de la récupération entre séries.
    const p = position(etapes, 180000);
    expect(p.etape?.type).toBe('recupSeries');
    expect(p.ecouleEtapeMs).toBe(0);
  });

  it('se termine à la fin exacte', () => {
    expect(position(etapes, dureeTotaleMs(etapes)).termine).toBe(true);
  });
});

describe('signaux sonores', () => {
  const etapes = construireEtapes({ ...seance, series: 1 });

  it('trois bips courts puis un bip long au changement d’étape', () => {
    expect(signauxEntre(etapes, 56500, 57000)).toEqual(['court']);
    expect(signauxEntre(etapes, 57000, 60000)).toEqual(['court', 'court', 'long']);
  });

  it('ne joue rien deux fois', () => {
    expect(signauxEntre(etapes, 60000, 60000)).toEqual([]);
    expect(signauxEntre(etapes, 60000, 60500)).toEqual([]);
  });

  it('ne rejoue pas toute la série après une longue absence', () => {
    expect(signauxEntre(etapes, 0, 200000)).toEqual(['long']);
  });
});

describe('séance du plan transmise au minuteur', () => {
  it('fait l’aller-retour par l’adresse', () => {
    const def = { ...seanceParDefaut, repetitions: 6, effortS: 180, recupS: 120 };
    const lu = lireParametresSeance('?' + parametresSeance(def, 'Intervalles'));
    expect(lu).toEqual({ def, titre: 'Intervalles', lancer: true });
    expect(lireParametresSeance(parametresSeance(def, 'X', false))?.lancer).toBe(false);
  });
  it('refuse des paramètres invalides', () => {
    expect(lireParametresSeance('')).toBeNull();
    expect(lireParametresSeance('?n=0&f=60&e=0&r=0&s=1&rs=0&rc=0')).toBeNull();
    expect(lireParametresSeance('?n=abc&f=60&e=0&r=0&s=1&rs=0&rc=0')).toBeNull();
    expect(lireParametresSeance('?n=5&f=60')).toBeNull();
  });
});
