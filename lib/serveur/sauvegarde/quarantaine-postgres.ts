/**
 * Verrou de reprise PostgreSQL, hors des tables restaurées et lié à la base entière.
 *
 * L'application consulte le catalogue (pas current_setting, qui est modifiable dans une session).
 * Une base qui n'est pas issue de notre procédure de restauration n'a pas de marqueur.
 * Une restauration place un marqueur avant pg_restore ; même après intégrité, le verrou reste en place.
 * Ce lot ne contient AUCUNE opération d'ouverture production.
 */
import type pg from 'pg';
import { ErreurSauvegarde } from './types';

const PREFIXE = 'runax.reprise_quarantaine=';
const PREFIXE_COMMENTAIRE = 'runax:reprise-quarantaine:';
const SHA = /^[a-f0-9]{64}$/;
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

export type EtatReprise = { etape: 'restauration' | 'integrite'; sha256: string } | { etape: 'inconnue' };

/** Lit l'entrée database/role=0 qui persiste même si un client avait une connexion déjà ouverte. */
export async function etatReprisePostgres(client: pg.ClientBase): Promise<EtatReprise | null> {
  const { rows } = await client.query<{ valeur: string | null; commentaire: string | null }>(
    `SELECT cfg.valeur, pg_catalog.shobj_description(d.oid, 'pg_database') AS commentaire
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
  if (rows.length !== 1) return { etape: 'inconnue' };
  const valeur = rows[0]?.valeur?.slice(PREFIXE.length) ?? null;
  const commentaire = rows[0]?.commentaire;
  const ancre = commentaire?.startsWith(PREFIXE_COMMENTAIRE) ? commentaire.slice(PREFIXE_COMMENTAIRE.length) : null;
  // La perte ou l'altération d'une seule des deux traces de base ne peut pas ouvrir la cible.
  if (valeur === null && ancre === null) return null;
  if (valeur === null || valeur !== ancre) return { etape: 'inconnue' };
  const trouve = /^(restauration|integrite):([a-f0-9]{64})$/.exec(valeur);
  if (!trouve || !trouve[2]) return { etape: 'inconnue' };
  return { etape: trouve[1] === 'integrite' ? 'integrite' : 'restauration', sha256: trouve[2] };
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

/** Marque la cible confirmée. Aucune donnée du patient ni secret n'entre dans le paramètre. */
export async function marquerReprisePostgres(
  client: pg.ClientBase,
  baseConfirmee: string,
  etape: 'restauration' | 'integrite',
  sha256: string,
): Promise<void> {
  if (!SHA.test(sha256)) throw new ErreurSauvegarde('Empreinte de reprise invalide.', 'integrite');
  const base = (await client.query<{ base: string }>('SELECT current_database() AS base')).rows[0]?.base;
  if (!base || base !== baseConfirmee) throw new ErreurSauvegarde('Cible de reprise non confirmée.', 'cible');
  if (etape === 'integrite') {
    const precedent = await etatReprisePostgres(client);
    if (precedent?.etape !== 'restauration' || precedent.sha256 !== sha256) {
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
  // Deux traces de catalogue distinctes : si une seule disparaît, l'autre bloque. Aucune donnée personnelle.
  const marque = `${etape}:${sha256}`;
  await client.query('BEGIN');
  try {
    await client.query(`ALTER DATABASE ${identifiant} SET runax.reprise_quarantaine TO '${marque}'`);
    await client.query(`COMMENT ON DATABASE ${identifiant} IS '${PREFIXE_COMMENTAIRE}${marque}'`);
    await client.query('COMMIT');
  } catch (erreur) {
    await client.query('ROLLBACK').catch(() => {});
    throw erreur;
  }
  const relu = await etatReprisePostgres(client);
  if (relu?.etape !== etape || relu.sha256 !== sha256) {
    throw new ErreurSauvegarde('Quarantaine de reprise non vérifiable : rien ne doit être exposé.', 'verification');
  }
}
