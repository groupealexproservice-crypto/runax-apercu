/**
 * Allure, temps, vitesse, passages et estimation de Riegel.
 * Les durées renvoyées sont en secondes. Les allures affichées sont arrondies à la seconde.
 */

export const MILLE_KM = 1.609344;
export const RIEGEL_EXPOSANT = 1.06;

export const DISTANCES = [
  { id: "1", libelle: "1 km", km: 1 },
  { id: "1.5", libelle: "1 500 m", km: 1.5 },
  { id: "3", libelle: "3 000 m", km: 3 },
  { id: "5", libelle: "5 km", km: 5 },
  { id: "10", libelle: "10 km", km: 10 },
  { id: "21.0975", libelle: "Semi-marathon", km: 21.0975 },
  { id: "42.195", libelle: "Marathon", km: 42.195 },
];

export const DISTANCES_PREDICTION = [
  { id: "5", libelle: "5 km", km: 5 },
  { id: "10", libelle: "10 km", km: 10 },
  { id: "21.0975", libelle: "Semi-marathon", km: 21.0975 },
  { id: "42.195", libelle: "Marathon", km: 42.195 },
];

export function analyserDuree(valeur) {
  if (typeof valeur === "number") {
    return Number.isFinite(valeur) && valeur > 0 ? valeur : null;
  }
  if (typeof valeur !== "string") return null;
  const brut = valeur.trim().replace(",", ".");
  if (!brut) return null;
  const morceaux = brut.split(":");
  if (morceaux.length < 1 || morceaux.length > 3) return null;
  if (morceaux.some((m) => !/^\d+(\.\d+)?$/.test(m.trim()))) return null;
  const n = morceaux.map((m) => Number(m.trim()));
  if (n.length >= 2 && n[n.length - 1] >= 60) return null;
  if (n.length === 3 && n[1] >= 60) return null;
  let secondes;
  if (n.length === 1) secondes = n[0];
  else if (n.length === 2) secondes = n[0] * 60 + n[1];
  else secondes = n[0] * 3600 + n[1] * 60 + n[2];
  if (!Number.isFinite(secondes) || secondes <= 0) return null;
  return secondes;
}

export function formaterDuree(secondes) {
  if (!Number.isFinite(secondes) || secondes < 0) return "—";
  const total = Math.round(secondes);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const p2 = (n) => String(n).padStart(2, "0");
  if (h > 0) return `${h}:${p2(m)}:${p2(s)}`;
  return `${m}:${p2(s)}`;
}

export function formaterDureeParlee(secondes) {
  const total = Math.max(0, Math.round(Number(secondes) || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const parts = [];
  if (h) parts.push(`${h} ${h > 1 ? "heures" : "heure"}`);
  if (m) parts.push(`${m} ${m > 1 ? "minutes" : "minute"}`);
  if (s || parts.length === 0) parts.push(`${s} ${s > 1 ? "secondes" : "seconde"}`);
  return parts.join(" et ");
}

export function formaterChronoMs(ms) {
  const totalMs = Number.isFinite(ms) && ms > 0 ? Math.floor(ms) : 0;
  const dixiemes = Math.floor((totalMs % 1000) / 100);
  const total = Math.floor(totalMs / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const p2 = (n) => String(n).padStart(2, "0");
  const corps = h > 0 ? `${h}:${p2(m)}:${p2(s)}` : `${p2(m)}:${p2(s)}`;
  return { corps, dixiemes: String(dixiemes), texte: `${corps}.${dixiemes}` };
}

export function formaterNombre(valeur, decimales = 2) {
  if (!Number.isFinite(valeur)) return "—";
  return valeur.toFixed(decimales).replace(".", ",");
}

export function kmVersMilles(km) {
  return km / MILLE_KM;
}

export function millesVersKm(milles) {
  return milles * MILLE_KM;
}

export function allureParMille(secondesParKm) {
  return secondesParKm * MILLE_KM;
}

export function vitesseKmh(distanceKm, secondes) {
  if (!(distanceKm > 0) || !(secondes > 0)) return null;
  return distanceKm / (secondes / 3600);
}

export function vitesseMph(distanceKm, secondes) {
  const kmh = vitesseKmh(distanceKm, secondes);
  return kmh == null ? null : kmh / MILLE_KM;
}

/**
 * Si une allure est saisie, elle prime sur le temps visé.
 */
export function resoudreEffort({ distanceKm, temps, allure }) {
  const d = Number(distanceKm);
  if (!(d > 0) || d > 500) return { ok: false, erreur: "Indiquez une distance entre 0 et 500 km." };
  const allureSec = typeof allure === "string" && allure.trim() ? analyserDuree(allure) : null;
  let tempsSec = null;
  if (typeof temps === "number") tempsSec = analyserDuree(temps);
  else if (typeof temps === "string" && temps.trim()) tempsSec = analyserDuree(temps);
  let secondes;
  let allureParKm;
  let source;
  if (allureSec) {
    allureParKm = allureSec;
    secondes = allureSec * d;
    source = "allure";
  } else if (tempsSec) {
    secondes = tempsSec;
    allureParKm = tempsSec / d;
    source = "temps";
  } else {
    return { ok: false, erreur: "Indiquez un temps visé ou une allure." };
  }
  return {
    ok: true,
    source,
    distanceKm: d,
    secondes,
    allureParKm,
    allureParMille: allureParMille(allureParKm),
    vitesseKmh: vitesseKmh(d, secondes),
    vitesseMph: vitesseMph(d, secondes),
    distanceMilles: kmVersMilles(d),
  };
}

export function pasDePassages(distanceKm) {
  if (distanceKm <= 1.5) return 0.2;
  if (distanceKm <= 3) return 0.4;
  if (distanceKm <= 10) return 1;
  return 5;
}

export function libelleDistance(km) {
  if (Math.abs(km - 21.0975) < 1e-4) return "Semi-marathon";
  if (Math.abs(km - 42.195) < 1e-4) return "Marathon";
  if (km < 1) return `${Math.round(km * 1000)} m`;
  if (Math.abs(km - Math.round(km)) < 1e-4) return `${Math.round(km)} km`;
  const dec = km < 10 ? 1 : 3;
  return `${formaterNombre(km, dec)} km`;
}

export function passages(distanceKm, allureParKm, unite = "km") {
  if (!(distanceKm > 0) || !(allureParKm > 0)) return [];
  if (unite === "mi") {
    const milles = kmVersMilles(distanceKm);
    const allureMi = allureParMille(allureParKm);
    const marques = [];
    let k = 1;
    while (k < milles - 1e-9) {
      marques.push(k);
      k += 1;
    }
    marques.push(milles);
    return marques.map((m) => ({
      distance: m,
      unite: "mi",
      libelle: libelleMille(m, milles),
      secondes: allureMi * m,
    }));
  }
  const pas = pasDePassages(distanceKm);
  const marques = [];
  let k = pas;
  while (k < distanceKm - 1e-6) {
    marques.push(Math.round(k * 1000) / 1000);
    k = Math.round((k + pas) * 1000) / 1000;
  }
  marques.push(distanceKm);
  return marques.map((m) => ({
    distance: m,
    unite: "km",
    libelle: libelleDistance(m),
    secondes: allureParKm * m,
  }));
}

function libelleMille(m, total) {
  const arrivée = Math.abs(m - total) < 1e-6;
  if (arrivée && Math.abs(m - Math.round(m)) > 1e-4) return `${formaterNombre(m, 2)} mi`;
  if (Math.abs(m - Math.round(m)) < 1e-4) return `${Math.round(m)} mi`;
  return `${formaterNombre(m, 2)} mi`;
}

export function riegel({
  distanceRefKm,
  tempsRefSecondes,
  distanceCibleKm,
  exposant = RIEGEL_EXPOSANT,
}) {
  if (!(distanceRefKm > 0) || !(tempsRefSecondes > 0) || !(distanceCibleKm > 0)) return null;
  const secondesExactes = tempsRefSecondes * Math.pow(distanceCibleKm / distanceRefKm, exposant);
  return {
    secondes: Math.round(secondesExactes),
    secondesExactes,
    exposant,
    estimation: true,
  };
}

export function predictionsRiegel(distanceKm, secondes) {
  return DISTANCES_PREDICTION.filter((d) => Math.abs(d.km - distanceKm) > 0.05).map((d) => {
    const estime = riegel({
      distanceRefKm: distanceKm,
      tempsRefSecondes: secondes,
      distanceCibleKm: d.km,
    });
    return {
      id: d.id,
      libelle: d.libelle,
      km: d.km,
      secondes: estime.secondes,
      estimation: true,
    };
  });
}
