/**
 * Génère les fichiers d'EXEMPLE de l'import (GPX, TCX, FIT) dans public/exemples.
 * La trace est synthétique : une boucle d'environ 5,3 km, calculée, qui ne représente
 * la sortie de personne. Les trois fichiers décrivent la même trace, ce qui permet aux tests
 * de vérifier que les trois lecteurs donnent le même résumé.
 *
 * Usage : node scripts/generer-exemples.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..');
const sortie = join(racine, 'public', 'exemples');
mkdirSync(sortie, { recursive: true });

// --- Trace synthétique -------------------------------------------------------------
const CENTRE = { lat: 45.5, lon: -73.6 };
const DEBUT_MS = Date.UTC(2026, 5, 6, 11, 0, 0); // 6 juin 2026, 7 h à Montréal
const PAS_S = 5;
const TOUR_M = 5300;
const R = 6371008.8;

function point(distance) {
  // Ellipse de 5,3 km de périmètre approximatif, parcourue une fois.
  const angle = (2 * Math.PI * distance) / TOUR_M;
  const a = 1043.3;
  const b = 616.1;
  const x = a * Math.cos(angle) - a;
  const y = b * Math.sin(angle);
  const lat = CENTRE.lat + (y / R) * (180 / Math.PI);
  const lon = CENTRE.lon + (x / (R * Math.cos((CENTRE.lat * Math.PI) / 180))) * (180 / Math.PI);
  const ele = 75 + 35 * Math.sin(angle) + 6 * Math.sin(5 * angle);
  return { lat, lon, ele };
}

const points = [];
let distance = 0;
let t = 0;
while (distance < TOUR_M) {
  const p = point(distance);
  points.push({ ...p, t: DEBUT_MS + t * 1000, dist: distance });
  // Allure entre 5:05 et 5:35 /km selon la pente.
  const allure = 320 + 15 * Math.cos((2 * Math.PI * distance) / TOUR_M);
  distance += (PAS_S * 1000) / allure;
  t += PAS_S;
}
const dernier = point(TOUR_M);
points.push({ ...dernier, t: DEBUT_MS + t * 1000, dist: TOUR_M });

const iso = (ms) => new Date(ms).toISOString().replace('.000Z', 'Z');
const f = (n, d) => n.toFixed(d);

// --- GPX ----------------------------------------------------------------------------
const gpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="BENEX ATHLETIC exemple" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>EXEMPLE BENEX ATHLETIC : trace synthétique, ne représente aucune sortie réelle</name></metadata>
  <trk><name>Exemple</name><type>running</type><trkseg>
${points.map((p) => `    <trkpt lat="${f(p.lat, 7)}" lon="${f(p.lon, 7)}"><ele>${f(p.ele, 1)}</ele><time>${iso(p.t)}</time></trkpt>`).join('\n')}
  </trkseg></trk>
</gpx>
`;
writeFileSync(join(sortie, 'exemple-sortie.gpx'), gpx);

// --- TCX ----------------------------------------------------------------------------
const tcx = `<?xml version="1.0" encoding="UTF-8"?>
<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">
  <Activities><Activity Sport="Running"><Id>${iso(DEBUT_MS)}</Id>
    <Notes>EXEMPLE BENEX ATHLETIC : trace synthétique, ne représente aucune sortie réelle</Notes>
    <Lap StartTime="${iso(DEBUT_MS)}"><TotalTimeSeconds>${t}</TotalTimeSeconds><DistanceMeters>${TOUR_M}</DistanceMeters><Track>
${points.map((p) => `      <Trackpoint><Time>${iso(p.t)}</Time><Position><LatitudeDegrees>${f(p.lat, 7)}</LatitudeDegrees><LongitudeDegrees>${f(p.lon, 7)}</LongitudeDegrees></Position><AltitudeMeters>${f(p.ele, 1)}</AltitudeMeters><DistanceMeters>${f(p.dist, 2)}</DistanceMeters></Trackpoint>`).join('\n')}
    </Track></Lap>
  </Activity></Activities>
</TrainingCenterDatabase>
`;
writeFileSync(join(sortie, 'exemple-sortie.tcx'), tcx);

// --- FIT ----------------------------------------------------------------------------
const TABLE_CRC = [
  0x0000, 0xcc01, 0xd801, 0x1400, 0xf001, 0x3c00, 0x2800, 0xe401, 0xa001, 0x6c00, 0x7800, 0xb401,
  0x5000, 0x9c01, 0x8801, 0x4400,
];
function crc16(octets) {
  let crc = 0;
  for (const o of octets) {
    let tmp = TABLE_CRC[crc & 0xf];
    crc = (crc >> 4) & 0x0fff;
    crc = crc ^ tmp ^ TABLE_CRC[o & 0xf];
    tmp = TABLE_CRC[crc & 0xf];
    crc = (crc >> 4) & 0x0fff;
    crc = crc ^ tmp ^ TABLE_CRC[(o >> 4) & 0xf];
  }
  return crc;
}

const corps = [];
const u8 = (v) => corps.push(v & 0xff);
const u16 = (v) => corps.push(v & 0xff, (v >> 8) & 0xff);
const u32 = (v) => corps.push(v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff);
const EPOQUE = 631065600;
const fitTemps = (ms) => Math.round(ms / 1000) - EPOQUE;

// Définition 0 : file_id (type, fabricant, date de création).
u8(0x40);
u8(0);
u8(0);
u16(0);
u8(3);
u8(0);
u8(1);
u8(0x00); // type, enum
u8(1);
u8(2);
u8(0x84); // manufacturer, uint16
u8(4);
u8(4);
u8(0x86); // time_created, uint32
u8(0x00);
u8(4);
u16(255);
u32(fitTemps(DEBUT_MS));

// Définition 1 : record (horodatage, lat, lon, altitude améliorée, distance).
u8(0x41);
u8(0);
u8(0);
u16(20);
u8(5);
u8(253);
u8(4);
u8(0x86);
u8(0);
u8(4);
u8(0x85);
u8(1);
u8(4);
u8(0x85);
u8(78);
u8(4);
u8(0x86);
u8(5);
u8(4);
u8(0x86);
const semi = (deg) => Math.round(deg * (2 ** 31 / 180));
for (const p of points) {
  u8(0x01);
  u32(fitTemps(p.t));
  u32(semi(p.lat));
  u32(semi(p.lon));
  u32(Math.round((p.ele + 500) * 5));
  u32(Math.round(p.dist * 100));
}

const entete = [14, 0x20, 0x08, 0x08];
const taille = corps.length;
entete.push(taille & 0xff, (taille >> 8) & 0xff, (taille >> 16) & 0xff, (taille >>> 24) & 0xff);
entete.push(...[...'.FIT'].map((c) => c.charCodeAt(0)));
const crcEntete = crc16(entete);
entete.push(crcEntete & 0xff, crcEntete >> 8);
const crcFichier = crc16([...entete, ...corps]);
const fit = Uint8Array.from([...entete, ...corps, crcFichier & 0xff, crcFichier >> 8]);
writeFileSync(join(sortie, 'exemple-sortie.fit'), fit);

console.log(`Exemples générés : ${points.length} points, ${t} s, ${TOUR_M} m.`);
