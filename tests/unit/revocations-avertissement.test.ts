/**
 * Marge de l'avertissement d'ancre (SEC-P0-B) : combien de minutes restent au premier courriel reçu, selon la cadence, le
 * retard du planificateur et les envois manqués ; et combien de courriels partent quand personne n'agit. Heures fictives.
 */
import { describe, expect, it } from 'vitest';
import { avertissementDe, lireCadence } from '@/lib/serveur/revocations/avertissement';

const MINUTE = 60_000;
const HEURE = 60 * MINUTE;
const ECHEANCE = Date.parse('2026-12-31T12:00:00.000Z');
const aReporter = {
  refus: null,
  prouveJusquA: new Date(ECHEANCE - 26 * HEURE).toISOString(),
  demarrageJusquA: new Date(ECHEANCE).toISOString(),
};
const refuse = { refus: 'témoin des révocations injoignable', prouveJusquA: null, demarrageJusquA: null };
const sansAncre = { refus: null, prouveJusquA: null, demarrageJusquA: null };

/**
 * Minutes qui restent au premier courriel reçu, dans le pire décalage entre les lancements et l'échéance : le dernier lancement
 * d'avant la dernière heure est ponctuel, tous les suivants ont du retard, et les premiers envois se perdent.
 */
function pireMarge({ cadence, retard, perdus }: { cadence: number; retard: number; perdus: number }): number {
  const marges: number[] = [];
  for (let decalage = 0; decalage < cadence; decalage += 0.5) {
    let restent = perdus;
    for (let prevu = ECHEANCE - 3 * HEURE + decalage * MINUTE; ; prevu += cadence * MINUTE) {
      const heure = prevu + (prevu < ECHEANCE - HEURE ? 0 : retard * MINUTE);
      const examen = heure < ECHEANCE ? aReporter : { ...refuse, refus: 'ancre périmée' };
      if (avertissementDe(examen, new Date(heure), cadence) === null) continue;
      if (restent > 0) restent -= 1;
      else {
        marges.push((ECHEANCE - heure) / MINUTE);
        break;
      }
    }
  }
  return Math.min(...marges);
}

/** Heures des courriels d'une semaine, pour un état qui dure, avec 0 à 5 minutes de retard à chaque lancement. */
function semaine(examen: typeof refuse | typeof sansAncre, cadence: number, decalage: number): number[] {
  const recus: number[] = [];
  for (let n = 0; n * cadence < 7 * 24 * 60; n += 1) {
    const heure = ECHEANCE + (n * cadence + decalage + ((n * 7) % 11) / 2) * MINUTE;
    if (avertissementDe(examen, new Date(heure), cadence) !== null) recus.push(heure);
  }
  return recus;
}

describe('marge de l’avertissement avant l’échéance', () => {
  it('une fois par heure, rien n’est garanti : le courriel peut arriver à la dernière minute, ou après', () => {
    expect(pireMarge({ cadence: 60, retard: 0, perdus: 0 })).toBeLessThanOrEqual(0.5);
    expect(pireMarge({ cadence: 60, retard: 2, perdus: 0 })).toBeLessThan(0);
    expect(pireMarge({ cadence: 60, retard: 0, perdus: 1 })).toBeLessThan(0);
  });

  it.each([
    [0, 43],
    [1, 28],
    [2, 13],
  ])(
    'toutes les 15 minutes, avec 2 minutes de retard et %i envoi(s) perdu(s), il reste au moins %i minutes',
    (perdus, minutes) => {
      const marge = pireMarge({ cadence: 15, retard: 2, perdus });
      expect(marge).toBeGreaterThanOrEqual(minutes);
      expect(marge).toBeLessThan(minutes + 1);
    },
  );

  it('avant la dernière heure, rien ne part : une ancre reportée chaque jour à heure fixe ne dérange personne', () => {
    for (const cadence of [15, 60]) {
      expect(avertissementDe(aReporter, new Date(ECHEANCE - HEURE - 1000), cadence)).toBeNull();
    }
  });
});

describe('courriels d’un état qui dure', () => {
  it.each([
    ['refus', refuse],
    ['aucune ancre', sansAncre],
  ])('%s : environ un par heure, quelle que soit la cadence, et jamais trois heures sans', (_nom, examen) => {
    for (const cadence of [5, 15, 30, 60]) {
      for (let decalage = 0; decalage < cadence; decalage += 1) {
        const recus = semaine(examen, cadence, decalage);
        const ecarts = recus.slice(1).map((heure, i) => heure - recus[i]!);
        expect(recus.length, `${cadence} min, décalage ${decalage}`).toBeLessThanOrEqual(7 * 24 * 1.6);
        // Un lancement en retard peut sortir du premier créneau de l'heure : une heure est alors sautée.
        expect(Math.max(...ecarts), `${cadence} min, décalage ${decalage}`).toBeLessThan(3 * HEURE);
      }
    }
  });

  it('sans cadence donnée, chaque lancement compte : une commande lancée à la main répond toujours', () => {
    for (const minute of [0, 14, 31, 59]) {
      expect(avertissementDe(refuse, new Date(ECHEANCE + minute * MINUTE))).not.toBeNull();
      expect(avertissementDe(sansAncre, new Date(ECHEANCE + minute * MINUTE))).not.toBeNull();
    }
  });
});

describe('cadence du planificateur', () => {
  it('est un nombre de minutes qui partage l’heure', () => {
    expect(['5', '10', '15', '20', '30', '60'].map((texte) => lireCadence(texte))).toEqual([5, 10, 15, 20, 30, 60]);
    expect(lireCadence(undefined)).toBeUndefined();
    for (const texte of ['', '0', '7', '45', '90', '-15', '15 min', '1e1', '15.0']) {
      expect(() => lireCadence(texte), texte).toThrow('Indiquez --toutes-les 5, 10, 15, 20, 30 ou 60 : des minutes.');
    }
  });
});
