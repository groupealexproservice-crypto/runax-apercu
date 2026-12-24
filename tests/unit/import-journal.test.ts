import { describe, expect, it } from 'vitest';
import { chiffresImport } from '@/lib/domain/confidentialite-gps';
import { avisActivite, departPourJournal, valeursPourJournal } from '@/lib/domain/import-journal';
import { DELAI_SUIVI_MS, origineDuSuivi } from '@/lib/domain/suivi-direct';

const MIDI = new Date('2026-12-24T17:00:00.000Z');

function chiffres(debut: string | null) {
  return chiffresImport({ points: [], distanceTotaleM: 8000, dureeTotaleS: 2700, debut }, false);
}

describe('valeurs proposées au journal après la lecture d’un fichier', () => {
  it('le jour est celui de l’appareil au départ, pas celui de Montréal', () => {
    const debut = '2026-12-24T23:30:00.000Z';
    const lu = { sport: 'course', terrain: null } as const;
    expect(
      valeursPourJournal('sortie.fit', chiffres(debut), lu, { maintenant: MIDI, fuseau: 'Europe/Paris' }).date,
    ).toBe('2026-12-25');
    expect(
      valeursPourJournal('sortie.fit', chiffres(debut), lu, { maintenant: MIDI, fuseau: 'America/Montreal' }).date,
    ).toBe('2026-12-24');
  });

  it('sans heure dans le fichier, le jour est aujourd’hui à l’heure de l’appareil', () => {
    const lu = { sport: null, terrain: null };
    expect(
      valeursPourJournal('a.gpx', chiffres(null), lu, {
        maintenant: new Date('2026-12-24T02:00:00.000Z'),
        fuseau: 'America/Montreal',
      }).date,
    ).toBe('2026-12-23');
  });

  it('l’activité et le terrain du fichier préremplissent le formulaire ; sans réponse, une course au terrain inconnu', () => {
    const contexte = { maintenant: MIDI, fuseau: 'America/Montreal' };
    expect(valeursPourJournal('a.fit', chiffres(null), { sport: 'marche', terrain: null }, contexte)).toMatchObject({
      sport: 'marche',
      terrain: '',
      type: 'autre',
      titre: 'a',
      distance: '8.000',
      duree: '45:00',
    });
    expect(valeursPourJournal('a.fit', chiffres(null), { sport: 'course', terrain: 'tapis' }, contexte)).toMatchObject({
      sport: 'course',
      terrain: 'tapis',
    });
    expect(valeursPourJournal('a.fit', chiffres(null), { sport: null, terrain: null }, contexte).sport).toBe('course');
  });

  it('l’heure de départ part avec son fuseau, ou ne part pas', () => {
    expect(departPourJournal('2026-12-24T23:30:00.000Z', 'Europe/Paris')).toEqual({
      debutLe: '2026-12-24T23:30:00.000Z',
      fuseau: 'Europe/Paris',
    });
    expect(departPourJournal(null, 'Europe/Paris')).toEqual({});
  });

  it('dit à la personne ce que le fichier change, seulement s’il y a quelque chose à dire', () => {
    expect(avisActivite({ sport: 'course', terrain: 'sentier' })).toBeNull();
    expect(avisActivite({ sport: null, terrain: null })).toBe('inconnue');
    expect(avisActivite({ sport: 'marche', terrain: null })).toBe('marche');
    expect(avisActivite({ sport: 'autre', terrain: null })).toBe('autre');
  });

  it('un fichier sans position garde l’heure de départ écrite par la montre', () => {
    expect(chiffres('2026-12-24T12:00:00.000Z').debut).toBe('2026-12-24T12:00:00.000Z');
    const point = { lat: 45.5, lon: -73.6, t: Date.parse('2026-12-24T12:00:05.000Z') };
    const avecPoints = {
      points: [point, { ...point, lat: 45.6, t: point.t + 60_000 }],
      distanceTotaleM: null,
      dureeTotaleS: null,
    };
    expect(chiffresImport({ ...avecPoints, debut: '2026-12-24T12:00:00.000Z' }, true).debut).toBe(
      '2026-12-24T12:00:05.000Z',
    );
  });
});

describe('origine d’une sortie enregistrée en direct', () => {
  const suivi = {
    debutLe: '2026-12-24T16:00:00.000Z',
    dureeS: 1800,
    distanceM: 5000,
    distanceMesureeM: 5000,
    maintenant: MIDI,
  };

  it('la distance mesurée par la page, à une heure possible : enregistrée en direct', () => {
    expect(origineDuSuivi(suivi)).toBe('direct');
    // La distance s'écrit au centième de kilomètre dans le formulaire.
    expect(origineDuSuivi({ ...suivi, distanceM: 5000, distanceMesureeM: 5004 })).toBe('direct');
  });

  it('distance changée, non mesurée, ou heure impossible : écrite à la main', () => {
    expect(origineDuSuivi({ ...suivi, distanceM: 6000 })).toBe('saisie');
    expect(origineDuSuivi({ ...suivi, distanceMesureeM: null })).toBe('saisie');
    expect(origineDuSuivi({ ...suivi, debutLe: null })).toBe('saisie');
    // Finie dans le futur : le départ ou la durée ont été changés.
    expect(origineDuSuivi({ ...suivi, dureeS: 2 * 3600 })).toBe('saisie');
    expect(
      origineDuSuivi({ ...suivi, debutLe: new Date(MIDI.getTime() - DELAI_SUIVI_MS - 60_000).toISOString() }),
    ).toBe('saisie');
  });
});
