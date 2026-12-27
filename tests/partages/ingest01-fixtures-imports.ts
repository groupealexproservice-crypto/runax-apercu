// Fixtures exclusivement synthétiques partagées entre les tests unitaires et de navigation.
export const DEBUT = '2026-12-27T02:00:00.000Z';
export const CONTEXTE = { maintenant: new Date('2026-12-28T12:00:00.000Z'), fuseau: 'America/Montreal' };
const EPOQUE_FIT_S = Date.UTC(1989, 11, 31) / 1000;
const TS = Date.parse(DEBUT) / 1000 - EPOQUE_FIT_S;
const u32 = (n: number) => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];

/** Un fichier FIT synthétique d'une séance tapis, sans coordonnées GPS. CRC non couvert par le décodeur actuel. */
export const DEFINITION = [0x40, 0, 0, 18, 0, 5, 2, 4, 0x86, 9, 4, 0x86, 8, 4, 0x86, 5, 1, 0, 6, 1, 0];
export const DONNEES = [0x00, ...u32(TS), ...u32(200_000), ...u32(600_000), 1, 1];
export const DEFINITION_DEV = [0x60, 0, 0, 18, 0, 1, 9, 4, 0x86, 1, 0, 2, 0];
export const DONNEES_DEV = [0x00, ...u32(200_000), 0xab, 0xcd];
export function fit(
  corps = [...DEFINITION, ...DONNEES],
  longueurDeclaree = corps.length,
  avecTrailer = true,
): Uint8Array {
  return new Uint8Array([
    14,
    0x10,
    0,
    0,
    ...u32(longueurDeclaree),
    0x2e,
    0x46,
    0x49,
    0x54,
    0,
    0,
    ...corps,
    ...(avecTrailer ? [0, 0] : []),
  ]);
}

// Points fictifs près de l'équateur, distants de 111 m, aucune adresse ni activité réelle.
export const GpxDebut =
  '<?xml version="1.0"?><gpx version="1.1" creator="fixture" xmlns="http://www.topografix.com/GPX/1/1"><trk><type>Running</type><trkseg>';
export const GpxPoints = `<trkpt lat="0" lon="0"><time>${DEBUT}</time></trkpt><trkpt lat="0.001" lon="0"><time>2026-12-27T02:01:00.000Z</time></trkpt>`;
export const GPX = GpxDebut + GpxPoints + '</trkseg></trk></gpx>';
export const TCXDebut = `<?xml version="1.0"?><TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2"><Activities><Activity Sport="Running"><Id>${DEBUT}</Id><Lap><TotalTimeSeconds>600</TotalTimeSeconds><DistanceMeters>2000</DistanceMeters><Track>`;
export const TCXPoints = `<Trackpoint><Time>${DEBUT}</Time><Position><LatitudeDegrees>0</LatitudeDegrees><LongitudeDegrees>0</LongitudeDegrees></Position></Trackpoint><Trackpoint><Time>2026-12-27T02:10:00.000Z</Time><Position><LatitudeDegrees>0.001</LatitudeDegrees><LongitudeDegrees>0</LongitudeDegrees></Position></Trackpoint>`;
export const TCX = TCXDebut + TCXPoints + '</Track></Lap></Activity></Activities></TrainingCenterDatabase>';
