// Fréquence cardiaque par Bluetooth Low Energy : profil standard « Heart Rate » (service 0x180D,
// caractéristique « Heart Rate Measurement » 0x2A37), diffusé par la plupart des ceintures
// (Polar H9/H10, Garmin HRM, Wahoo TICKR, Coros…) et par les montres en mode « diffusion FC ».
// Décodage pur, testable sans matériel. Spécification : Bluetooth SIG, Heart Rate Service 1.0.

export const UUID_SERVICE_FC = '0000180d-0000-1000-8000-00805f9b34fb';
export const UUID_MESURE_FC = '00002a37-0000-1000-8000-00805f9b34fb';
export const UUID_SERVICE_BATTERIE = '0000180f-0000-1000-8000-00805f9b34fb';
export const UUID_NIVEAU_BATTERIE = '00002a19-0000-1000-8000-00805f9b34fb';

/**
 * Décode une valeur 0x2A37 (DataView ou Uint8Array).
 * Renvoie { bpm (null si 0 ou absurde), contact (true/false/null si non géré), energieKj?, rr: [ms] }.
 */
export function lireMesureFc(valeur) {
  const dv = valeur instanceof DataView ? valeur : new DataView(Uint8Array.from(valeur).buffer);
  if (dv.byteLength < 2) throw new Error('Mesure de fréquence cardiaque trop courte.');
  const drapeaux = dv.getUint8(0);
  let p = 1;
  const seize = drapeaux & 0x01;
  if (seize && dv.byteLength < 3) throw new Error('Mesure de fréquence cardiaque trop courte.');
  const brut = seize ? dv.getUint16(p, true) : dv.getUint8(p);
  p += seize ? 2 : 1;
  const contactGere = (drapeaux & 0x04) !== 0;
  const contact = contactGere ? (drapeaux & 0x02) !== 0 : null;
  const out = { bpm: brut >= 25 && brut <= 250 && contact !== false ? brut : null, contact, rr: [] };
  if (drapeaux & 0x08) { if (p + 2 <= dv.byteLength) out.energieKj = dv.getUint16(p, true); p += 2; }
  if (drapeaux & 0x10) {
    for (; p + 2 <= dv.byteLength; p += 2) {
      const ms = Math.round((dv.getUint16(p, true) / 1024) * 1000);
      if (ms >= 200 && ms <= 3000) out.rr.push(ms);
    }
  }
  return out;
}

/** Convertit la valeur hexadécimale renvoyée par l'extension native (« 16 4b 02 ») en DataView. */
export function hexVersDataView(hex) {
  const c = String(hex || '').replace(/[^0-9a-f]/gi, '');
  const o = new Uint8Array(Math.floor(c.length / 2));
  for (let i = 0; i < o.length; i++) o[i] = parseInt(c.slice(i * 2, i * 2 + 2), 16);
  return new DataView(o.buffer);
}
