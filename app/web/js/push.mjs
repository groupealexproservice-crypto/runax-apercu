// Notifications sur ce téléphone (Web Push). Le navigateur fournit l'abonnement ; le serveur RUNAX
// envoie des notifications chiffrées pour cet appareil seulement. Sur iPhone : RUNAX doit être
// installée sur l'écran d'accueil (iOS 16.4 ou plus récent).

import { api } from './api.mjs';

const enOctets = (b64) => { const t = atob(b64.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(b64.length / 4) * 4, '=')); return Uint8Array.from(t, (c) => c.charCodeAt(0)); };

export function prisEnCharge() {
  return typeof navigator !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !window.Capacitor;
}
export const iPhoneNonInstalle = () => /iPhone|iPad/.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches;

async function enregistrement() {
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) throw new Error('L’application doit d’abord être chargée en ligne une fois (service hors ligne absent).');
  return reg;
}

/** { pris, permission, abonne, serveur } */
export async function etatPush() {
  const cfg = await api('/api/push/config').catch(() => ({ actif: false }));
  if (!prisEnCharge()) return { pris: false, permission: 'indisponible', abonne: false, serveur: cfg.actif };
  const reg = await navigator.serviceWorker.getRegistration();
  const abo = reg ? await reg.pushManager.getSubscription() : null;
  return { pris: true, permission: Notification.permission, abonne: !!abo, serveur: cfg.actif, cle: cfg.clePublique };
}

export async function activerPush() {
  const cfg = await api('/api/push/config');
  if (!cfg.actif) throw new Error('Le serveur RUNAX n’a pas encore ses clés d’envoi.');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('Notifications refusées : tu peux les autoriser dans les réglages du navigateur ou du téléphone.');
  const reg = await enregistrement();
  const abo = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: enOctets(cfg.clePublique) });
  const j = abo.toJSON();
  await api('/api/push/abonnements', { methode: 'POST', corps: { endpoint: j.endpoint, keys: j.keys, appareil: navigator.userAgentData?.platform || (/(iPhone|iPad|Android|Mac|Windows|Linux)/.exec(navigator.userAgent)?.[1]) || 'Navigateur' } });
}

export async function desactiverPush() {
  const reg = await navigator.serviceWorker.getRegistration();
  const abo = reg ? await reg.pushManager.getSubscription() : null;
  if (abo) {
    await api('/api/push/abonnements', { methode: 'DELETE', corps: { endpoint: abo.endpoint } }).catch(() => {});
    await abo.unsubscribe().catch(() => {});
  }
}
