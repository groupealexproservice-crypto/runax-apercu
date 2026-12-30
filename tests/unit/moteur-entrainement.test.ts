import { describe, expect, it } from 'vitest';
import { alluresDepuisReference, performancesDuJournal } from '@/lib/domain/allures';
import { dejaAuJournal, sontLaMemeSortie } from '@/lib/domain/doublons';
import { comparerSeance } from '@/lib/domain/prevu-realise';
import { recordsParDistance } from '@/lib/domain/records';
import { predireRiegel } from '@/lib/domain/riegel';
import { cadenceMoyenne, lireTours, toursTcx } from '@/lib/domain/tours';
import { parserGpx, parserTcx } from '@/lib/domain/traces';
import { COURUE } from '../partages/stockages';

describe('allures depuis une sortie réelle', () => {
  const reference = { ...COURUE, titre: '10 km', date: '2026-12-01', distanceM: 10000, dureeS: 3000 };

  it('ne choisit aucune référence sans sortie d’au moins 1 km', () => {
    expect(
      performancesDuJournal([{ ...COURUE, titre: 'court', date: '2026-12-02', distanceM: 800, dureeS: 200 }]),
    ).toEqual([]);
  });

  it('calcule les zones avec Riegel, sans inventer de temps', () => {
    const allures = alluresDepuisReference(reference, 'semi');
    expect(allures).not.toBeNull();
    const seuil = allures?.zones.find((zone) => zone.id === 'seuil');
    expect(seuil?.allureSKm).toBeCloseTo(3000 / 10, 5);
    const specifique = allures?.zones.find((zone) => zone.id === 'specifique');
    const tempsSemi = predireRiegel(3000, 10, 21.0975);
    expect(specifique?.allureSKm).toBeCloseTo(tempsSemi / 21.0975, 5);
    const fondamentale = allures?.zones.find((zone) => zone.id === 'fondamentale');
    const active = allures?.zones.find((zone) => zone.id === 'active');
    expect(fondamentale?.allureSKm).toBeCloseTo((active?.allureSKm ?? 0) * 1.15, 5);
  });
});

describe('prévu et réalisé', () => {
  it('marque une séance passée sans sortie comme non réalisée', () => {
    const comparaison = comparerSeance({ date: '2026-12-01', type: 'footing', dureeMin: 40 }, [], '2026-12-10');
    expect(comparaison.etat).toBe('non-realisee');
    expect(comparaison.dureeRealiseeS).toBeNull();
  });

  it('additionne seulement les sorties du même jour', () => {
    const comparaison = comparerSeance(
      { date: '2026-12-01', type: 'footing', dureeMin: 40 },
      [
        { ...COURUE, date: '2026-12-01', distanceM: 5000, dureeS: 1800, titre: 'Matin' },
        { ...COURUE, date: '2026-12-02', distanceM: 8000, dureeS: 2400, titre: 'Lendemain' },
      ],
      '2026-12-10',
    );
    expect(comparaison).toMatchObject({ etat: 'realisee', dureeRealiseeS: 1800, distanceRealiseeM: 5000 });
  });
});

describe('doublons', () => {
  const existante = {
    date: '2026-12-01',
    distanceM: 5000,
    dureeS: 1500,
    empreinteFichier: 'a'.repeat(64),
  };

  it('refuse la même empreinte même si la distance a été modifiée', () => {
    expect(
      dejaAuJournal([existante], {
        date: '2026-12-08',
        distanceM: 9000,
        dureeS: 2000,
        empreinteFichier: 'a'.repeat(64),
      }),
    ).toBe(true);
  });

  it('reconnaît la même fenêtre de jour, distance et durée', () => {
    expect(sontLaMemeSortie(existante, { date: '2026-12-01', distanceM: 5030, dureeS: 1540 })).toBe(true);
    expect(sontLaMemeSortie(existante, { date: '2026-12-01', distanceM: 5200, dureeS: 1500 })).toBe(false);
  });
});

describe('tours et cadence', () => {
  it('lit les tours TCX sans inventer une cadence absente', () => {
    const xml = `<TrainingCenterDatabase><Activities><Activity>
      <Lap><TotalTimeSeconds>600</TotalTimeSeconds><DistanceMeters>2000</DistanceMeters>
        <AverageHeartRateBpm><Value>150</Value></AverageHeartRateBpm></Lap>
      <Lap><TotalTimeSeconds>300</TotalTimeSeconds><DistanceMeters>1000</DistanceMeters><Cadence>172</Cadence></Lap>
    </Activity></Activities></TrainingCenterDatabase>`;
    expect(toursTcx(xml)).toEqual([
      { distanceM: 2000, dureeS: 600, fcMoyenne: 150, cadence: null },
      { distanceM: 1000, dureeS: 300, fcMoyenne: null, cadence: 172 },
    ]);
  });

  it('lit la cadence GPX seulement quand l’extension la donne', () => {
    const xml = `<gpx><trk><trkseg>
      <trkpt lat="45.5" lon="-73.6"><extensions><TrackPointExtension><cad>168</cad></TrackPointExtension></extensions></trkpt>
      <trkpt lat="45.501" lon="-73.6"></trkpt>
    </trkseg></trk></gpx>`;
    const points = parserGpx(xml);
    expect(points[0]?.cad).toBe(168);
    expect(points[1]?.cad).toBeUndefined();
    expect(cadenceMoyenne(points)).toBe(168);
    expect(cadenceMoyenne([{ cad: 168.4 }, { cad: 169.6 }])).toBe(169);
  });

  it('lit la cadence d’un point TCX', () => {
    const xml = `<TrainingCenterDatabase><Activities><Activity><Lap><Track>
      <Trackpoint><Position><LatitudeDegrees>45.5</LatitudeDegrees><LongitudeDegrees>-73.6</LongitudeDegrees></Position><Cadence>180</Cadence></Trackpoint>
    </Track></Lap></Activity></Activities></TrainingCenterDatabase>`;
    expect(parserTcx(xml)[0]?.cad).toBe(180);
  });

  it('refuse des tours qui contiendraient une coordonnée', () => {
    expect(lireTours(JSON.stringify({ v: 1, items: [{ distanceM: 1000, dureeS: 300, lat: 45.5 }] }))).toBeNull();
  });
});

describe('records par distance', () => {
  it('ne retient qu’une sortie qui atteint la distance sans la dépasser de plus de 2 %', () => {
    const records = recordsParDistance([
      { ...COURUE, titre: 'trop court', date: '2026-12-01', distanceM: 4900, dureeS: 1400, allure: '4:46 /km' },
      { ...COURUE, titre: '5 km', date: '2026-12-02', distanceM: 5050, dureeS: 1500, allure: '4:57 /km' },
      { ...COURUE, titre: '10 km', date: '2026-12-03', distanceM: 10000, dureeS: 2800, allure: '4:40 /km' },
    ]);
    expect(records.find((record) => record.id === '5km')?.sortie?.titre).toBe('5 km');
    expect(records.find((record) => record.id === 'semi')?.sortie).toBeNull();
  });
});
