import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { creerEnvoiCourriel } from '@/lib/serveur/courriel';
import {
  ErreurConfigurationCourriel,
  HOTES_SMTP_PRODUCTION,
  lireConfigurationCourriel,
} from '@/lib/serveur/courriel/configuration';
import { creerEnvoiConsole } from '@/lib/serveur/courriel/console';
import { avecControles, extraireAdresse } from '@/lib/serveur/courriel/controles';
import { creerEnvoiMemoire } from '@/lib/serveur/courriel/memoire';
import { optionsTransport } from '@/lib/serveur/courriel/smtp';
import { ErreurEnvoiCourriel } from '@/lib/serveur/courriel/types';
import { verifierDemarrage } from '@/lib/serveur/demarrage';
import { corps, demarrerCapteur, entete, type MessageCapte } from '../partages/capteur-smtp';

/** Configuration de production complète. Identifiants fictifs : aucun test ne se connecte à SES. */
const PRODUCTION_VALIDE: Record<string, string | undefined> = {
  RUNAX_ENVIRONNEMENT: 'production',
  RUNAX_COURRIEL_MODE: 'smtp',
  RUNAX_SMTP_HOTE: 'email-smtp.ca-central-1.amazonaws.com',
  RUNAX_SMTP_UTILISATEUR: 'identifiant-fictif',
  RUNAX_SMTP_MOT_DE_PASSE: 'valeur-fictive',
  NEXT_PUBLIC_SITE_URL: 'https://www.runax.example',
  RUNAX_COURRIEL_EXPEDITEUR: 'RUNAX <ne-pas-repondre@courriel.runax.example>',
  RUNAX_CLE_SECOND_FACTEUR: Buffer.alloc(32, 1).toString('base64'),
  RUNAX_STOCKAGE: 'postgres',
  RUNAX_DATABASE_URL: 'postgres://role-fictif@base.example/runax',
  CONTACT_EMAIL: 'bonjour@runax.example',
  PRIVACY_OFFICER_NAME: 'Personne fictive',
  PRIVACY_OFFICER_EMAIL: 'vie-privee@runax.example',
};

const MESSAGE = { a: 'personne@example.test', sujet: 'Essai', texte: 'Bonjour' };

describe('configuration des courriels', () => {
  it('par défaut : développement, mode console, aucun envoi', () => {
    const config = lireConfigurationCourriel({});
    expect(config.environnement).toBe('developpement');
    expect(config.mode).toBe('console');
  });

  it('accepte une configuration de production complète vers SES ca-central-1', () => {
    const config = lireConfigurationCourriel(PRODUCTION_VALIDE);
    expect(config.mode).toBe('smtp');
    expect(config.domainesAutorises).toEqual([]);
    if (config.mode === 'smtp') {
      expect(config.smtp).toMatchObject({ hote: HOTES_SMTP_PRODUCTION[0], port: 587, securite: 'starttls' });
    }
  });

  it.each([
    ['le mode console', { RUNAX_COURRIEL_MODE: 'console' }, /RUNAX_COURRIEL_MODE/],
    ['un mode absent', { RUNAX_COURRIEL_MODE: undefined }, /RUNAX_COURRIEL_MODE/],
    ['un hôte local', { RUNAX_SMTP_HOTE: 'localhost' }, /ca-central-1/],
    ['une autre région de SES', { RUNAX_SMTP_HOTE: 'email-smtp.us-east-1.amazonaws.com' }, /ca-central-1/],
    ['une liste blanche active', { RUNAX_COURRIEL_DOMAINES_AUTORISES: 'example.test' }, /rester vide/],
    ['une connexion non chiffrée', { RUNAX_SMTP_SECURITE: 'aucune' }, /chiffrée/],
    [
      'des identifiants absents',
      { RUNAX_SMTP_UTILISATEUR: undefined, RUNAX_SMTP_MOT_DE_PASSE: undefined },
      /obligatoires/,
    ],
    ['le domaine principal comme expéditeur', { RUNAX_COURRIEL_EXPEDITEUR: 'bonjour@runax.example' }, /D16/],
    ['l’hôte www comme expéditeur', { RUNAX_COURRIEL_EXPEDITEUR: 'bonjour@www.runax.example' }, /D16/],
    ['un domaine sans rapport', { RUNAX_COURRIEL_EXPEDITEUR: 'envoi@courriel.autre.example' }, /D16/],
    ['un domaine qui imite la fin du nom', { RUNAX_COURRIEL_EXPEDITEUR: 'envoi@fauxrunax.example' }, /D16/],
    ['une adresse publique absente', { NEXT_PUBLIC_SITE_URL: undefined }, /NEXT_PUBLIC_SITE_URL/],
    ['une adresse publique en http', { NEXT_PUBLIC_SITE_URL: 'http://www.runax.example' }, /https/],
    ['un expéditeur absent', { RUNAX_COURRIEL_EXPEDITEUR: undefined }, /EXPEDITEUR/],
  ])('refuse en production %s', (_cas, modification, motif) => {
    expect(() => lireConfigurationCourriel({ ...PRODUCTION_VALIDE, ...modification })).toThrow(motif);
  });

  it('hors production, le mode smtp exige une liste blanche de domaines', () => {
    const smtpLocal = { RUNAX_COURRIEL_MODE: 'smtp', RUNAX_SMTP_HOTE: 'localhost', RUNAX_SMTP_SECURITE: 'aucune' };
    expect(() => lireConfigurationCourriel(smtpLocal)).toThrow(/RUNAX_COURRIEL_DOMAINES_AUTORISES/);
    const config = lireConfigurationCourriel({
      ...smtpLocal,
      RUNAX_SMTP_PORT: '1025',
      RUNAX_COURRIEL_DOMAINES_AUTORISES: ' Example.test, autre.test ',
    });
    expect(config.domainesAutorises).toEqual(['example.test', 'autre.test']);
  });

  it('refuse les valeurs inconnues', () => {
    expect(() => lireConfigurationCourriel({ RUNAX_ENVIRONNEMENT: 'prod' })).toThrow(ErreurConfigurationCourriel);
    expect(() => lireConfigurationCourriel({ RUNAX_COURRIEL_MODE: 'ses' })).toThrow(/console, smtp/);
    expect(() => lireConfigurationCourriel({ RUNAX_COURRIEL_DOMAINES_AUTORISES: '*' })).toThrow(/joker/);
    expect(() =>
      lireConfigurationCourriel({
        RUNAX_COURRIEL_MODE: 'smtp',
        RUNAX_SMTP_HOTE: 'localhost',
        RUNAX_SMTP_PORT: '99999',
        RUNAX_COURRIEL_DOMAINES_AUTORISES: 'example.test',
      }),
    ).toThrow(/RUNAX_SMTP_PORT/);
  });

  it('ne cite jamais la valeur d’un identifiant dans une erreur', () => {
    const erreur = (() => {
      try {
        lireConfigurationCourriel({
          ...PRODUCTION_VALIDE,
          RUNAX_SMTP_UTILISATEUR: 'identifiant-a-ne-pas-citer',
          RUNAX_SMTP_MOT_DE_PASSE: undefined,
        });
      } catch (e) {
        return e;
      }
      return undefined;
    })();
    expect(erreur).toBeInstanceOf(ErreurConfigurationCourriel);
    expect(String(erreur)).not.toContain('identifiant-a-ne-pas-citer');
  });
});

describe('contrôles des messages', () => {
  it('n’envoie qu’aux domaines de la liste blanche', async () => {
    const memoire = creerEnvoiMemoire();
    const envoi = avecControles(memoire, ['example.test']);
    await envoi.envoyer(MESSAGE);
    await expect(envoi.envoyer({ ...MESSAGE, a: 'quelqu-un@exemple-reel.ca' })).rejects.toThrow(/liste blanche/);
    expect(memoire.messages.map((m) => m.a)).toEqual(['personne@example.test']);
  });

  it.each([
    ['plusieurs destinataires', { a: 'a@example.test, b@example.test' }],
    ['un saut de ligne dans l’adresse', { a: 'a@example.test\r\nBcc: b@example.test' }],
    ['une adresse avec un nom', { a: 'Nom <a@example.test>' }],
    ['un saut de ligne dans le sujet', { sujet: 'Essai\r\nBcc: b@example.test' }],
    ['un sujet vide', { sujet: '  ' }],
    ['un texte vide', { texte: '' }],
  ])('refuse %s sans rien envoyer', async (_cas, modification) => {
    const memoire = creerEnvoiMemoire();
    await expect(avecControles(memoire, []).envoyer({ ...MESSAGE, ...modification })).rejects.toThrow(
      ErreurEnvoiCourriel,
    );
    expect(memoire.messages).toHaveLength(0);
  });

  it('extrait l’adresse de l’expéditeur', () => {
    expect(extraireAdresse('RUNAX <ne-pas-repondre@courriel.runax.example>')).toBe(
      'ne-pas-repondre@courriel.runax.example',
    );
    expect(extraireAdresse('"Nom, Inc. (essai)" <a@example.test>')).toBe('a@example.test');
    expect(extraireAdresse('ne-pas-repondre@courriel.runax.example')).toBe('ne-pas-repondre@courriel.runax.example');
    expect(extraireAdresse('pas une adresse')).toBeUndefined();
  });
});

describe('adaptateur console', () => {
  it('ne journalise ni l’adresse complète ni le contenu', async () => {
    const lignes: string[] = [];
    const envoi = creerEnvoiConsole((ligne) => lignes.push(ligne));
    const { identifiant } = await envoi.envoyer({
      a: 'personne@example.test',
      sujet: 'Réinitialiser votre mot de passe',
      texte: 'Lien d’essai : https://exemple.test/reinitialiser?jeton=jeton-a-ne-pas-journaliser',
    });
    expect(identifiant).toMatch(/^console-/);
    expect(lignes).toHaveLength(1);
    expect(lignes[0]).toContain('@example.test');
    expect(lignes[0]).not.toContain('personne@');
    expect(lignes[0]).not.toContain('jeton-a-ne-pas-journaliser');
  });

  it('est l’adaptateur par défaut, enveloppé dans les contrôles', async () => {
    const envoi = creerEnvoiCourriel(lireConfigurationCourriel({}));
    expect(envoi.mode).toBe('console');
    await expect(envoi.envoyer({ ...MESSAGE, a: 'invalide' })).rejects.toThrow(ErreurEnvoiCourriel);
  });
});

describe('adaptateur SMTP, avec un capteur local', () => {
  let capteur: Awaited<ReturnType<typeof demarrerCapteur>>;

  beforeAll(async () => {
    capteur = await demarrerCapteur((adresse) => adresse.startsWith('refuse'));
  });

  afterAll(async () => {
    await capteur.fermer();
  });

  function envoiVersCapteur() {
    return creerEnvoiCourriel(
      lireConfigurationCourriel({
        RUNAX_COURRIEL_MODE: 'smtp',
        RUNAX_SMTP_HOTE: '127.0.0.1',
        RUNAX_SMTP_PORT: String(capteur.port),
        RUNAX_SMTP_SECURITE: 'aucune',
        RUNAX_COURRIEL_DOMAINES_AUTORISES: 'example.test',
      }),
    );
  }

  function dernier(): MessageCapte {
    const message = capteur.recus.at(-1);
    if (!message) throw new Error('Aucun message reçu par le capteur.');
    return message;
  }

  it('remet le message au capteur, accents compris', async () => {
    const { identifiant } = await envoiVersCapteur().envoyer({
      a: 'personne@example.test',
      sujet: 'Réinitialiser votre mot de passe RUNAX',
      texte: 'Bonjour, voici un lien d’essai : https://exemple.test/réinitialiser',
    });
    expect(identifiant).toMatch(/^<.+>$/);
    const recu = dernier();
    expect(recu.de).toBe('ne-pas-repondre@example.test');
    expect(recu.pour).toEqual(['personne@example.test']);
    expect(entete(recu.brut, 'Subject')).toBe('Réinitialiser votre mot de passe RUNAX');
    expect(corps(recu.brut)).toContain('voici un lien d’essai : https://exemple.test/réinitialiser');
  });

  it('joint une version HTML au texte quand elle est fournie', async () => {
    await envoiVersCapteur().envoyer({ ...MESSAGE, html: '<p>Bonjour</p>' });
    expect(dernier().brut).toMatch(/multipart\/alternative/);
    expect(dernier().brut).toMatch(/text\/html/);
  });

  it('ne contacte pas le serveur pour un destinataire hors liste blanche', async () => {
    const avant = capteur.recus.length;
    await expect(envoiVersCapteur().envoyer({ ...MESSAGE, a: 'quelqu-un@exemple-reel.ca' })).rejects.toThrow(
      /liste blanche/,
    );
    expect(capteur.recus).toHaveLength(avant);
  });

  it('traduit un refus du serveur sans citer l’adresse', async () => {
    const erreur = await envoiVersCapteur()
      .envoyer({ ...MESSAGE, a: 'refuse@example.test' })
      .catch((e: unknown) => e);
    expect(erreur).toBeInstanceOf(ErreurEnvoiCourriel);
    expect(String(erreur)).toMatch(/550/);
    expect(String(erreur)).not.toContain('refuse@example.test');
  });

  it('exige le chiffrement demandé et n’envoie des identifiants qu’en paire', () => {
    const base = { hote: 'smtp.example.test', port: 587 };
    expect(optionsTransport({ ...base, securite: 'starttls' })).toMatchObject({ secure: false, requireTLS: true });
    expect(optionsTransport({ ...base, securite: 'tls' })).toMatchObject({ secure: true, requireTLS: false });
    expect(optionsTransport({ ...base, securite: 'aucune' })).toMatchObject({ ignoreTLS: true });
    expect(optionsTransport({ ...base, securite: 'starttls' }).auth).toBeUndefined();
    expect(optionsTransport({ ...base, securite: 'starttls', utilisateur: 'u', motDePasse: 'p' }).auth).toMatchObject({
      user: 'u',
    });
  });
});

describe('contrôle au démarrage du serveur', () => {
  function sondes() {
    return { arreter: vi.fn(), journal: { error: vi.fn(), warn: vi.fn() } };
  }

  it('arrête le serveur si la production n’est pas configurée', () => {
    const { arreter, journal } = sondes();
    verifierDemarrage({ RUNAX_ENVIRONNEMENT: 'production' }, arreter, journal);
    expect(arreter).toHaveBeenCalledWith(1);
    const messages = journal.error.mock.calls.map((appel) => String(appel[0]));
    expect(messages[0]).toMatch(/Identité de la plateforme refusée : En production, NEXT_PUBLIC_SITE_URL/);
    expect(messages.some((m) => /Configuration des courriels refusée/.test(m))).toBe(true);
  });

  it('laisse démarrer une configuration de production complète', () => {
    const { arreter, journal } = sondes();
    verifierDemarrage(PRODUCTION_VALIDE, arreter, journal);
    expect(arreter).not.toHaveBeenCalled();
    expect(journal.error).not.toHaveBeenCalled();
  });

  it('refuse de garder les comptes de production dans un fichier local, oublié ou demandé', () => {
    for (const reglage of [undefined, '', 'json']) {
      const { arreter, journal } = sondes();
      verifierDemarrage({ ...PRODUCTION_VALIDE, RUNAX_STOCKAGE: reglage }, arreter, journal);
      expect(arreter, String(reglage)).toHaveBeenCalledWith(1);
      expect(journal.error.mock.calls).toEqual([
        ['[démarrage] Configuration du stockage refusée : En production, RUNAX_STOCKAGE doit valoir postgres.'],
      ]);
    }
  });

  it('refuse d’ouvrir sans personne à joindre, et ne l’exige pas hors production', () => {
    for (const [nom, valeur] of [
      ['CONTACT_EMAIL', undefined],
      ['CONTACT_EMAIL', 'bonjour'],
      ['PRIVACY_OFFICER_EMAIL', ''],
      ['PRIVACY_OFFICER_NAME', '   '],
    ] as const) {
      const { arreter, journal } = sondes();
      verifierDemarrage({ ...PRODUCTION_VALIDE, [nom]: valeur }, arreter, journal);
      expect(arreter, nom).toHaveBeenCalledWith(1);
      expect(journal.error.mock.calls).toEqual([
        [`[démarrage] Contacts refusés : en production, ${nom} à remplir ou à corriger.`],
      ]);
    }
    const essai = sondes();
    verifierDemarrage({}, essai.arreter, essai.journal);
    expect(essai.arreter).not.toHaveBeenCalled();
  });

  it('ne peut pas être contourné par la phase déclarée de Next.js', () => {
    const { arreter, journal } = sondes();
    verifierDemarrage({ RUNAX_ENVIRONNEMENT: 'production', NEXT_PHASE: 'phase-production-build' }, arreter, journal);
    expect(arreter).toHaveBeenCalledWith(1);
  });

  it('prévient qu’un serveur compilé hors production n’envoie rien', () => {
    const { arreter, journal } = sondes();
    verifierDemarrage({ NODE_ENV: 'production' }, arreter, journal);
    expect(arreter).not.toHaveBeenCalled();
    expect(journal.warn).toHaveBeenCalledTimes(1);
  });
});
