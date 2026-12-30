/**
 * Chaque courriel que la plateforme peut envoyer, tel que la personne le reçoit, joué sur chaque stockage : fichier JSON
 * dans tests/unit, PostgreSQL dans tests/postgres.
 *
 * Rien n'est composé à la main : le geste réel met le message en file, la file l'écrit, et l'adaptateur SMTP de la
 * production le remet à un capteur local (127.0.0.1). Les vérifications portent sur le message reçu, une fois décodé :
 * expéditeur, destinataire, objet, texte seul, liens, et ce qui ne doit jamais s'y lire.
 *
 * Un modèle sans attente ici ne compile pas (ATTENDUS) ; un envoi écrit ailleurs que dans la file est refusé par
 * tests/unit/courriels-envoyes.test.ts.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { config } from '@/lib/config';
import { trouverContenu } from '@/lib/contenu';
import { ANCIENNE_MARQUE, MARQUE } from '@/lib/ecosysteme/marque';
import { getT } from '@/lib/i18n/messages';
import { creerEnvoiCourriel } from '@/lib/serveur/courriel';
import { lireConfigurationCourriel } from '@/lib/serveur/courriel/configuration';
import type { LangueCourriel } from '@/lib/serveur/modele';
import {
  ADRESSE_EQUIPE,
  ALERTE_SAUVEGARDE,
  AVERTISSEMENT_ANCRE,
  COURRIELS,
  estDeLEquipe,
  languesDe,
  NOUVELLE_ADRESSE,
  PERSONNE,
  produireCourriel,
  type NomCourriel,
} from '../../scripts/courriels-exemples';
import { corps, demarrerCapteur, entete } from './capteur-smtp';
import type { FabriqueStockage, StockageDeTest } from './stockages';

/** Adresse que chaque lanceur donne à NEXT_PUBLIC_SITE_URL, avant tout import. */
const SITE = 'https://runax.example';
const ADRESSE_EXPEDITEUR = 'ne-pas-repondre@courriel.runax.example';
const EXPEDITEUR = `RUNAX <${ADRESSE_EXPEDITEUR}>`;
/** 13 décembre 2026, 20 h 30 à Montréal : déjà le 14 en temps universel. */
const MAINTENANT = new Date('2026-12-14T01:30:00.000Z');

interface Attendu {
  objet: string;
  /** Pages ouvertes par les liens, dans l'ordre. « #jeton » : le lien ne sert qu'une fois. */
  liens: readonly string[];
  /** Ce que la personne doit y lire pour comprendre et savoir quoi faire. */
  dit: readonly string[];
}

const LE_13_FR = '13 décembre 2026 à 20 h 30 (heure de Montréal)';
const LE_13_EN = 'December 13, 2026 at 8:30 p.m. (Montréal time)';

const ATTENDUS: Readonly<Record<NomCourriel, { a: string; fr: Attendu; en: Attendu | null }>> = {
  verification: {
    a: PERSONNE.courriel,
    fr: {
      objet: 'Confirmez votre adresse courriel RUNAX',
      liens: ['/compte/verifier#jeton'],
      // Le bouton cité est celui de la page.
      dit: [`« ${getT('fr')('account.verify.submit')} »`, 'valable 48 heures', 'Ignorez ce message'],
    },
    en: {
      objet: 'Confirm your RUNAX email address',
      liens: ['/en/compte/verifier#jeton'],
      dit: [`“${getT('en')('account.verify.submit')}”`, 'valid for 48 hours', 'Ignore this message'],
    },
  },
  reinitialisation: {
    a: PERSONNE.courriel,
    fr: {
      objet: 'Réinitialiser votre mot de passe RUNAX',
      liens: ['/compte/reinitialiser#jeton'],
      dit: ['valable 60 minutes', 'Ignorez ce message : votre mot de passe ne change pas'],
    },
    en: {
      objet: 'Reset your RUNAX password',
      liens: ['/en/compte/reinitialiser#jeton'],
      dit: ['valid for 60 minutes', 'Ignore this message: your password stays the same'],
    },
  },
  'mot-de-passe-modifie': {
    a: PERSONNE.courriel,
    fr: {
      objet: 'Votre mot de passe RUNAX a été modifié',
      liens: ['/compte/mot-de-passe-oublie'],
      dit: [LE_13_FR, 'vous n’avez rien à faire', 'Si ce n’est pas vous'],
    },
    en: {
      objet: 'Your RUNAX password was changed',
      liens: ['/en/compte/mot-de-passe-oublie'],
      dit: [LE_13_EN, 'there is nothing else to do', 'If it wasn’t you'],
    },
  },
  moderation: {
    a: PERSONNE.courriel,
    fr: {
      objet: 'Une décision de modération concerne votre compte RUNAX',
      liens: ['/mon-espace/moderation'],
      // Une décision peut viser un pseudo ou une présentation, et pas seulement un contenu publié.
      dit: ['l’un de vos contenus ou sur votre profil', 'la façon de la contester', 'ne dit pas de quel contenu'],
    },
    en: {
      objet: 'A moderation decision concerns your RUNAX account',
      liens: ['/en/mon-espace/moderation'],
      dit: [
        'something you shared or about your profile',
        'how to appeal it',
        'does not say what the decision is about',
      ],
    },
  },
  'changement-adresse': {
    a: NOUVELLE_ADRESSE,
    fr: {
      objet: 'Confirmez la nouvelle adresse de votre compte RUNAX',
      liens: ['/compte/changer-adresse#jeton'],
      dit: [
        `« ${getT('fr')('account.newAddress.submit')} »`,
        'valable 24 heures',
        'le compte garde son adresse actuelle',
      ],
    },
    en: {
      objet: 'Confirm the new address of your RUNAX account',
      liens: ['/en/compte/changer-adresse#jeton'],
      dit: [
        `“${getT('en')('account.newAddress.submit')}”`,
        'valid for 24 hours',
        'the account keeps its current address',
      ],
    },
  },
  'adresse-modifiee': {
    a: PERSONNE.courriel,
    fr: {
      objet: 'L’adresse courriel de votre compte RUNAX a été changée',
      liens: ['/compte/retablir-adresse#jeton', '/contact'],
      dit: [LE_13_FR, 'valable 7 jours', 'écrivez à l’équipe RUNAX avec l’adresse courriel qui a reçu ce message :'],
    },
    en: {
      objet: 'The email address of your RUNAX account was changed',
      liens: ['/en/compte/retablir-adresse#jeton', '/en/contact'],
      dit: [
        LE_13_EN,
        'valid for 7 days',
        'use the email address that received this message to write to the RUNAX team:',
      ],
    },
  },
  'adresse-retablie': {
    a: NOUVELLE_ADRESSE,
    fr: {
      objet: 'Votre compte RUNAX n’utilise plus cette adresse',
      liens: ['/contact'],
      dit: [LE_13_FR, 'écrivez à l’équipe RUNAX avec l’adresse courriel qui a reçu ce message :'],
    },
    en: {
      objet: 'Your RUNAX account no longer uses this address',
      liens: ['/en/contact'],
      dit: [LE_13_EN, 'use the email address that received this message to write to the RUNAX team:'],
    },
  },
  'avis-incident': {
    a: PERSONNE.courriel,
    fr: {
      objet: 'Avis d’incident de confidentialité concernant votre compte RUNAX',
      liens: ['/contact'],
      dit: ['Ce qui s’est passé', 'Renseignements touchés', 'Ce que vous pouvez faire', 'écrit ici, en français'],
    },
    en: {
      objet: 'Privacy incident notice about your RUNAX account',
      liens: ['/en/contact'],
      dit: ['What happened', 'Information involved', 'What you can do', 'writes here, in English'],
    },
  },
  'avis-club': {
    a: PERSONNE.courriel,
    fr: {
      objet: 'Une notification vous attend sur RUNAX',
      liens: ['/mon-espace/notifications'],
      dit: ['parce que vous l’avez demandé', 'Pour l’arrêter'],
    },
    en: {
      objet: 'A notification is waiting for you on RUNAX',
      liens: ['/en/mon-espace/notifications'],
      dit: ['because you asked for it', 'To stop it'],
    },
  },
  // Messages de service à l'équipe, en français seulement.
  [ALERTE_SAUVEGARDE]: {
    a: ADRESSE_EQUIPE,
    fr: {
      objet: 'RUNAX : alerte de sauvegarde',
      liens: [],
      dit: ['Aucune sauvegarde réussie', 'Que faire :'],
    },
    en: null,
  },
  [AVERTISSEMENT_ANCRE]: {
    a: ADRESSE_EQUIPE,
    fr: {
      objet: 'RUNAX : ancre à reporter avant le 13 décembre 2026 à 21\u00a0h\u00a000',
      liens: [],
      dit: ['expire à cette heure, celle de Montréal', 'il ne redémarrera pas', 'Que faire :'],
    },
    en: null,
  },
};

/** Vocabulaire de la santé et de l'entraînement : aucun courriel n'a de raison d'en parler. */
const SANTE = [
  'santé|douleur|blessure|fatigue|sommeil|maladie|poids|fréquence cardiaque|symptôme|récupération',
  'health|pain|injur|fatigue|sleep|illness|weight|heart rate|symptom|recovery',
].map((mots) => new RegExp(mots, 'i'));
const LANGAGE: Readonly<Record<LangueCourriel, { salut: string; signature: string }>> = {
  fr: { salut: 'Bonjour', signature: `${MARQUE}\nMessage automatique : merci de ne pas y répondre.` },
  en: { salut: 'Hello', signature: `${MARQUE}\nAutomated message: please do not reply.` },
};

const cas = COURRIELS.flatMap((nom) => languesDe(nom).map((langue) => ({ nom, langue })));

/** Espaces insécables ramenées à des espaces : la date les emploie. */
const espaces = (texte: string) => texte.replace(/[\u00a0\u202f]/g, ' ');

/** Une page servie par le site : une route de l'application, ou une page du registre des contenus. */
function pageExiste(adresse: string): boolean {
  const chemin = adresse.replace(/^\/en(?=\/)/, '').replace(/#jeton$/, '');
  return existsSync(path.join(process.cwd(), 'app', chemin, 'page.tsx')) || trouverContenu(chemin) !== undefined;
}

export function suiteCourrielsEnvoyes(fabrique: FabriqueStockage): void {
  let capteur: Awaited<ReturnType<typeof demarrerCapteur>>;
  let base: StockageDeTest | null = null;

  beforeAll(async () => {
    capteur = await demarrerCapteur();
  });
  afterAll(() => capteur.fermer());
  afterEach(async () => {
    await base?.fermer();
    base = null;
  });

  /** Fait le geste et rend le message reçu par le capteur, décodé. */
  async function recevoir(nom: NomCourriel, langue: LangueCourriel) {
    base = await fabrique();
    const envoi = creerEnvoiCourriel(
      lireConfigurationCourriel({
        RUNAX_COURRIEL_MODE: 'smtp',
        RUNAX_SMTP_HOTE: '127.0.0.1',
        RUNAX_SMTP_PORT: String(capteur.port),
        RUNAX_SMTP_SECURITE: 'aucune',
        RUNAX_COURRIEL_DOMAINES_AUTORISES: 'example.test',
        RUNAX_COURRIEL_EXPEDITEUR: EXPEDITEUR,
      }),
    );
    const { stockage } = base;
    const { message, interdits } = await produireCourriel(nom, langue, { stockage, envoi, maintenant: MAINTENANT });
    const recu = capteur.recus.at(-1);
    if (!recu) throw new Error('Le capteur n’a rien reçu.');
    const texte = corps(recu.brut).replace(/\r\n/g, '\n').trimEnd();
    return { recu, texte, objet: entete(recu.brut, 'Subject'), message, interdits, stockage };
  }

  it('les liens partent de l’adresse du site réglée par NEXT_PUBLIC_SITE_URL', () => {
    expect(config.siteUrl).toBe(SITE);
    expect(config.langues).toEqual(['fr', 'en']);
  });

  describe.each(cas)('« $nom » en « $langue »', ({ nom, langue }) => {
    const attendu = ATTENDUS[nom][langue];
    if (!attendu) throw new Error(`Aucune attente pour « ${nom} » en « ${langue} ».`);

    it('arrive à la bonne adresse, de la part de RUNAX, avec son objet et un texte complet', async () => {
      const { recu, texte, objet, message, stockage } = await recevoir(nom, langue);
      expect(entete(recu.brut, 'From')).toBe(EXPEDITEUR);
      expect(recu.de).toBe(ADRESSE_EXPEDITEUR);
      expect(recu.pour).toEqual([ATTENDUS[nom].a]);
      expect(entete(recu.brut, 'To')).toBe(ATTENDUS[nom].a);
      for (const autre of ['Cc', 'Bcc', 'Reply-To']) expect(entete(recu.brut, autre), autre).toBe('');
      expect(objet).toBe(attendu.objet);
      expect(objet).toContain(MARQUE);

      // Texte seul : il n'existe pas de version HTML, et rien n'y suppose qu'il y en ait une.
      expect(message.html).toBeUndefined();
      expect(entete(recu.brut, 'Content-Type')).toBe('text/plain; charset=utf-8');
      expect(recu.brut).not.toMatch(/multipart|text\/html/i);
      expect(texte).not.toMatch(/<\/?[a-z][^>]*>|&(?:[a-z]+|#\d+);/i);
      expect(texte).not.toMatch(/undefined|null|NaN|\[object|\{\w*\}/);
      for (const phrase of attendu.dit) expect(espaces(texte)).toContain(phrase);
      if (estDeLEquipe(nom)) return;
      const { salut, signature } = LANGAGE[langue];
      expect(texte.startsWith(`${salut} ${PERSONNE.pseudo},\n\n`)).toBe(true);
      expect(texte.endsWith(`\n\n${signature}`)).toBe(true);

      // Parti pour de bon, par la file, et sans y laisser d'adresse.
      const file = await stockage.lire(async (d) => {
        const personne = await d.usagers.parPseudoNormalise(PERSONNE.pseudo);
        return personne ? d.courriels.de(personne.id) : [];
      });
      expect(file.filter((c) => c.modele === nom)).toMatchObject([{ statut: 'envoye', destinataire: null }]);
    });

    it('n’a que des liens du site, chacun seul sur sa ligne, vers une page qui existe', async () => {
      const { texte } = await recevoir(nom, langue);
      const lignes = texte.split('\n').filter((ligne) => /https?:|www\./.test(ligne));
      for (const ligne of lignes) expect(ligne).toMatch(/^https:\/\/runax\.example\/[a-z/-]+(?:#jeton=[\w-]{43})?$/);
      const pages = lignes.map((ligne) => ligne.slice(SITE.length).replace(/#jeton=.*/, '#jeton'));
      expect(pages).toEqual(attendu.liens);
      for (const page of pages) expect(pageExiste(page), page).toBe(true);
    });

    it('ne nomme personne d’autre, ne parle pas de santé et ne montre aucune adresse d’hébergeur', async () => {
      const { recu, texte, objet, interdits } = await recevoir(nom, langue);
      const entetes = recu.brut.slice(0, recu.brut.search(/\r?\n\r?\n/));
      const tout = `${objet}\n${entetes}\n${texte}`;
      for (const mot of interdits) expect(tout).not.toContain(mot);
      for (const mots of SANTE) expect(texte).not.toMatch(mots);
      expect(tout).not.toMatch(/railway|localhost|127\.0\.0\.1/i);
      expect(tout.toLowerCase()).not.toContain(ANCIENNE_MARQUE.toLowerCase());
      expect(tout).not.toMatch(/benex/i);
      // Aucune adresse courriel dans le texte : ni la sienne, ni celle d'une autre personne.
      expect(texte).not.toMatch(/[\w.+-]+@[\w-]+\.\w+/);
    });
  });
}
