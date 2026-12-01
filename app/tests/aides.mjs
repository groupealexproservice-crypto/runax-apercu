// Outils de test : traces synthétiques (clairement fictives) et serveur de test.
import * as T from '../shared/track.mjs';

export const M_PAR_DEG_LAT = 111320;

/** Course fictive vers le nord à `vitesse` m/s, un point par seconde. */
export function courseFictive({ secondes = 600, vitesse = 3, debut = Date.UTC(2026, 10, 30, 12), sport = 'course', acc = 5, sauter = () => false, actions = {} } = {}) {
  const tr = T.creerTrace(sport, debut);
  let lat = 45.5;
  for (let s = 1; s <= secondes; s++) {
    lat += vitesse / M_PAR_DEG_LAT;
    actions[s]?.(tr, debut + s * 1000);
    if (sauter(s)) continue;
    T.ajouterPosition(tr, { t: debut + s * 1000, lat, lon: -73.6, acc });
  }
  T.terminer(tr, debut + secondes * 1000);
  return tr;
}

/** Petit JPEG fictif contenant un bloc EXIF avec une position (pour vérifier qu’il est retiré). */
export function jpegAvecExif() {
  const seg = (m, data) => { const b = Buffer.alloc(4 + data.length); b[0] = 0xff; b[1] = m; b.writeUInt16BE(data.length + 2, 2); data.copy(b, 4); return b; };
  const sof = Buffer.from([8, 0, 10, 0, 20, 1, 1, 0x11, 0]);
  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    seg(0xe0, Buffer.from('JFIF\0\x01\x01\0\0\x01\0\x01\0\0', 'binary')),
    seg(0xe1, Buffer.from('Exif\0\0GPSLatitude=45.5017', 'binary')),
    seg(0xfe, Buffer.from('commentaire', 'binary')),
    seg(0xc0, sof),
    Buffer.from([0xff, 0xda, 0, 2, 1, 2, 3, 0xff, 0xd9]),
  ]);
}
