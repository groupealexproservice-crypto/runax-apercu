/**
 * Verrou de reprise PostgreSQL, hors des tables restaurées et lié à la base entière.
 *
 * L'application consulte le catalogue (pas current_setting, qui est modifiable dans une session).
 * Une base ordinaire n'a aucune marque. Une restauration les pose avant pg_restore ; même après intégrité, elles restent.
 * Ce lot ne contient AUCUNE opération d'ouverture production.
 *
 * Trois marques disent la même chose. Le réglage et le commentaire de la base vivent dans le catalogue commun du serveur :
 * ils suivent la base renommée, mais pas une copie d'elle (CREATE DATABASE … TEMPLATE, pg_dump). Le commentaire du schéma
 * « public » est dans la base : ces copies l'emportent. Une seule marque suffit à fermer ; il faut toutes celles qui ont été
 * écrites, égales, pour reprendre. PostgreSQL 15 et suivants réservent le réglage à un superutilisateur : chez un hébergeur,
 * les deux commentaires s'écrivent seuls, et le disent.
 */
import type pg from 'pg';
import { ErreurSauvegarde } from './types';

const PREFIXE = 'runax.reprise_quarantaine=';
const PREFIXE_COMMENTAIRE = 'runax:reprise-quarantaine:';
const SHA = /^[a-f0-9]{64}$/;
/** Fin des deux commentaires quand le réglage n'a pas pu être écrit : son absence est alors attendue. */
const SANS_REGLAGE = ':sans-reglage';
const MARQUE = new RegExp(`^(restauration|integrite):([a-f0-9]{64})(${SANS_REGLAGE})?$`);
// Couple réservé à la reprise, distinct des verrous métier. PostgreSQL les scope par DB.
const VERROU_REPRISE = [847_013_224, 1_317_316_112] as const;

/** Toute transaction applicative est incompatible avec une restauration en cours. */
export async function exigerVerrouLectureReprise(client: pg.ClientBase): Promise<void> {
  const { rows } = await client.query<{ acquis: boolean }>(
    'SELECT pg_try_advisory_xact_lock_shared($1::int, $2::int) AS acquis',
    [...VERROU_REPRISE],
  );
  if (rows[0]?.acquis !== true) throw new ErreurBaseEnQuarantaine();
}

/** Verrou de session exclusif, tenu par le client de restauration jusqu'à sa fermeture. */
export async function exigerVerrouRestauration(client: pg.ClientBase): Promise<void> {
  const { rows } = await client.query<{ acquis: boolean }>('SELECT pg_try_advisory_lock($1::int, $2::int) AS acquis', [
    ...VERROU_REPRISE,
  ]);
  if (rows[0]?.acquis !== true) throw new ErreurBaseEnQuarantaine();
}

/** Garde la base hors restauration durant l'instantané entier et le pg_dump. */
export async function exigerVerrouSauvegarde(client: pg.ClientBase): Promise<void> {
  const { rows } = await client.query<{ acquis: boolean }>(
    'SELECT pg_try_advisory_lock_shared($1::int, $2::int) AS acquis',
    [...VERROU_REPRISE],
  );
  if (rows[0]?.acquis !== true) throw new ErreurBaseEnQuarantaine();
}

/** `restauration` : pg_restore n'a pas fini. `integrite` : la copie est vérifiée. */
export type EtapeReprise = 'restauration' | 'integrite';
export type EtatReprise = { etape: EtapeReprise; sha256: string } | { etape: 'inconnue' };

/** Ce que dit chaque marque ; null si elle est absente. */
interface Marques {
  reglage: string | null;
  base: string | null;
  schema: string | null;
}

function sansPrefixe(texte: string | null | undefined, prefixe: string): string | null {
  return texte?.startsWith(prefixe) ? texte.slice(prefixe.length) : null;
}

/** Lit l'entrée database/role=0 qui persiste même si un client avait une connexion déjà ouverte. */
async function lireMarques(client: pg.ClientBase): Promise<Marques | null> {
  const { rows } = await client.query<Record<'valeur' | 'commentaire' | 'schema_public', string | null>>(
    `SELECT cfg.valeur, pg_catalog.shobj_description(d.oid, 'pg_database') AS commentaire,
            (SELECT pg_catalog.obj_description(n.oid, 'pg_namespace') FROM pg_catalog.pg_namespace AS n
              WHERE n.nspname = 'public') AS schema_public
       FROM pg_catalog.pg_database AS d
       LEFT JOIN LATERAL (
         SELECT cfg.valeur FROM pg_catalog.pg_db_role_setting AS s
         CROSS JOIN LATERAL unnest(s.setconfig) AS cfg(valeur)
         WHERE s.setdatabase = d.oid AND s.setrole = 0
           AND left(cfg.valeur, length($1::text)) = $1::text
       ) AS cfg ON true
       WHERE d.datname = current_database()`,
    [PREFIXE],
  );
  const [ligne] = rows;
  if (rows.length !== 1 || !ligne) return null;
  return {
    reglage: sansPrefixe(ligne.valeur, PREFIXE),
    base: sansPrefixe(ligne.commentaire, PREFIXE_COMMENTAIRE),
    // Le commentaire d'origine du schéma (« standard public schema ») n'est pas une marque.
    schema: sansPrefixe(ligne.schema_public, PREFIXE_COMMENTAIRE),
  };
}

/** Ce que disent ensemble le réglage et le commentaire de la base ; null s'ils se contredisent. */
function lireEtat({ reglage, base }: Marques): { etape: EtapeReprise; sha256: string } | null {
  const trouve = MARQUE.exec(base ?? '');
  if (!trouve?.[2] || reglage !== (trouve[3] ? null : base)) return null;
  return { etape: trouve[1] as EtapeReprise, sha256: trouve[2] };
}

export async function etatReprisePostgres(client: pg.ClientBase): Promise<EtatReprise | null> {
  const marques = await lireMarques(client);
  if (marques === null) return { etape: 'inconnue' };
  if (marques.reglage === null && marques.base === null && marques.schema === null) return null;
  // La perte ou l'altération d'une seule marque attendue ne peut pas ouvrir la cible.
  return (marques.schema === marques.base ? lireEtat(marques) : null) ?? { etape: 'inconnue' };
}

export class ErreurBaseEnQuarantaine extends Error {
  override name = 'ErreurBaseEnQuarantaine';
  constructor() {
    super('Base restaurée en quarantaine : réconciliation vérifiable requise.');
  }
}

/** Aucune lecture applicative ni transaction ne passe sur une cible restaurée, même intègre. */
export async function exigerBaseOuverte(client: pg.ClientBase): Promise<void> {
  if ((await etatReprisePostgres(client)) !== null) throw new ErreurBaseEnQuarantaine();
}

/** Accès restreint aux opérations de reprise sur un instantané dont l'intégrité a réellement été contrôlée. */
export async function exigerRepriseIntegre(client: pg.ClientBase, sha256?: string): Promise<void> {
  const etat = await etatReprisePostgres(client);
  if (etat?.etape !== 'integrite' || (sha256 !== undefined && etat.sha256 !== sha256)) {
    throw new ErreurBaseEnQuarantaine();
  }
}

/** Joue une commande dans la transaction en cours ; faux si le rôle n'en a pas le droit, la transaction reste utilisable. */
async function permis(client: pg.ClientBase, sql: string): Promise<boolean> {
  await client.query('SAVEPOINT droit');
  try {
    await client.query(sql);
    return true;
  } catch (erreur) {
    if ((erreur as { code?: unknown }).code !== '42501') throw erreur;
    await client.query('ROLLBACK TO SAVEPOINT droit');
    return false;
  }
}

/** Marque la cible confirmée. Aucune donnée du patient ni secret n'entre dans le paramètre. */
export async function marquerReprisePostgres(
  client: pg.ClientBase,
  baseConfirmee: string,
  etape: EtapeReprise,
  sha256: string,
): Promise<void> {
  if (!SHA.test(sha256)) throw new ErreurSauvegarde('Empreinte de reprise invalide.', 'integrite');
  const base = (await client.query<{ base: string }>('SELECT current_database() AS base')).rows[0]?.base;
  if (!base || base !== baseConfirmee) throw new ErreurSauvegarde('Cible de reprise non confirmée.', 'cible');
  if (etape === 'integrite') {
    // pg_restore a pu remettre au schéma « public » le commentaire d'origine : le réglage et le commentaire de la base font foi.
    const marques = await lireMarques(client);
    const avant = marques && lireEtat(marques);
    if (avant?.etape !== 'restauration' || avant.sha256 !== sha256) {
      throw new ErreurSauvegarde('Marqueur de reprise absent ou incohérent.', 'verification');
    }
  }
  const commentaire = (
    await client.query<{ commentaire: string | null }>(
      "SELECT pg_catalog.shobj_description(oid, 'pg_database') AS commentaire FROM pg_catalog.pg_database WHERE datname = current_database()",
    )
  ).rows[0]?.commentaire;
  if (commentaire !== null && commentaire !== undefined && !commentaire.startsWith(PREFIXE_COMMENTAIRE)) {
    throw new ErreurSauvegarde('Commentaire de base existant : quarantaine non écrite, cible refusée.', 'cible');
  }
  const identifiant = `"${base.replaceAll('"', '""')}"`;
  // Traces distinctes : si une seule reste, elle bloque. Aucune donnée personnelle.
  await client.query('BEGIN');
  try {
    const regle = await permis(
      client,
      `ALTER DATABASE ${identifiant} SET runax.reprise_quarantaine TO '${etape}:${sha256}'`,
    );
    const marque = `${etape}:${sha256}${regle ? '' : SANS_REGLAGE}`;
    await client.query(`COMMENT ON DATABASE ${identifiant} IS '${PREFIXE_COMMENTAIRE}${marque}'`);
    await client.query(`COMMENT ON SCHEMA public IS '${PREFIXE_COMMENTAIRE}${marque}'`);
    await client.query('COMMIT');
  } catch (erreur) {
    await client.query('ROLLBACK').catch(() => {});
    // 42501 : droit insuffisant ; 3F000 : schéma absent. Sans marque dans la base elle-même, une recopie s'ouvrirait.
    const code = (erreur as { code?: unknown }).code;
    if (code === '42501' || code === '3F000') {
      throw new ErreurSauvegarde(
        'La quarantaine ne peut pas être inscrite : le rôle de la connexion doit être propriétaire de la base et de son schéma « public ».',
        'cible',
      );
    }
    throw erreur;
  }
  const relu = await etatReprisePostgres(client);
  if (relu?.etape !== etape || relu.sha256 !== sha256) {
    throw new ErreurSauvegarde('Quarantaine de reprise non vérifiable : rien ne doit être exposé.', 'verification');
  }
}
