import type { Locale } from '@/lib/i18n/locales';
import { getT, type MessageKey } from '@/lib/i18n/messages';

type Variables = Record<string, string | number>;

/** Code d'une erreur s'il en a la forme, null sinon : un journal ne recopie jamais une valeur inattendue. */
export function codeDe(erreur: unknown): string | null {
  const { code } = (erreur ?? {}) as { code?: unknown };
  return typeof code === 'string' && /^[\w-]{1,32}$/.test(code) ? code : null;
}

/** Nom et code d'une erreur, pour les journaux : son message peut citer des valeurs de la base, il n'y figure jamais. */
export function natureDe(erreur: unknown): string {
  const { name } = (erreur ?? {}) as { name?: unknown };
  return [typeof name === 'string' ? name : 'erreur', codeDe(erreur)].filter(Boolean).join(' ');
}

/**
 * Une indisponibilité reconnue à l'acquisition d'une connexion PostgreSQL.
 * Seul l'adaptateur, à la frontière de pool.connect(), crée cette erreur pour les erreurs non codées du pilote.
 * La cause originale est conservée ; aucun code SQLSTATE ou de transport artificiel n'est attribué.
 */
export class ErreurAcquisitionPostgres extends Error {
  override name = 'ErreurAcquisitionPostgres';

  constructor(cause: Error) {
    // Libellé exact déjà filtré par l'adaptateur, conservé pour les outils de mesure du pool.
    super(cause.message, { cause });
  }
}

/** Perte de transport non codée signalée par un client PostgreSQL emprunté.
 * Une transaction commencée peut avoir été validée : cette classe ne garantit jamais l'absence d'écriture. */
export class ErreurConnexionPostgres extends Error {
  override name = 'ErreurConnexionPostgres';

  constructor(cause: Error) {
    super(cause.message, { cause });
  }
}

/**
 * Erreur attendue (règle métier violée) : son message peut être montré à la personne. `message` est en français
 * (journaux, tests) ; une erreur créée avec traduite() porte aussi la clé de son texte (messages/*.json), que
 * l'action affiche dans la langue de la page avec dans().
 */
export class ErreurMetier extends Error {
  /** Clé du message traduit ; null pour un message qui n'existe qu'en français. */
  readonly cle: MessageKey | null;
  readonly variables: Variables | undefined;

  constructor(message: string, traduction?: { cle: MessageKey; variables?: Variables }) {
    super(message);
    this.name = 'ErreurMetier';
    this.cle = traduction?.cle ?? null;
    this.variables = traduction?.variables;
  }

  /** Erreur au message traduit : son texte français dans `message`, sa clé pour les autres langues. */
  static traduite(cle: MessageKey, variables?: Variables): ErreurMetier {
    return new ErreurMetier(getT('fr')(cle, variables), { cle, variables });
  }

  /** Message à montrer dans cette langue ; en français si l'erreur n'est pas traduite. */
  dans(langue: Locale): string {
    return this.cle === null ? this.message : getT(langue)(this.cle, this.variables);
  }
}
