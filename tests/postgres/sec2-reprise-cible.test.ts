/**
 * Contre-lecture de SEC-P0-B sur PostgreSQL : la quarantaine tient à la base, pas à son nom ni à son adresse, et les
 * commandes de reprise n'atteignent jamais une base en service.
 */
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { creerPoolPostgres, creerStockagePostgres } from '@/lib/serveur/depots/postgres';
import { MARQUE_SUPPRESSION } from '@/lib/serveur/journal-suppressions';
import { cheminOutil } from '@/lib/serveur/sauvegarde/outils-postgres';
import { etatReprisePostgres } from '@/lib/serveur/sauvegarde/quarantaine-postgres';
import { decrireSiPostgres } from './aide';
import {
  administrer,
  Atelier,
  avecClient,
  empreinte,
  reprise,
  urlVers,
  type BaseJetable,
  type CopieRestauree,
} from './sec2-aide-reprise';

/** Ce que ferait un serveur lancé sur cette base : lire, puis écrire. */
async function ouvrir(url: string): Promise<{ lecture: string; ecriture: string }> {
  const pool = creerPoolPostgres(url, { nomApplication: 'runax-sec2-serveur' });
  const stockage = creerStockagePostgres(pool);
  const essayer = async (action: Promise<number>) =>
    action.then(
      (nombre) => `${nombre} compte(s)`,
      (erreur: Error) => (/quarantaine/.test(erreur.message) ? 'quarantaine' : erreur.message),
    );
  try {
    return {
      lecture: await essayer(stockage.lire((d) => d.usagers.compter())),
      ecriture: await essayer(stockage.transaction((d) => d.usagers.compter())),
    };
  } finally {
    await pool.end();
  }
}
const FERMEE = { lecture: 'quarantaine', ecriture: 'quarantaine' };

decrireSiPostgres('SEC-P0-B, contre-lecture : la cible de la reprise', () => {
  // Une seule sauvegarde et une seule restauration pour le fichier : les tests qui modifient la copie en prennent un clone.
  const modeles = new Atelier();
  const atelier = new Atelier();
  let source: BaseJetable;
  let copie: CopieRestauree;
  beforeAll(async () => {
    source = await modeles.baseEnService();
    copie = await modeles.copieDe(source);
  }, 120_000);
  afterEach(() => atelier.fermer());
  afterAll(() => modeles.fermer());

  it('la base en service est refusée sous chacun de ses noms d’hôte, la copie est acceptée, l’essai n’écrit rien', async () => {
    const [avant, avantCopie] = [await empreinte(source.url), await empreinte(copie.url)];
    // Un vrai compte de la base en service, nommé par le journal : la commande a de quoi supprimer.
    const compte = await avecClient(source.url, async (client) => {
      const { rows } = await client.query<{ id: string }>('SELECT id FROM usagers ORDER BY id LIMIT 1');
      return rows[0]!.id;
    });
    const journal = path.join(await atelier.dossier(), 'journal.log');
    await writeFile(journal, `${MARQUE_SUPPRESSION} evenement=sec2 compte=${compte} le=2026-12-20T10:00:00.000Z`);
    const vide = path.join(await atelier.dossier(), 'vide.log');
    await writeFile(vide, '');
    for (const [hote, ...commande] of [
      ['localhost', 'fermer-acces'],
      ['127.0.0.1', 'suppressions', '--journal', journal],
      ['LOCALHOST', 'suppressions', '--journal', vide],
    ] as const) {
      const refus = reprise(urlVers(source.nom, hote), ...commande, '--base', source.nom, '--appliquer');
      expect(refus, `${hote} ${commande[0]}`).toMatchObject({
        code: 1,
        sortie: expect.stringContaining("n'est pas une copie restaurée"),
      });
      const essai = reprise(urlVers(copie.nom, hote), ...commande, '--base', copie.nom);
      expect(essai, `${hote} ${commande[0]}`).toMatchObject({
        code: 0,
        sortie: expect.stringContaining('Essai, rien n’est écrit'),
      });
    }
    expect(await empreinte(source.url)).toBe(avant);
    expect(await empreinte(copie.url)).toBe(avantCopie);
    expect(await ouvrir(source.url)).toEqual({ lecture: '12 compte(s)', ecriture: '12 compte(s)' });
    expect(await ouvrir(copie.url)).toEqual(FERMEE);
  }, 180_000);

  it('renommée, ou privée d’une seule de ses marques, la copie reste fermée au serveur', async () => {
    const clone = await atelier.clonerCopie(copie);
    const renommee = atelier.nommer();
    await administrer(`ALTER DATABASE ${clone.nom} RENAME TO ${renommee}`);
    expect(await ouvrir(urlVers(renommee))).toEqual(FERMEE);
    expect(reprise(urlVers(renommee), 'fermer-acces', '--base', renommee).code).toBe(0);

    await administrer(`ALTER DATABASE ${renommee} RESET ALL`);
    expect(await ouvrir(urlVers(renommee))).toEqual(FERMEE);
    // Et la reprise elle-même ne s'y fait plus : une marque incomplète ne prouve rien.
    expect(reprise(urlVers(renommee), 'fermer-acces', '--base', renommee, '--appliquer').code).toBe(1);
  }, 120_000);

  it('recopiée par PostgreSQL ou par pg_dump, la copie reste fermée au serveur', async () => {
    const clone = await atelier.cloner(copie);
    expect(await ouvrir(clone.url)).toEqual(FERMEE);

    const cible = await atelier.baseVierge();
    const archive = path.join(await atelier.dossier(), 'copie.dump');
    for (const [outil, ...args] of [
      ['pg_dump', '-Fc', '-f', archive, copie.url],
      ['pg_restore', '--no-owner', '-d', cible.url, archive],
    ]) {
      const { status, stderr } = spawnSync(cheminOutil(outil as 'pg_dump'), args, { encoding: 'utf8' });
      expect({ status, stderr }).toEqual({ status: 0, stderr: '' });
    }
    expect(await ouvrir(cible.url)).toEqual(FERMEE);
    // Une copie de copie ne prouve pas son intégrité : la reprise s'y refuse aussi.
    for (const base of [clone, cible]) {
      expect(reprise(base.url, 'fermer-acces', '--base', base.nom, '--appliquer').code).toBe(1);
    }
  }, 120_000);

  it('le rôle ordinaire d’un hébergeur, propriétaire de sa base, restaure une copie qui reste fermée', async () => {
    const role = `runax_sec2_${randomBytes(4).toString('hex')}`;
    const baseDuRole = async (): Promise<BaseJetable> => {
      const nom = atelier.nommer();
      await administrer(`CREATE DATABASE ${nom} OWNER ${role}`);
      const url = new URL(urlVers(nom));
      url.username = role;
      return { nom, url: url.toString() };
    };
    await administrer(`CREATE ROLE ${role} LOGIN`);
    try {
      const rendue = await modeles.restaurerVers(await baseDuRole());
      expect(await ouvrir(rendue.url)).toEqual(FERMEE);
      expect(reprise(rendue.url, 'fermer-acces', '--base', rendue.nom).code).toBe(0);

      // Une seule marque de moins, et ni le serveur ni la reprise ne l'ouvrent.
      await avecClient(rendue.url, (client) => client.query('COMMENT ON SCHEMA public IS NULL'));
      expect(await ouvrir(rendue.url)).toEqual(FERMEE);
      expect(reprise(rendue.url, 'fermer-acces', '--base', rendue.nom).code).toBe(1);

      // Schéma tenu par un autre rôle, comme avant PostgreSQL 15 : refus avant toute écriture.
      const etrangere = await baseDuRole();
      await avecClient(urlVers(etrangere.nom), (client) => client.query('ALTER SCHEMA public OWNER TO CURRENT_USER'));
      await expect(modeles.restaurerVers(etrangere)).rejects.toThrow(/propriétaire de la base et de son schéma/);
      await avecClient(etrangere.url, async (client) => {
        expect(await etatReprisePostgres(client)).toBeNull();
        expect((await client.query('SELECT 1 FROM pg_tables WHERE schemaname = $1', ['public'])).rowCount).toBe(0);
      });
    } finally {
      await atelier.fermer();
      await administrer(`DROP ROLE ${role}`);
    }
  }, 120_000);

  it('une base neuve, ou commentée par un fournisseur, n’est jamais prise pour une copie restaurée', async () => {
    const neuve = await atelier.baseVierge();
    await avecClient(neuve.url, async (client) => {
      expect(await etatReprisePostgres(client)).toBeNull();
      for (const texte of ['NULL', "''", "'standard public schema'", "'géré par le fournisseur'"]) {
        await client.query(`COMMENT ON SCHEMA public IS ${texte}`);
        await client.query(`COMMENT ON DATABASE ${neuve.nom} IS ${texte}`);
        expect(await etatReprisePostgres(client), texte).toBeNull();
      }
      await client.query('DROP SCHEMA public');
      expect(await etatReprisePostgres(client)).toBeNull();
    });
  });

  it('une session ne peut pas lever la quarantaine en changeant un réglage pour elle-même', async () => {
    const role = `runax_sec2_${copie.nom.split('_')[2]}`;
    await administrer(`CREATE ROLE ${role} LOGIN`);
    try {
      await administrer(`ALTER ROLE ${role} IN DATABASE ${copie.nom} SET runax.reprise_quarantaine TO ''`);
      await avecClient(copie.url, (client) => client.query(`GRANT ALL ON ALL TABLES IN SCHEMA public TO ${role}`));
      const url = new URL(copie.url);
      url.username = role;
      url.searchParams.set('options', '-c runax.reprise_quarantaine=');
      expect(await ouvrir(url.toString())).toEqual(FERMEE);
    } finally {
      await avecClient(copie.url, (client) => client.query(`DROP OWNED BY ${role}`));
      await administrer(`DROP ROLE ${role}`);
    }
  }, 120_000);
});
