/**
 * Point d'entrée de l'envoi des courriels. Le code applicatif appelle envoiCourriel().envoyer(message) et ne connaît
 * pas le fournisseur. La configuration est validée au démarrage du serveur (instrumentation.ts).
 */
import { lireConfigurationCourriel, type ConfigurationCourriel } from './configuration';
import { creerEnvoiConsole } from './console';
import { avecControles } from './controles';
import { identiteLegaleComplete } from './identite-legale';
import { creerEnvoiSmtp } from './smtp';
import { ErreurEnvoiCourriel, type EnvoiCourriel } from './types';

export type { EnvoiCourriel, MessageCourriel, ResultatEnvoi } from './types';
export { ErreurEnvoiCourriel } from './types';

/** En production, un envoi SMTP réel est refusé tant que l’identité légale n’est pas fournie (D8). */
function avecIdentiteLegale(base: EnvoiCourriel, production: boolean): EnvoiCourriel {
  if (!production || base.mode === 'console' || base.mode === 'memoire') return base;
  return {
    mode: base.mode,
    async envoyer(message) {
      if (!identiteLegaleComplete()) {
        throw new ErreurEnvoiCourriel('Envoi réel bloqué : identité légale incomplète.');
      }
      return base.envoyer(message);
    },
  };
}

/** Construit l'adaptateur décrit par la configuration, enveloppé dans les contrôles communs. */
export function creerEnvoiCourriel(config: ConfigurationCourriel): EnvoiCourriel {
  const base = config.mode === 'smtp' ? creerEnvoiSmtp(config.smtp, config.expediteur) : creerEnvoiConsole();
  return avecIdentiteLegale(avecControles(base, config.domainesAutorises), config.environnement === 'production');
}

let instance: EnvoiCourriel | undefined;

/** Service d'envoi de l'application, créé à la première utilisation depuis les variables d'environnement. */
export function envoiCourriel(): EnvoiCourriel {
  instance ??= creerEnvoiCourriel(lireConfigurationCourriel());
  return instance;
}
