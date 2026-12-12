/**
 * Minuteur d'intervalles : machine à états en secondes entières.
 * L'interface appelle `tic` ou `avancer` ; le son et la vibration restent dehors.
 */

function entier(valeur, defaut, min, max) {
  const n = Number(valeur);
  if (!Number.isInteger(n)) return defaut;
  return Math.min(max, Math.max(min, n));
}

export function etatPret(config = {}) {
  const effort = entier(config.effort, 60, 1, 36000);
  const recup = entier(config.recup, 90, 0, 36000);
  const repetitions = entier(config.repetitions, 8, 1, 200);
  return {
    effort,
    recup,
    repetitions,
    rep: 0,
    phase: "pret",
    restant: effort,
    totalPhase: effort,
    actif: false,
  };
}

export function demarrer(config = {}) {
  const base = etatPret(config);
  return {
    ...base,
    rep: 1,
    phase: "effort",
    restant: base.effort,
    totalPhase: base.effort,
    actif: true,
  };
}

export function arreter(etat) {
  return { ...etat, phase: "arrete", actif: false };
}

function transition(etat) {
  const { effort, recup, repetitions, rep, phase } = etat;
  if (phase === "effort" && recup > 0 && rep < repetitions) {
    return {
      etat: { ...etat, phase: "recup", restant: recup, totalPhase: recup, actif: true },
      evenements: ["bip", "phase"],
    };
  }
  if (rep < repetitions) {
    return {
      etat: {
        ...etat,
        rep: rep + 1,
        phase: "effort",
        restant: effort,
        totalPhase: effort,
        actif: true,
      },
      evenements: ["bip", "phase"],
    };
  }
  return {
    etat: { ...etat, phase: "termine", restant: 0, actif: false },
    evenements: ["bip", "termine"],
  };
}

export function tic(etat) {
  if (!etat || !etat.actif) return { etat, evenements: [] };
  if (etat.restant > 1) {
    return { etat: { ...etat, restant: etat.restant - 1 }, evenements: [] };
  }
  return transition(etat);
}

export function avancer(etat, secondes) {
  const n = Math.max(0, Math.floor(Number(secondes) || 0));
  let courant = etat;
  const evenements = [];
  for (let i = 0; i < n; i += 1) {
    const tour = tic(courant);
    courant = tour.etat;
    evenements.push(...tour.evenements);
    if (!courant.actif) break;
  }
  return { etat: courant, evenements };
}

export function progression(etat) {
  if (!etat || !(etat.totalPhase > 0)) return 0;
  if (etat.phase === "termine") return 100;
  const ratio = 1 - etat.restant / etat.totalPhase;
  return Math.min(100, Math.max(0, ratio * 100));
}

export function libellePhase(phase) {
  switch (phase) {
    case "effort":
      return "Effort";
    case "recup":
      return "Récupération";
    case "termine":
      return "Terminé";
    case "arrete":
      return "Arrêté";
    default:
      return "Prêt";
  }
}

export function annonceIntervalle(etat) {
  const phase = libellePhase(etat.phase);
  if (etat.phase === "pret") {
    return `${phase}. ${etat.repetitions} répétitions prévues.`;
  }
  if (etat.phase === "termine") return "Terminé.";
  if (etat.phase === "arrete") return "Arrêté.";
  const rep = `${etat.rep} sur ${etat.repetitions}`;
  const reste = `${etat.restant} ${etat.restant > 1 ? "secondes" : "seconde"}`;
  return `${phase}, répétition ${rep}, ${reste}.`;
}
