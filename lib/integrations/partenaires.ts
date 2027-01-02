/**
 * Connecteurs Garmin et COROS : configuration, fermée par défaut.
 * Les adresses Garmin viennent de la spécification OAuth PKCE publiée.
 * Les adresses COROS Partner API ne sont pas publiques : elles restent vides tant que l’accès partenaire n’est pas obtenu.
 * Aucun de ces connecteurs n’est déclaré opérationnel.
 */

type Env = Record<string, string | undefined>;

export const PARTENAIRES = ['garmin', 'coros'] as const;
export type Partenaire = (typeof PARTENAIRES)[number];

export const PALIERS_GARMIN = ['starter', 'enterprise'] as const;
export type PalierGarmin = (typeof PALIERS_GARMIN)[number];

/** Points publiés dans la spécification OAuth 2.0 PKCE du Garmin Connect Developer Program. */
export const GARMIN_OAUTH = {
  autorisation: 'https://connect.garmin.com/oauth2Confirm',
  jeton: 'https://connectapi.garmin.com/di-oauth2-service/oauth/token',
  utilisateur: 'https://apis.garmin.com/wellness-api/rest/user/id',
  permissions: 'https://apis.garmin.com/wellness-api/rest/user/permissions',
  retrait: 'https://apis.garmin.com/wellness-api/rest/user/registration',
} as const;

export interface ConfigPartenaire {
  partenaire: Partenaire;
  actif: boolean;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  secretWebhook: string;
  palierGarmin: PalierGarmin | null;
  urlAutorisation: string;
  urlJeton: string;
  urlRenouvellement: string;
  urlRetrait: string;
}

function texte(env: Env, nom: string): string {
  return (env[nom] ?? '').trim();
}

function actif(env: Env, nom: string): boolean {
  return texte(env, nom).toLowerCase() === 'true';
}

function palierGarmin(env: Env): PalierGarmin | null {
  const valeur = texte(env, 'RUNAX_GARMIN_PALIER').toLowerCase();
  return valeur === 'starter' || valeur === 'enterprise' ? valeur : null;
}

export function estPartenaire(nom: unknown): nom is Partenaire {
  return (PARTENAIRES as readonly unknown[]).includes(nom);
}

export function lireConfigPartenaire(partenaire: Partenaire, env: Env = process.env): ConfigPartenaire {
  if (partenaire === 'garmin') {
    return {
      partenaire,
      actif: actif(env, 'RUNAX_GARMIN_ACTIF'),
      clientId: texte(env, 'RUNAX_GARMIN_CLIENT_ID'),
      clientSecret: texte(env, 'RUNAX_GARMIN_CLIENT_SECRET'),
      redirectUri: texte(env, 'RUNAX_GARMIN_REDIRECT_URI'),
      secretWebhook: texte(env, 'RUNAX_GARMIN_WEBHOOK_SECRET'),
      palierGarmin: palierGarmin(env),
      urlAutorisation: GARMIN_OAUTH.autorisation,
      urlJeton: GARMIN_OAUTH.jeton,
      urlRenouvellement: GARMIN_OAUTH.jeton,
      urlRetrait: GARMIN_OAUTH.retrait,
    };
  }
  return {
    partenaire,
    actif: actif(env, 'RUNAX_COROS_ACTIF'),
    clientId: texte(env, 'RUNAX_COROS_CLIENT_ID'),
    clientSecret: texte(env, 'RUNAX_COROS_CLIENT_SECRET'),
    redirectUri: texte(env, 'RUNAX_COROS_REDIRECT_URI'),
    secretWebhook: texte(env, 'RUNAX_COROS_WEBHOOK_SECRET'),
    palierGarmin: null,
    urlAutorisation: texte(env, 'RUNAX_COROS_URL_AUTORISATION'),
    urlJeton: texte(env, 'RUNAX_COROS_URL_JETON'),
    urlRenouvellement: texte(env, 'RUNAX_COROS_URL_RENOUVELLEMENT'),
    urlRetrait: texte(env, 'RUNAX_COROS_URL_RETRAIT'),
  };
}

function urlHttps(valeur: string): boolean {
  try {
    const url = new URL(valeur);
    return url.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Pourquoi ce partenaire ne peut pas s’ouvrir ; null s’il est éteint ou prêt. */
export function refusPartenaire(partenaire: Partenaire, env: Env = process.env): string | null {
  const config = lireConfigPartenaire(partenaire, env);
  if (!config.actif) return null;
  const prefixe = partenaire === 'garmin' ? 'RUNAX_GARMIN' : 'RUNAX_COROS';
  if (config.clientId === '' || config.clientSecret === '' || config.redirectUri === '') {
    return `${prefixe}_ACTIF=true exige ${prefixe}_CLIENT_ID, ${prefixe}_CLIENT_SECRET et ${prefixe}_REDIRECT_URI.`;
  }
  if (!urlHttps(config.redirectUri) && !config.redirectUri.startsWith('http://localhost')) {
    return `${prefixe}_REDIRECT_URI doit être en https, ou http://localhost hors production.`;
  }
  if (config.secretWebhook.length < 32) {
    return `${prefixe}_WEBHOOK_SECRET doit compter au moins 32 caractères.`;
  }
  if (texte(env, 'RUNAX_CLE_CONNECTEURS') === '') {
    return 'RUNAX_CLE_CONNECTEURS manque : les jetons ne peuvent pas être chiffrés.';
  }
  if (partenaire === 'garmin' && config.palierGarmin === null) {
    return 'RUNAX_GARMIN_PALIER doit valoir starter ou enterprise.';
  }
  if (partenaire === 'coros') {
    const urls = [config.urlAutorisation, config.urlJeton, config.urlRenouvellement, config.urlRetrait];
    if (urls.some((url) => url === '')) {
      return 'COROS : les URL Partner API sont en attente de l’accès partenaire (RUNAX_COROS_URL_*).';
    }
    if (urls.some((url) => !urlHttps(url))) {
      return 'COROS : chaque RUNAX_COROS_URL_* doit être une adresse https fournie après l’accès partenaire.';
    }
  }
  return null;
}

export function partenaireOuvert(partenaire: Partenaire, env: Env = process.env): boolean {
  return lireConfigPartenaire(partenaire, env).actif && refusPartenaire(partenaire, env) === null;
}

export function refusConnecteursPartenaires(env: Env = process.env): string | null {
  for (const partenaire of PARTENAIRES) {
    const refus = refusPartenaire(partenaire, env);
    if (refus !== null) return refus;
  }
  return null;
}
