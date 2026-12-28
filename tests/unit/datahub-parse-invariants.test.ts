import { describe, expect, it } from 'vitest';
import { parserFit } from '@/lib/domain/fit';
import { parserGpx, parserTcx, resumer, totauxTcx } from '@/lib/domain/traces';
import { DEFINITION, DONNEES, TCX, GPX, fit } from '../partages/ingest01-fixtures-imports';

describe('Intégrité des données de fichiers importés', () => {
  it.each([
    ['sans fuseau', '2026-12-27T02:00:00', 'fuseau'],
    ['invalide malgré un fuseau', '2026-99-27T02:00:00Z', 'horodatage'],
  ])('refuse un horodatage %s comme GPX, aussi en TCX', (_nom, heure, raison) => {
    const instant = '2026-12-27T02:00:00.000Z';
    expect(() => parserGpx(GPX.replace(instant, heure))).toThrow(expect.objectContaining({ raison }));
    // L'identifiant d'activité conserve son heure correcte : seul le point est altéré.
    const mauvais = TCX.replace('<Time>' + instant + '</Time>', '<Time>' + heure + '</Time>');
    expect(() => parserTcx(mauvais)).toThrow(expect.objectContaining({ raison }));
  });

  it('préserve un instant avec décalage explicite et les points non horodatés', () => {
    const decalage = TCX.replace('<Time>2026-12-27T02:00:00.000Z</Time>', '<Time>2026-12-26T21:00:00-05:00</Time>');
    expect(resumer(parserTcx(decalage)).debut).toBe('2026-12-27T02:00:00.000Z');
    expect(parserTcx(TCX.replace('<Time>2026-12-27T02:00:00.000Z</Time>', ''))[0]?.t).toBeUndefined();
  });

  it('un total TCX non fini est absent sans contaminer la durée connue', () => {
    const xml =
      '<TrainingCenterDatabase><Activities><Activity Sport="Running">' +
      '<Lap><DistanceMeters>1e308</DistanceMeters><TotalTimeSeconds>30</TotalTimeSeconds></Lap>' +
      '<Lap><DistanceMeters>1e308</DistanceMeters><TotalTimeSeconds>30</TotalTimeSeconds></Lap>' +
      '</Activity></Activities></TrainingCenterDatabase>';
    expect(totauxTcx(xml)).toEqual({ distanceM: null, dureeS: 60 });
  });

  it.each([0x01, 0xa0])('refuse le message FIT sans définition locale (en-tête %i), pas le préfixe seul', (entete) => {
    expect(parserFit(fit()).session).toMatchObject({
      distanceM: 2000,
      dureeS: 600,
    });
    expect(() => parserFit(fit([...DEFINITION, ...DONNEES, entete]))).toThrow(RangeError);
  });
});
