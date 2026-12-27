/** ADAPTER-CONTRACT-01 : contrat exécuté exclusivement en test, aucun I/O ni activation. */
import { createHash } from 'node:crypto';
import { lireActiviteRecue, type ActiviteRecue } from '../../lib/domain/connecteurs';
import { sansDoublons } from '../../lib/domain/doublons';
import { estFuseau, jourDans } from '../../lib/domain/fuseaux';
import { DENIVELE_MAX_M, DISTANCE_MAX_KM, DUREE_MAX_S } from '../../lib/domain/sorties';

export type SourceFixture = 'fixture-fichier' | 'fixture-cloud' | 'fixture-native';
type Amont = 'fixture-direct' | 'fixture-strava' | 'inconnu';
type Sport = 'running' | 'trail_running' | 'walking' | 'other' | 'unknown';
type Motif = 'non-fourni' | 'non-mesure' | 'non-supporte' | 'non-autorise';
type Unite = 'm' | 'km' | 's' | 'min';
type Mesure = { valeur: number; unite: Unite; motif: null } | { valeur: null; unite: null; motif: Motif };

type Base = {
  version: 1;
  fournisseur: 'fixture-non-activable';
  liaison: string;
  generation: number;
  evenement: string;
  revision: number;
  emisLe: string;
  source: SourceFixture;
  amont: Amont;
};
export type ActiviteNormalisee = {
  id: string;
  debut: string | null;
  fuseau: string | null;
  decalageSourceMin: number | null;
  sport: Sport;
  distance: Mesure;
  active: Mesure;
  ecoulee: Mesure;
  denivelePositif: Mesure;
};
export type EvenementNormalise = Base &
  (
    | { type: 'upsert'; activite: ActiviteNormalisee }
    | { type: 'delete'; activite: { id: string } }
    | { type: 'revoke'; activite: null }
  );
type Refus = 'schema' | 'version' | 'fournisseur' | 'identite' | 'temps' | 'mesure' | 'source';
type Resultat = { ok: true; evenement: EvenementNormalise } | { ok: false; raison: Refus };
const SOURCES = ['fixture-fichier', 'fixture-cloud', 'fixture-native'] as const;
const AMONTS = ['fixture-direct', 'fixture-strava', 'inconnu'] as const;
const SPORTS = ['running', 'trail_running', 'walking', 'other', 'unknown'] as const;
const MOTIFS = ['non-fourni', 'non-mesure', 'non-supporte', 'non-autorise'] as const;
const BASE = [
  'version',
  'fournisseur',
  'liaison',
  'generation',
  'evenement',
  'revision',
  'emisLe',
  'source',
  'amont',
  'type',
  'activite',
];
const ACT = ['id', 'debut', 'fuseau', 'sport', 'distance', 'active', 'ecoulee', 'denivelePositif'];
function objet(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function exact(v: Record<string, unknown>, cles: readonly string[]) {
  return Object.keys(v).length === cles.length && cles.every((c) => Object.hasOwn(v, c));
}
function membre<T extends string>(v: unknown, options: readonly T[]): v is T {
  return typeof v === 'string' && (options as readonly string[]).includes(v);
}
function id(v: unknown, genre: 'lien' | 'evt' | 'act'): v is string {
  return typeof v === 'string' && new RegExp('^fixture-' + genre + '-[a-z0-9]{1,24}$').test(v);
}
function entier(v: unknown): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v > 0;
}
function refus(raison: Refus): Resultat {
  return { ok: false, raison };
}

// Date ISO canonique en local avec offset explicite ; contrôle du calendrier sans
// normalisation silencieuse de 30 février, heure 24 ou offset hors plage.
function instant(v: unknown): { utc: string; offset: number } | null {
  if (typeof v !== 'string') return null;
  const m = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3})(Z|[+-]\d{2}:\d{2})$/.exec(v);
  if (!m?.[1] || !m[2]) return null;
  const local = Date.parse(m[1] + 'Z');
  if (!Number.isFinite(local) || new Date(local).toISOString() !== m[1] + 'Z') return null;
  const z = m[2];
  const heures = z === 'Z' ? 0 : Number(z.slice(1, 3));
  const minutes = z === 'Z' ? 0 : Number(z.slice(4));
  if (heures > 14 || minutes > 59 || (heures === 14 && minutes !== 0) || z === '-00:00') return null;
  const offset = (z.startsWith('-') ? -1 : 1) * (heures * 60 + minutes);
  return { utc: new Date(local - offset * 60_000).toISOString(), offset };
}
function concorde(utc: string, fuseau: string, offset: number) {
  const zone = new Intl.DateTimeFormat('en-US', { timeZone: fuseau, timeZoneName: 'longOffset' })
    .formatToParts(new Date(utc))
    .find((p) => p.type === 'timeZoneName')?.value;
  if (zone === 'GMT') return offset === 0;
  const m = /^GMT([+-])(\d{2}):(\d{2})$/.exec(zone ?? '');
  return m !== null && offset === (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]));
}
function mesure(v: unknown, unites: readonly Unite[], max: number): Mesure | null {
  if (!objet(v) || !exact(v, ['valeur', 'unite', 'motif'])) return null;
  if (v.valeur === null && v.unite === null && membre(v.motif, MOTIFS))
    return { valeur: null, unite: null, motif: v.motif };
  if (
    typeof v.valeur !== 'number' ||
    !Number.isFinite(v.valeur) ||
    v.valeur < 0 ||
    !membre(v.unite, unites) ||
    v.motif !== null
  )
    return null;
  const base = v.valeur * (v.unite === 'km' ? 1000 : v.unite === 'min' ? 60 : 1);
  if (!Number.isFinite(base) || base > max) return null;
  return { valeur: base === 0 ? 0 : base, unite: unites[0]!, motif: null };
}
export function normaliser(brut: unknown): Resultat {
  if (!objet(brut) || !exact(brut, BASE)) return refus('schema');
  if (brut.version !== 1) return refus('version');
  if (brut.fournisseur !== 'fixture-non-activable') return refus('fournisseur');
  if (!id(brut.liaison, 'lien') || !id(brut.evenement, 'evt') || !entier(brut.generation) || !entier(brut.revision))
    return refus('identite');
  const emisLe = instant(brut.emisLe);
  if (!emisLe) return refus('temps');
  if (!membre(brut.source, SOURCES) || !membre(brut.amont, AMONTS)) return refus('source');
  const base: Base = {
    version: 1,
    fournisseur: 'fixture-non-activable',
    liaison: brut.liaison,
    generation: brut.generation,
    evenement: brut.evenement,
    revision: brut.revision,
    emisLe: emisLe.utc,
    source: brut.source,
    amont: brut.amont,
  };
  if (brut.type === 'revoke' && brut.activite === null)
    return { ok: true, evenement: { ...base, type: 'revoke', activite: null } };
  if (!objet(brut.activite) || !id(brut.activite.id, 'act')) return refus('identite');
  const a = brut.activite;
  if (brut.type === 'delete' && exact(a, ['id']))
    return { ok: true, evenement: { ...base, type: 'delete', activite: { id: a.id as string } } };
  if (brut.type !== 'upsert' || !exact(a, ACT)) return refus('schema');
  if (!membre(a.sport, SPORTS)) return refus('schema');
  const debut = a.debut === null ? null : instant(a.debut);
  if ((a.debut !== null && !debut) || (debut && debut.utc > emisLe.utc)) return refus('temps');
  if (
    a.fuseau !== null &&
    (typeof a.fuseau !== 'string' || !debut || !estFuseau(a.fuseau) || !concorde(debut.utc, a.fuseau, debut.offset))
  )
    return refus('temps');
  const distance = mesure(a.distance, ['m', 'km'], DISTANCE_MAX_KM * 1000);
  const active = mesure(a.active, ['s', 'min'], DUREE_MAX_S);
  const ecoulee = mesure(a.ecoulee, ['s', 'min'], DUREE_MAX_S);
  const denivelePositif = mesure(a.denivelePositif, ['m', 'km'], DENIVELE_MAX_M);
  if (
    !distance ||
    !active ||
    !ecoulee ||
    !denivelePositif ||
    (active.valeur !== null && ecoulee.valeur !== null && active.valeur > ecoulee.valeur)
  )
    return refus('mesure');
  return {
    ok: true,
    evenement: {
      ...base,
      type: 'upsert',
      activite: {
        id: a.id as string,
        debut: debut?.utc ?? null,
        fuseau: a.fuseau as string | null,
        decalageSourceMin: debut?.offset ?? null,
        sport: a.sport,
        distance,
        active,
        ecoulee,
        denivelePositif,
      },
    },
  };
}

/** Projection pure vers le type existant ; aucune émission EvenementRecu ni appel au webhook. */
export function versActiviteRecue(e: EvenementNormalise): ActiviteRecue | null {
  if (e.type !== 'upsert' || e.amont !== 'fixture-direct') return null;
  const a = e.activite;
  // Le journal ne précise pas si sa durée est active ou écoulée et choisit un
  // fuseau par défaut. N'adapter que si les deux durées sont connues/identiques,
  // fuseau fiable et pas de pertes dues aux arrondis.
  if (
    a.debut === null ||
    a.fuseau === null ||
    a.sport === 'unknown' ||
    a.active.valeur === null ||
    a.ecoulee.valeur !== a.active.valeur ||
    !Number.isSafeInteger(a.active.valeur) ||
    a.active.valeur <= 0 ||
    a.distance.valeur === null ||
    !Number.isSafeInteger(a.distance.valeur) ||
    a.distance.valeur <= 0 ||
    (a.denivelePositif.valeur !== null && !Number.isSafeInteger(a.denivelePositif.valeur))
  )
    return null;
  return lireActiviteRecue({
    id: a.id,
    nom: 'Activité fictive',
    sport: a.sport,
    debut: a.debut,
    fuseau: a.fuseau,
    dureeS: a.active.valeur,
    distanceM: a.distance.valeur,
    deniveleM: a.denivelePositif.valeur,
  });
}

type Trace = { empreinte: string };
type Ressource = { revision: number; supprimee: boolean; contenu: string; evenement: EvenementNormalise };
export type EtatFixture = {
  liaison: string;
  generation: number;
  actif: boolean;
  sources: SourceFixture[];
  evenements: Record<string, Trace>;
  ressources: Record<string, Ressource>;
};
export function ouvrirFixture(
  liaison: string,
  generation: number,
  sources: SourceFixture[],
  ancien?: EtatFixture,
): EtatFixture {
  if (
    !id(liaison, 'lien') ||
    !entier(generation) ||
    !sources.length ||
    sources.some((s) => !membre(s, SOURCES)) ||
    (ancien && (ancien.liaison !== liaison || ancien.actif || generation <= ancien.generation))
  )
    throw new Error('Fixture: liaison invalide ou génération non monotone');
  return {
    liaison,
    generation,
    actif: true,
    sources: [...new Set(sources)],
    evenements: {},
    ressources: ancien ? structuredClone(ancien.ressources) : {},
  };
}
type Verdict = 'applique' | 'ignore' | 'refus' | 'conflit';
/** Réduit un événement validé dans un état fictif. La révocation est prioritaire et tombstone tout. */
export function appliquer(etat: EtatFixture, brut: unknown): { etat: EtatFixture; verdict: Verdict } {
  const refuse = (verdict: Verdict) => ({ etat, verdict });
  const n = normaliser(brut);
  if (!n.ok) return refuse('refus');
  const e = n.evenement;
  if (
    e.liaison !== etat.liaison ||
    e.generation !== etat.generation ||
    !etat.actif ||
    (e.type !== 'revoke' && (!etat.sources.includes(e.source) || e.amont !== 'fixture-direct'))
  )
    return refuse('refus');
  // Canonicalisation sémantique après parsing, aucun payload brut dans l'état.
  const contenu = JSON.stringify(e);
  const empreinte = createHash('sha256').update(contenu).digest('hex');
  const precedent = etat.evenements[e.evenement];
  if (precedent && e.type !== 'revoke') return refuse(precedent.empreinte === empreinte ? 'ignore' : 'conflit');
  const copie = structuredClone(etat);
  copie.evenements[e.evenement] = { empreinte };
  if (e.type === 'revoke') {
    // Une révocation supposée authentique, liée à la génération courante, prime
    // sur opt-in et idempotence de données : ne jamais la bloquer sur un scope retiré.
    copie.actif = false;
    for (const [cle, r] of Object.entries(copie.ressources)) {
      copie.ressources[cle] = { revision: r.revision, supprimee: true, contenu: '', evenement: { ...e } };
    }
    // Pas de mesures résiduelles dans le journal mémoire.
    copie.evenements = {};
    return { etat: copie, verdict: 'applique' };
  }
  const cle = e.source + ':' + e.activite.id;
  const r = copie.ressources[cle];
  if (r?.supprimee) {
    // Un delete ne permet aucune renaissance automatique, même réaccord.
    return refuse('ignore');
  }
  if (r && e.revision < r.revision) return refuse('ignore');
  if (r && e.emisLe < r.evenement.emisLe) return refuse('conflit');
  if (r && e.revision === r.revision) return refuse('conflit');
  copie.ressources[cle] = {
    revision: e.revision,
    supprimee: e.type === 'delete',
    contenu: e.type === 'delete' ? '' : contenu,
    evenement: e,
  };
  return { etat: copie, verdict: 'applique' };
}

/** Seulement projections éligibles et opt-in ; la déduplication existante intervient après ce filtre. */
export function projectionsDedoublonnees(etat: EtatFixture): ActiviteRecue[] {
  if (!etat.actif) return [];
  const lignes = Object.values(etat.ressources).flatMap((r) => {
    if (r.supprimee || !etat.sources.includes(r.evenement.source) || r.evenement.amont !== 'fixture-direct') return [];
    const a = versActiviteRecue(r.evenement);
    if (!a?.fuseau) return [];
    return [
      {
        id: r.evenement.source + ':' + a.id,
        date: jourDans(a.debut, a.fuseau),
        debutLe: a.debut,
        distanceM: a.distanceM,
        dureeS: a.dureeS,
        origine: r.evenement.source,
        creeLe: r.evenement.emisLe,
        activite: a,
      },
    ];
  });
  return [...new Set(lignes.map((r) => r.activite.sport))].flatMap((sport) =>
    sansDoublons(lignes.filter((r) => r.activite.sport === sport)).map((r) => r.activite),
  );
}
