/** Petits services du navigateur partagés par les outils. Aucun ne lève d'erreur. */
import { autorise, CLE_CONSENTEMENT, lireChoix } from '@/domain/consentement';

/** Réglage de confort, enregistré seulement si la personne a accepté les témoins « préférences ». */
export function lirePreference<T>(cle: string, defaut: T): T {
  try {
    const choix = lireChoix(localStorage.getItem(CLE_CONSENTEMENT), new Date());
    if (!autorise(choix, 'preferences')) return defaut;
    const brut = localStorage.getItem(`runax.pref.${cle}`);
    return brut === null ? defaut : (JSON.parse(brut) as T);
  } catch {
    return defaut;
  }
}

export function ecrirePreference(cle: string, valeur: unknown): void {
  try {
    const choix = lireChoix(localStorage.getItem(CLE_CONSENTEMENT), new Date());
    if (autorise(choix, 'preferences'))
      localStorage.setItem(`runax.pref.${cle}`, JSON.stringify(valeur));
  } catch {
    /* stockage indisponible : le réglage reste en mémoire */
  }
}

/** Garde l'écran allumé tant que la séance tourne, si le navigateur le permet. */
export function verrouEcran() {
  let verrou: WakeLockSentinel | null = null;
  let voulu = false;
  const demander = async () => {
    if (!voulu || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
    try {
      verrou = await navigator.wakeLock.request('screen');
    } catch {
      verrou = null;
    }
  };
  const surVisibilite = () => {
    if (document.visibilityState === 'visible') void demander();
  };
  return {
    pris: () => verrou !== null && !verrou.released,
    async prendre() {
      voulu = true;
      document.addEventListener('visibilitychange', surVisibilite);
      await demander();
    },
    async relacher() {
      voulu = false;
      document.removeEventListener('visibilitychange', surVisibilite);
      try {
        await verrou?.release();
      } catch {
        /* déjà relâché */
      }
      verrou = null;
    },
  };
}

let contexteAudio: AudioContext | null = null;

/** Bip court ou long, généré (aucun fichier son). Doit suivre un geste de la personne. */
export function bip(type: 'court' | 'long'): void {
  try {
    contexteAudio ??= new AudioContext();
    const ctx = contexteAudio;
    if (ctx.state === 'suspended') void ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = type === 'long' ? 660 : 880;
    const duree = type === 'long' ? 0.45 : 0.12;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.4, ctx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duree);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duree + 0.02);
  } catch {
    /* audio indisponible */
  }
}

/** Vrai si le son peut être joué (le navigateur exige un geste avant). */
export const audioActif = (): boolean => contexteAudio?.state === 'running';

/** Prépare l'audio pendant un geste (exigence des navigateurs mobiles). */
export function preparerAudio(): void {
  try {
    contexteAudio ??= new AudioContext();
    if (contexteAudio.state === 'suspended') void contexteAudio.resume();
  } catch {
    /* audio indisponible */
  }
}

export function vibrer(motif: number | number[]): void {
  try {
    if ('vibrate' in navigator) navigator.vibrate(motif);
  } catch {
    /* vibration indisponible */
  }
}
