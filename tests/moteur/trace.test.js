import assert from "node:assert/strict";
import { test } from "node:test";
import {
  analyserFichier,
  analyserFit,
  analyserGpx,
  analyserTcx,
  crcFit,
  denivelePositif,
  haversineMetres,
} from "../../theme/assets/moteur-trace.js";

const GPX = `<?xml version="1.0" encoding="UTF-8"?>
<gpx xmlns="http://www.topografix.com/GPX/1/1" version="1.1">
  <trk><trkseg>
    <trkpt lat="45.5017" lon="-73.5673"><ele>30</ele><time>2026-01-04T12:00:00Z</time></trkpt>
    <trkpt lat="45.5117" lon="-73.5673"><ele>40</ele><time>2026-01-04T12:10:00Z</time></trkpt>
    <trkpt lat="45.5117" lon="-73.5573"><ele>35</ele><time>2026-01-04T12:20:00Z</time></trkpt>
  </trkseg></trk>
</gpx>`;

const TCX = `<?xml version="1.0"?>
<TrainingCenterDatabase>
  <Activities><Activity Sport="Running">
    <Lap>
      <TotalTimeSeconds>300</TotalTimeSeconds>
      <DistanceMeters>1200</DistanceMeters>
      <Track>
        <Trackpoint>
          <Time>2026-01-04T12:00:00Z</Time>
          <Position><LatitudeDegrees>45.50</LatitudeDegrees><LongitudeDegrees>-73.50</LongitudeDegrees></Position>
          <AltitudeMeters>20</AltitudeMeters>
          <DistanceMeters>0</DistanceMeters>
        </Trackpoint>
        <Trackpoint>
          <Time>2026-01-04T12:05:00Z</Time>
          <Position><LatitudeDegrees>45.51</LatitudeDegrees><LongitudeDegrees>-73.50</LongitudeDegrees></Position>
          <AltitudeMeters>35</AltitudeMeters>
          <DistanceMeters>1200</DistanceMeters>
        </Trackpoint>
      </Track>
    </Lap>
  </Activity></Activities>
</TrainingCenterDatabase>`;

function octetsLE(n, taille) {
  let u = n < 0 ? n + 2 ** (taille * 8) : n;
  const out = [];
  for (let i = 0; i < taille; i += 1) {
    out.push(u % 256);
    u = Math.floor(u / 256);
  }
  return out;
}
function u16(n) {
  return octetsLE(n, 2);
}
function u32(n) {
  return octetsLE(n, 4);
}
function semi(deg) {
  return Math.round(deg * (2 ** 31 / 180));
}
function altitude(m) {
  return (m + 500) * 5;
}

function fitExemple() {
  const corps = [
    0x40, 0, 0, ...u16(20), 5,
    253, 4, 6,
    0, 4, 5,
    1, 4, 5,
    2, 2, 4,
    5, 4, 6,
    0x00,
    ...u32(1_000_000),
    ...u32(semi(45.5)),
    ...u32(semi(-73.5)),
    ...u16(altitude(100)),
    ...u32(0),
    0x00,
    ...u32(1_000_600),
    ...u32(semi(45.51)),
    ...u32(semi(-73.5)),
    ...u16(altitude(120)),
    ...u32(1000 * 100),
    0x41, 0, 0, ...u16(18), 3,
    7, 4, 6,
    9, 4, 6,
    22, 2, 4,
    0x01,
    ...u32(600 * 1000),
    ...u32(1000 * 100),
    ...u16(20),
  ];
  const entete = [12, 16, 0, 0, ...u32(corps.length), 0x2e, 0x46, 0x49, 0x54];
  const brut = Uint8Array.from([...entete, ...corps]);
  const crc = crcFit(brut);
  const fichier = new Uint8Array(brut.length + 2);
  fichier.set(brut);
  fichier[brut.length] = crc & 255;
  fichier[brut.length + 1] = (crc >> 8) & 255;
  return fichier;
}

test("GPX : distance, durée, dénivelé et tracé", () => {
  const r = analyserGpx(GPX);
  assert.equal(r.ok, true);
  assert.equal(r.format, "gpx");
  assert.ok(r.distanceMetres > 1800 && r.distanceMetres < 2000);
  assert.equal(r.dureeSecondes, 1200);
  assert.equal(r.denivelePositifMetres, 10);
  assert.ok(r.allureSecondesParKm > 500);
  assert.match(r.trace.d, /^M/);
  assert.equal(r.trace.d.includes("NaN"), false);
  assert.equal(r.passages.length >= 1, true);
  assert.ok(r.passages.every((p) => p.secondes >= 0 && p.secondes <= r.dureeSecondes));
  if (r.passages.length > 1) {
    const somme = r.passages.reduce((total, p) => total + p.secondes, 0);
    assert.ok(somme <= r.dureeSecondes + 1);
    assert.ok(r.passages[1].secondes < r.passages[1].cumul);
  }
  const direct = haversineMetres({ lat: 45.5017, lon: -73.5673 }, { lat: 45.5117, lon: -73.5673 });
  assert.ok(direct > 1000 && direct < 1200);
});

test("TCX : la distance du fichier prime sur le haversine", () => {
  const r = analyserTcx(TCX);
  assert.equal(r.ok, true);
  assert.equal(r.distanceMetres, 1200);
  assert.equal(r.dureeSecondes, 300);
  assert.equal(r.denivelePositifMetres, 15);
  assert.equal(Math.round(r.allureSecondesParKm), 250);
  assert.equal(analyserFichier("sortie.tcx", new TextEncoder().encode(TCX), TCX).distanceMetres, 1200);
});

test("FIT : session, records, CRC et allure", () => {
  const fichier = fitExemple();
  const r = analyserFit(fichier);
  assert.equal(r.ok, true, r.erreur);
  assert.equal(r.crcValide, true);
  assert.equal(r.distanceMetres, 1000);
  assert.equal(r.dureeSecondes, 600);
  assert.equal(r.denivelePositifMetres, 20);
  assert.equal(Math.round(r.allureSecondesParKm), 600);
  assert.equal(r.points.length, 2);
  assert.ok(Math.abs(r.points[0].lat - 45.5) < 1e-4);
  assert.ok(r.points[1].lon < 0);
  assert.ok(r.trace);
  const casse = fichier.slice();
  casse[casse.length - 1] ^= 0xff;
  assert.equal(analyserFit(casse).crcValide, false);
});

test("FIT compressé : l'horodatage est dans l'en-tête, pas dans le corps", () => {
  const temps = 1_000_000;
  const corps = [
    0x40, 0, 0, ...u16(20), 4,
    253, 4, 6,
    0, 4, 5,
    1, 4, 5,
    5, 4, 6,
    0x00,
    ...u32(temps),
    ...u32(semi(45.5)),
    ...u32(semi(-73.5)),
    ...u32(0),
    0x80 | 5,
    ...u32(semi(45.51)),
    ...u32(semi(-73.5)),
    ...u32(500 * 100),
  ];
  const entete = [12, 16, 0, 0, ...u32(corps.length), 0x2e, 0x46, 0x49, 0x54];
  const r = analyserFit(Uint8Array.from([...entete, ...corps]));
  assert.equal(r.ok, true, r.erreur);
  assert.equal(r.points.length, 2);
  assert.ok(Math.abs(r.points[1].lat - 45.51) < 1e-4);
  assert.equal(Math.round(r.points[1].distance), 500);
  assert.equal(r.points[1].tempsMs - r.points[0].tempsMs, 5000);
});

test("les temps au kilomètre sont des fractions, pas des cumuls", () => {
  const gpx = `<?xml version="1.0"?>
  <gpx><trk><trkseg>
    <trkpt lat="45.0000" lon="-73.5000"><time>2026-01-04T12:00:00Z</time></trkpt>
    <trkpt lat="45.0090" lon="-73.5000"><time>2026-01-04T12:05:00Z</time></trkpt>
    <trkpt lat="45.0180" lon="-73.5000"><time>2026-01-04T12:12:00Z</time></trkpt>
  </trkseg></trk></gpx>`;
  const r = analyserGpx(gpx);
  assert.equal(r.ok, true);
  assert.ok(r.passages.length >= 2);
  assert.ok(Math.abs(r.passages[0].secondes - 300) < 40);
  assert.ok(Math.abs(r.passages[1].secondes - 420) < 40);
  assert.ok(r.passages[1].secondes < r.passages[1].cumul);
});

test("fichiers vides, dénivelé et signature FIT", () => {
  assert.equal(analyserGpx("<gpx></gpx>").ok, false);
  assert.equal(denivelePositif([10, 12, 11, 18]), 9);
  assert.equal(analyserFichier("note.txt", new Uint8Array(), "bonjour").ok, false);
  const faux = new Uint8Array(14);
  assert.equal(analyserFit(faux).ok, false);
});
