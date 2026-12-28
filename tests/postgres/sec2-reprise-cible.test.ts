/**
 * Contre-lecture de SEC-P0-B sur PostgreSQL : la quarantaine tient à la base, pas à son nom ni à son adresse, et les
 * commandes de reprise n'atteignent jamais une base en service.
 */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { creerPoolPostgres, creerStockagePostgres } from '@/lib/serveur/depots/postgres';
import { MARQUE_SUPPRESSION } from '@/lib/serveur/journal-suppressions';
import { decrireSiPostgres } from './aide';
import { administrer, Atelier, avecClient, empreinte, reprise, urlVers } from './sec2-aide-reprise';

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
  const atelier = new Atelier();
  afterEach(() => atelier.fermer());

  it('la base en service est refusée sous chacun de ses noms d’hôte, la copie est acceptée, l’essai n’écrit rien', async () => {
    const source = await atelier.baseEnService();
    const copie = await atelier.copieDe(source);
    const [avant, avantCopie] = [await empreinte(source.url), await empreinte(copie.url)];
    // Un vrai compte de la base en service, nommé par le journal : la commande a de quoi supprimer.
    const compte = await avecClient(source.url, async (client) => {
      const { rows } = await client.query<{ id: string }>('SELECT id FROM usagers ORDER BY id LIMIT 1');
      return rows[0]!.id;
    });
    const journal = path.join(await atelier.dossier(), 'journal.log');
    await writeFile(journal, `${MARQUE_SUPPRESSION} evenement=sec2 compte=${compte} le=2026-12-20T10:00:00.000Z`);
    for (const hote of ['localhost', '127.0.0.1', 'LOCALHOST']) {
      for (const commande of [['fermer-acces'], ['suppressions', '--journal', journal]]) {
        const refus = reprise(urlVers(source.nom, hote), ...commande, '--base', source.nom, '--appliquer');
        expect(refus.code, `${hote} ${commande[0]}`).toBe(1);
        const essai = reprise(urlVers(copie.nom, hote), ...commande, '--base', copie.nom);
        expect(essai, `${hote} ${commande[0]}`).toMatchObject({
          code: 0,
          sortie: expect.stringContaining('Essai, rien n’est écrit'),
        });
      }
    }
    expect(await empreinte(source.url)).toBe(avant);
    expect(await empreinte(copie.url)).toBe(avantCopie);
    expect(await ouvrir(source.url)).toEqual({ lecture: '12 compte(s)', ecriture: '12 compte(s)' });
    expect(await ouvrir(copie.url)).toEqual(FERMEE);
  }, 180_000);

  it('renommée, ou privée d’une seule de ses deux marques, la copie reste fermée au serveur', async () => {
    const copie = await atelier.copieDe(await atelier.baseEnService());
    const renommee = atelier.nommer();
    await administrer(`ALTER DATABASE ${copie.nom} RENAME TO ${renommee}`);
    expect(await ouvrir(urlVers(renommee))).toEqual(FERMEE);

    await administrer(`ALTER DATABASE ${renommee} RESET ALL`);
    expect(await ouvrir(urlVers(renommee))).toEqual(FERMEE);
    // Et la reprise elle-même ne s'y fait plus : une marque incomplète ne prouve rien.
    expect(reprise(urlVers(renommee), 'fermer-acces', '--base', renommee, '--appliquer').code).toBe(1);
  }, 120_000);

  it('une session ne peut pas lever la quarantaine en changeant un réglage pour elle-même', async () => {
    const copie = await atelier.copieDe(await atelier.baseEnService());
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
