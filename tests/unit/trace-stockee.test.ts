import { describe, expect, it } from 'vitest';
import { lirePointsBruts, pointsApresRognage, preparerTrace } from '@/lib/domain/trace-stockee';
import { xmlSansEntite } from '@/lib/domain/traces';
import { libelleSommeil, signauxRecuperation, validerBilan } from '@/lib/domain/recuperation';

function ligne(n: number): { lat: number; lon: number }[] {
  return Array.from({ length: n }, (_, i) => ({ lat: 45.5 + i * 0.001, lon: -73.6 }));
}

describe('tracé stocké', () => {
  it('refuse une trace de 600 m ou moins et ne garde aucune coordonnée', () => {
    expect(preparerTrace(ligne(4))).toBeNull();
    const trace = preparerTrace(ligne(20));
    expect(trace).not.toBeNull();
    expect(JSON.stringify(trace)).not.toMatch(/45\.5|-73\.6/);
    expect(trace?.pts.length).toBeGreaterThan(1);
    expect(trace?.pts.every(([x, y]) => Number.isInteger(x) && Number.isInteger(y))).toBe(true);
  });

  it('rogne le départ et l’arrivée', () => {
    const restants = pointsApresRognage(ligne(20));
    expect(restants).not.toBeNull();
    expect(restants?.[0]?.lat).toBeGreaterThan(45.5);
  });

  it('refuse un saut même si un point sans heure se trouve entre deux points horodatés', () => {
    const brut = JSON.stringify([
      { lat: 0, lon: 0, t: Date.parse('2025-12-15T14:00:00Z') },
      { lat: 0, lon: 0.5 },
      { lat: 0, lon: 1, t: Date.parse('2025-12-15T14:00:10Z') },
    ]);
    expect(lirePointsBruts(brut)).toBeNull();
  });

  it('refuse une DTD', () => {
    expect(xmlSansEntite('<!DOCTYPE gpx [<!ENTITY x "y">]><gpx></gpx>')).toBe(false);
    expect(xmlSansEntite('<gpx></gpx>')).toBe(true);
  });

  it('simplifie une polyligne dense sans dépasser la pile ni 200 points', () => {
    const points = Array.from({ length: 8_000 }, (_, i) => ({
      lat: 45.5 + i * 0.00005,
      lon: -73.6 + (i % 2 === 0 ? 0 : 0.0004 + i * 0.0000001),
    }));
    const trace = preparerTrace(points);
    expect(trace).not.toBeNull();
    expect(trace?.pts.length).toBeGreaterThan(1);
    expect(trace?.pts.length).toBeLessThanOrEqual(200);
    expect(JSON.stringify(trace)).not.toMatch(/45\.5|-73\.6/);
  });
});

describe('bilan de récupération', () => {
  it('laisse une valeur absente à null et n’invente pas de moyenne', () => {
    const bilan = validerBilan({ fatigue: '4', sommeil: '', qualite: '', note: '' });
    expect(bilan.ok).toBe(true);
    if (bilan.ok) expect(bilan.valeur.sommeilMin).toBeNull();
    expect(libelleSommeil([], '2026-12-19')).toBe('Non renseigné');
    expect(
      libelleSommeil(
        [{ date: '2026-12-19', fatigue: null, sommeilMin: 400, qualiteSommeil: null, note: null }],
        '2026-12-19',
      ),
    ).toBe('Données partielles (1/7 j)');
  });

  it('signale une fatigue persistante seulement sur des saisies réelles', () => {
    const signaux = signauxRecuperation(
      [
        { date: '2026-12-17', fatigue: 5, sommeilMin: null, qualiteSommeil: null, note: null },
        { date: '2026-12-18', fatigue: 5, sommeilMin: null, qualiteSommeil: null, note: null },
        { date: '2026-12-19', fatigue: 5, sommeilMin: null, qualiteSommeil: null, note: null },
      ],
      '2026-12-19',
      [],
    );
    expect(signaux.map((signal) => signal.code)).toContain('fatigue-persistante');
  });
});
