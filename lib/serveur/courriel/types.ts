/**
 * Port d'envoi des courriels (décision D3). Le reste du code ne connaît que ce port : le fournisseur se change par la
 * configuration, sans réécriture. Le contenu d'un message n'est jamais journalisé.
 */

/** Un message à une seule personne. */
export interface MessageCourriel {
  /** Adresse du destinataire : une seule, jamais une liste. */
  a: string;
  sujet: string;
  /** Version texte, obligatoire : lisible par tous les logiciels de courriel. */
  texte: string;
  /** Version HTML facultative. */
  html?: string;
}

export interface ResultatEnvoi {
  /** Identifiant du message : Message-ID en SMTP, identifiant local sinon. */
  identifiant: string;
}

/** console : rien ne part (développement) ; memoire : messages gardés pour les tests ; smtp : envoi réel ou capteur ; ses : API Amazon SES, inactive par défaut. */
export type ModeCourriel = 'console' | 'memoire' | 'smtp' | 'ses';

export interface EnvoiCourriel {
  readonly mode: ModeCourriel;
  envoyer(message: MessageCourriel): Promise<ResultatEnvoi>;
}

/** Envoi refusé ou échoué. Le message d'erreur ne contient ni adresse, ni contenu, ni réponse brute du serveur. */
export class ErreurEnvoiCourriel extends Error {
  readonly code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = 'ErreurEnvoiCourriel';
    this.code = code;
  }
}
