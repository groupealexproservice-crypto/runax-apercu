/**
 * Configuration de l'envoi des courriels, lue dans les variables d'environnement (décisions D3 et D16).
 *
 * - Hors production : mode console par défaut, rien ne part. Le mode smtp exige une liste blanche de domaines
 *   destinataires (par exemple example.test) : aucun message d'essai ne peut atteindre une vraie personne.
 * - En production (RUNAX_ENVIRONNEMENT=production) : mode smtp obligatoire, vers Amazon SES dans la région
 *   ca-central-1 (Montréal) seulement, chiffré et authentifié, sans liste blanche, depuis un sous-domaine dédié du
 *   domaine principal de la plateforme (lib/plateforme.ts), jamais depuis le domaine principal lui-même. Toute autre
 *   configuration est refusée et le serveur ne démarre pas (lib/serveur/demarrage.ts).
 *
 * Les messages d'erreur nomment les variables, jamais leur valeur.
 */
import { MARQUE } from '@/lib/ecosysteme/marque';
import { ErreurConfigurationPlateforme, lireIdentitePlateforme, sousDomaineStrict } from '@/lib/plateforme';
import { domaineDe, extraireAdresse } from './controles';

export const ENVIRONNEMENTS = ['developpement', 'essai', 'production'] as const;
export type Environnement = (typeof ENVIRONNEMENTS)[number];

export const SECURITES_SMTP = ['starttls', 'tls', 'aucune'] as const;
export type SecuriteSmtp = (typeof SECURITES_SMTP)[number];

/** Hôtes SMTP permis en production : Amazon SES, région Canada (Centre), à Montréal (décision D3, 12 décembre 2026). */
export const HOTES_SMTP_PRODUCTION: readonly string[] = ['email-smtp.ca-central-1.amazonaws.com'];

const EXPEDITEUR_ESSAI = `${MARQUE} (essai) <ne-pas-repondre@example.test>`;
const PORT_PAR_DEFAUT: Record<SecuriteSmtp, number> = { starttls: 587, tls: 465, aucune: 25 };

export interface ConfigurationSmtp {
  hote: string;
  port: number;
  securite: SecuriteSmtp;
  utilisateur?: string;
  motDePasse?: string;
}

interface ConfigurationCommune {
  environnement: Environnement;
  /** Expéditeur affiché, par exemple « Nom du site <ne-pas-repondre@courriel.runax.example> ». */
  expediteur: string;
  /** Domaines destinataires permis ; une liste vide n'impose aucune restriction (production seulement). */
  domainesAutorises: string[];
}

export type ConfigurationCourriel =
  (ConfigurationCommune & { mode: 'console' }) | (ConfigurationCommune & { mode: 'smtp'; smtp: ConfigurationSmtp });

export class ErreurConfigurationCourriel extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ErreurConfigurationCourriel';
  }
}

type Env = Record<string, string | undefined>;

function valeur(env: Env, nom: string): string | undefined {
  const brut = env[nom]?.trim();
  return brut ? brut : undefined;
}

function choix<T extends string>(env: Env, nom: string, permis: readonly T[]): T | undefined {
  const brut = valeur(env, nom)?.toLowerCase();
  if (brut === undefined) return undefined;
  const trouve = permis.find((p) => p === brut);
  if (!trouve) throw new ErreurConfigurationCourriel(`${nom} doit valoir ${permis.join(', ')}.`);
  return trouve;
}

/** Environnement déclaré : developpement par défaut. La production doit être déclarée explicitement. */
export function lireEnvironnement(env: Env = process.env): Environnement {
  return choix(env, 'RUNAX_ENVIRONNEMENT', ENVIRONNEMENTS) ?? 'developpement';
}

function lireDomaines(env: Env): string[] {
  const brut = valeur(env, 'RUNAX_COURRIEL_DOMAINES_AUTORISES');
  if (!brut) return [];
  const domaines = brut
    .split(',')
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
  for (const domaine of domaines) {
    if (!/^([a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9-]{2,63}$/.test(domaine)) {
      throw new ErreurConfigurationCourriel(
        'RUNAX_COURRIEL_DOMAINES_AUTORISES contient un domaine invalide (attendu : example.test, sans joker).',
      );
    }
  }
  return domaines;
}

function lireSmtp(env: Env): ConfigurationSmtp {
  const hote = valeur(env, 'RUNAX_SMTP_HOTE')?.toLowerCase();
  if (!hote) throw new ErreurConfigurationCourriel('Le mode smtp exige RUNAX_SMTP_HOTE.');
  const securite = choix(env, 'RUNAX_SMTP_SECURITE', SECURITES_SMTP) ?? 'starttls';
  const portBrut = valeur(env, 'RUNAX_SMTP_PORT');
  const port = portBrut === undefined ? PORT_PAR_DEFAUT[securite] : Number(portBrut);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new ErreurConfigurationCourriel('RUNAX_SMTP_PORT doit être un entier entre 1 et 65535.');
  }
  const utilisateur = valeur(env, 'RUNAX_SMTP_UTILISATEUR');
  const motDePasse = valeur(env, 'RUNAX_SMTP_MOT_DE_PASSE');
  if ((utilisateur === undefined) !== (motDePasse === undefined)) {
    throw new ErreurConfigurationCourriel('RUNAX_SMTP_UTILISATEUR et RUNAX_SMTP_MOT_DE_PASSE vont ensemble.');
  }
  return { hote, port, securite, utilisateur, motDePasse };
}

/** Lit et valide la configuration. Lève ErreurConfigurationCourriel si elle est incomplète ou interdite. */
export function lireConfigurationCourriel(env: Env = process.env): ConfigurationCourriel {
  const environnement = lireEnvironnement(env);
  const production = environnement === 'production';
  const mode = choix(env, 'RUNAX_COURRIEL_MODE', ['console', 'smtp'] as const);
  const domainesAutorises = lireDomaines(env);
  const expediteur = valeur(env, 'RUNAX_COURRIEL_EXPEDITEUR') ?? (production ? undefined : EXPEDITEUR_ESSAI);
  if (!expediteur) throw new ErreurConfigurationCourriel('En production, RUNAX_COURRIEL_EXPEDITEUR est obligatoire.');
  const adresseExpediteur = extraireAdresse(expediteur);
  if (!adresseExpediteur)
    throw new ErreurConfigurationCourriel('RUNAX_COURRIEL_EXPEDITEUR n’est pas une adresse valide.');

  if (production) {
    if (mode !== 'smtp') {
      throw new ErreurConfigurationCourriel(
        'En production, RUNAX_COURRIEL_MODE doit valoir smtp : le mode console n’envoie aucun message.',
      );
    }
    if (domainesAutorises.length > 0) {
      throw new ErreurConfigurationCourriel(
        'En production, RUNAX_COURRIEL_DOMAINES_AUTORISES doit rester vide : la liste blanche sert aux essais.',
      );
    }
    let identite;
    try {
      identite = lireIdentitePlateforme(env, true);
    } catch (erreur) {
      if (!(erreur instanceof ErreurConfigurationPlateforme)) throw erreur;
      throw new ErreurConfigurationCourriel(`Domaine d’envoi invérifiable : ${erreur.message}`);
    }
    const domaineEnvoi = domaineDe(adresseExpediteur);
    if (!sousDomaineStrict(domaineEnvoi, identite.domainePrincipal) || domaineEnvoi === identite.hote) {
      throw new ErreurConfigurationCourriel(
        'En production, l’expéditeur doit utiliser un sous-domaine dédié du domaine principal (par exemple courriel.<domaine>) : ni le domaine principal, ni l’hôte du site, ni un autre domaine (décision D16).',
      );
    }
  }

  if (mode !== 'smtp') return { environnement, mode: 'console', expediteur, domainesAutorises };

  const smtp = lireSmtp(env);
  if (production) {
    if (!HOTES_SMTP_PRODUCTION.includes(smtp.hote)) {
      throw new ErreurConfigurationCourriel(
        'En production, RUNAX_SMTP_HOTE doit être Amazon SES dans la région ca-central-1 (décision D3).',
      );
    }
    if (smtp.securite === 'aucune') {
      throw new ErreurConfigurationCourriel('En production, la connexion SMTP doit être chiffrée (starttls ou tls).');
    }
    if (!smtp.utilisateur) {
      throw new ErreurConfigurationCourriel(
        'En production, RUNAX_SMTP_UTILISATEUR et RUNAX_SMTP_MOT_DE_PASSE sont obligatoires.',
      );
    }
  } else if (domainesAutorises.length === 0) {
    throw new ErreurConfigurationCourriel(
      'Hors production, le mode smtp exige RUNAX_COURRIEL_DOMAINES_AUTORISES (par exemple example.test).',
    );
  }
  return { environnement, mode: 'smtp', expediteur, domainesAutorises, smtp };
}
