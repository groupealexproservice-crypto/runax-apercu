/**
 * Outils de la contre-lecture de SEC-P0-B : bases jetables, sauvegarde et restauration réelles, commandes lancées comme
 * un exploitant les lance. Données fictives seulement ; chaque base créée ici finit par « _test » et est supprimée.
 */
import { spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { creerPoolPostgres, creerStockagePostgres } from '@/lib/serveur/depots/postgres';
import { migrerVersPostgres } from '@/lib/serveur/migration/transfert';
import { identifiantCle } from '@/lib/serveur/sauvegarde/chiffrement';
import { cheminSauvegarde } from '@/lib/serveur/sauvegarde/manifeste';
import { empreintesBase, restaurerPostgres, sauvegarderPostgres } from '@/lib/serveur/sauvegarde/postgres';
import { appliquerMigrations } from '../../scripts/db-migrer.mjs';
import { genererDonneesFictives } from '../../scripts/donnees-fictives';
import { URL_TEST } from './aide';

export interface BaseJetable {
  nom: string;
  url: string;
}

export interface CopieRestauree extends BaseJetable {
  sha256: string;
}

export function urlVers(nom: string, hote?: string): string {
  const url = new URL(URL_TEST ?? '');
  if (hote) url.hostname = hote;
  url.pathname = `/${nom}`;
  return url.toString();
}

export async function avecClient<T>(url: string, action: (client: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return await action(client);
  } finally {
    await client.end();
  }
}

export const administrer = (sql: string) =>
  avecClient(URL_TEST ?? '', async (client) => void (await client.query(sql)));

/** Empreinte de toute la base : tables permanentes et séquences. Deux empreintes égales, aucun octet de changé. */
export const empreinte = (url: string): Promise<string> =>
  avecClient(url, async (client) => {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const lues = await empreintesBase(client);
    await client.query('ROLLBACK');
    return createHash('sha256').update(JSON.stringify(lues)).digest('hex');
  });

/** Ce que ferait un serveur lancé sur cette base : lire, puis écrire. */
export async function ouvrir(url: string): Promise<{ lecture: string; ecriture: string }> {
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

export class Atelier {
  private readonly bases = new Set<string>();
  private dossiers: string[] = [];
  private sauvegarde = '';
  readonly cle = randomBytes(32);

  async dossier(): Promise<string> {
    const dossier = await mkdtemp(path.join(tmpdir(), 'runax-sec2-'));
    this.dossiers.push(dossier);
    return dossier;
  }

  nommer(): string {
    const nom = `runax_sec2_${randomBytes(4).toString('hex')}_test`;
    this.bases.add(nom);
    return nom;
  }

  async baseVierge(): Promise<BaseJetable> {
    const nom = this.nommer();
    await administrer(`CREATE DATABASE ${nom}`);
    return { nom, url: urlVers(nom) };
  }

  /** Une base en service : toutes les migrations, et le jeu fictif. */
  async baseEnService(graine = 5): Promise<BaseJetable> {
    const base = await this.baseVierge();
    await avecClient(base.url, (client) => appliquerMigrations(client));
    const pool = creerPoolPostgres(base.url, { nomApplication: 'runax-sec2' });
    try {
      await migrerVersPostgres(genererDonneesFictives(graine), pool, { baseConfirmee: base.nom });
    } finally {
      await pool.end();
    }
    return base;
  }

  /** Sauvegarde chiffrée, puis restauration dans une base vierge : la copie est en quarantaine. */
  async copieDe(source: BaseJetable): Promise<CopieRestauree> {
    const dossier = await this.dossier();
    const manifeste = await sauvegarderPostgres({
      url: source.url,
      dossier,
      cle: this.cleNommee(),
      raison: 'manuelle',
    });
    this.sauvegarde = cheminSauvegarde(dossier, manifeste.nom);
    return this.restaurerVers(await this.baseVierge());
  }

  /** Restaure la dernière sauvegarde dans la base vierge donnée, avec le rôle de son adresse. */
  async restaurerVers(cible: BaseJetable): Promise<CopieRestauree> {
    const { manifeste } = await restaurerPostgres({
      fichier: this.sauvegarde,
      url: cible.url,
      baseConfirmee: cible.nom,
      cles: [this.cleNommee()],
    });
    return { ...cible, sha256: manifeste.fichier.sha256 };
  }

  private cleNommee() {
    return { id: identifiantCle(this.cle), cle: this.cle };
  }

  /** Copie de fichiers d'une base, faite par PostgreSQL : un test repart d'un modèle au lieu de tout refaire. */
  async cloner(modele: BaseJetable): Promise<BaseJetable> {
    const nom = this.nommer();
    await administrer(`CREATE DATABASE ${nom} TEMPLATE ${modele.nom}`);
    return { nom, url: urlVers(nom) };
  }

  /** Une copie restaurée identique au modèle : les deux marques qu'un clone n'emporte pas sont remises. */
  async clonerCopie(modele: CopieRestauree): Promise<CopieRestauree> {
    const clone = await this.cloner(modele);
    const marque = `integrite:${modele.sha256}`;
    await administrer(
      `ALTER DATABASE ${clone.nom} SET runax.reprise_quarantaine TO '${marque}';
       COMMENT ON DATABASE ${clone.nom} IS 'runax:reprise-quarantaine:${marque}'`,
    );
    return { ...clone, sha256: modele.sha256 };
  }

  async fermer(): Promise<void> {
    for (const nom of this.bases) await administrer(`DROP DATABASE IF EXISTS ${nom} WITH (FORCE)`);
    this.bases.clear();
    for (const dossier of this.dossiers) await rm(dossier, { recursive: true, force: true });
    this.dossiers = [];
  }
}

export interface Resultat {
  code: number | null;
  sortie: string;
}

/** Un script lancé seul, avec le strict nécessaire : ce que l'exploitant ne donne pas, la commande ne l'a pas. */
export function lancerScript(args: string[], env: Record<string, string>): Resultat {
  const outils: Record<string, string> = process.env.RUNAX_SAUVEGARDE_PG_BIN
    ? { RUNAX_SAUVEGARDE_PG_BIN: process.env.RUNAX_SAUVEGARDE_PG_BIN }
    : {};
  const resultat = spawnSync(process.execPath, args, {
    env: { PATH: process.env.PATH ?? '', ...outils, ...env } as unknown as NodeJS.ProcessEnv,
    encoding: 'utf8',
  });
  return { code: resultat.status, sortie: `${resultat.stdout}${resultat.stderr}` };
}

export const reprise = (url: string, ...args: string[]): Resultat =>
  lancerScript(['--import', './scripts/chargeur-ts.mjs', 'scripts/sauvegarde.ts', ...args], {
    RUNAX_RESTAURATION_DATABASE_URL: url,
  });
