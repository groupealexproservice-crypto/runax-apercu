/**
 * Point d'entrée de l'envoi des courriels. Le code applicatif appelle envoiCourriel().envoyer(message) et ne connaît
 * pas le fournisseur. La configuration est validée au démarrage du serveur (instrumentation.ts).
 */
import { lireConfigurationCourriel, type ConfigurationCourriel } from './configuration';
import { creerEnvoiConsole } from './console';
import { avecControles } from './controles';
import { creerEnvoiSmtp } from './smtp';
import type { EnvoiCourriel } from './types';

export type { EnvoiCourriel, MessageCourriel, ResultatEnvoi } from './types';
export { ErreurEnvoiCourriel } from './types';

/** Construit l'adaptateur décrit par la configuration, enveloppé dans les contrôles communs. */
export function creerEnvoiCourriel(config: ConfigurationCourriel): EnvoiCourriel {
  const base = config.mode === 'smtp' ? creerEnvoiSmtp(config.smtp, config.expediteur) : creerEnvoiConsole();
  return avecControles(base, config.domainesAutorises);
}

let instance: EnvoiCourriel | undefined;

/** Service d'envoi de l'application, créé à la première utilisation depuis les variables d'environnement. */
export function envoiCourriel(): EnvoiCourriel {
  instance ??= creerEnvoiCourriel(lireConfigurationCourriel());
  return instance;
}
