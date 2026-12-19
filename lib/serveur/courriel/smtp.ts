import nodemailer, { type SMTPTransportOptions } from 'nodemailer';
import type { ConfigurationSmtp } from './configuration';
import { ErreurEnvoiCourriel, type EnvoiCourriel } from './types';

/** Options du transport : chiffrement exigé selon la configuration, délais bornés, aucun accès fichier ou URL. */
export function optionsTransport(config: ConfigurationSmtp): SMTPTransportOptions {
  return {
    host: config.hote,
    port: config.port,
    secure: config.securite === 'tls',
    requireTLS: config.securite === 'starttls',
    ignoreTLS: config.securite === 'aucune',
    ...(config.utilisateur && config.motDePasse ? { auth: { user: config.utilisateur, pass: config.motDePasse } } : {}),
    tls: { minVersion: 'TLSv1.2' },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
    disableFileAccess: true,
    disableUrlAccess: true,
  };
}

/**
 * Adaptateur SMTP : sert au capteur local des essais et, en production, à Amazon SES (ca-central-1).
 * Le transport ne se connecte qu'au premier envoi.
 */
export function creerEnvoiSmtp(config: ConfigurationSmtp, expediteur: string): EnvoiCourriel {
  const transport = nodemailer.createTransport(optionsTransport(config));
  return {
    mode: 'smtp',
    async envoyer(message) {
      try {
        const info = await transport.sendMail({
          from: expediteur,
          to: message.a,
          subject: message.sujet,
          text: message.texte,
          ...(message.html ? { html: message.html } : {}),
        });
        return { identifiant: info.messageId };
      } catch (erreur) {
        // La réponse du serveur peut citer l'adresse : seuls les codes sont gardés.
        const { code, responseCode } = (erreur ?? {}) as { code?: unknown; responseCode?: unknown };
        const reponse = typeof responseCode === 'number' ? ` (réponse ${responseCode})` : '';
        throw new ErreurEnvoiCourriel(`Échec de l’envoi SMTP${reponse}.`, typeof code === 'string' ? code : undefined);
      }
    },
  };
}
