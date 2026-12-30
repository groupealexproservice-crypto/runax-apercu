/** Réglages du journal des révocations : ensemble ou pas du tout. Sans eux, l'application marche comme avant. */
import path from 'node:path';
import { AGE_MAX_ANCRE_MS, lireAncres, type Ancre } from './ancres';

export class ErreurConfigurationRevocations extends Error {}

export interface ConfigurationRevocations {
  cle: Buffer;
  /** Clés remplacées, de la plus récente à la plus ancienne. */
  precedentes: Buffer[];
  dossier: string;
  /** Un journal neuf peut être ouvert. Faux par défaut : une base et un témoin vides peuvent être ce qui reste d'un sinistre. */
  premiereActivation: boolean;
  /** Ancre gardée dans les réglages, hors de la base et du témoin : le journal doit la contenir. */
  ancre: Ancre | null;
  /** Au-delà de cet âge, l'ancre est périmée et la base reste fermée. */
  ageMaxAncreMs: number;
}

/** Une autorisation oubliée dans les réglages ne doit pas ressortir un jour de sinistre : elle vaut deux jours. */
const DUREE_AUTORISATION_MS = 48 * 60 * 60 * 1000;
const JOUR = /^\d{4}-\d{2}-\d{2}$/;

/** Deux battements au moins ; trois jours au plus : une limite plus longue éteindrait le contrôle sans le dire. */
const AGE_ANCRE_HEURES = { min: 2, max: 72 };
const HEURE_MS = 60 * 60 * 1000;

const BASE64_32_OCTETS = /^[A-Za-z0-9+/]{43}=$/;

export function lireConfigurationRevocations(
  env: Record<string, string | undefined> = process.env,
  maintenant: Date = new Date(),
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
  const depuis = maintenant.getTime() - Date.parse(`${activation}T00:00:00.000Z`);
  if (activation !== '' && (!JOUR.test(activation) || Number.isNaN(depuis))) {
    throw new ErreurConfigurationRevocations(
      'RUNAX_REVOCATIONS_PREMIERE_ACTIVATION est la date du jour (UTC), comme 2026-12-28, ou rien.',
    );
  }
  const texteAncre = env.RUNAX_REVOCATIONS_ANCRE?.trim() ?? '';
  const { ancres } = lireAncres(texteAncre);
  if (texteAncre !== '' && ancres.length !== 1) {
    throw new ErreurConfigurationRevocations(
      'RUNAX_REVOCATIONS_ANCRE est une ligne « runax:revocations-ancre … » du journal du serveur, entière, ou rien.',
    );
  }
  const texteAge = env.RUNAX_REVOCATIONS_ANCRE_AGE_MAX_HEURES?.trim() ?? '';
  const heures = texteAge === '' ? AGE_MAX_ANCRE_MS / HEURE_MS : Number(texteAge);
  if (!Number.isInteger(heures) || heures < AGE_ANCRE_HEURES.min || heures > AGE_ANCRE_HEURES.max) {
    throw new ErreurConfigurationRevocations(
      `RUNAX_REVOCATIONS_ANCRE_AGE_MAX_HEURES est un nombre entier d’heures, de ${AGE_ANCRE_HEURES.min} à ${AGE_ANCRE_HEURES.max}, ou rien.`,
    );
  }
  return {
    ancre: ancres[0] ?? null,
    ageMaxAncreMs: heures * HEURE_MS,
    cle: Buffer.from(cle, 'base64'),
    precedentes: precedentes.map((c) => Buffer.from(c, 'base64')),
    dossier: path.resolve(dossier),
    premiereActivation: depuis >= 0 && depuis < DUREE_AUTORISATION_MS,
  };
}
