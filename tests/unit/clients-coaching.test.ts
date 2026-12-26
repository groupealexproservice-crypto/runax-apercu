import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Stockage } from '@/lib/serveur/depots';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import type { UsagerStocke } from '@/lib/serveur/modele';
import { creerMagasin } from '@/lib/serveur/stockage';
import { clientsCoachingPourEquipe } from '@/lib/serveur/clients-coaching';

vi.mock('server-only', () => ({}));

function usager(id: string): UsagerStocke {
  return {
    id,
    pseudo: id,
    pseudoNormalise: id,
    courriel: `${id}@example.test`,
    motDePasse: 'x',
    profilPublic: false,
    biographie: '',
    creeLe: '2026-12-01T00:00:00.000Z',
    politiqueVersion: '1',
    consentementLe: '2026-12-01T00:00:00.000Z',
    courrielVerifieLe: '2026-12-01T00:00:00.000Z',
    langue: 'fr',
    pays: 'CA-QC',
    ageMinimum: 14,
    courrielEnAttente: null,
    courrielEnAttenteLe: null,
    secondFacteurSecret: null,
    secondFacteurCodes: null,
    secondFacteurActiveLe: null,
    secondFacteurDernierPas: null,
  };
}

describe('registre fermé des clients du coaching', () => {
  let dossier = '';
  let stockage: Stockage;

  beforeEach(async () => {
    dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-clients-'));
    stockage = creerStockageJson(creerMagasin(dossier));
  });

  afterEach(async () => {
    await rm(dossier, { recursive: true, force: true });
  });

  it('liste le pseudo et le cycle, sans courriel ni encaissement', async () => {
    await stockage.transaction(async (d) => {
      await d.usagers.inserer(usager('lea'));
      await d.usagers.inserer(usager('marc'));
      await d.abonnements.enregistrer({
        usagerId: 'marc',
        statut: 'actif',
        clientStripe: 'cus_secret',
        abonnementStripe: 'sub_secret',
        misAJourLe: '2026-12-02T00:00:00.000Z',
        evenementLe: null,
      });
    });
    const clients = await clientsCoachingPourEquipe(
      { usagerId: 'equipe', estAdmin: true },
      { stockage, maintenant: new Date('2026-12-03T00:00:00.000Z') },
    );
    expect(clients.map((c) => c.pseudo)).toEqual(['lea', 'marc']);
    expect(clients[0]).toMatchObject({ cycle: 'aucun', suivi: 'aucun', facture: 'non-emise', encaisse: false });
    expect(clients[1]).toMatchObject({ cycle: 'a-jour', facture: 'non-emise', encaisse: false });
    expect(JSON.stringify(clients)).not.toMatch(/example\.test|cus_secret|sub_secret/);
  });

  it('refuse une personne hors de l’équipe', async () => {
    await expect(clientsCoachingPourEquipe({ usagerId: 'lea', estAdmin: false }, { stockage })).rejects.toThrow(
      /équipe/,
    );
  });
});
