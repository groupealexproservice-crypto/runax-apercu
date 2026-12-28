/**
 * Met en quarantaine une base que le fournisseur a rendue à un instant passé (docs/sauvegardes.md, étape 2).
 *
 * Elle n'a aucune marque : un serveur l'ouvrirait avec tous les accès retirés depuis cet instant. Seules les marques sont
 * écrites, aucune ligne n'est touchée. L'empreinte qu'elles portent est celle du contenu : une commande interrompue se
 * reprend donc sur le même contenu, et sur lui seul.
 */
import { createHash } from 'node:crypto';
import { setTimeout as attendre } from 'node:timers/promises';
import type pg from 'pg';
import { connecter, empreintesBase } from './postgres';
import {
  ErreurBaseEnQuarantaine,
  etatReprisePostgres,
  exigerVerrouRestauration,
  marquerReprisePostgres,
} from './quarantaine-postgres';
import { ErreurSauvegarde } from './types';

export interface OptionsQuarantaine {
  url: string;
  baseConfirmee: string;
  /** Base du serveur, si l'environnement la donne : celle qu'une erreur ne doit pas fermer. */
  urlEnService?: string | undefined;
  essai: boolean;
}

export interface RapportQuarantaine {
  sha256: string;
  dejaFait: boolean;
}

/** La même pour une même base, sous toute adresse : démarrage du serveur PostgreSQL et numéro interne de la base. */
async function identite(client: pg.ClientBase): Promise<string | undefined> {
  const { rows } = await client.query<{ identite: string }>(
    `SELECT extract(epoch FROM pg_postmaster_start_time())::text || '/' || oid::text AS identite
       FROM pg_database WHERE datname = current_database()`,
  );
  return rows[0]?.identite;
}

async function estEnService(client: pg.ClientBase, url: string): Promise<boolean> {
  const service = await connecter(url, 'runax-quarantaine').catch(() => null);
  // Une base qui ne répond pas n'est pas celle qui vient de répondre.
  if (service === null) return false;
  try {
    return (await identite(service)) === (await identite(client));
  } finally {
    await service.end();
  }
}

/** Connexions de clients sur la base, sauf celle-ci. Une connexion qu'on ferme met un instant à disparaître. */
async function autresConnexions(client: pg.ClientBase): Promise<number> {
  for (let essai = 1; ; essai += 1) {
    const { rows } = await client.query<{ nombre: number }>(
      `SELECT count(*)::int AS nombre FROM pg_stat_activity
        WHERE datname = current_database() AND pid <> pg_backend_pid() AND usesysid IS NOT NULL
          AND coalesce(backend_type, 'client backend') = 'client backend'`,
    );
    const nombre = rows[0]?.nombre ?? 0;
    if (nombre === 0 || essai === 5) return nombre;
    await attendre(200);
  }
}

async function empreinteDuContenu(client: pg.ClientBase): Promise<string> {
  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  try {
    return createHash('sha256')
      .update(JSON.stringify(await empreintesBase(client)))
      .digest('hex');
  } finally {
    await client.query('ROLLBACK');
  }
}

export async function mettreEnQuarantaine(options: OptionsQuarantaine): Promise<RapportQuarantaine> {
  const refus = (motif: string) => new ErreurSauvegarde(motif, 'cible');
  const client = await connecter(options.url, 'runax-quarantaine');
  try {
    const { rows } = await client.query<{ base: string; plateforme: boolean }>(
      "SELECT current_database() AS base, to_regclass('schema_migrations') IS NOT NULL AS plateforme",
    );
    const { base = '?', plateforme = false } = rows[0] ?? {};
    if (base !== options.baseConfirmee) {
      throw refus(`La connexion désigne la base « ${base} », pas « ${options.baseConfirmee} » : rien n'a été fait.`);
    }
    const etat = await etatReprisePostgres(client);
    if (etat?.etape === 'integrite') return { sha256: etat.sha256, dejaFait: true };
    if (!plateforme) {
      throw refus(`La base « ${base} » ne contient aucune donnée de la plateforme : rien n'a été fait.`);
    }
    if (options.urlEnService && (await estEnService(client, options.urlEnService))) {
      throw refus(
        `La base « ${base} » est celle de RUNAX_DATABASE_URL, donc celle du serveur : rien n'a été fait. Si le fournisseur l'a restaurée sur place, arrêtez le serveur, puis relancez la commande sans cette variable.`,
      );
    }
    const ouvertes = await autresConnexions(client);
    if (ouvertes > 0) {
      throw refus(
        `La base « ${base} » a ${ouvertes} autre(s) connexion(s) ouverte(s) : rien n'a été fait. Arrêtez le serveur et fermez les autres outils.`,
      );
    }
    if (!options.essai) {
      // Dès ici, une application qui se connecterait n'écrirait plus : l'empreinte est celle du contenu marqué.
      await exigerVerrouRestauration(client).catch((erreur: unknown) => {
        if (!(erreur instanceof ErreurBaseEnQuarantaine)) throw erreur;
        throw refus(`La base « ${base} » vient d'être ouverte par une application : rien n'a été fait.`);
      });
    }
    const sha256 = await empreinteDuContenu(client);
    if (etat !== null && (etat.etape !== 'restauration' || etat.sha256 !== sha256)) {
      throw refus(
        `La base « ${base} » porte une marque de reprise incomplète ou d’un autre contenu : rien n'a été fait. Refaites la restauration dans une base vierge.`,
      );
    }
    if (!options.essai) {
      if (etat === null) await marquerReprisePostgres(client, base, 'restauration', sha256);
      await marquerReprisePostgres(client, base, 'integrite', sha256);
    }
    return { sha256, dejaFait: false };
  } finally {
    await client.end().catch(() => {});
  }
}
