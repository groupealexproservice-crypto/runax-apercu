import { createHmac } from 'node:crypto';
import type pg from 'pg';
import { describe, expect, it, vi } from 'vitest';
import {
  octetsPreuveFixture,
  reconcilierPreuveFixture,
  verifierPreuveFixture,
  type FenetrePreuveReprise,
  type PreuveFixtureReprise,
  type RetraitReprise,
} from '@/lib/serveur/sauvegarde/preuve-reprise';

const CLE = Buffer.alloc(32, 7); // Clé synthétique déterministe : aucun secret réel.
const FENETRE: FenetrePreuveReprise = {
  sha256Sauvegarde: 'a'.repeat(64),
  sauvegardeLe: '2026-12-25T15:00:00.000Z',
  coupureLe: '2026-12-25T17:00:00.000Z',
};

const A: RetraitReprise = {
  sequence: 1,
  evenement: 'synthetique-1',
  compte: 'fixture-a',
  type: 'sante',
  retireLe: '2026-12-25T16:00:00.000Z',
};
const B: RetraitReprise = {
  sequence: 2,
  evenement: 'synthetique-2',
  compte: 'fixture-a',
  type: 'recuperation',
  retireLe: '2026-12-25T16:01:00.000Z',
};
const PREUVE: PreuveFixtureReprise = {
  version: 2,
  origine: 'fixture-independante',
  ...FENETRE,
  complet: true,
  total: 2,
  retraits: [A, B],
};

function signe(preuve: PreuveFixtureReprise) {
  return { preuve, signature: createHmac('sha256', CLE).update(octetsPreuveFixture(preuve)).digest('hex') };
}

describe('SEC-P0-B : format expérimental de preuve de reprise, jamais une ouverture', () => {
  it('valide exactement la preuve signée et ses deux retraits ordonnés', () => {
    expect(verifierPreuveFixture(signe(PREUVE), FENETRE, CLE)).toEqual(PREUVE);
  });

  it('zéro est admissible seulement comme preuve signée complète de la fenêtre, jamais par absence de source', () => {
    const vide = { ...PREUVE, total: 0, retraits: [] };
    expect(verifierPreuveFixture(signe(vide), FENETRE, CLE).retraits).toEqual([]);
    expect(() => verifierPreuveFixture(null, FENETRE, CLE)).toThrow(/preuve/i);
  });

  it('refuse une preuve altérée ou un signataire non reconnu', () => {
    expect(() => verifierPreuveFixture({ ...signe(PREUVE), signature: '0'.repeat(64) }, FENETRE, CLE)).toThrow(
      /preuve/i,
    );
    expect(() => verifierPreuveFixture(signe(PREUVE), FENETRE, Buffer.alloc(32, 8))).toThrow(/preuve/i);
    expect(() => verifierPreuveFixture(signe(PREUVE), FENETRE, Buffer.alloc(31, 7))).toThrow(/preuve/i);
    const alteree = { ...PREUVE, retraits: [{ ...A, compte: 'autre' }, B] };
    expect(() => verifierPreuveFixture({ ...signe(PREUVE), preuve: alteree }, FENETRE, CLE)).toThrow(/preuve/i);
  });

  it.each([
    ['total différent', { ...PREUVE, total: 3 }],
    ['trou de séquence', { ...PREUVE, retraits: [A, { ...B, sequence: 3 }] }],
    ['séquence réordonnée', { ...PREUVE, retraits: [B, A] }],
    ['ordre temporel décroissant', { ...PREUVE, retraits: [A, { ...B, retireLe: '2026-12-25T15:59:00.000Z' }] }],
    ['événement dupliqué', { ...PREUVE, retraits: [A, { ...B, evenement: A.evenement }] }],
    ['retrait antérieur à S', { ...PREUVE, retraits: [{ ...A, retireLe: FENETRE.sauvegardeLe }, B] }],
    ['retrait après coupure', { ...PREUVE, retraits: [A, { ...B, retireLe: '2026-12-25T17:00:00.001Z' }] }],
    ['date impossible', { ...PREUVE, retraits: [A, { ...B, retireLe: '2026-02-30T16:01:00.000Z' }] }],
    ['autre sauvegarde', { ...PREUVE, sha256Sauvegarde: 'b'.repeat(64) }],
    ['couverture incomplète', { ...PREUVE, coupureLe: '2026-12-25T16:02:00.000Z' }],
  ] as const)('refuse %s même signé', (_nom, preuve) => {
    expect(() => verifierPreuveFixture(signe(preuve), FENETRE, CLE)).toThrow(/preuve/i);
  });

  it('rejette une preuve signée qui présente une origine non reconnue, un réaccord ou une donnée additionnelle', () => {
    const invalideOrigine = { ...PREUVE, origine: 'ancienne-base-seule' } as unknown as PreuveFixtureReprise;
    expect(() => verifierPreuveFixture(signe(invalideOrigine), FENETRE, CLE)).toThrow(/preuve/i);
    const reaccord = { ...PREUVE, retraits: [A, { ...B, type: 'reaccord' }] } as unknown as PreuveFixtureReprise;
    expect(() => verifierPreuveFixture(signe(reaccord), FENETRE, CLE)).toThrow(/preuve/i);
    const excessive = { ...PREUVE, retraits: [{ ...A, donneeSensible: 'fixture' }, B] };
    expect(() => verifierPreuveFixture(signe(excessive), FENETRE, CLE)).toThrow(/preuve/i);
  });

  it('refuse tout pool hors du harnais avant de tenter une seule connexion', async () => {
    for (const connectionString of [
      'postgresql://fixture@localhost/ordinaire',
      'postgresql://fixture@example.invalid/runax_p0b_123456abcdef_test',
      'postgresql://fixture@localhost/runax_p0b_123456abcdef_test?host=example.invalid',
    ]) {
      const connect = vi.fn();
      const pool = { options: { connectionString }, connect } as unknown as pg.Pool;
      await expect(reconcilierPreuveFixture(pool, signe(PREUVE), FENETRE, CLE)).rejects.toThrow(/preuve/i);
      expect(connect).not.toHaveBeenCalled();
    }
  });

  it('refuse une fenêtre indéfinie ou inversée et une complétude non attestée', () => {
    expect(() => verifierPreuveFixture(signe(PREUVE), { ...FENETRE, coupureLe: FENETRE.sauvegardeLe }, CLE)).toThrow(
      /preuve/i,
    );
    const incomplet = { ...PREUVE, complet: false } as unknown as PreuveFixtureReprise;
    expect(() => verifierPreuveFixture(signe(incomplet), FENETRE, CLE)).toThrow(/preuve/i);
  });
});
