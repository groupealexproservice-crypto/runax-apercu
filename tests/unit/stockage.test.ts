import { readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { choixMigrationApercu } from '../../scripts/choix-base-apercu.mjs';
import { migrerBaseHebergee, verifierBaseAuDemarrage, verifierDemarrage } from '@/lib/serveur/demarrage';
import { ErreurConfigurationStockage, lireConfigurationStockage } from '@/lib/serveur/depots/configuration';
import { VERSION_SCHEMA } from '@/lib/serveur/depots/postgres';

/** Valeur fictive : elle ne doit jamais apparaître dans un message. */
const MOT_DE_PASSE_FICTIF = 'valeur-fictive-jamais-affichee';

function sondes() {
  return { arreter: vi.fn(), journal: { error: vi.fn(), warn: vi.fn() } };
}

function messageDe(appel: () => unknown): string {
  try {
    appel();
  } catch (erreur) {
    expect(erreur).toBeInstanceOf(ErreurConfigurationStockage);
    return (erreur as Error).message;
  }
  throw new Error('une erreur de configuration était attendue');
}

describe('configuration du stockage', () => {
  it('garde le fichier JSON par défaut', () => {
    expect(lireConfigurationStockage({})).toEqual({ type: 'json' });
    expect(lireConfigurationStockage({ RUNAX_STOCKAGE: '' })).toEqual({ type: 'json' });
    expect(lireConfigurationStockage({ RUNAX_STOCKAGE: ' json ' })).toEqual({ type: 'json' });
  });

  it('ignore la chaîne de connexion tant que PostgreSQL n’est pas demandé', () => {
    expect(lireConfigurationStockage({ RUNAX_DATABASE_URL: 'postgresql://runax@localhost/runax_test' })).toEqual({
      type: 'json',
    });
    expect(
      lireConfigurationStockage({
        DATABASE_URL: 'postgresql://runax@localhost/runax_test',
      }),
    ).toEqual({ type: 'json' });
  });

  it('sur l’aperçu hébergé, prend DATABASE_URL quand aucun stockage n’est choisi', () => {
    expect(
      lireConfigurationStockage({
        CURSOR_APP_ID: 'apercu',
        DATABASE_URL: ' postgresql://runax@localhost/runax_test ',
      }),
    ).toEqual({ type: 'postgres', url: 'postgresql://runax@localhost/runax_test' });
    expect(
      lireConfigurationStockage({
        CURSOR_APP_ID: 'apercu',
        RUNAX_STOCKAGE: 'json',
        DATABASE_URL: 'postgresql://runax@localhost/runax_test',
      }),
    ).toEqual({ type: 'json' });
    expect(
      messageDe(() => lireConfigurationStockage({ CURSOR_APP_ID: 'apercu', DATABASE_URL: 'mysql://localhost/runax' })),
    ).toMatch(/postgres:\/\/ ou postgresql:\/\//);
    expect(messageDe(() => lireConfigurationStockage({ CURSOR_APP_ID: 'apercu' }))).toMatch(
      /DATABASE_URL est obligatoire/,
    );
    expect(lireConfigurationStockage({ CURSOR_APP_ID: 'apercu', NEXT_PHASE: 'phase-production-build' })).toEqual({
      type: 'json',
    });
  });

  it('choisit PostgreSQL sur demande explicite', () => {
    for (const url of ['postgresql://runax@localhost:5432/runax_test', 'postgres://runax@localhost/runax_test']) {
      expect(lireConfigurationStockage({ RUNAX_STOCKAGE: 'postgres', RUNAX_DATABASE_URL: ` ${url} ` })).toEqual({
        type: 'postgres',
        url,
      });
    }
  });

  it('refuse un stockage inconnu', () => {
    expect(messageDe(() => lireConfigurationStockage({ RUNAX_STOCKAGE: 'mysql' }))).toMatch(/json ou postgres/);
    expect(messageDe(() => lireConfigurationStockage({ RUNAX_STOCKAGE: 'POSTGRES' }))).toMatch(/json ou postgres/);
  });

  it('refuse PostgreSQL sans chaîne de connexion, ou avec une chaîne d’un autre type', () => {
    expect(messageDe(() => lireConfigurationStockage({ RUNAX_STOCKAGE: 'postgres' }))).toMatch(
      /exige RUNAX_DATABASE_URL/,
    );
    expect(
      messageDe(() => lireConfigurationStockage({ RUNAX_STOCKAGE: 'postgres', RUNAX_DATABASE_URL: '   ' })),
    ).toMatch(/exige RUNAX_DATABASE_URL/);
    const message = messageDe(() =>
      lireConfigurationStockage({
        RUNAX_STOCKAGE: 'postgres',
        RUNAX_DATABASE_URL: `mysql://runax:${MOT_DE_PASSE_FICTIF}@localhost/runax`,
      }),
    );
    expect(message).toMatch(/postgres:\/\/ ou postgresql:\/\//);
    expect(message).not.toContain(MOT_DE_PASSE_FICTIF);
  });
});

describe('contrôle du stockage au démarrage', () => {
  it('arrête le serveur si le stockage demandé est inconnu ou incomplet', () => {
    for (const env of [{ RUNAX_STOCKAGE: 'mysql' }, { RUNAX_STOCKAGE: 'postgres' }]) {
      const { arreter, journal } = sondes();
      verifierDemarrage(env, arreter, journal);
      expect(arreter).toHaveBeenCalledWith(1);
      expect(String(journal.error.mock.calls[0]?.[0])).toMatch(/Configuration du stockage refusée/);
    }
  });

  it('ne migre pas hors de l’aperçu hébergé', async () => {
    await expect(migrerBaseHebergee({})).resolves.toBeUndefined();
  });

  it('choisit la base de l’aperçu sans mélanger le stockage explicite et la base gérée', () => {
    expect(
      choixMigrationApercu({
        CURSOR_APP_ID: 'apercu',
        RUNAX_ENVIRONNEMENT: 'essai',
        DATABASE_URL: 'postgresql://pool@127.0.0.1/pool',
        DATABASE_URL_UNPOOLED: 'postgresql://direct@127.0.0.1/direct',
      }),
    ).toEqual({ action: 'migrer', url: 'postgresql://direct@127.0.0.1/direct' });
    expect(
      choixMigrationApercu({
        CURSOR_APP_ID: 'apercu',
        RUNAX_ENVIRONNEMENT: 'essai',
        RUNAX_STOCKAGE: 'postgres',
        RUNAX_DATABASE_URL: 'postgresql://app@127.0.0.1/app',
        DATABASE_URL_UNPOOLED: 'postgresql://direct@127.0.0.1/direct',
      }),
    ).toEqual({ action: 'migrer', url: 'postgresql://app@127.0.0.1/app' });
    expect(
      choixMigrationApercu({
        CURSOR_APP_ID: 'apercu',
        RUNAX_ENVIRONNEMENT: 'essai',
        RUNAX_STOCKAGE: 'json',
        DATABASE_URL: 'postgresql://pool@127.0.0.1/pool',
      }).action,
    ).toBe('rien');
    const refus = choixMigrationApercu({
      CURSOR_APP_ID: 'apercu',
      RUNAX_ENVIRONNEMENT: 'essai',
      DATABASE_URL: 'postgresql://pool@127.0.0.1/pool',
      DATABASE_URL_UNPOOLED: `mysql://secret-unpooled@127.0.0.1/x`,
    });
    expect(refus).toEqual({
      action: 'refus',
      message: 'DATABASE_URL_UNPOOLED doit commencer par postgres:// ou postgresql://.',
    });
    expect(JSON.stringify(refus)).not.toContain('secret-unpooled');
  });

  it('arrête l’aperçu si la chaîne directe est invalide, sans la laisser s’échapper', async () => {
    const { arreter, journal } = sondes();
    await expect(
      migrerBaseHebergee(
        {
          CURSOR_APP_ID: 'apercu',
          RUNAX_ENVIRONNEMENT: 'essai',
          DATABASE_URL: 'postgresql://runax@127.0.0.1:1/runax',
          DATABASE_URL_UNPOOLED: `mysql://${MOT_DE_PASSE_FICTIF}@127.0.0.1/x`,
        },
        arreter,
        journal,
      ),
    ).resolves.toBeUndefined();
    expect(arreter).toHaveBeenCalledWith(1);
    const message = String(journal.error.mock.calls[0]?.[0]);
    expect(message).toMatch(/DATABASE_URL_UNPOOLED/);
    expect(message).not.toContain(MOT_DE_PASSE_FICTIF);
  });

  it('refuse de migrer l’aperçu sans base, et n’écrit pas la chaîne dans le journal', async () => {
    const { arreter, journal } = sondes();
    const url = `postgresql://runax:${MOT_DE_PASSE_FICTIF}@127.0.0.1:1/runax_test`;
    await migrerBaseHebergee(
      { CURSOR_APP_ID: 'apercu', RUNAX_ENVIRONNEMENT: 'essai', DATABASE_URL: url },
      arreter,
      journal,
    );
    expect(arreter).toHaveBeenCalledWith(1);
    const message = String(journal.error.mock.calls[0]?.[0]);
    expect(message).toMatch(/Migrations refusées/);
    expect(message).not.toContain(MOT_DE_PASSE_FICTIF);
    await expect(
      migrerBaseHebergee({ CURSOR_APP_ID: 'apercu', RUNAX_ENVIRONNEMENT: 'essai' }, arreter, journal),
    ).rejects.toThrow(/DATABASE_URL est obligatoire/);
  });

  it('laisse démarrer le fichier JSON sans interroger de base', async () => {
    const { arreter, journal } = sondes();
    verifierDemarrage({}, arreter, journal);
    await verifierBaseAuDemarrage({}, arreter, journal);
    expect(arreter).not.toHaveBeenCalled();
    expect(journal.error).not.toHaveBeenCalled();
  });

  it('ne refait pas le signalement d’une configuration déjà refusée', async () => {
    const { arreter, journal } = sondes();
    await verifierBaseAuDemarrage({ RUNAX_STOCKAGE: 'postgres' }, arreter, journal);
    expect(arreter).not.toHaveBeenCalled();
    expect(journal.error).not.toHaveBeenCalled();
  });

  it('arrête le serveur si la base ne répond pas, sans afficher la chaîne de connexion', async () => {
    const { arreter, journal } = sondes();
    // Port 1 : aucun serveur n'y écoute, la connexion est refusée tout de suite.
    const url = `postgresql://runax:${MOT_DE_PASSE_FICTIF}@127.0.0.1:1/runax_test`;
    await verifierBaseAuDemarrage({ RUNAX_STOCKAGE: 'postgres', RUNAX_DATABASE_URL: url }, arreter, journal);
    expect(arreter).toHaveBeenCalledWith(1);
    const message = String(journal.error.mock.calls[0]?.[0]);
    expect(message).toMatch(/Base PostgreSQL refusée : connexion impossible/);
    expect(message).not.toContain(MOT_DE_PASSE_FICTIF);
  });
});

describe('version du schéma attendue par le code', () => {
  it('correspond à la dernière migration du dépôt', () => {
    const migrations = readdirSync(path.resolve('db', 'migrations'))
      .filter((nom) => nom.endsWith('.sql'))
      .sort();
    expect(migrations.at(-1)?.slice(0, 4)).toBe(VERSION_SCHEMA);
  });
});
