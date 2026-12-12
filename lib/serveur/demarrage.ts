/**
 * Contrôles exécutés une fois au démarrage du serveur (instrumentation.ts). Une configuration de courriel invalide
 * arrête le serveur : mieux vaut ne pas démarrer que d'envoyer au mauvais endroit, ou de croire envoyer.
 *
 * Aucune variable ne permet de sauter ce contrôle. Next.js 16.5.1 n'appelle pas register() pendant `next build`
 * (vérifié le 12 décembre 2026) : la compilation n'est donc pas concernée.
 */
import { ErreurConfigurationCourriel, lireConfigurationCourriel } from './courriel/configuration';

type Env = Record<string, string | undefined>;
type Journal = Pick<Console, 'error' | 'warn'>;

export function verifierDemarrage(
  env: Env = process.env,
  arreter: (code: number) => void = (code) => process.exit(code),
  journal: Journal = console,
): void {
  try {
    const config = lireConfigurationCourriel(env);
    if (config.mode === 'console' && env.NODE_ENV === 'production') {
      journal.warn('[démarrage] Courriels en mode console : aucun message ne part (environnement hors production).');
    }
  } catch (erreur) {
    if (!(erreur instanceof ErreurConfigurationCourriel)) throw erreur;
    journal.error(`[démarrage] Configuration des courriels refusée : ${erreur.message}`);
    arreter(1);
  }
}
