import { spawnSync } from 'node:child_process';
import pg from 'pg';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { choixMigrationApercu } from '../../scripts/choix-base-apercu.mjs';
import { migrerBaseHebergee } from '@/lib/serveur/demarrage';
import { exigenceSauvegarde } from '../../scripts/db-migrer.mjs';

const { moteur } = vi.hoisted(() => ({ moteur: vi.fn(async () => ({ appliquees: [], dejaEnPlace: 28 })) }));
vi.mock('../../scripts/moteur-migrations.mjs', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../scripts/moteur-migrations.mjs')>()),
  appliquerMigrations: moteur,
}));

const SECRET = 'secret-fictif-interdit-au-journal';
const URL_FICTIVE = `postgresql://fixture:${SECRET}@db.example.test/runax`;
const URL_DIRECTE = 'postgresql://fixture@direct.example.test/runax';
const HEBERGE = { CURSOR_APP_ID: 'fixture', RUNAX_STOCKAGE: 'postgres', RUNAX_DATABASE_URL: URL_FICTIVE };
const INTERDITS = [undefined, '', '   ', 'production', ' PRODUCTION ', 'inconnu'] as const;

type Env = Record<string, string | undefined>;

afterEach(() => {
  vi.restoreAllMocks();
  moteur.mockClear();
});

/** Loader isolé : ni pilote réel, ni socket, ni moteur SQL réel possible dans le subprocess. */
function lancerBuild(env: Env, echec: 'connect' | 'constructeur' | 'moteur' | null = null) {
  const pilote = `export default { Client: class {
    constructor() { console.log('DOUBLE_CLIENT'); ${echec === 'constructeur' ? "throw new Error('secret-fictif-interdit-au-journal');" : ''} }
    async connect() { console.log('DOUBLE_CONNECT'); ${echec === 'connect' ? "throw new Error('secret-fictif-interdit-au-journal');" : ''} }
    async end() {}
  } };`;
  const moteur = `export async function appliquerMigrations() { console.log('DOUBLE_MOTEUR'); ${echec === 'moteur' ? "throw new Error('secret-fictif-interdit-au-journal');" : ''} return {appliquees:[],dejaEnPlace:28}; }`;
  const loader = `export async function resolve(specifier, context, nextResolve) {
    const sources = { pg: ${JSON.stringify(pilote)}, './moteur-migrations.mjs': ${JSON.stringify(moteur)} };
    if (Object.hasOwn(sources, specifier)) return { url: 'data:text/javascript,' + encodeURIComponent(sources[specifier]), shortCircuit: true };
    return nextResolve(specifier, context);
  }`;
  const script = `import { register } from 'node:module';
    register('data:text/javascript,' + encodeURIComponent(${JSON.stringify(loader)}), import.meta.url);
    await import('./scripts/migrer-apercu-heberge.mjs');`;
  const variables = Object.fromEntries(Object.entries(env).filter(([, v]) => v !== undefined));
  const result = spawnSync(process.execPath, ['--input-type=module', '--eval', script], {
    cwd: process.cwd(),
    env: { ...variables, NODE_ENV: 'production' },
    encoding: 'utf8',
    timeout: 10_000,
  });
  expect(result.error).toBeUndefined();
  return { code: result.status, sortie: result.stdout + result.stderr };
}

describe('garde SEC-DEPLOY-01', () => {
  const sources = [
    { nom: 'explicite', env: HEBERGE },
    { nom: 'gérée', env: { CURSOR_APP_ID: 'fixture', DATABASE_URL: URL_FICTIVE } },
    {
      nom: 'non poolée',
      env: { CURSOR_APP_ID: 'fixture', DATABASE_URL: URL_FICTIVE, DATABASE_URL_UNPOOLED: URL_DIRECTE },
    },
  ];
  it.each(INTERDITS.flatMap((environnement) => sources.map((source) => ({ environnement, ...source }))))(
    'refuse source $nom quand RUNAX_ENVIRONNEMENT=$environnement',
    ({ environnement, env }) => {
      const choix = choixMigrationApercu({ ...env, RUNAX_ENVIRONNEMENT: environnement });
      expect(choix.action).toBe('refus');
      expect(JSON.stringify(choix)).not.toContain(SECRET);
      expect(choix).not.toHaveProperty('url');
    },
  );

  it.each([
    { RUNAX_PREPRODUCTION: 'true' },
    { RUNAX_ENVIRONNEMENT: 'essai', NEXT_PUBLIC_INDEXABLE: 'true' },
    { RUNAX_ENVIRONNEMENT: 'essai', STRIPE_PAYMENTS_ENABLED: 'true' },
    { RUNAX_ENVIRONNEMENT: 'essai', SHOPIFY_CHECKOUT_ENABLED: 'true' },
    { RUNAX_ENVIRONNEMENT: 'essai', SHOPIFY_PRODUIT_PUBLIE: 'true' },
    { RUNAX_ENVIRONNEMENT: 'essai', SHOPIFY_PLAN_MENSUEL_VERIFIE: 'true' },
    { RUNAX_ENVIRONNEMENT: 'essai', NEXT_PUBLIC_SITE_URL: 'https://runax.ca' },
    { RUNAX_ENVIRONNEMENT: 'developpement', NEXT_PUBLIC_SITE_URL: 'https://www.runax.ca' },
    { RUNAX_ENVIRONNEMENT: 'essai', NEXT_PUBLIC_SITE_URL: 'https://RUNAX.CA.' },
    { RUNAX_ENVIRONNEMENT: 'essai', NEXT_PUBLIC_SITE_URL: 'mailto:fixture@example.test' },
  ])('refuse les signaux ambigus ou contradictoires %j', (env) => {
    expect(choixMigrationApercu({ ...HEBERGE, ...env }).action).toBe('refus');
  });

  it.each(['essai', ' DEVELOPPEMENT '])('conserve aperçu non-production explicite %s', (environnement) => {
    const env = { ...HEBERGE, RUNAX_ENVIRONNEMENT: environnement, NODE_ENV: 'production' };
    expect(choixMigrationApercu(env)).toEqual({ action: 'migrer', url: URL_FICTIVE });
    expect(
      choixMigrationApercu({
        CURSOR_APP_ID: 'fixture',
        RUNAX_ENVIRONNEMENT: environnement,
        DATABASE_URL: URL_FICTIVE,
        DATABASE_URL_UNPOOLED: URL_DIRECTE,
      }),
    ).toEqual({ action: 'migrer', url: URL_DIRECTE });
    expect(choixMigrationApercu({ CURSOR_APP_ID: 'fixture', RUNAX_ENVIRONNEMENT: environnement }).action).toBe('rien');
  });

  it('préserve l’absence de migration hors hébergement ou en JSON, même avec URL disponible', () => {
    expect(choixMigrationApercu({ RUNAX_DATABASE_URL: URL_FICTIVE, RUNAX_STOCKAGE: 'postgres' }).action).toBe('rien');
    expect(choixMigrationApercu({ ...HEBERGE, RUNAX_STOCKAGE: 'json' }).action).toBe('rien');
  });

  it.each(['production', ''])('build réel : refuse %j avant même création du client', (environnement) => {
    const resultat = lancerBuild({ ...HEBERGE, RUNAX_ENVIRONNEMENT: environnement });
    expect(resultat.code).toBe(1);
    expect(resultat.sortie).not.toContain('DOUBLE_CLIENT');
    expect(resultat.sortie).not.toContain('DOUBLE_CONNECT');
    expect(resultat.sortie).not.toContain('DOUBLE_MOTEUR');
    expect(resultat.sortie).not.toContain(SECRET);
  });

  it('build réel : aperçu explicite atteint les doubles, sans socket ni SQL', () => {
    const resultat = lancerBuild({ ...HEBERGE, RUNAX_ENVIRONNEMENT: 'essai', NODE_ENV: 'production' });
    expect(resultat.code).toBe(0);
    expect(resultat.sortie).toContain('DOUBLE_CLIENT');
    expect(resultat.sortie).toContain('DOUBLE_CONNECT');
    expect(resultat.sortie).toContain('DOUBLE_MOTEUR');
    expect(resultat.sortie).not.toContain(SECRET);
  });

  it.each(['constructeur', 'connect', 'moteur'] as const)(
    'build réel : une erreur %s du double ne laisse pas fuiter le secret',
    (phase) => {
      const resultat = lancerBuild({ ...HEBERGE, RUNAX_ENVIRONNEMENT: 'essai' }, phase);
      expect(resultat.code).toBe(1);
      expect(resultat.sortie).toContain('DOUBLE_CLIENT');
      if (phase === 'constructeur') expect(resultat.sortie).not.toContain('DOUBLE_CONNECT');
      else expect(resultat.sortie).toContain('DOUBLE_CONNECT');
      if (phase === 'moteur') expect(resultat.sortie).toContain('DOUBLE_MOTEUR');
      else expect(resultat.sortie).not.toContain('DOUBLE_MOTEUR');
      expect(resultat.sortie).not.toContain(SECRET);
    },
  );

  it.each(['production', ''])('startup : refuse %j avant toute connexion ou migration', async (environnement) => {
    const connexion = vi.spyOn(pg.Client.prototype, 'connect').mockImplementation(() => Promise.resolve() as never);
    vi.spyOn(pg.Client.prototype, 'end').mockImplementation(() => Promise.resolve() as never);
    const arreter = vi.fn();
    const journal = { error: vi.fn(), warn: vi.fn() };
    await migrerBaseHebergee({ ...HEBERGE, RUNAX_ENVIRONNEMENT: environnement }, arreter, journal);
    expect(arreter).toHaveBeenCalledWith(1);
    expect(connexion).not.toHaveBeenCalled();
    expect(moteur).not.toHaveBeenCalled();
    expect(JSON.stringify(journal.error.mock.calls)).not.toContain(SECRET);
  });

  it('startup : conserve le chemin positif aperçu explicite avec doubles', async () => {
    const connexion = vi.spyOn(pg.Client.prototype, 'connect').mockImplementation(() => Promise.resolve() as never);
    vi.spyOn(pg.Client.prototype, 'end').mockImplementation(() => Promise.resolve() as never);
    // Double du contrôle de quarantaine (SEC-P0-B), fait avant toute migration : base sans marqueur.
    vi.spyOn(pg.Client.prototype, 'query').mockImplementation(
      () => Promise.resolve({ rows: [{ valeur: null, commentaire: null }] }) as never,
    );
    const arreter = vi.fn();
    const journal = { error: vi.fn(), warn: vi.fn() };
    await migrerBaseHebergee({ ...HEBERGE, RUNAX_ENVIRONNEMENT: 'essai' }, arreter, journal);
    expect(arreter).not.toHaveBeenCalled();
    expect(connexion).toHaveBeenCalledTimes(1);
    expect(moteur).toHaveBeenCalledTimes(1);
  });

  it('la garde des migrations dédiées reste obligatoire en production', () => {
    expect(exigenceSauvegarde({ RUNAX_ENVIRONNEMENT: 'production' }).mode).toBe('obligatoire');
    expect(
      exigenceSauvegarde({
        RUNAX_ENVIRONNEMENT: 'production',
        RUNAX_SAUVEGARDE_CLE: 'fixture',
        RUNAX_SAUVEGARDE_DOSSIER: 'fixture',
      }).mode,
    ).toBe('obligatoire');
    expect(exigenceSauvegarde({ RUNAX_ENVIRONNEMENT: 'production' }, { sansSauvegarde: true }).mode).toBe('refus');
  });
});
