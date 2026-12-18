/**
 * Données de la personne gardées sur l'appareil (localStorage), toutes sous le préfixe « runax. ».
 * Rien n'est envoyé. Cette page sert l'export et la suppression demandés par la Loi 25.
 */
import { epreuves, type RecordPersonnel, type Sortie } from '@/domain/progression';
import { estDateIso } from '@/domain/dates';

export const PREFIXE = 'runax.';
export const CLE_SORTIES = 'runax.sorties';
export const CLE_RECORDS = 'runax.records';

/** Ce que chaque clé contient, en mots simples. */
export function libelleCle(cle: string): string {
  if (cle === 'runax.plan') return 'Votre plan d’entraînement et son suivi';
  if (cle === CLE_SORTIES) return 'Les résumés de sorties importées (sans coordonnées GPS)';
  if (cle === CLE_RECORDS) return 'Vos records personnels';
  if (cle === 'runax.cours') return 'Votre progression dans les cours de la vidéothèque';
  if (cle === 'runax.temoins') return 'Votre choix sur les témoins';
  if (cle.startsWith('runax.pref.')) return 'Une préférence d’outil (son, vibration, réglages)';
  return 'Autre donnée BENEX ATHLETIC';
}

function lireListe<T>(cle: string, valide: (x: unknown) => x is T): T[] {
  try {
    const brut = localStorage.getItem(cle);
    if (!brut) return [];
    const v: unknown = JSON.parse(brut);
    return Array.isArray(v) ? v.filter(valide) : [];
  } catch {
    return [];
  }
}

function ecrireListe(cle: string, liste: readonly unknown[]): boolean {
  try {
    if (liste.length === 0) localStorage.removeItem(cle);
    else localStorage.setItem(cle, JSON.stringify(liste));
    return true;
  } catch {
    return false;
  }
}

const estObjet = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;
const nombreOuNul = (x: unknown) => x === null || (typeof x === 'number' && Number.isFinite(x));

const estSortie = (x: unknown): x is Sortie =>
  estObjet(x) &&
  typeof x.id === 'string' &&
  typeof x.date === 'string' &&
  estDateIso(x.date) &&
  typeof x.distanceM === 'number' &&
  x.distanceM >= 0 &&
  nombreOuNul(x.dureeS) &&
  nombreOuNul(x.denivelePositifM);

const estRecord = (x: unknown): x is RecordPersonnel =>
  estObjet(x) &&
  typeof x.id === 'string' &&
  epreuves.some((e) => e.id === x.epreuve) &&
  typeof x.secondes === 'number' &&
  x.secondes > 0 &&
  typeof x.date === 'string' &&
  estDateIso(x.date);

export const lireSorties = () => lireListe(CLE_SORTIES, estSortie);
export const lireRecords = () => lireListe(CLE_RECORDS, estRecord);

export const ajouterSortie = (s: Sortie) => ecrireListe(CLE_SORTIES, [...lireSorties(), s]);
export const retirerSortie = (id: string) =>
  ecrireListe(
    CLE_SORTIES,
    lireSorties().filter((s) => s.id !== id),
  );
export const ajouterRecord = (r: RecordPersonnel) =>
  ecrireListe(CLE_RECORDS, [...lireRecords(), r]);
export const retirerRecord = (id: string) =>
  ecrireListe(
    CLE_RECORDS,
    lireRecords().filter((r) => r.id !== id),
  );

export interface Entree {
  cle: string;
  libelle: string;
  octets: number;
}

/** Toutes les clés BENEX ATHLETIC présentes sur l'appareil. */
export function inventaire(): Entree[] {
  const entrees: Entree[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const cle = localStorage.key(i);
      if (!cle?.startsWith(PREFIXE)) continue;
      const valeur = localStorage.getItem(cle) ?? '';
      entrees.push({ cle, libelle: libelleCle(cle), octets: new Blob([valeur]).size });
    }
  } catch {
    /* stockage indisponible */
  }
  return entrees.sort((a, b) => a.cle.localeCompare(b.cle));
}

/** Export lisible : chaque clé et son contenu décodé. */
export function exporter(maintenant: Date): string {
  const donnees: Record<string, unknown> = {};
  for (const { cle } of inventaire()) {
    const brut = localStorage.getItem(cle);
    try {
      donnees[cle] = brut === null ? null : (JSON.parse(brut) as unknown);
    } catch {
      donnees[cle] = brut;
    }
  }
  return JSON.stringify(
    {
      source: 'BENEX ATHLETIC, données gardées sur cet appareil',
      exporteLe: maintenant.toISOString(),
      donnees,
    },
    null,
    2,
  );
}

/** Supprime toutes les clés BENEX ATHLETIC, choix des témoins compris. */
export function toutSupprimer(): number {
  const cles = inventaire().map((e) => e.cle);
  for (const cle of cles) {
    try {
      localStorage.removeItem(cle);
    } catch {
      /* stockage indisponible */
    }
  }
  return cles.length;
}
