/** Calendrier déclaratif fictif. Aucun accès externe, inscription, prédiction ou effet de bord. */
import { estFuseau } from '@/lib/domain/fuseaux';
import type { Locale } from '@/lib/i18n/locales';

const STATUTS = ['confirme', 'annule', 'reporte', 'inconnu'] as const;
type Statut = (typeof STATUTS)[number];
type Source = 'declaration' | 'fixture';
type Fraicheur = 'recente' | 'ancienne' | 'inconnue';

export interface EvenementCalendrier {
  id: string;
  titre: string;
  dateLocale: string | null;
  fuseau: string;
  statut: Statut;
  distanceM: number | null;
  objectifDeclareS: number | null;
  source: Source;
  observationDateUtc: string | null;
  fraicheur: Fraicheur;
  ageJours: number | null;
}
export interface Calendrier {
  statut: 'valide' | 'contexte-invalide';
  evenements: EvenementCalendrier[];
  invalides: number[];
  doublons: number;
  conflitsIdentite: string[];
  collisionsDate: { dateLocale: string; fuseau: string; ids: string[] }[];
}

const JOUR_MS = 86_400_000;
function jour(texte: unknown): number | null {
  if (typeof texte !== 'string' || !/^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$/.test(texte)) return null;
  const t = Date.parse(texte + 'T00:00:00Z');
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === texte ? t : null;
}
function fuseauIana(fuseau: unknown): string | null {
  // Pas de décalage numérique ni d'abréviation locale. UTC et noms IANA avec slash seulement.
  if (typeof fuseau !== 'string' || (fuseau !== 'UTC' && !fuseau.includes('/')) || !estFuseau(fuseau)) return null;
  try {
    return new Intl.DateTimeFormat('en', { timeZone: fuseau }).resolvedOptions().timeZone;
  } catch {
    return null;
  }
}
// Contrat JSON strict : aucun champ connexe (compte, URL, inscription...) ni accesseur exécuté.
function objet(brut: unknown, cles: readonly string[]): Record<string, unknown> | null {
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) return null;
  if (Object.getPrototypeOf(brut) !== Object.prototype && Object.getPrototypeOf(brut) !== null) return null;
  const r: Record<string, unknown> = {};
  for (const cle of Reflect.ownKeys(brut)) {
    if (typeof cle !== 'string' || !cles.includes(cle)) return null;
    const d = Object.getOwnPropertyDescriptor(brut, cle);
    if (!d || !('value' in d)) return null;
    r[cle] = d.value;
  }
  return r;
}
function distanceEnMetres(brut: unknown): number | null | undefined {
  if (brut === null) return null;
  const o = objet(brut, ['valeur', 'unite']);
  if (!o) return undefined;
  const { valeur, unite } = o;
  if (typeof valeur !== 'number' || !Number.isFinite(valeur) || (unite !== 'm' && unite !== 'km')) return undefined;
  const metres = valeur * (unite === 'km' ? 1000 : 1);
  const demiMetres = Math.round(metres * 2);
  // Pas d'arrondi d'une précision non reconnue ; tolérance uniquement pour bruit flottant de conversion.
  if (demiMetres < 1 || demiMetres > 2_000_000 || Math.abs(metres * 2 - demiMetres) > 1e-7) return undefined;
  return demiMetres / 2;
}
function lire(brut: unknown, reference: number, maxAgeJours: number): EvenementCalendrier | null {
  const o = objet(brut, [
    'id',
    'titre',
    'dateLocale',
    'fuseau',
    'statut',
    'distance',
    'objectifDeclareS',
    'source',
    'observationDateUtc',
  ]);
  if (!o) return null;
  const { id, titre, dateLocale, statut, objectifDeclareS, source, observationDateUtc } = o;
  const fuseau = fuseauIana(o.fuseau);
  const distanceM = distanceEnMetres(o.distance);
  if (
    typeof id !== 'string' ||
    !/^[a-z0-9][a-z0-9-]{0,63}$/.test(id) ||
    typeof titre !== 'string' ||
    titre.length < 1 ||
    titre.length > 120 ||
    titre.trim() !== titre ||
    !fuseau ||
    typeof statut !== 'string' ||
    !(STATUTS as readonly string[]).includes(statut) ||
    (dateLocale !== null && jour(dateLocale) === null) ||
    (statut === 'confirme' && dateLocale === null) ||
    distanceM === undefined ||
    (source !== 'declaration' && source !== 'fixture') ||
    (objectifDeclareS !== null &&
      (typeof objectifDeclareS !== 'number' ||
        !Number.isSafeInteger(objectifDeclareS) ||
        objectifDeclareS < 1 ||
        objectifDeclareS > 259200 ||
        distanceM === null))
  )
    return null;
  const dateObservation = observationDateUtc === null ? null : jour(observationDateUtc);
  if (
    (observationDateUtc !== null && dateObservation === null) ||
    (dateObservation !== null && dateObservation > reference)
  )
    return null;
  const ageJours = dateObservation === null ? null : (reference - dateObservation) / JOUR_MS;
  return {
    id,
    titre,
    dateLocale: dateLocale as string | null,
    fuseau,
    statut: statut as Statut,
    distanceM,
    objectifDeclareS: objectifDeclareS as number | null,
    source,
    observationDateUtc: observationDateUtc as string | null,
    ageJours,
    fraicheur: ageJours === null ? 'inconnue' : ageJours <= maxAgeJours ? 'recente' : 'ancienne',
  };
}

/** Référence et seuil explicites (jours UTC, critère produit arbitraire, nullement validation externe). */
export function construireCalendrier(
  entrees: readonly unknown[],
  referenceDateUtc: string,
  maxAgeJours: number,
): Calendrier {
  const resultat: Calendrier = {
    statut: 'valide',
    evenements: [],
    invalides: [],
    doublons: 0,
    conflitsIdentite: [],
    collisionsDate: [],
  };
  const reference = jour(referenceDateUtc);
  if (
    reference === null ||
    !Number.isSafeInteger(maxAgeJours) ||
    maxAgeJours < 0 ||
    maxAgeJours > 365 ||
    !Array.isArray(entrees) ||
    entrees.length > 1000
  ) {
    return { ...resultat, statut: 'contexte-invalide' };
  }
  const groupes = new Map<string, Map<string, EvenementCalendrier>>();
  for (let index = 0; index < entrees.length; index++) {
    const e = lire(entrees[index], reference, maxAgeJours);
    if (!e) {
      resultat.invalides.push(index);
      continue;
    }
    const g = groupes.get(e.id) ?? new Map();
    const cle = JSON.stringify(e);
    if (g.has(cle)) resultat.doublons++;
    g.set(cle, e);
    groupes.set(e.id, g);
  }
  for (const [id, g] of groupes) {
    if (g.size !== 1) resultat.conflitsIdentite.push(id);
    else resultat.evenements.push(g.values().next().value!);
  }
  resultat.conflitsIdentite.sort();
  const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  resultat.evenements.sort((a, b) => compare(a.dateLocale ?? '~', b.dateLocale ?? '~') || compare(a.id, b.id));
  const dates = new Map<string, { dateLocale: string; fuseau: string; ids: string[] }>();
  for (const e of resultat.evenements) {
    if (e.dateLocale === null || e.statut !== 'confirme') continue;
    const cle = e.dateLocale + '|' + e.fuseau;
    const g = dates.get(cle) ?? { dateLocale: e.dateLocale, fuseau: e.fuseau, ids: [] };
    g.ids.push(e.id);
    dates.set(cle, g);
  }
  resultat.collisionsDate = [...dates.values()]
    .filter((g) => g.ids.length > 1)
    .sort((a, b) => compare(a.dateLocale, b.dateLocale) || compare(a.fuseau, b.fuseau));
  return resultat;
}

export function libellesCalendrier(e: EvenementCalendrier, langue: Locale) {
  const t =
    langue === 'en'
      ? {
          confirme: 'Declared confirmed',
          annule: 'Cancelled',
          reporte: 'Postponed',
          inconnu: 'Unknown',
          recente: 'Within freshness window',
          ancienne: 'Outside freshness window',
          inconnue: 'Freshness unknown',
          declaration: 'Declared, not verified',
          fixture: 'Fictional fixture',
          dateAbsente: 'Date unknown',
          distanceAbsente: 'Distance unknown',
          objectifAbsente: 'No declared goal',
        }
      : {
          confirme: 'Confirmation déclarée',
          annule: 'Annulé',
          reporte: 'Reporté',
          inconnu: 'Inconnu',
          recente: 'Dans la fenêtre de fraîcheur',
          ancienne: 'Hors fenêtre de fraîcheur',
          inconnue: 'Fraîcheur inconnue',
          declaration: 'Déclaré, non vérifié',
          fixture: 'Fixture fictive',
          dateAbsente: 'Date inconnue',
          distanceAbsente: 'Distance inconnue',
          objectifAbsente: 'Aucun objectif déclaré',
        };
  return {
    statut: t[e.statut],
    source: t[e.source],
    fraicheur: t[e.fraicheur],
    date: e.dateLocale ?? t.dateAbsente,
    distance:
      e.distanceM === null
        ? t.distanceAbsente
        : new Intl.NumberFormat(langue === 'en' ? 'en-CA' : 'fr-CA', { maximumFractionDigits: 1 }).format(e.distanceM) +
          ' m',
    objectif: e.objectifDeclareS === null ? t.objectifAbsente : e.objectifDeclareS + ' s',
  };
}
