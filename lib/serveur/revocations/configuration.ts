/** Réglages du journal des révocations : ensemble ou pas du tout. Sans eux, l'application marche comme avant. */
import path from 'node:path';

export class ErreurConfigurationRevocations extends Error {}

export interface ConfigurationRevocations {
  cle: Buffer;
  /** Clés remplacées, de la plus récente à la plus ancienne. */
  precedentes: Buffer[];
  dossier: string;
  /** Un journal neuf peut être ouvert. Faux par défaut : une base et un témoin vides peuvent être ce qui reste d'un sinistre. */
  premiereActivation: boolean;
}

const ACCORD_PREMIERE_ACTIVATION = 'autorisee';

const BASE64_32_OCTETS = /^[A-Za-z0-9+/]{43}=$/;

export function lireConfigurationRevocations(
  env: Record<string, string | undefined> = process.env,
): ConfigurationRevocations | null {
  const cle = env.RUNAX_REVOCATIONS_CLE?.trim() ?? '';
  const dossier = env.RUNAX_REVOCATIONS_DOSSIER?.trim() ?? '';
  if (!cle && !dossier) return null;
  if (!cle || !dossier) {
    throw new ErreurConfigurationRevocations('RUNAX_REVOCATIONS_CLE et RUNAX_REVOCATIONS_DOSSIER vont ensemble.');
  }
  if (!BASE64_32_OCTETS.test(cle)) {
    throw new ErreurConfigurationRevocations('RUNAX_REVOCATIONS_CLE doit être une clé de 32 octets en base64.');
  }
  const precedentes = (env.RUNAX_REVOCATIONS_CLES_PRECEDENTES ?? '')
    .split(',')
    .map((c) => c.trim())
    .filter((c) => c !== '');
  if (
    !precedentes.every((c) => BASE64_32_OCTETS.test(c)) ||
    new Set([cle, ...precedentes]).size <= precedentes.length
  ) {
    throw new ErreurConfigurationRevocations(
      'RUNAX_REVOCATIONS_CLES_PRECEDENTES : des clés de 32 octets en base64, séparées par des virgules, sans répétition.',
    );
  }
  if (cle === env.RUNAX_SAUVEGARDE_CLE?.trim()) {
    throw new ErreurConfigurationRevocations('RUNAX_REVOCATIONS_CLE doit différer de la clé des sauvegardes.');
  }
  if (!path.isAbsolute(dossier)) {
    throw new ErreurConfigurationRevocations('RUNAX_REVOCATIONS_DOSSIER doit être un chemin absolu.');
  }
  const donnees = path.resolve(env.RUNAX_DATA_DIR?.trim() || '.donnees');
  const relatif = path.relative(donnees, path.resolve(dossier));
  if (relatif === '' || (!relatif.startsWith('..') && !path.isAbsolute(relatif))) {
    throw new ErreurConfigurationRevocations('Le témoin ne peut pas être rangé avec les données qu’il doit prouver.');
  }
  const activation = env.RUNAX_REVOCATIONS_PREMIERE_ACTIVATION?.trim() ?? '';
  if (activation !== '' && activation !== ACCORD_PREMIERE_ACTIVATION) {
    throw new ErreurConfigurationRevocations(
      `RUNAX_REVOCATIONS_PREMIERE_ACTIVATION vaut « ${ACCORD_PREMIERE_ACTIVATION} » ou rien.`,
    );
  }
  return {
    cle: Buffer.from(cle, 'base64'),
    precedentes: precedentes.map((c) => Buffer.from(c, 'base64')),
    dossier: path.resolve(dossier),
    premiereActivation: activation !== '',
  };
}
