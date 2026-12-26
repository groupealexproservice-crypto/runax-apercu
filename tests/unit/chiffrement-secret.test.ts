/**
 * Chiffrement du secret du second facteur (lib/serveur/chiffrement-secret.ts) et son effet sur un compte : avec une
 * clé, la base ne garde plus le secret tel quel ; un secret écrit avant reste lisible et est rechiffré au premier code
 * accepté ; sans la bonne clé, aucun code TOTP n'est accepté. Clés fictives, comptes de test en example.test.
 */
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ErreurCleSecondFacteur,
  estChiffre,
  lireCleSecondFacteur,
  secretAGarder,
  secretLisible,
} from '@/lib/serveur/chiffrement-secret';
import { creerCompte } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import { verifierDemarrage } from '@/lib/serveur/demarrage';
import { creerMagasin } from '@/lib/serveur/stockage';
import {
  activerSecondFacteur,
  codeCourant,
  commencerConnexion,
  confirmerDefi,
  preparerSecondFacteur,
} from '@/lib/serveur/second-facteur';
import { QUEBEC } from '../partages/stockages';

vi.mock('server-only', () => ({}));

const CLE = Buffer.alloc(32, 1).toString('base64');
const AUTRE_CLE = Buffer.alloc(32, 2).toString('base64');
const SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

describe('chiffrement du secret', () => {
  it('lit une clé de 32 octets en base64, refuse le reste, et accepte une variable vide', () => {
    expect(lireCleSecondFacteur({})).toBeNull();
    expect(lireCleSecondFacteur({ RUNAX_CLE_SECOND_FACTEUR: '  ' })).toBeNull();
    expect(lireCleSecondFacteur({ RUNAX_CLE_SECOND_FACTEUR: CLE })?.length).toBe(32);
    expect(() => lireCleSecondFacteur({ RUNAX_CLE_SECOND_FACTEUR: 'Y291cnRl' })).toThrow(ErreurCleSecondFacteur);
    expect(() => lireCleSecondFacteur({ RUNAX_CLE_SECOND_FACTEUR: 'pas du base64 !' })).toThrow(ErreurCleSecondFacteur);
  });

  it('sans clé, garde le secret tel quel, comme avant', () => {
    expect(secretAGarder(SECRET, {})).toBe(SECRET);
    expect(secretLisible(SECRET, {})).toBe(SECRET);
  });

  it('avec une clé, chiffre, change à chaque écriture et relit le même secret', () => {
    const env = { RUNAX_CLE_SECOND_FACTEUR: CLE };
    const un = secretAGarder(SECRET, env);
    const deux = secretAGarder(SECRET, env);
    expect(estChiffre(un)).toBe(true);
    expect(un).not.toContain(SECRET);
    expect(un).not.toBe(deux);
    expect(secretLisible(un, env)).toBe(SECRET);
    expect(secretLisible(deux, env)).toBe(SECRET);
    // Un secret écrit avant le chiffrement reste lisible avec la clé.
    expect(secretLisible(SECRET, env)).toBe(SECRET);
  });

  it('ne rend rien avec une autre clé, sans clé, ou si la valeur est abîmée', () => {
    const chiffre = secretAGarder(SECRET, { RUNAX_CLE_SECOND_FACTEUR: CLE });
    expect(secretLisible(chiffre, { RUNAX_CLE_SECOND_FACTEUR: AUTRE_CLE })).toBeNull();
    expect(secretLisible(chiffre, {})).toBeNull();
    const abime = `${chiffre.slice(0, -4)}AAAA`;
    expect(secretLisible(abime, { RUNAX_CLE_SECOND_FACTEUR: CLE })).toBeNull();
    expect(secretLisible('v1:', { RUNAX_CLE_SECOND_FACTEUR: CLE })).toBeNull();
  });

  it('au démarrage : clé exigée en production, clé mal formée refusée partout', () => {
    const lancer = (env: Record<string, string>) => {
      let code: number | null = null;
      const messages: string[] = [];
      const journal = { error: (m: string) => messages.push(m), warn: () => {} };
      verifierDemarrage(env, (c) => (code = c), journal);
      return { code, messages: messages.filter((m) => m.includes('Second facteur')) };
    };
    expect(lancer({ RUNAX_CLE_SECOND_FACTEUR: 'Y291cnRl' }).messages).toHaveLength(1);
    expect(lancer({ RUNAX_CLE_SECOND_FACTEUR: 'Y291cnRl' }).code).toBe(1);
    expect(lancer({}).messages).toHaveLength(0);
    expect(lancer({ RUNAX_ENVIRONNEMENT: 'production' }).messages).toHaveLength(1);
    expect(lancer({ RUNAX_ENVIRONNEMENT: 'production', RUNAX_CLE_SECOND_FACTEUR: CLE }).messages).toHaveLength(0);
  });
});

describe('second facteur avec une clé de chiffrement', () => {
  const MOT_DE_PASSE = 'une phrase de passe de test';
  const MAINTENANT = new Date('2026-12-26T15:00:00.000Z');
  const PLUS_TARD = new Date(MAINTENANT.getTime() + 30_000);
  const ENCORE_PLUS_TARD = new Date(MAINTENANT.getTime() + 60_000);
  let dossier = '';
  let stockage: Stockage;
  let avant: string | undefined;
  const options = (maintenant = MAINTENANT) => ({ stockage, maintenant });

  beforeEach(async () => {
    avant = process.env.RUNAX_CLE_SECOND_FACTEUR;
    dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-chiffrement-'));
    stockage = creerStockageJson(creerMagasin(dossier));
  });

  afterEach(async () => {
    if (avant === undefined) delete process.env.RUNAX_CLE_SECOND_FACTEUR;
    else process.env.RUNAX_CLE_SECOND_FACTEUR = avant;
    await rm(dossier, { recursive: true, force: true });
  });

  async function compte(): Promise<string> {
    const cree = await creerCompte(
      { pseudo: 'test-chiffre', courriel: 'chiffre@example.test', motDePasse: MOT_DE_PASSE, ...QUEBEC },
      options(),
    );
    return cree.usagerId;
  }

  const secretGarde = async (usagerId: string) =>
    (await stockage.lire((d) => d.usagers.parId(usagerId)))?.secondFacteurSecret ?? null;

  async function connexion(code: (instant: Date) => string, instant: Date) {
    const defi = await commencerConnexion(
      { courriel: 'chiffre@example.test', motDePasse: MOT_DE_PASSE },
      options(instant),
    );
    if (defi?.etape !== 'second-facteur') throw new Error('défi attendu');
    return confirmerDefi(defi.defi, code(instant), options(instant));
  }

  it('garde le secret chiffré et ouvre la session avec un code juste', async () => {
    process.env.RUNAX_CLE_SECOND_FACTEUR = CLE;
    const usagerId = await compte();
    const enrolement = await preparerSecondFacteur(usagerId, MOT_DE_PASSE, options());
    const garde = await secretGarde(usagerId);
    expect(garde && estChiffre(garde)).toBe(true);
    expect(garde).not.toContain(enrolement.secret);
    await activerSecondFacteur(usagerId, codeCourant(enrolement.secret, MAINTENANT), options());
    const session = await connexion((t) => codeCourant(enrolement.secret, t), PLUS_TARD);
    expect(session && session !== 'limite' ? session.usagerId : null).toBe(usagerId);
  });

  it('rechiffre au premier code accepté un secret écrit avant le chiffrement', async () => {
    delete process.env.RUNAX_CLE_SECOND_FACTEUR;
    const usagerId = await compte();
    const enrolement = await preparerSecondFacteur(usagerId, MOT_DE_PASSE, options());
    await activerSecondFacteur(usagerId, codeCourant(enrolement.secret, MAINTENANT), options());
    expect(await secretGarde(usagerId)).toBe(enrolement.secret);

    process.env.RUNAX_CLE_SECOND_FACTEUR = CLE;
    const session = await connexion((t) => codeCourant(enrolement.secret, t), PLUS_TARD);
    expect(session).not.toBeNull();
    const garde = await secretGarde(usagerId);
    expect(garde && estChiffre(garde)).toBe(true);
    expect(await connexion((t) => codeCourant(enrolement.secret, t), ENCORE_PLUS_TARD)).not.toBeNull();
  });

  it('refuse tout code TOTP si la clé a changé, mais un code de secours ouvre encore la session', async () => {
    process.env.RUNAX_CLE_SECOND_FACTEUR = CLE;
    const usagerId = await compte();
    const enrolement = await preparerSecondFacteur(usagerId, MOT_DE_PASSE, options());
    await activerSecondFacteur(usagerId, codeCourant(enrolement.secret, MAINTENANT), options());

    process.env.RUNAX_CLE_SECOND_FACTEUR = AUTRE_CLE;
    expect(await connexion((t) => codeCourant(enrolement.secret, t), PLUS_TARD)).toBeNull();
    expect(await connexion(() => enrolement.codes[0] ?? '', ENCORE_PLUS_TARD)).not.toBeNull();
    // Le secret illisible n'est pas réécrit : remettre la bonne clé le rend de nouveau utilisable.
    process.env.RUNAX_CLE_SECOND_FACTEUR = CLE;
    const plusTard = new Date(MAINTENANT.getTime() + 90_000);
    expect(await connexion((t) => codeCourant(enrolement.secret, t), plusTard)).not.toBeNull();
  });
});
