import type { EnvoiCourriel, MessageCourriel } from './types';

export interface MessageGarde extends MessageCourriel {
  identifiant: string;
  recuLe: Date;
}

export interface EnvoiMemoire extends EnvoiCourriel {
  /** Messages reçus, du plus ancien au plus récent. */
  readonly messages: readonly MessageGarde[];
  vider(): void;
}

/** Adaptateur des tests unitaires : les messages restent en mémoire, rien ne part. */
export function creerEnvoiMemoire(): EnvoiMemoire {
  const messages: MessageGarde[] = [];
  let compteur = 0;
  return {
    mode: 'memoire',
    get messages() {
      return messages;
    },
    vider() {
      messages.length = 0;
    },
    async envoyer(message) {
      compteur += 1;
      const identifiant = `memoire-${compteur}`;
      messages.push({ ...message, identifiant, recuLe: new Date() });
      return { identifiant };
    },
  };
}
