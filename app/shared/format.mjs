// Mise en forme en français canadien. Aucune valeur n'est inventée :
// une mesure absente s'affiche « — ».

export const TIRET = '—';
const M_PAR_MILLE = 1609.344;

const nf = (min, max) => new Intl.NumberFormat('fr-CA', { minimumFractionDigits: min, maximumFractionDigits: max });
const n0 = nf(0, 0), n1 = nf(1, 1), n2 = nf(2, 2);

/** Durée en ms → « 1:02:03 » ou « 12:03 ». */
export function duree(ms) {
  if (!Number.isFinite(ms) || ms < 0) return TIRET;
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return (h ? `${h}:` : '') + `${mm}:${String(sec).padStart(2, '0')}`;
}

/** Durée lisible : « 1 h 05 », « 42 min ». */
export function dureeCourte(ms) {
  if (!Number.isFinite(ms) || ms < 0) return TIRET;
  if (ms > 0 && ms < 60000) return 'moins d’1 min';
  const min = Math.round(ms / 60000);
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`;
}

export function distanceValeur(m, unites = 'km') {
  if (!Number.isFinite(m)) return TIRET;
  const v = unites === 'mi' ? m / M_PAR_MILLE : m / 1000;
  return v >= 100 ? n1.format(v) : n2.format(v);
}

export function uniteDistance(unites = 'km') {
  return unites === 'mi' ? 'mi' : 'km';
}

export function distance(m, unites = 'km') {
  if (!Number.isFinite(m)) return TIRET;
  return `${distanceValeur(m, unites)} ${uniteDistance(unites)}`;
}

/** Allure en s/km → « 5:12 » (par km ou par mille). */
export function allureValeur(secKm, unites = 'km') {
  if (!Number.isFinite(secKm) || secKm <= 0 || secKm > 3600) return TIRET;
  const s = Math.round(unites === 'mi' ? secKm * (M_PAR_MILLE / 1000) : secKm);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function allure(secKm, unites = 'km') {
  const v = allureValeur(secKm, unites);
  return v === TIRET ? v : `${v} /${uniteDistance(unites)}`;
}

/** Vitesse en km/h (ou mi/h) à partir d'une allure s/km. */
export function vitesse(secKm, unites = 'km') {
  if (!Number.isFinite(secKm) || secKm <= 0) return TIRET;
  const kmh = 3600 / secKm;
  return `${n1.format(unites === 'mi' ? kmh / 1.609344 : kmh)} ${unites === 'mi' ? 'mi/h' : 'km/h'}`;
}

export function entier(n) {
  return Number.isFinite(n) ? n0.format(n) : TIRET;
}

export function dateLongue(ms) {
  return new Intl.DateTimeFormat('fr-CA', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(ms));
}

export function dateCourte(ms) {
  return new Intl.DateTimeFormat('fr-CA', { day: 'numeric', month: 'short' }).format(new Date(ms));
}

export function heure(ms) {
  return new Intl.DateTimeFormat('fr-CA', { hour: '2-digit', minute: '2-digit' }).format(new Date(ms));
}

export function dateHeure(ms) {
  return `${dateLongue(ms)} à ${heure(ms)}`;
}

/** Date « AAAA-MM-JJ » → libellé « lundi 7 décembre ». */
export function jourIso(iso) {
  const [a, m, j] = iso.split('-').map(Number);
  return dateLongue(new Date(a, m - 1, j).getTime());
}

/** Échappe une chaîne pour l'insérer dans du HTML. */
export function html(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/** « lundi 30 novembre 2026 » : date AAAA-MM-JJ avec l'année. */
export function jourAnnee(iso) {
  return `${jourIso(iso)} ${iso.slice(0, 4)}`;
}

/** « de » devant un nom, élidé devant une voyelle ou un h muet : « d’Alex », « de Camille ». */
export function deNom(nom) {
  const n = String(nom ?? '');
  return /^[aeiouyàâäéèêëîïôöùûüh]/i.test(n) ? `d’${n}` : `de ${n}`;
}
