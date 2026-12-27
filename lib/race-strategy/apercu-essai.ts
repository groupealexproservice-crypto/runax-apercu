import 'server-only';

import type { UsagerConnecte } from '@/lib/serveur/vue';

type Env = Readonly<Record<string, string | undefined>>;
type Compte = Pick<UsagerConnecte, 'pseudo' | 'courriel' | 'adresseConfirmee' | 'politiqueAJour' | 'estAdmin'>;

function environnementDeParcours(env: Env): boolean {
  // NODE_ENV=production est utilisé par next start dans le harnais. L'environnement applicatif doit être
  // explicitement essai ; aucune activation implicite, aucune configuration hébergée.
  if (env.RUNAX_ENVIRONNEMENT !== 'essai' || env.RUNAX_RACE_ESSAI !== '1') return false;
  if (env.NEXT_PUBLIC_INDEXABLE !== undefined && env.NEXT_PUBLIC_INDEXABLE !== 'false') return false;
  if (env.CURSOR_APP_ID || env.DATABASE_URL) return false;
  if (env.RUNAX_DATA_DIR !== '.donnees-e2e' && env.RUNAX_DATA_DIR !== '.donnees-e2e/langues') return false;
  if (
    env.RUNAX_COURRIEL_DOMAINES_AUTORISES !== 'example.test' ||
    env.RUNAX_COURRIEL_MODE !== 'smtp' ||
    env.RUNAX_SMTP_HOTE !== '127.0.0.1' ||
    env.RUNAX_SMTP_SECURITE !== 'aucune'
  )
    return false;
  if (env.RUNAX_STOCKAGE === 'postgres') {
    // Base jetable du workflow de parcours existant, pas une URL arbitraire ni un serveur hébergé.
    return env.RUNAX_DATABASE_URL === 'postgres://postgres@localhost:5432/runax_e2e';
  }
  return (env.RUNAX_STOCKAGE === undefined || env.RUNAX_STOCKAGE === 'json') && env.RUNAX_DATABASE_URL === undefined;
}

/** Appelée uniquement avec le principal authentifié côté serveur ; ne transmet aucun champ de compte au composant. */
export function apercuObjectifAutoriseEnEssai(compte: Compte | null, env: Env = process.env): boolean {
  if (!environnementDeParcours(env) || !compte) return false;
  const pseudoFictif = /^test-race-[a-f0-9]{12}$/.test(compte.pseudo);
  return (
    pseudoFictif &&
    compte.courriel === `${compte.pseudo}@example.test` &&
    compte.adresseConfirmee === true &&
    compte.politiqueAJour === true &&
    compte.estAdmin === false
  );
}
