/**
 * Configuration Amazon SES (décision D8). Désactivée par défaut : aucune clé, aucun envoi.
 * Les messages d’erreur nomment les variables, jamais leur valeur.
 *
 * Région permise : ca-central-1 (décision D3 déjà en vigueur pour SMTP). L’API SES est un second adaptateur ;
 * le mode SMTP vers SES reste celui de la production actuelle.
 */
import { ErreurConfigurationCourriel, lireEnvironnement, type Environnement } from './configuration';

export const REGION_SES_PRODUCTION = 'ca-central-1';

export interface ConfigurationSes {
  actif: boolean;
  environnement: Environnement;
  region: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  sessionToken?: string;
  topicSns?: string;
}

type Env = Record<string, string | undefined>;

function valeur(env: Env, nom: string): string | undefined {
  const brut = env[nom]?.trim();
  return brut ? brut : undefined;
}

function drapeau(env: Env, nom: string): boolean {
  const brut = valeur(env, nom)?.toLowerCase();
  if (brut === undefined || brut === 'false' || brut === '0') return false;
  if (brut === 'true' || brut === '1') return true;
  throw new ErreurConfigurationCourriel(`${nom} doit valoir true ou false.`);
}

/** Lit la configuration SES. Inactive par défaut. */
export function lireConfigurationSes(env: Env = process.env): ConfigurationSes {
  const environnement = lireEnvironnement(env);
  const actif = drapeau(env, 'RUNAX_SES_ACTIF');
  const region = valeur(env, 'RUNAX_SES_REGION') ?? REGION_SES_PRODUCTION;
  if (!/^[a-z]{2}-[a-z]+-\d$/.test(region)) {
    throw new ErreurConfigurationCourriel('RUNAX_SES_REGION n’est pas une région AWS valide.');
  }
  const accessKeyId = valeur(env, 'RUNAX_SES_ACCESS_KEY_ID');
  const secretAccessKey = valeur(env, 'RUNAX_SES_SECRET_ACCESS_KEY');
  const sessionToken = valeur(env, 'RUNAX_SES_SESSION_TOKEN');
  const topicSns = valeur(env, 'RUNAX_SES_SNS_TOPIC_ARN');

  if (!actif) {
    return { actif: false, environnement, region, topicSns };
  }

  if (environnement === 'production' && region !== REGION_SES_PRODUCTION) {
    throw new ErreurConfigurationCourriel('En production, RUNAX_SES_REGION doit être ca-central-1 (décision D3).');
  }
  if (!accessKeyId || !secretAccessKey) {
    throw new ErreurConfigurationCourriel(
      'RUNAX_SES_ACTIF=true exige RUNAX_SES_ACCESS_KEY_ID et RUNAX_SES_SECRET_ACCESS_KEY.',
    );
  }
  return { actif: true, environnement, region, accessKeyId, secretAccessKey, sessionToken, topicSns };
}

/** Point d’accès de l’API SES v2 pour une région. */
export function hoteApiSes(region: string): string {
  return `email.${region}.amazonaws.com`;
}
