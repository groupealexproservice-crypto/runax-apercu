/**
 * Contrat EXPÉRIMENTAL de preuve indépendante pour les fixtures SEC-P0-B.
 * HMAC, couverture explicite, ordre et identifiant de S : intégrité et cohérence
 * technique seulement. Aucune source durable réelle n'est ici installée.
 * Cette fonction ne lève JAMAIS une quarantaine : aucune ouverture production.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import type pg from 'pg';
import { creerStockagePostgresPourReprise } from '../depots/postgres';
import { retirerConsentementDans } from '../consentements';
import { terminerSuiviDans } from '../coaching';
import { ErreurSauvegarde } from './types';

export type RetraitReprise = {
  sequence: number;
  evenement: string;
  compte: string;
  retireLe: string;
} & (
  | { type: 'sante' | 'recuperation'; affectation?: never }
  /** Fin d'un suivi : `compte` est l'athlète, `affectation` le suivi qui ne doit pas revenir actif. */
  | { type: 'suivi'; affectation: string }
);

export interface FenetrePreuveReprise {
  sha256Sauvegarde: string;
  sauvegardeLe: string;
  coupureLe: string;
}

export interface PreuveFixtureReprise extends FenetrePreuveReprise {
  version: 2;
  origine: 'fixture-independante';
  complet: true;
  total: number;
  retraits: readonly RetraitReprise[];
}

export interface EnveloppeFixtureReprise {
  preuve: PreuveFixtureReprise;
  signature: string;
}

const SHA = /^[a-f0-9]{64}$/;
const ID = /^[A-Za-z0-9_-]{1,100}$/;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

function objet(valeur: unknown): valeur is Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur);
}

function exact(valeur: Record<string, unknown>, cles: readonly string[]): boolean {
  return Object.keys(valeur).length === cles.length && cles.every((cle) => Object.hasOwn(valeur, cle));
}

function dateValide(valeur: unknown): valeur is string {
  return (
    typeof valeur === 'string' &&
    ISO.test(valeur) &&
    Number.isFinite(Date.parse(valeur)) &&
    new Date(valeur).toISOString() === valeur
  );
}

function identifiant(valeur: unknown): valeur is string {
  return typeof valeur === 'string' && ID.test(valeur);
}

function invalide(): never {
  // Aucun identifiant de compte ou détail de preuve n'est journalisé.
  throw new ErreurSauvegarde(
    'Preuve de retraits absente, incomplète ou invalide : ouverture interdite.',
    'verification',
  );
}

/** Encodage canonique versionné, non dépendant de l'ordre des clés JSON de l'émetteur. */
export function octetsPreuveFixture(preuve: PreuveFixtureReprise): string {
  return JSON.stringify([
    'runax:preuve-reprise-fixture:v2',
    preuve.version,
    preuve.origine,
    preuve.sha256Sauvegarde,
    preuve.sauvegardeLe,
    preuve.coupureLe,
    preuve.complet,
    preuve.total,
    preuve.retraits.map((r) => [r.sequence, r.evenement, r.compte, r.type, r.affectation ?? null, r.retireLe]),
  ]);
}

/** Refuse y compris une preuve signée dont la couverture, la séquence ou la cible ne sont pas conformes. */
export function verifierPreuveFixture(
  enveloppe: unknown,
  attendue: FenetrePreuveReprise,
  cleFixture: Uint8Array,
): PreuveFixtureReprise {
  if (
    cleFixture.byteLength !== 32 ||
    !SHA.test(attendue.sha256Sauvegarde) ||
    !dateValide(attendue.sauvegardeLe) ||
    !dateValide(attendue.coupureLe) ||
    attendue.coupureLe <= attendue.sauvegardeLe ||
    !objet(enveloppe) ||
    !exact(enveloppe, ['preuve', 'signature']) ||
    typeof enveloppe.signature !== 'string' ||
    !SHA.test(enveloppe.signature)
  ) {
    return invalide();
  }
  const brut = enveloppe.preuve;
  if (
    !objet(brut) ||
    !exact(brut, [
      'version',
      'origine',
      'sha256Sauvegarde',
      'sauvegardeLe',
      'coupureLe',
      'complet',
      'total',
      'retraits',
    ]) ||
    brut.version !== 2 ||
    brut.origine !== 'fixture-independante' ||
    brut.complet !== true ||
    brut.sha256Sauvegarde !== attendue.sha256Sauvegarde ||
    brut.sauvegardeLe !== attendue.sauvegardeLe ||
    brut.coupureLe !== attendue.coupureLe ||
    !Array.isArray(brut.retraits) ||
    !Number.isSafeInteger(brut.total) ||
    brut.total !== brut.retraits.length
  ) {
    return invalide();
  }
  const retraits: RetraitReprise[] = [];
  const evenements = new Set<string>();
  let precedent = attendue.sauvegardeLe;
  for (const r of brut.retraits) {
    if (
      !objet(r) ||
      !exact(r, [
        'sequence',
        'evenement',
        'compte',
        'type',
        'retireLe',
        ...(r.type === 'suivi' ? ['affectation'] : []),
      ]) ||
      r.sequence !== retraits.length + 1 ||
      !identifiant(r.evenement) ||
      !identifiant(r.compte) ||
      (r.type !== 'sante' && r.type !== 'recuperation' && r.type !== 'suivi') ||
      (r.type === 'suivi' && !identifiant(r.affectation)) ||
      !dateValide(r.retireLe) ||
      r.retireLe <= attendue.sauvegardeLe ||
      r.retireLe > attendue.coupureLe ||
      r.retireLe < precedent ||
      evenements.has(r.evenement)
    ) {
      return invalide();
    }
    evenements.add(r.evenement);
    precedent = r.retireLe;
    const commun = { sequence: r.sequence, evenement: r.evenement, compte: r.compte, retireLe: r.retireLe };
    retraits.push(
      r.type === 'suivi'
        ? { ...commun, type: r.type, affectation: String(r.affectation) }
        : { ...commun, type: r.type },
    );
  }
  const preuve: PreuveFixtureReprise = {
    version: 2,
    origine: 'fixture-independante',
    ...attendue,
    complet: true,
    total: retraits.length,
    retraits,
  };
  const attendu = createHmac('sha256', cleFixture).update(octetsPreuveFixture(preuve)).digest();
  if (!timingSafeEqual(attendu, Buffer.from(enveloppe.signature, 'hex'))) return invalide();
  return preuve;
}

/**
 * Applique la démonstration de réconciliation, jamais un réaccord.
 * Le stockage de reprise est créé ici et vérifie lui-même le SHA en quarantaine.
 * La preuve est vérifiée intégralement avant toute transaction, puis toutes
 * les purges sont atomiques. Rejouer une preuve n'active aucun accord ni ne
 * modifie une date de retrait déjà clôturée. Un compte inconnu fait échouer
 * toute la transaction (le journal des suppressions est un autre protocole).
 * Aucun code ici ne marque une base comme ouverte.
 */
export async function reconcilierPreuveFixture(
  pool: pg.Pool,
  enveloppe: unknown,
  attendue: FenetrePreuveReprise,
  cleFixture: Uint8Array,
): Promise<number> {
  const preuve = verifierPreuveFixture(enveloppe, attendue, cleFixture);
  // Ce contrat n'est pas une autorité de preuve réelle. Restreindre même sa démonstration de rejeu
  // au nom et à l'URL des bases jetables du harnais SEC-P0-B (pas de serveur ou pool d'exploitation).
  let url: URL;
  try {
    url = new URL(pool.options.connectionString ?? '');
  } catch {
    return invalide();
  }
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    !/^\/runax_p0b_[a-f0-9]{12}_test$/.test(url.pathname) ||
    url.search !== '' ||
    url.hash !== ''
  )
    return invalide();
  return creerStockagePostgresPourReprise(pool, attendue.sha256Sauvegarde).transaction(async (d) => {
    // Tous les comptes de la preuve doivent être présents avant la première purge.
    for (const compte of [...new Set(preuve.retraits.map((r) => r.compte))].sort()) {
      if (!(await d.usagers.verrouiller(compte))) return invalide();
    }
    for (const retrait of preuve.retraits) {
      const quand = new Date(retrait.retireLe);
      if (retrait.type !== 'suivi') await retirerConsentementDans(d, retrait.compte, retrait.type, quand);
      else if (!(await terminerSuiviDans(d, retrait.compte, retrait.affectation, quand))) return invalide();
    }
    return preuve.retraits.length;
  });
}
