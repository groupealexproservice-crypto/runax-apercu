/**
 * Bilan de récupération facultatif. Une valeur absente reste absente.
 * Les moyennes ne divisent que par le nombre de saisies.
 */

import { ajouterJoursIso } from './validation';

export interface BilanRecuperation {
  date: string;
  fatigue: number | null;
  sommeilMin: number | null;
  qualiteSommeil: number | null;
  note: string | null;
}

export const FATIGUE_LIBELLES = ['1 Très frais', '2 Frais', '3 Modérée', '4 Fatigué', '5 Épuisé'] as const;
export const SOMMEIL_LIBELLES = ['1 Très mauvais', '2 Moyen', '3 Correct', '4 Bon', '5 Réparateur'] as const;

export function validerBilan(saisie: {
  fatigue: string;
  sommeil: string;
  qualite: string;
  note: string;
}): { ok: true; valeur: Omit<BilanRecuperation, 'date'> } | { ok: false; message: string } {
  const fatigue = entierOuNul(saisie.fatigue, 1, 5);
  const qualite = entierOuNul(saisie.qualite, 1, 5);
  const sommeilMin = lireSommeil(saisie.sommeil);
  if (fatigue === 'invalide' || qualite === 'invalide' || sommeilMin === 'invalide') {
    return { ok: false, message: 'Le bilan contient une valeur hors des bornes.' };
  }
  const note = saisie.note.trim();
  if ([...note].length > 300) return { ok: false, message: 'La note ne doit pas dépasser 300 caractères.' };
  if (fatigue === null && qualite === null && sommeilMin === null && note === '') {
    return { ok: false, message: 'Indiquez au moins une valeur, ou laissez le bilan vide.' };
  }
  return {
    ok: true,
    valeur: { fatigue, sommeilMin, qualiteSommeil: qualite, note: note === '' ? null : note },
  };
}

function entierOuNul(brut: string, min: number, max: number): number | null | 'invalide' {
  const texte = brut.trim();
  if (texte === '') return null;
  if (!/^\d+$/.test(texte)) return 'invalide';
  const valeur = Number(texte);
  if (valeur < min || valeur > max) return 'invalide';
  return valeur;
}

/** Accepte « 7 h 30 », « 7:30 » ou un nombre de minutes. Vide : null. */
export function lireSommeil(brut: string): number | null | 'invalide' {
  const texte = brut.trim().toLowerCase().replace(',', '.');
  if (texte === '') return null;
  const heures = /^(\d{1,2})\s*h\s*(\d{1,2})?$/.exec(texte);
  if (heures) {
    const h = Number(heures[1]);
    const m = heures[2] ? Number(heures[2]) : 0;
    if (m > 59) return 'invalide';
    const total = h * 60 + m;
    return total >= 0 && total <= 960 ? total : 'invalide';
  }
  const deuxPoints = /^(\d{1,2}):(\d{2})$/.exec(texte);
  if (deuxPoints) {
    const total = Number(deuxPoints[1]) * 60 + Number(deuxPoints[2]);
    return total >= 0 && total <= 960 ? total : 'invalide';
  }
  if (/^\d{1,3}$/.test(texte)) {
    const total = Number(texte);
    return total >= 0 && total <= 960 ? total : 'invalide';
  }
  return 'invalide';
}

export function libelleSommeil(bilans: readonly BilanRecuperation[], aujourdhui: string): string {
  const debut = ajouterJoursIso(aujourdhui, -6);
  const saisis = bilans.filter((bilan) => bilan.date >= debut && bilan.date <= aujourdhui && bilan.sommeilMin !== null);
  const n = saisis.length;
  if (n === 0) return 'Non renseigné';
  if (n < 3) return `Données partielles (${n}/7 j)`;
  const moyenne = Math.round(saisis.reduce((somme, bilan) => somme + (bilan.sommeilMin ?? 0), 0) / n);
  const heures = Math.floor(moyenne / 60);
  const minutes = String(moyenne % 60).padStart(2, '0');
  return `${heures}h${minutes} · ${n}/7 j`;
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

  const joursFatigue = trois.filter((bilan) => (bilan.fatigue ?? 0) >= 4).length;
  const moyenneFatigue =
    fatigues.length >= 4 ? fatigues.reduce((somme, bilan) => somme + (bilan.fatigue ?? 0), 0) / fatigues.length : null;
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
      ? sommeils.reduce((somme, bilan) => somme + (bilan.sommeilMin ?? 0), 0) / sommeils.length
      : null;
  const nuits = [...trois].filter((bilan) => bilan.sommeilMin !== null).sort((a, b) => a.date.localeCompare(b.date));
  let consecutives = false;
  for (let i = 1; i < nuits.length; i += 1) {
    const avant = nuits[i - 1];
    const courant = nuits[i];
    if (!avant || !courant) continue;
    if (
      ajouterJoursIso(avant.date, 1) === courant.date &&
      (avant.sommeilMin ?? 999) < 360 &&
      (courant.sommeilMin ?? 999) < 360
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

  const dates = [...bilans].sort((a, b) => a.date.localeCompare(b.date));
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
      (avant?.fatigue ?? 0) >= 4 &&
      (courant.fatigue ?? 0) >= 4 &&
      (avant?.sommeilMin ?? 999) < 360 &&
      (courant.sommeilMin ?? 999) < 360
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
