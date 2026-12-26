/**
 * Bilan de récupération facultatif. Une valeur absente reste absente.
 * Les moyennes ne divisent que par le nombre de saisies. Les choix, les messages et le résumé du sommeil sont dans la
 * langue de la page (le français par défaut) ; le détail d'un signal, gardé avec l'alerte, est en français
 * (libelleAlerte, dans pilotage.ts, l'écrit dans les autres langues).
 */

import { defaultLocale, type Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { ajouterJoursIso, echec, nettoyerTexte, reussi, type ErreurChamp, type Resultat } from './validation';

/** Longueur maximale de la note d'un bilan, en caractères. */
export const NOTE_BILAN_MAX = 300;

export interface BilanRecuperation {
  date: string;
  fatigue: number | null;
  sommeilMin: number | null;
  qualiteSommeil: number | null;
  note: string | null;
}

/** Choix de 1 à 5, du moins au plus. Le premier vaut 1. */
export const NIVEAUX_FATIGUE: Readonly<Record<Locale, readonly string[]>> = {
  fr: ['aucune', 'légère', 'modérée', 'forte', 'très forte'],
  en: ['none', 'light', 'moderate', 'high', 'very high'],
};
export const NIVEAUX_SOMMEIL: Readonly<Record<Locale, readonly string[]>> = {
  fr: ['très mauvaise', 'mauvaise', 'moyenne', 'bonne', 'très bonne'],
  en: ['very poor', 'poor', 'average', 'good', 'very good'],
};

export interface SaisieBilan {
  fatigue: string;
  sommeil: string;
  qualite: string;
  note: string;
}

/** Lit un bilan. Les erreurs portent le nom du champ du formulaire, dans la langue demandée. */
export function validerBilan(
  saisie: SaisieBilan,
  langue: Locale = defaultLocale,
): Resultat<Omit<BilanRecuperation, 'date'>> {
  const t = getT(langue);
  const erreurs: ErreurChamp[] = [];
  const fatigue = entierOuNul(saisie.fatigue, 1, 5);
  if (fatigue === 'invalide') erreurs.push({ champ: 'fatigue', message: t('recovery.errors.choice') });
  const qualite = entierOuNul(saisie.qualite, 1, 5);
  if (qualite === 'invalide') erreurs.push({ champ: 'qualite', message: t('recovery.errors.choice') });
  const sommeilMin = lireSommeil(saisie.sommeil);
  if (sommeilMin === 'invalide') erreurs.push({ champ: 'sommeil', message: t('recovery.errors.sleep') });
  const note = nettoyerTexte(saisie.note, true);
  if ([...note].length > NOTE_BILAN_MAX) {
    erreurs.push({ champ: 'note', message: t('recovery.errors.note', { max: NOTE_BILAN_MAX }) });
  }
  if (erreurs.length > 0 || fatigue === 'invalide' || qualite === 'invalide' || sommeilMin === 'invalide') {
    return echec(erreurs);
  }
  if (fatigue === null && qualite === null && sommeilMin === null && note === '') {
    return echec([{ champ: 'fatigue', message: t('recovery.errors.empty') }]);
  }
  return reussi({ fatigue, sommeilMin, qualiteSommeil: qualite, note: note === '' ? null : note });
}

function entierOuNul(brut: string, min: number, max: number): number | null | 'invalide' {
  const texte = brut.trim();
  if (texte === '') return null;
  if (!/^\d+$/.test(texte)) return 'invalide';
  const valeur = Number(texte);
  if (valeur < min || valeur > max) return 'invalide';
  return valeur;
}

/** Durée la plus longue acceptée pour une nuit, en minutes : 16 heures. */
const NUIT_MAX_MIN = 960;

/**
 * Accepte « 7 h 30 », « 7 h 30 min », « 7:30 », un nombre d'heures jusqu'à 16, ou un nombre de minutes à partir de 60.
 * Entre les deux (« 45 »), le nombre ne dit pas son unité : il est refusé. Vide : null.
 */
export function lireSommeil(brut: string): number | null | 'invalide' {
  const texte = brut.trim().toLowerCase();
  if (texte === '') return null;
  const heures = /^(\d{1,2})\s*h\s*(?:(\d{1,2})\s*(?:min)?)?$/.exec(texte);
  if (heures) {
    const h = Number(heures[1]);
    const m = heures[2] ? Number(heures[2]) : 0;
    if (m > 59) return 'invalide';
    const total = h * 60 + m;
    return total <= NUIT_MAX_MIN ? total : 'invalide';
  }
  const deuxPoints = /^(\d{1,2}):([0-5]\d)$/.exec(texte);
  if (deuxPoints) {
    const total = Number(deuxPoints[1]) * 60 + Number(deuxPoints[2]);
    return total <= NUIT_MAX_MIN ? total : 'invalide';
  }
  if (/^\d{1,3}$/.test(texte)) {
    const nombre = Number(texte);
    if (nombre * 60 <= NUIT_MAX_MIN) return nombre * 60;
    return nombre >= 60 && nombre <= NUIT_MAX_MIN ? nombre : 'invalide';
  }
  return 'invalide';
}

/** Durée d'une nuit : « 7 h 05 » (« 7 h 05 min » en anglais). */
export function formaterDureeSommeil(minutes: number, langue: Locale = defaultLocale): string {
  const duree = `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;
  return langue === 'en' ? `${duree} min` : duree;
}

/** Sommeil des 7 derniers jours, sans estimation : moins de trois nuits saisies ne donnent pas de moyenne. */
export function libelleSommeil(
  bilans: readonly BilanRecuperation[],
  aujourdhui: string,
  langue: Locale = defaultLocale,
): string {
  const t = getT(langue);
  const debut = ajouterJoursIso(aujourdhui, -6);
  const saisis = bilans.filter((bilan) => bilan.date >= debut && bilan.date <= aujourdhui && bilan.sommeilMin !== null);
  const n = saisis.length;
  if (n === 0) return t('recovery.sleep.none');
  if (n < 3) return t('recovery.sleep.partial', { n });
  const minutes = saisis.map((bilan) => bilan.sommeilMin).filter((valeur): valeur is number => valeur !== null);
  const moyenne = Math.round(minutes.reduce((somme, valeur) => somme + valeur, 0) / minutes.length);
  return t('recovery.sleep.average', { duration: formaterDureeSommeil(moyenne, langue), n });
}

export interface SignalRecuperation {
  code: 'fatigue-elevee' | 'sommeil-bas' | 'surcharge-combinee' | 'fatigue-persistante';
  detail: string;
  rouge: boolean;
}

function dansFenetre(date: string, aujourdhui: string, jours: number): boolean {
  return date > ajouterJoursIso(aujourdhui, -jours) && date <= aujourdhui;
}

export function signauxRecuperation(
  bilans: readonly BilanRecuperation[],
  aujourdhui: string,
  codesCharge: readonly string[],
): SignalRecuperation[] {
  const trois = bilans.filter((bilan) => dansFenetre(bilan.date, aujourdhui, 3));
  const sept = bilans.filter((bilan) => dansFenetre(bilan.date, aujourdhui, 7));
  const fatigues = sept.filter((bilan) => bilan.fatigue !== null);
  const sommeils = sept.filter((bilan) => bilan.sommeilMin !== null);
  const signaux: SignalRecuperation[] = [];

  const joursFatigue = trois.filter((bilan) => bilan.fatigue !== null && bilan.fatigue >= 4).length;
  const moyenneFatigue =
    fatigues.length >= 4
      ? fatigues
          .map((bilan) => bilan.fatigue)
          .filter((valeur): valeur is number => valeur !== null)
          .reduce((somme, valeur) => somme + valeur, 0) / fatigues.length
      : null;
  const fatigueElevee = joursFatigue >= 2 || (moyenneFatigue !== null && moyenneFatigue >= 3.8);
  if (fatigueElevee) {
    signaux.push({
      code: 'fatigue-elevee',
      detail: 'Fatigue élevée sur les bilans saisis.',
      rouge: false,
    });
  }

  const moyenneSommeil =
    sommeils.length >= 4
      ? sommeils
          .map((bilan) => bilan.sommeilMin)
          .filter((valeur): valeur is number => valeur !== null)
          .reduce((somme, valeur) => somme + valeur, 0) / sommeils.length
      : null;
  const nuits = [...trois].filter((bilan) => bilan.sommeilMin !== null).sort((a, b) => a.date.localeCompare(b.date));
  let consecutives = false;
  for (let i = 1; i < nuits.length; i += 1) {
    const avant = nuits[i - 1];
    const courant = nuits[i];
    if (!avant || !courant) continue;
    if (
      ajouterJoursIso(avant.date, 1) === courant.date &&
      avant.sommeilMin !== null &&
      courant.sommeilMin !== null &&
      avant.sommeilMin < 360 &&
      courant.sommeilMin < 360
    ) {
      consecutives = true;
    }
  }
  const sommeilBas = (moyenneSommeil !== null && moyenneSommeil < 390) || consecutives;
  if (sommeilBas) {
    signaux.push({ code: 'sommeil-bas', detail: 'Sommeil bas sur les bilans saisis.', rouge: false });
  }

  const charge = codesCharge.includes('rpe-eleve') || codesCharge.includes('charge-hausse');
  if (charge && (fatigueElevee || sommeilBas)) {
    signaux.push({
      code: 'surcharge-combinee',
      detail: 'Charge élevée et récupération basse sur 7 jours.',
      rouge: true,
    });
  }

  // Une fatigue persistante se lit sur les 7 derniers jours : un vieux bilan ne rouvre pas d'alerte.
  const dates = [...sept].sort((a, b) => a.date.localeCompare(b.date));
  let suiteCinq = 0;
  let persistante = false;
  for (let i = 0; i < dates.length; i += 1) {
    const courant = dates[i];
    if (!courant) continue;
    const avant = i > 0 ? dates[i - 1] : undefined;
    const consecutif = avant !== undefined && ajouterJoursIso(avant.date, 1) === courant.date;
    suiteCinq = courant.fatigue === 5 ? (consecutif && avant?.fatigue === 5 ? suiteCinq + 1 : 1) : 0;
    if (suiteCinq >= 3) persistante = true;
    if (
      consecutif &&
      avant?.fatigue !== null &&
      avant?.fatigue !== undefined &&
      avant.fatigue >= 4 &&
      courant.fatigue !== null &&
      courant.fatigue >= 4 &&
      avant.sommeilMin !== null &&
      courant.sommeilMin !== null &&
      avant.sommeilMin < 360 &&
      courant.sommeilMin < 360
    ) {
      persistante = true;
    }
  }
  if (persistante) {
    signaux.push({
      code: 'fatigue-persistante',
      detail: 'Fatigue persistante sur les bilans saisis.',
      rouge: true,
    });
  }
  return signaux;
}
