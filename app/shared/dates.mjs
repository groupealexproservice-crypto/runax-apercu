// Dates « AAAA-MM-JJ » sans fuseau horaire : les calculs se font en UTC sur des jours entiers.

export const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
export const JOURS_COURTS = ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'];

export function isoValide(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

const versMs = (iso) => Date.parse(`${iso}T00:00:00Z`);
const versIso = (ms) => new Date(ms).toISOString().slice(0, 10);

export function ajouterJours(iso, n) {
  return versIso(versMs(iso) + n * 86400000);
}

/** 0 = lundi … 6 = dimanche */
export function jourSemaine(iso) {
  return (new Date(versMs(iso)).getUTCDay() + 6) % 7;
}

export function lundiDe(iso) {
  return ajouterJours(iso, -jourSemaine(iso));
}

export function joursEntre(a, b) {
  return Math.round((versMs(b) - versMs(a)) / 86400000);
}

/** Date locale de l'appareil (ou du serveur) au format AAAA-MM-JJ. */
export function isoLocal(ms = Date.now()) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function premierDuMois(iso) {
  return `${iso.slice(0, 7)}-01`;
}

export function ajouterMois(iso, n) {
  const [a, m] = iso.split('-').map(Number);
  const total = a * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}-01`;
}
