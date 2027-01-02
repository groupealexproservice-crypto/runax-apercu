/**
 * Chaque courriel envoyé, sur le fichier JSON (tests/partages/courriels-envoyes.ts), et deux gardes : aucun envoi
 * n'existe hors de ceux que cette suite reçoit, et la production ne peut pas écrire depuis une adresse d'hébergeur.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { ErreurConfigurationCourriel, lireConfigurationCourriel } from '@/lib/serveur/courriel/configuration';
import { suiteCourrielsEnvoyes } from '../partages/courriels-envoyes';
import { stockageJsonDeTest } from '../partages/stockages';

// Avant tout import : lib/config.ts lit ces variables une seule fois.
vi.hoisted(() => {
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://runax.example');
  vi.stubEnv('RUNAX_LANGUES', 'fr,en');
});

describe('fichier JSON', () => suiteCourrielsEnvoyes(stockageJsonDeTest));

describe('aucun courriel hors de la suite', () => {
  /** Fichiers qui envoient ou construisent un envoi, et pourquoi chacun est couvert. */
  const CONNUS = {
    'lib/serveur/courriel/index.ts': 'construit l’adaptateur',
    'lib/serveur/courriel/smtp.ts': 'remet le message au serveur SMTP',
    'lib/serveur/file-courriels-transactionnels.ts': 'la file des modèles transactionnels',
    'lib/serveur/courriel/controles.ts': 'vérifie, puis passe à l’adaptateur',
    'lib/serveur/file-courriels.ts': 'la file : tous les modèles de MODELES_COURRIEL',
    'lib/serveur/sauvegarde/controle.ts': 'l’alerte de sauvegarde',
    'scripts/revocations.ts': 'l’avertissement sur l’ancre des réglages',
    'scripts/sauvegarde.ts': 'lance l’alerte de sauvegarde',
    'scripts/courriels-exemples.ts': 'les exemples de cette suite',
  };
  const ENVOI =
    /nodemailer|sendMail\(|envoiCourriel\(|creerEnvoiCourriel\(|creerEnvoiSmtp\(|\benvoi\w*\)?\.envoyer\(|base\.envoyer\(/;

  it('un fichier qui se met à envoyer doit d’abord avoir son exemple et ses attentes', () => {
    const fichiers = ['app', 'components', 'lib', 'scripts'].flatMap((dossier) =>
      readdirSync(dossier, { recursive: true, encoding: 'utf8' })
        .filter((nom) => /\.(?:tsx?|mjs)$/.test(nom))
        .map((nom) => `${dossier}/${nom}`),
    );
    expect(fichiers.length).toBeGreaterThan(500);
    const envoyeurs = fichiers.filter((fichier) => ENVOI.test(readFileSync(fichier, 'utf8')));
    expect(envoyeurs.sort()).toEqual(Object.keys(CONNUS).sort());
  });
});

describe('expéditeur en production', () => {
  const production = (site: string, expediteur = 'RUNAX <ne-pas-repondre@courriel.runax.ca>') =>
    lireConfigurationCourriel({
      RUNAX_ENVIRONNEMENT: 'production',
      RUNAX_COURRIEL_MODE: 'smtp',
      RUNAX_SMTP_HOTE: 'email-smtp.ca-central-1.amazonaws.com',
      RUNAX_SMTP_UTILISATEUR: 'identifiant-fictif',
      RUNAX_SMTP_MOT_DE_PASSE: 'valeur-fictive',
      NEXT_PUBLIC_SITE_URL: site,
      RUNAX_COURRIEL_EXPEDITEUR: expediteur,
    });

  it('est RUNAX, sur le sous-domaine d’envoi de runax.ca', () => {
    expect(production('https://runax.ca').expediteur).toBe('RUNAX <ne-pas-repondre@courriel.runax.ca>');
  });

  it('une adresse d’hébergeur pour le site arrête le serveur : aucun lien ne peut la montrer', () => {
    expect(() => production('https://exemple.up.railway.app')).toThrow(ErreurConfigurationCourriel);
  });
});
