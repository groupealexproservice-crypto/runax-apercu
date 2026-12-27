// Modèle en mémoire exclusivement : ni DB, ni I/O, ni autorité de production.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import {
  octetsPreuveFixture,
  verifierPreuveFixture,
  type EnveloppeFixtureReprise,
} from '../../lib/serveur/sauvegarde/preuve-reprise';

type Finalite = 'sante' | 'recuperation';
export type Retrait = {
  version: 1;
  id: string;
  compte: string;
  finalite: Finalite;
  instant: string;
};
export type Entree = Retrait & { sequence: number; precedent: string; empreinte: string };
type Point = {
  version: 1;
  usage: 'sauvegarde' | 'coupure';
  shaS: string;
  sequence: number;
  tete: string;
  instant: string;
  cle: string;
  ouverts: 0;
};
export type Ancre = Point & { signature: string };
export type Flux = { sauvegarde: Ancre; coupure: Ancre; entrees: Entree[] };
type Consentement = { accord: boolean; donneesHistoriques: boolean };
export type Etat = Record<string, Record<Finalite, Consentement>>;

const ZERO = '0'.repeat(64);
const digest = (s: string) => createHash('sha256').update(s).digest('hex');
const hex = (s: string) => /^[a-f0-9]{64}$/.test(s);
const iso = (s: string) => Number.isFinite(Date.parse(s)) && new Date(s).toISOString() === s;
function exige(ok: unknown): asserts ok {
  if (!ok) throw new Error('Fixture: preuve durable non démontrée; quarantaine maintenue.');
}
const exact = (obj: object, keys: readonly string[]) =>
  Object.keys(obj).length === keys.length && keys.every((k) => Object.hasOwn(obj, k));
const RETRAIT_KEYS = ['version', 'id', 'compte', 'finalite', 'instant'];
const canonRetrait = (r: Retrait) =>
  JSON.stringify(['retrait-fixture-v1', r.version, r.id, r.compte, r.finalite, r.instant]);
const empreinte = (r: Retrait, sequence: number, precedent: string) =>
  digest(JSON.stringify([canonRetrait(r), sequence, precedent]));
const octetsPoint = (p: Point) =>
  JSON.stringify(['ancre-fixture-v1', p.version, p.usage, p.shaS, p.sequence, p.tete, p.instant, p.cle, p.ouverts]);
const signe = (p: Point, cle: Uint8Array) => createHmac('sha256', cle).update(octetsPoint(p)).digest('hex');
function valideRetrait(r: Retrait) {
  exige(r.version === 1 && /^evt-[a-z0-9]+$/.test(r.id) && /^fixture-[a-z0-9]+$/.test(r.compte));
  exige(r.finalite === 'sante' || r.finalite === 'recuperation');
  exige(iso(r.instant));
}

// Stockage indépendant fictif : réserve avant action locale, publie après transaction locale.
// L'autorité refuse de signer une coupure si une réservation n'a pas été résolue.
export class JournalFixture {
  private readonly pending = new Map<string, Retrait>();
  private readonly entries: Entree[] = [];
  private s?: Ancre;
  private coupe?: Ancre;
  private readonly cleId: string;
  private readonly cle: Uint8Array;
  constructor(cleId: string, cle: Uint8Array) {
    exige(cle.byteLength === 32);
    this.cleId = cleId;
    this.cle = cle;
  }
  reserve(r: Retrait) {
    valideRetrait(r);
    exige(exact(r, RETRAIT_KEYS) && !this.coupe);
    const precedent = this.pending.get(r.id) ?? this.entries.find((e) => e.id === r.id);
    if (precedent) {
      exige(canonRetrait(precedent) === canonRetrait(r));
      return;
    }
    this.pending.set(r.id, structuredClone(r));
  }
  durable(r: Retrait) {
    valideRetrait(r);
    exige(exact(r, RETRAIT_KEYS));
    const deja = this.entries.find((e) => e.id === r.id);
    if (deja) {
      exige(canonRetrait(deja) === canonRetrait(r));
      return;
    }
    exige(!this.coupe && this.pending.keys().next().value === r.id);
    exige(canonRetrait(this.pending.get(r.id)!) === canonRetrait(r));
    const last = this.entries.at(-1);
    exige(!last || r.instant >= last.instant);
    exige(!this.s || r.instant > this.s.instant);
    const sequence = this.entries.length + 1;
    const precedent = last?.empreinte ?? ZERO;
    this.entries.push({ ...r, sequence, precedent, empreinte: empreinte(r, sequence, precedent) });
    this.pending.delete(r.id);
  }
  private point(usage: Point['usage'], shaS: string, instant: string): Ancre {
    exige(!this.pending.size && hex(shaS) && iso(instant));
    const last = this.entries.at(-1);
    exige(!last || last.instant <= instant);
    const p: Point = {
      version: 1,
      usage,
      shaS,
      sequence: this.entries.length,
      tete: last?.empreinte ?? ZERO,
      instant,
      cle: this.cleId,
      ouverts: 0,
    };
    return { ...p, signature: signe(p, this.cle) };
  }
  sauvegarde(shaS: string, instant: string) {
    exige(!this.s);
    this.s = this.point('sauvegarde', shaS, instant);
    return structuredClone(this.s);
  }
  coupure(instant: string) {
    exige(this.s && !this.coupe && instant > this.s.instant);
    this.coupe = this.point('coupure', this.s.shaS, instant);
    return structuredClone(this.coupe);
  }
  flux(): Flux {
    exige(this.s && this.coupe);
    return structuredClone({ sauvegarde: this.s, coupure: this.coupe, entrees: this.entries.slice(this.s.sequence) });
  }
}

// Ancrages attendus provenant d'un canal indépendant du flux, jamais choisis par le flux.
// Le test suppose une autorité honnête et un curseur attendu non réversible.
export function verifierFlux(
  flux: Flux | undefined,
  attendues: { sauvegarde: Ancre; coupure: Ancre } | undefined,
  cles: ReadonlyMap<string, Uint8Array>,
): Entree[] {
  exige(flux && attendues && exact(flux, ['sauvegarde', 'coupure', 'entrees']));
  const verifierAncre = (a: Ancre, attendue: Ancre, usage: Point['usage']) => {
    exige(
      a &&
        attendue &&
        exact(a, ['version', 'usage', 'shaS', 'sequence', 'tete', 'instant', 'cle', 'ouverts', 'signature']) &&
        a.version === 1 &&
        a.usage === usage &&
        a.ouverts === 0,
    );
    exige(hex(a.shaS) && hex(a.tete) && hex(a.signature) && iso(a.instant));
    exige(
      Number.isSafeInteger(a.sequence) && a.sequence >= 0 && (a.sequence === 0 ? a.tete === ZERO : a.tete !== ZERO),
    );
    const cle = cles.get(a.cle);
    exige(cle?.byteLength === 32);
    exige(timingSafeEqual(Buffer.from(a.signature, 'hex'), Buffer.from(signe(a, cle), 'hex')));
    exige(octetsPoint(a) === octetsPoint(attendue) && a.signature === attendue.signature);
  };
  verifierAncre(flux.sauvegarde, attendues.sauvegarde, 'sauvegarde');
  verifierAncre(flux.coupure, attendues.coupure, 'coupure');
  const s = flux.sauvegarde;
  const c = flux.coupure;
  exige(c.shaS === s.shaS && c.instant > s.instant && c.sequence >= s.sequence);
  exige(Array.isArray(flux.entrees) && flux.entrees.length === c.sequence - s.sequence);
  let precedent = s.tete;
  let instant = s.instant;
  const ids = new Set<string>();
  for (const [i, r] of flux.entrees.entries()) {
    valideRetrait(r);
    exige(exact(r, [...RETRAIT_KEYS, 'sequence', 'precedent', 'empreinte']));
    exige(
      r.sequence === s.sequence + i + 1 &&
        r.precedent === precedent &&
        r.empreinte === empreinte(r, r.sequence, precedent),
    );
    exige(r.instant > s.instant && r.instant >= instant && r.instant <= c.instant && !ids.has(r.id));
    ids.add(r.id);
    precedent = r.empreinte;
    instant = r.instant;
  }
  exige(precedent === c.tete);
  return structuredClone(flux.entrees);
}

// Deuxième stockage fictif : mutation locale/outbox atomique; aucune action
// utilisateur confirmée avant publication durable; la perte d'outbox ne supprime
// pas la réservation distante.
export class SourceFixture {
  private readonly outbox = new Map<string, Retrait>();
  private readonly traites = new Map<string, Retrait>();
  private readonly journal: JournalFixture;
  readonly etat: Etat;
  constructor(journal: JournalFixture, etat: Etat) {
    this.journal = journal;
    this.etat = etat;
  }
  retraitLocal(r: Retrait) {
    this.journal.reserve(r);
    const deja = this.traites.get(r.id);
    if (deja) {
      exige(canonRetrait(deja) === canonRetrait(r));
      return;
    }
    const compte = this.etat[r.compte];
    exige(compte);
    compte[r.finalite] = { accord: false, donneesHistoriques: false };
    this.outbox.set(r.id, structuredClone(r));
    this.traites.set(r.id, structuredClone(r));
  }
  publier(id: string, crashAvantAck = false) {
    const r = this.outbox.get(id);
    exige(r);
    this.journal.durable(r);
    if (!crashAvantAck) this.outbox.delete(id);
  }
  reaccord(compte: string, finalite: Finalite) {
    const cible = this.etat[compte];
    exige(cible);
    cible[finalite].accord = true;
  }
  sauvegarde(instant: string) {
    exige(!this.outbox.size);
    const etat = structuredClone(this.etat);
    return { etat, ancre: this.journal.sauvegarde(digest(JSON.stringify(etat)), instant) };
  }
}

export function reconcilierFixture(
  etat: Etat,
  flux: Flux | undefined,
  attendues: { sauvegarde: Ancre; coupure: Ancre } | undefined,
  cles: ReadonlyMap<string, Uint8Array>,
  cleAdaptateur: Uint8Array,
): { etat: Etat; ouvertureReelle: false; quarantaine: true; enveloppe: EnveloppeFixtureReprise } {
  const retraits = verifierFlux(flux, attendues, cles);
  exige(flux && hex(flux.sauvegarde.shaS));
  // L'artefact source est lié lors de l'entrée; le rejeu sur une copie déjà
  // réconciliée est testé séparément au niveau de la projection.
  exige(digest(JSON.stringify(etat)) === flux.sauvegarde.shaS);
  const p: EnveloppeFixtureReprise['preuve'] = {
    version: 2,
    origine: 'fixture-independante',
    sha256Sauvegarde: flux.sauvegarde.shaS,
    sauvegardeLe: flux.sauvegarde.instant,
    coupureLe: flux.coupure.instant,
    complet: true,
    total: retraits.length,
    retraits: retraits.map((r, i) => ({
      sequence: i + 1,
      evenement: r.id,
      compte: r.compte,
      type: r.finalite,
      retireLe: r.instant,
    })),
  };
  const enveloppe = {
    preuve: p,
    signature: createHmac('sha256', cleAdaptateur).update(octetsPreuveFixture(p)).digest('hex'),
  };
  verifierPreuveFixture(enveloppe, p, cleAdaptateur);
  return { etat: appliquerProjection(etat, retraits), ouvertureReelle: false, quarantaine: true, enveloppe };
}
export function appliquerProjection(etat: Etat, retraits: Entree[]): Etat {
  const copie = structuredClone(etat);
  for (const r of retraits) {
    const compte = copie[r.compte];
    exige(compte && compte[r.finalite]);
    compte[r.finalite] = { accord: false, donneesHistoriques: false };
  }
  return copie;
}
