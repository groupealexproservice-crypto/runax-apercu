// Connexion à un capteur de fréquence cardiaque Bluetooth (profil standard 0x180D).
// Deux voies, même interface :
//  - Web Bluetooth : Chrome et Edge sur Android, Windows, macOS, ChromeOS (pas Safari ni iPhone en web) ;
//  - application native (Capacitor + @capacitor-community/bluetooth-le) : iPhone (CoreBluetooth) et Android.
// Aucune valeur n'est inventée ; aucune mesure n'est écrite dans la console ni envoyée ailleurs.

import { lireMesureFc, hexVersDataView, UUID_SERVICE_FC, UUID_MESURE_FC, UUID_SERVICE_BATTERIE, UUID_NIVEAU_BATTERIE } from '../../shared/fc-ble.mjs';

const pluginNatif = () => (window.Capacitor?.isNativePlatform?.() ? window.Capacitor?.Plugins?.BluetoothLe : null);

/** 'native' | 'web-bluetooth' | 'aucune' (avec la raison à afficher). */
export function voieFc() {
  if (pluginNatif()) return { voie: 'native' };
  if (typeof navigator !== 'undefined' && navigator.bluetooth?.requestDevice) return { voie: 'web-bluetooth' };
  const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent || '');
  return { voie: 'aucune', raison: iphone
    ? 'Safari sur iPhone ne donne pas accès au Bluetooth aux sites web. La ceinture fonctionnera dans l’application BENEX ATHLETIC installée (en préparation).'
    : 'Ce navigateur ne donne pas accès au Bluetooth. Essaie Chrome ou Edge, ou l’application BENEX ATHLETIC installée (en préparation).' };
}

const ATTENTES_RECONNEXION = [1000, 2000, 4000, 8000, 15000];

/**
 * Demande à l'athlète de choisir un capteur, puis s'y abonne.
 * surMesure({ bpm, contact, rr, t }) ; surEtat({ etat: 'connecte'|'reconnexion'|'deconnecte'|'erreur', message?, batterie? }).
 * Renvoie { nom, deconnecter() }.
 */
export async function connecterFc({ surMesure, surEtat }) {
  const { voie, raison } = voieFc();
  if (voie === 'aucune') throw new Error(raison);
  return voie === 'native' ? connecterNatif(surMesure, surEtat) : connecterWeb(surMesure, surEtat);
}

async function connecterWeb(surMesure, surEtat) {
  // Le sélecteur du navigateur ne montre que les appareils qui annoncent le service FC standard.
  const appareil = await navigator.bluetooth.requestDevice({ filters: [{ services: ['heart_rate'] }], optionalServices: ['battery_service'] });
  let arrete = false, essais = 0;
  const surValeur = (e) => {
    try { const m = lireMesureFc(e.target.value); surMesure({ ...m, t: Date.now() }); } catch { /* trame invalide ignorée */ }
  };
  async function brancher() {
    const gatt = await appareil.gatt.connect();
    const service = await gatt.getPrimaryService('heart_rate');
    const carac = await service.getCharacteristic('heart_rate_measurement');
    carac.addEventListener('characteristicvaluechanged', surValeur);
    await carac.startNotifications();
    let batterie = null;
    try { batterie = (await (await (await gatt.getPrimaryService('battery_service')).getCharacteristic('battery_level')).readValue()).getUint8(0); } catch { /* facultatif */ }
    essais = 0;
    surEtat({ etat: 'connecte', batterie });
  }
  appareil.addEventListener('gattserverdisconnected', async () => {
    if (arrete) return;
    // Reconnexion automatique (ceinture qui s'éloigne, mise en veille) : quelques essais espacés.
    while (!arrete && essais < ATTENTES_RECONNEXION.length) {
      surEtat({ etat: 'reconnexion' });
      await new Promise((ok) => setTimeout(ok, ATTENTES_RECONNEXION[essais++]));
      try { await brancher(); return; } catch { /* nouvel essai */ }
    }
    if (!arrete) surEtat({ etat: 'deconnecte', message: 'Capteur perdu : rapproche-le ou humidifie les électrodes, puis reconnecte-le.' });
  });
  await brancher();
  return { nom: appareil.name || 'Capteur cardiaque', deconnecter: () => { arrete = true; try { appareil.gatt.disconnect(); } catch { /* déjà coupé */ } surEtat({ etat: 'deconnecte' }); } };
}

async function connecterNatif(surMesure, surEtat) {
  const BLE = pluginNatif();
  await BLE.initialize({ androidNeverForLocation: true });
  const appareil = await BLE.requestDevice({ services: [UUID_SERVICE_FC], optionalServices: [UUID_SERVICE_BATTERIE] });
  const id = appareil.deviceId;
  let arrete = false, essais = 0;
  const cle = `notification|${id}|${UUID_SERVICE_FC}|${UUID_MESURE_FC}`;
  const ecoute = await BLE.addListener(cle, (r) => {
    try { const m = lireMesureFc(typeof r.value === 'string' ? hexVersDataView(r.value) : r.value); surMesure({ ...m, t: Date.now() }); } catch { /* trame invalide ignorée */ }
  });
  async function brancher() {
    await BLE.connect({ deviceId: id });
    await BLE.startNotifications({ deviceId: id, service: UUID_SERVICE_FC, characteristic: UUID_MESURE_FC });
    let batterie = null;
    try { const v = await BLE.read({ deviceId: id, service: UUID_SERVICE_BATTERIE, characteristic: UUID_NIVEAU_BATTERIE }); batterie = hexVersDataView(v.value).getUint8(0); } catch { /* facultatif */ }
    essais = 0;
    surEtat({ etat: 'connecte', batterie });
  }
  const perte = await BLE.addListener(`disconnected|${id}`, async () => {
    while (!arrete && essais < ATTENTES_RECONNEXION.length) {
      surEtat({ etat: 'reconnexion' });
      await new Promise((ok) => setTimeout(ok, ATTENTES_RECONNEXION[essais++]));
      try { await brancher(); return; } catch { /* nouvel essai */ }
    }
    if (!arrete) surEtat({ etat: 'deconnecte', message: 'Capteur perdu : rapproche-le, puis reconnecte-le.' });
  });
  await brancher();
  return {
    nom: appareil.name || 'Capteur cardiaque',
    deconnecter: async () => { arrete = true; await ecoute.remove?.(); await perte.remove?.(); try { await BLE.disconnect({ deviceId: id }); } catch { /* déjà coupé */ } surEtat({ etat: 'deconnecte' }); },
  };
}
