/** Signal sonore et vibration. Créé seulement après un geste de l'utilisateur. */

export function creerSignaux() {
  let audio = null;

  function contexte() {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    if (!audio) audio = new Ctor();
    if (audio.state === "suspended") audio.resume();
    return audio;
  }

  return {
    bip(termine = false) {
      const ctx = contexte();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = termine ? 520 : 784;
      osc.connect(gain);
      gain.connect(ctx.destination);
      const t = ctx.currentTime;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.05, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + (termine ? 0.35 : 0.16));
      osc.start(t);
      osc.stop(t + (termine ? 0.36 : 0.18));
    },
    vibrer() {
      try {
        if (navigator.vibrate) navigator.vibrate(160);
      } catch {
        /* vibration indisponible */
      }
    },
  };
}
