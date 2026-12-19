import { randomUUID } from 'node:crypto';
import { domaineDe } from './controles';
import type { EnvoiCourriel } from './types';

/**
 * Adaptateur de développement : aucun message ne part. Le journal ne contient ni l'adresse complète ni le contenu,
 * qui peut porter un lien de réinitialisation : seulement le domaine du destinataire, le sujet et la taille.
 */
export function creerEnvoiConsole(journal: (ligne: string) => void = (ligne) => console.info(ligne)): EnvoiCourriel {
  return {
    mode: 'console',
    async envoyer(message) {
      const identifiant = `console-${randomUUID()}`;
      journal(
        `[courriel] mode console, aucun envoi : destinataire @${domaineDe(message.a)}, sujet « ${message.sujet} », ` +
          `${message.texte.length} caractères (${identifiant})`,
      );
      return { identifiant };
    },
  };
}
