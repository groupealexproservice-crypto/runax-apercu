/**
 * Fichier de sortie fabriqué pour les parcours de l'import (tests/e2e/conformite.spec.ts en français,
 * tests/e2e/langues.spec.ts en anglais) : une trace fictive, jamais une sortie réelle.
 */

/**
 * Trace fictive : onze points, 30 s d'écart, environ 111 m entre deux points (1,11 km au total) ; altitude de 30 à
 * 40 m, fréquence de 140 à 160 bpm (moyenne 150). Départ le 10 décembre 2026 à 12 h UTC, ou le jour demandé : la même
 * sortie importée deux fois est refusée comme un doublon (lib/domain/doublons.ts). `activite` : ce que le fichier dit de
 * l'activité (« walking ») ; rien par défaut.
 */
export function gpxFictif(jourDecembre = 10, activite?: string): Buffer {
  const points = Array.from({ length: 11 }, (_, i) => {
    const heure = new Date(Date.UTC(2026, 11, jourDecembre, 12, 0, i * 30)).toISOString().replace('.000Z', 'Z');
    return `<trkpt lat="${(45.5 + i * 0.001).toFixed(4)}" lon="-73.6000"><ele>${30 + i}</ele><time>${heure}</time>
      <extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>${140 + 2 * i}</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions>
    </trkpt>`;
  }).join('\n');
  return Buffer.from(
    `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="BENEX ATHLETIC essai" xmlns="http://www.topografix.com/GPX/1/1"
  xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1">
  <trk><name>Trace fictive</name>${activite === undefined ? '' : `<type>${activite}</type>`}<trkseg>
${points}
  </trkseg></trk>
</gpx>`,
    'utf8',
  );
}

export const FICHIER_GPX = { name: 'trace-fictive.gpx', mimeType: 'application/gpx+xml' };
