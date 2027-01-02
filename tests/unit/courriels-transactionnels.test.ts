import { generateKeyPairSync, createSign } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/ses/notifications/route';
import { creerEnvoiCourriel } from '@/lib/serveur/courriel';
import { lireConfigurationCourriel } from '@/lib/serveur/courriel/configuration';
import { lireConfigurationSes } from '@/lib/serveur/courriel/configuration-ses';
import { creerEnvoiMemoire } from '@/lib/serveur/courriel/memoire';
import {
  champsIdentiteManquants,
  identiteLegaleComplete,
  lireIdentiteLegale,
  piedLegalTexte,
} from '@/lib/serveur/courriel/identite-legale';
import { composerModeleTransactionnel, MODELES_TRANSACTIONNELS } from '@/lib/serveur/courriel/modeles-transactionnels';
import {
  appliquerAvisSes,
  destinataireSupprime,
  listerSuppressions,
  viderSuppressions,
} from '@/lib/serveur/courriel/rebonds';
import { creerEnvoiSes } from '@/lib/serveur/courriel/ses';
import { lireMessageSns, signatureSnsValide, urlCertificatSnsValide } from '@/lib/serveur/courriel/sns';
import {
  etatFileTransactionnelle,
  mettreEnFileTransactionnelle,
  traiterFileTransactionnelle,
  viderFileTransactionnelle,
} from '@/lib/serveur/file-courriels-transactionnels';
import { ErreurEnvoiCourriel } from '@/lib/serveur/courriel/types';
import { MARQUE } from '@/lib/ecosysteme/marque';

const VARIABLES = {
  pseudo: 'test-camille',
  lien: 'https://runax.example/mon-espace',
  offre: 'RUNAX PLUS',
  echeance: '15 janvier 2027',
};

afterEach(() => {
  viderFileTransactionnelle();
  viderSuppressions();
  vi.unstubAllEnvs();
});

describe('configuration SES', () => {
  it('est inactive par défaut, sans aucune clé', () => {
    const config = lireConfigurationSes({});
    expect(config.actif).toBe(false);
    expect(config.accessKeyId).toBeUndefined();
    expect(config.secretAccessKey).toBeUndefined();
  });

  it('refuse une activation sans identifiants, sans citer de valeur', () => {
    expect(() => lireConfigurationSes({ RUNAX_SES_ACTIF: 'true', RUNAX_SES_ACCESS_KEY_ID: 'AKIATEST' })).toThrow(
      /RUNAX_SES_ACCESS_KEY_ID/,
    );
    try {
      lireConfigurationSes({ RUNAX_SES_ACTIF: 'true', RUNAX_SES_SECRET_ACCESS_KEY: 'secret-a-ne-pas-citer' });
    } catch (erreur) {
      expect(String(erreur)).not.toContain('secret-a-ne-pas-citer');
    }
  });

  it('refuse une autre région en production', () => {
    expect(() =>
      lireConfigurationSes({
        RUNAX_ENVIRONNEMENT: 'production',
        RUNAX_SES_ACTIF: 'true',
        RUNAX_SES_REGION: 'us-east-1',
        RUNAX_SES_ACCESS_KEY_ID: 'id-fictif',
        RUNAX_SES_SECRET_ACCESS_KEY: 'secret-fictif',
      }),
    ).toThrow(/ca-central-1/);
  });
});

describe('identité légale', () => {
  it('reste vide par défaut et affiche « à fournir »', () => {
    const identite = lireIdentiteLegale({});
    expect(identiteLegaleComplete(identite)).toBe(false);
    expect(champsIdentiteManquants(identite)).toEqual([
      'RUNAX_IDENTITE_RAISON_SOCIALE',
      'RUNAX_IDENTITE_ADRESSE',
      'RUNAX_IDENTITE_NEQ',
    ]);
    expect(piedLegalTexte('fr', identite)).toContain('à fournir');
    expect(piedLegalTexte('en', identite)).toContain('to be provided');
  });

  it('bloque l’envoi SMTP de production tant que les champs manquent', async () => {
    const envoi = creerEnvoiCourriel(
      lireConfigurationCourriel({
        RUNAX_ENVIRONNEMENT: 'production',
        RUNAX_COURRIEL_MODE: 'smtp',
        RUNAX_SMTP_HOTE: 'email-smtp.ca-central-1.amazonaws.com',
        RUNAX_SMTP_UTILISATEUR: 'identifiant-fictif',
        RUNAX_SMTP_MOT_DE_PASSE: 'valeur-fictive',
        NEXT_PUBLIC_SITE_URL: 'https://www.runax.example',
        RUNAX_COURRIEL_EXPEDITEUR: 'RUNAX <ne-pas-repondre@courriel.runax.example>',
      }),
    );
    await expect(envoi.envoyer({ a: 'personne@example.test', sujet: 'Essai', texte: 'Bonjour' })).rejects.toThrow(
      /identité légale incomplète/,
    );
  });
});

describe('modèles transactionnels', () => {
  it.each(MODELES_TRANSACTIONNELS)('compose « %s » en français et en anglais, HTML et texte', (modele) => {
    for (const langue of ['fr', 'en'] as const) {
      const contenu = composerModeleTransactionnel(modele, langue, VARIABLES, lireIdentiteLegale({}));
      expect(contenu.sujet).toContain(MARQUE);
      expect(contenu.texte.length).toBeGreaterThan(40);
      expect(contenu.html).toContain('<html');
      expect(contenu.texte).toContain(langue === 'fr' ? 'à fournir' : 'to be provided');
      expect(contenu.texte.toLowerCase()).not.toMatch(/newsletter|promotion|marketing|rabais|discount/);
      expect(contenu.html).not.toMatch(/<script/i);
      expect(contenu.texte).not.toMatch(/undefined|null/);
    }
  });

  it('n’écrit pas le texte d’un message du coach et ne présente pas l’assistant comme coach', () => {
    const contenu = composerModeleTransactionnel('message-coach', 'fr', VARIABLES, lireIdentiteLegale({}));
    expect(contenu.texte).toContain('athlète et coach');
    expect(contenu.texte).toContain('L’assistant automatisé n’est pas un coach');
    expect(contenu.texte).not.toContain('contenu secret du message');
  });
});

describe('adaptateur SES', () => {
  it('signe l’appel et ne contacte le réseau que par le fetch injecté', async () => {
    const appels: { url: string; auth: string }[] = [];
    const envoi = creerEnvoiSes(
      {
        actif: true,
        environnement: 'essai',
        region: 'ca-central-1',
        accessKeyId: 'id-fictif',
        secretAccessKey: 'secret-fictif',
      },
      'RUNAX <ne-pas-repondre@courriel.runax.example>',
      {
        horloge: () => new Date('2027-01-02T04:00:00.000Z'),
        fetch: async (url, init) => {
          const entetes = init.headers as Record<string, string>;
          appels.push({ url, auth: entetes.authorization ?? '' });
          expect(String(init.body)).not.toContain('secret-fictif');
          return new Response(JSON.stringify({ MessageId: 'ses-message-1' }), { status: 200 });
        },
      },
    );
    const resultat = await envoi.envoyer({
      a: 'personne@example.test',
      sujet: 'Essai',
      texte: 'Bonjour',
      html: '<p>Bonjour</p>',
    });
    expect(resultat.identifiant).toBe('ses-message-1');
    expect(appels).toHaveLength(1);
    expect(appels[0]?.url).toBe('https://email.ca-central-1.amazonaws.com/v2/email/outbound-emails');
    expect(appels[0]?.auth).toMatch(/^AWS4-HMAC-SHA256 /);
    expect(appels[0]?.auth).not.toContain('secret-fictif');
  });
});

describe('file transactionnelle', () => {
  it('est idempotente et journalise sans adresse', async () => {
    const memoire = creerEnvoiMemoire();
    const lignes: string[] = [];
    const demande = {
      cleIdempotence: 'bienvenue:compte-1',
      modele: 'bienvenue' as const,
      langue: 'fr' as const,
      destinataire: 'camille@example.test',
      variables: { pseudo: 'test-camille' },
    };
    expect(mettreEnFileTransactionnelle(demande)).toBe('ajoute');
    expect(mettreEnFileTransactionnelle(demande)).toBe('deja');
    const bilan = await traiterFileTransactionnelle({
      envoi: memoire,
      envoiReel: false,
      journal: { info: (l) => lignes.push(l), warn: (l) => lignes.push(l) },
    });
    expect(bilan.envoyes).toBe(1);
    expect(memoire.messages).toHaveLength(1);
    expect(memoire.messages[0]?.html).toContain(MARQUE);
    expect(etatFileTransactionnelle(demande.cleIdempotence)).toBe('envoye');
    expect(lignes.join('\n')).not.toContain('camille@example.test');
    const encore = await traiterFileTransactionnelle({ envoi: memoire, envoiReel: false });
    expect(encore.envoyes).toBe(0);
    expect(memoire.messages).toHaveLength(1);
  });

  it('reporte un échec puis abandonne, sans citer l’adresse', async () => {
    const lignes: string[] = [];
    let instant = new Date('2027-01-02T00:00:00.000Z');
    mettreEnFileTransactionnelle(
      {
        cleIdempotence: 'echec-1',
        modele: 'bienvenue',
        langue: 'fr',
        destinataire: 'camille@example.test',
        variables: { pseudo: 'test-camille' },
      },
      instant,
    );
    const envoi = {
      mode: 'memoire' as const,
      async envoyer() {
        throw new ErreurEnvoiCourriel('Échec', 'ses-500');
      },
    };
    for (let i = 0; i < 5; i++) {
      await traiterFileTransactionnelle({
        envoi,
        envoiReel: false,
        horloge: () => instant,
        journal: { info: (l) => lignes.push(l), warn: (l) => lignes.push(l) },
      });
      instant = new Date(instant.getTime() + 61 * 60_000);
    }
    expect(etatFileTransactionnelle('echec-1')).toBe('echec');
    expect(lignes.join('\n')).not.toContain('camille@example.test');
  });

  it('bloque l’envoi réel sans identité légale', async () => {
    const memoire = creerEnvoiMemoire();
    mettreEnFileTransactionnelle({
      cleIdempotence: 'reel-1',
      modele: 'bienvenue',
      langue: 'en',
      destinataire: 'camille@example.test',
      variables: { pseudo: 'test-camille' },
    });
    const bilan = await traiterFileTransactionnelle({ envoi: memoire, envoiReel: true });
    expect(bilan.ignores).toBe(1);
    expect(memoire.messages).toHaveLength(0);
    expect(etatFileTransactionnelle('reel-1')).toBe('en-attente');
  });
});

describe('rebonds et plaintes', () => {
  it('retire un rebond permanent et une plainte, sans garder l’adresse en clair dans la liste', () => {
    appliquerAvisSes({
      notificationType: 'Bounce',
      bounce: { bounceType: 'Permanent', bouncedRecipients: [{ emailAddress: 'parti@example.test' }] },
    });
    appliquerAvisSes({
      notificationType: 'Complaint',
      complaint: { complainedRecipients: [{ emailAddress: 'plainte@example.test' }] },
    });
    expect(destinataireSupprime('parti@example.test')).toBe(true);
    expect(destinataireSupprime('plainte@example.test')).toBe(true);
    expect(JSON.stringify(listerSuppressions())).not.toContain('example.test');
  });

  it('ignore un rebond temporaire', () => {
    const bilan = appliquerAvisSes({
      notificationType: 'Bounce',
      bounce: { bounceType: 'Transient', bouncedRecipients: [{ emailAddress: 'temporaire@example.test' }] },
    });
    expect(bilan.ajoutes).toBe(0);
    expect(destinataireSupprime('temporaire@example.test')).toBe(false);
  });
});

describe('signature SNS', () => {
  it('refuse un certificat hors des hôtes SNS', () => {
    expect(urlCertificatSnsValide('https://evil.example/cert.pem')).toBe(false);
    expect(urlCertificatSnsValide('https://sns.ca-central-1.amazonaws.com/cert.pem')).toBe(true);
  });

  it('accepte une signature valide et refuse une signature altérée', async () => {
    const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const pem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
    const message = lireMessageSns({
      Type: 'Notification',
      MessageId: 'mid-1',
      TopicArn: 'arn:aws:sns:ca-central-1:123:runax-ses',
      Message: '{"notificationType":"Complaint"}',
      Timestamp: '2027-01-02T04:00:00.000Z',
      SignatureVersion: '2',
      Signature: 'a-remplacer',
      SigningCertURL: 'https://sns.ca-central-1.amazonaws.com/cert.pem',
    });
    expect(message).not.toBeNull();
    const texte = [
      'Message',
      message!.Message,
      'MessageId',
      message!.MessageId,
      'Timestamp',
      message!.Timestamp,
      'TopicArn',
      message!.TopicArn,
      'Type',
      message!.Type,
      '',
    ].join('\n');
    const signature = createSign('RSA-SHA256').update(texte, 'utf8').sign(privateKey, 'base64');
    const signe = { ...message!, Signature: signature };
    expect(await signatureSnsValide(signe, async () => pem)).toBe(true);
    expect(await signatureSnsValide({ ...signe, Signature: 'AAAA' }, async () => pem)).toBe(false);
  });
});

describe('route des notifications SES', () => {
  it('reste fermée tant que SES est inactif', async () => {
    const reponse = await POST(
      new Request('http://localhost/api/ses/notifications', {
        method: 'POST',
        body: JSON.stringify({ Type: 'Notification' }),
      }),
    );
    expect(reponse.status).toBe(404);
  });
});
