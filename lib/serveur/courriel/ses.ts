/**
 * Adaptateur Amazon SES (API v2). Il ne s’active que si RUNAX_SES_ACTIF=true. Les tests injectent fetch :
 * aucun appel réel n’est fait dans la suite.
 */
import { extraireAdresse } from './controles';
import { hoteApiSes, type ConfigurationSes } from './configuration-ses';
import { signerRequeteAws } from './signature-aws';
import { ErreurEnvoiCourriel, type EnvoiCourriel, type MessageCourriel } from './types';

export type FetchSes = (url: string, init: RequestInit) => Promise<Response>;

export interface OptionsEnvoiSes {
  fetch?: FetchSes;
  horloge?: () => Date;
}

function corpsSes(expediteur: string, message: MessageCourriel): string {
  return JSON.stringify({
    FromEmailAddress: expediteur,
    Destination: { ToAddresses: [message.a] },
    Content: {
      Simple: {
        Subject: { Data: message.sujet, Charset: 'UTF-8' },
        Body: {
          Text: { Data: message.texte, Charset: 'UTF-8' },
          ...(message.html ? { Html: { Data: message.html, Charset: 'UTF-8' } } : {}),
        },
      },
    },
  });
}

/** Adaptateur SES. Refuse d’être construit si la configuration est inactive. */
export function creerEnvoiSes(
  config: ConfigurationSes,
  expediteur: string,
  options: OptionsEnvoiSes = {},
): EnvoiCourriel {
  if (!config.actif || !config.accessKeyId || !config.secretAccessKey) {
    throw new ErreurEnvoiCourriel('SES inactif : aucun envoi.');
  }
  if (!extraireAdresse(expediteur)) {
    throw new ErreurEnvoiCourriel('Expéditeur SES invalide : aucun envoi.');
  }
  const fetchSes = options.fetch ?? fetch;
  const hote = hoteApiSes(config.region);
  const chemin = '/v2/email/outbound-emails';
  return {
    mode: 'ses',
    async envoyer(message) {
      const corps = corpsSes(expediteur, message);
      const entetes = signerRequeteAws({
        methode: 'POST',
        hote,
        chemin,
        corps,
        region: config.region,
        service: 'ses',
        identifiants: {
          accessKeyId: config.accessKeyId!,
          secretAccessKey: config.secretAccessKey!,
          sessionToken: config.sessionToken,
        },
        instant: options.horloge?.() ?? new Date(),
      });
      let reponse: Response;
      try {
        reponse = await fetchSes(`https://${hote}${chemin}`, { method: 'POST', headers: entetes, body: corps });
      } catch {
        throw new ErreurEnvoiCourriel('Échec de l’envoi SES.', 'SES_RESEAU');
      }
      if (!reponse.ok) {
        throw new ErreurEnvoiCourriel(`Échec de l’envoi SES (réponse ${reponse.status}).`, `ses-${reponse.status}`);
      }
      let identifiant = `ses-${Date.now()}`;
      try {
        const json = (await reponse.json()) as { MessageId?: unknown };
        if (typeof json.MessageId === 'string' && json.MessageId !== '') identifiant = json.MessageId;
      } catch {
        // La réponse peut être vide : l’identifiant local suffit, sans citer le destinataire.
      }
      return { identifiant };
    },
  };
}
