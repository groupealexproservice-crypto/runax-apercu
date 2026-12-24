/**
 * Comptes autonomes (A1, 2e partie) : vérification de l'adresse, mot de passe oublié, changement du mot de passe,
 * changement de l'adresse, droits de l'équipe, file d'envoi et purge. Stockage JSON temporaire et adaptateur d'envoi en mémoire : aucun courriel ne part.
 * Comptes de test : pseudos « test-… », adresses en example.test.
 */
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RUBRIQUES_AVIS, type TexteAvis } from '@/lib/domain/avis-incident';
import { composerCourriel } from '@/lib/serveur/courriel/gabarits';
import { creerEnvoiMemoire, type EnvoiMemoire } from '@/lib/serveur/courriel/memoire';
import { ErreurEnvoiCourriel, type EnvoiCourriel } from '@/lib/serveur/courriel';
import { connecter, creerCompte, exporterDonnees, supprimerCompte } from '@/lib/serveur/comptes';
import { commenter } from '@/lib/serveur/communaute';
import type { Stockage } from '@/lib/serveur/depots';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { DELAIS_ESSAIS_MS, ESSAIS_MAX } from '@/lib/domain/essais';
import { REPRISE_MS, traiterFileCourriels } from '@/lib/serveur/file-courriels';
import { creerSortie, definirPartage } from '@/lib/serveur/journal';
import { avecDureeMinimale } from '@/lib/serveur/limitation';
import { MODELES_COURRIEL, type CourrielStocke, type LangueCourriel } from '@/lib/serveur/modele';
import {
  annulerChangementAdresse,
  changerLangueCourriels,
  changerMotDePasse,
  confirmerAdresse,
  confirmerChangementAdresse,
  demanderChangementAdresse,
  demanderReinitialisation,
  MESSAGE_ADRESSE_A_CONFIRMER,
  MESSAGE_ADRESSE_PRISE,
  MESSAGE_LIEN_INVALIDE,
  MESSAGE_RETABLISSEMENT_IMPOSSIBLE,
  mettreEnFile,
  reinitialiserMotDePasse,
  renvoyerConfirmation,
  retablirAncienneAdresse,
} from '@/lib/serveur/securite-compte';
import { empreinteJeton } from '@/lib/serveur/sessions';
import type { Locale } from '@/lib/i18n/locales';
import { creerMagasin, NOM_FICHIER } from '@/lib/serveur/stockage';
import { COURSE, QUEBEC } from '../partages/stockages';
import { intervalleTaches, purgerDonneesExpirees, tourDeTaches } from '@/lib/serveur/taches';

// lib/serveur/vue.ts (droits de l'équipe) lit la langue de la requête : module réservé au serveur, simulé ici.
vi.mock('server-only', () => ({}));

const ADRESSE_SITE = 'https://www.runax.example';
const CONTACT = 'equipe-runax@example.test';
const MOT_DE_PASSE = 'une phrase de passe de test';
const NOUVEAU = 'une autre phrase de passe de test';
const DEBUT = new Date('2026-12-13T10:00:00.000Z');
const MINUTE = 60_000;

let dossier = '';
let stockage: Stockage;
let envoi: EnvoiMemoire;
let horloge: Date;
const lignes: string[] = [];
const journal = {
  info: (ligne: string) => void lignes.push(ligne),
  warn: (ligne: string) => void lignes.push(ligne),
  error: (ligne: string) => void lignes.push(ligne),
};

const options = () => ({ stockage, maintenant: horloge });
const optionsFile = (autres: { envoi?: EnvoiCourriel; limite?: number; langues?: readonly Locale[] } = {}) => ({
  stockage,
  envoi,
  adresseSite: ADRESSE_SITE,
  contact: CONTACT,
  horloge: () => horloge,
  journal,
  ...autres,
});
const avancer = (ms: number) => {
  horloge = new Date(horloge.getTime() + ms);
};

beforeEach(async () => {
  dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-comptes-autonomes-'));
  stockage = creerStockageJson(creerMagasin(dossier));
  envoi = creerEnvoiMemoire();
  horloge = DEBUT;
  lignes.length = 0;
});

afterEach(async () => {
  await rm(dossier, { recursive: true, force: true });
});

async function inscrire(nom: string, langue?: LangueCourriel) {
  return creerCompte(
    { pseudo: `test-${nom}`, courriel: `${nom}@example.test`, motDePasse: MOT_DE_PASSE, langue, ...QUEBEC },
    options(),
  );
}

/** Contenu du fichier JSON, tel qu'il est écrit sur le disque. */
async function lireTout() {
  const brut = await readFile(path.join(dossier, NOM_FICHIER), 'utf8').catch(() => '{}');
  return JSON.parse(brut) as {
    courriels?: CourrielStocke[];
    jetons?: { empreinte: string; type: string }[];
    sessions?: { empreinte: string; usagerId: string }[];
  };
}

async function courriels(): Promise<CourrielStocke[]> {
  return (await lireTout()).courriels ?? [];
}

async function sessionsDe(usagerId: string) {
  return ((await lireTout()).sessions ?? []).filter((s) => s.usagerId === usagerId);
}

/** Jeton du dernier lien envoyé vers cette page. */
function jetonDuDernierLien(
  page: '/compte/verifier' | '/compte/reinitialiser' | '/compte/changer-adresse' | '/compte/retablir-adresse',
): string {
  const message = [...envoi.messages].reverse().find((m) => m.texte.includes(`${ADRESSE_SITE}${page}#jeton=`));
  const jeton = message ? new RegExp(`${page}#jeton=([A-Za-z0-9_-]+)`).exec(message.texte)?.[1] : undefined;
  if (!jeton) throw new Error(`Aucun lien vers ${page}.`);
  return jeton;
}

async function usager(id: string) {
  const u = await stockage.lire((d) => d.usagers.parId(id));
  if (!u) throw new Error('Compte introuvable.');
  return u;
}

describe('gabarits des courriels', () => {
  const variables = {
    pseudo: 'test-gabarit',
    lien: `${ADRESSE_SITE}/compte/verifier#jeton=abc`,
    lienOubli: `${ADRESSE_SITE}/compte/mot-de-passe-oublie`,
    instant: DEBUT,
    contact: CONTACT,
  };
  /** L'avis d'incident porte en plus le texte que l'équipe a écrit dans la langue du compte. */
  const variablesDe = (langue: LangueCourriel) => ({
    ...variables,
    avis: Object.fromEntries(RUBRIQUES_AVIS.map((r) => [r, `Texte de test (${langue}, ${r}).`])) as TexteAvis,
  });
  const modeles = [...MODELES_COURRIEL];

  it.each(modeles)('compose « %s » en français et en anglais, avec des sujets différents', (modele) => {
    const fr = composerCourriel(modele, 'fr', variablesDe('fr'));
    const en = composerCourriel(modele, 'en', variablesDe('en'));
    for (const contenu of [fr, en]) {
      expect(contenu.sujet).toContain('BENEX ATHLETIC');
      expect(contenu.texte).toContain('test-gabarit');
      expect(contenu.sujet).not.toMatch(/[\r\n]/);
    }
    expect(fr.sujet).not.toBe(en.sujet);
    expect(fr.texte).toContain('Bonjour');
    expect(en.texte).toContain('Hello');
  });

  it('met le lien dans les courriels qui en portent un, avec sa durée de validité', () => {
    expect(composerCourriel('verification', 'fr', variables).texte).toContain(variables.lien);
    expect(composerCourriel('verification', 'fr', variables).texte).toContain('48 heures');
    expect(composerCourriel('verification', 'en', variables).texte).toContain('48 hours');
    expect(composerCourriel('reinitialisation', 'fr', variables).texte).toContain('60 minutes');
    expect(composerCourriel('changement-adresse', 'fr', variables).texte).toContain(variables.lien);
    expect(composerCourriel('changement-adresse', 'fr', variables).texte).toContain('24 heures');
    expect(composerCourriel('changement-adresse', 'en', variables).texte).toContain('24 hours');
  });

  it('l’avis envoyé à l’ancienne adresse donne la date, le lien qui la rétablit pendant 7 jours et le contact', () => {
    const lien = `${ADRESSE_SITE}/compte/retablir-adresse#jeton=abc`;
    const avis = (langue: LangueCourriel) =>
      composerCourriel('adresse-modifiee', langue, { pseudo: 'test-gabarit', lien, instant: DEBUT, contact: CONTACT });
    for (const langue of ['fr', 'en'] as const) {
      expect(avis(langue).texte).toContain(lien);
      expect(avis(langue).texte).toContain(CONTACT);
      expect(avis(langue).texte).toContain('Montréal');
    }
    expect(avis('fr').texte).toContain('valable 7 jours');
    expect(avis('en').texte).toContain('valid for 7 days');
    expect(avis('fr').texte).toContain('ne contient ni la nouvelle adresse');
  });

  it('l’avis envoyé à l’adresse remplacée par un rétablissement donne la date et le contact, sans lien', () => {
    for (const langue of ['fr', 'en'] as const) {
      const contenu = composerCourriel('adresse-retablie', langue, {
        pseudo: 'test-gabarit',
        instant: DEBUT,
        contact: CONTACT,
      });
      expect(contenu.texte).toContain(CONTACT);
      expect(contenu.texte).toContain('Montréal');
      expect(contenu.texte).not.toContain('#jeton=');
    }
    expect(composerCourriel('adresse-retablie', 'fr', variables).texte).toContain('ne contient ni l’adresse rétablie');
  });

  it('un courriel qui date un changement donne l’heure de Montréal, avec son fuseau', () => {
    // 20 h 30 le 13 décembre à Montréal : en UTC, c'est déjà le 14.
    const instant = new Date('2026-12-14T01:30:00.000Z');
    for (const modele of ['mot-de-passe-modifie', 'adresse-modifiee', 'adresse-retablie'] as const) {
      const texte = (langue: LangueCourriel) =>
        composerCourriel(modele, langue, { ...variables, instant }).texte.replace(/[\u00a0\u202f]/g, ' ');
      expect(texte('fr'), modele).toContain('13 décembre 2026 à 20 h 30 (heure de Montréal)');
      expect(texte('en'), modele).toContain('December 13, 2026 at 8:30 p.m. (Montréal time)');
      expect(texte('fr') + texte('en'), modele).not.toContain('UTC');
    }
  });

  it('la notification de changement propose la page « mot de passe oublié » et ne porte aucun lien à usage unique', () => {
    const contenu = composerCourriel('mot-de-passe-modifie', 'fr', variables);
    expect(contenu.texte).toContain(variables.lienOubli);
    expect(contenu.texte).not.toContain('#jeton=');
  });

  it('l’avis de modération renvoie à Mon espace sans dire quel contenu ni pourquoi', () => {
    const lien = `${ADRESSE_SITE}/mon-espace/moderation`;
    for (const langue of ['fr', 'en'] as const) {
      const contenu = composerCourriel('moderation', langue, { pseudo: 'test-gabarit', lien });
      expect(contenu.texte).toContain(lien);
      expect(contenu.texte).not.toContain('#jeton=');
    }
    expect(composerCourriel('moderation', 'fr', { pseudo: 'test-gabarit', lien }).texte).toContain(
      'ne dit pas de quel contenu',
    );
  });

  it('refuse de composer un courriel sans sa variable obligatoire', () => {
    expect(() => composerCourriel('verification', 'fr', { pseudo: 'test-x' })).toThrow(/lien/);
    expect(() => composerCourriel('moderation', 'en', { pseudo: 'test-x' })).toThrow(/lien/);
    expect(() => composerCourriel('mot-de-passe-modifie', 'en', { pseudo: 'test-x', lienOubli: 'x' })).toThrow(
      /instant/,
    );
    expect(() => composerCourriel('changement-adresse', 'fr', { pseudo: 'test-x' })).toThrow(/lien/);
    expect(() =>
      composerCourriel('adresse-modifiee', 'fr', { pseudo: 'test-x', instant: DEBUT, contact: CONTACT }),
    ).toThrow(/lien/);
    expect(() => composerCourriel('adresse-modifiee', 'fr', { pseudo: 'test-x', lien: 'x', instant: DEBUT })).toThrow(
      /contact/,
    );
    expect(() => composerCourriel('adresse-modifiee', 'en', { pseudo: 'test-x', lien: 'x', contact: CONTACT })).toThrow(
      /instant/,
    );
    expect(() => composerCourriel('adresse-retablie', 'fr', { pseudo: 'test-x', instant: DEBUT })).toThrow(/contact/);
    expect(() => composerCourriel('adresse-retablie', 'en', { pseudo: 'test-x', contact: CONTACT })).toThrow(/instant/);
  });
});

describe('vérification de l’adresse', () => {
  it('l’inscription met un courriel de confirmation en file, sans jeton en base', async () => {
    const { usagerId } = await inscrire('verif');
    expect((await usager(usagerId)).courrielVerifieLe).toBeNull();
    const file = await courriels();
    expect(file).toHaveLength(1);
    expect(file[0]).toMatchObject({ modele: 'verification', statut: 'en-attente', usagerId, tentatives: 0 });
    expect((await lireTout()).jetons ?? []).toHaveLength(0);
    // La file ne garde ni adresse, ni texte, ni jeton.
    expect(JSON.stringify(file)).not.toContain('@example.test');
  });

  it('la tâche envoie le lien (fragment #jeton) et la base ne garde que l’empreinte du jeton', async () => {
    const { usagerId } = await inscrire('lien');
    const bilan = await traiterFileCourriels(optionsFile());
    expect(bilan).toEqual({ envoyes: 1, reportes: 0, echecs: 0, annules: 0 });
    expect(envoi.messages).toHaveLength(1);
    expect(envoi.messages[0]?.a).toBe('lien@example.test');
    expect(envoi.messages[0]?.sujet).toBe('Confirmez votre adresse courriel BENEX ATHLETIC');
    const jeton = jetonDuDernierLien('/compte/verifier');
    const brut = await readFile(path.join(dossier, NOM_FICHIER), 'utf8');
    expect(brut).not.toContain(jeton);
    expect(brut).toContain(empreinteJeton(jeton));
    expect((await courriels())[0]).toMatchObject({ statut: 'envoye', tentatives: 1 });

    await confirmerAdresse(jeton, options());
    expect((await usager(usagerId)).courrielVerifieLe).toBe(DEBUT.toISOString());
  });

  it('un lien de confirmation sert une seule fois', async () => {
    await inscrire('unique');
    await traiterFileCourriels(optionsFile());
    const jeton = jetonDuDernierLien('/compte/verifier');
    await confirmerAdresse(jeton, options());
    await expect(confirmerAdresse(jeton, options())).rejects.toThrow(MESSAGE_LIEN_INVALIDE);
  });

  it('un lien de confirmation expire après 48 heures', async () => {
    await inscrire('expire');
    await traiterFileCourriels(optionsFile());
    const jeton = jetonDuDernierLien('/compte/verifier');
    avancer(48 * 60 * MINUTE);
    await expect(confirmerAdresse(jeton, options())).rejects.toThrow(MESSAGE_LIEN_INVALIDE);
  });

  it('refuse un jeton vide, trop long ou inconnu, avec le même message', async () => {
    for (const jeton of ['', '   ', 'x'.repeat(129), 'jeton-inconnu']) {
      await expect(confirmerAdresse(jeton, options())).rejects.toThrow(MESSAGE_LIEN_INVALIDE);
    }
  });

  it('renvoie un lien sur demande, trois fois par heure au plus, et plus du tout une fois l’adresse confirmée', async () => {
    const { usagerId } = await inscrire('renvoi');
    expect(await renvoyerConfirmation(usagerId, options())).toBe('en-file');
    expect(await renvoyerConfirmation(usagerId, options())).toBe('en-file');
    // L'inscription a déjà mis un message en file : trois en une heure.
    expect(await renvoyerConfirmation(usagerId, options())).toBe('limite');
    avancer(61 * MINUTE);
    expect(await renvoyerConfirmation(usagerId, options())).toBe('en-file');
    await traiterFileCourriels(optionsFile());
    await confirmerAdresse(jetonDuDernierLien('/compte/verifier'), options());
    expect(await renvoyerConfirmation(usagerId, options())).toBe('deja-confirmee');
  });

  it('n’envoie plus une confirmation devenue sans objet, et les autres liens de confirmation cessent de servir', async () => {
    const { usagerId } = await inscrire('sans-objet');
    await traiterFileCourriels(optionsFile({ limite: 1 }));
    const premier = jetonDuDernierLien('/compte/verifier');
    await renvoyerConfirmation(usagerId, options());
    await traiterFileCourriels(optionsFile());
    const second = jetonDuDernierLien('/compte/verifier');
    expect(second).not.toBe(premier);
    await confirmerAdresse(second, options());
    await expect(confirmerAdresse(premier, options())).rejects.toThrow(MESSAGE_LIEN_INVALIDE);
    await renvoyerConfirmation(usagerId, options());
    expect(await traiterFileCourriels(optionsFile())).toMatchObject({ envoyes: 0, annules: 0 });
  });

  it('écrit en anglais pour un compte réglé en anglais', async () => {
    const { usagerId } = await inscrire('anglais');
    await changerLangueCourriels(usagerId, 'en', options());
    await traiterFileCourriels(optionsFile());
    expect(envoi.messages[0]?.sujet).toBe('Confirm your BENEX ATHLETIC email address');
    await expect(changerLangueCourriels(usagerId, 'de', options())).rejects.toThrow(ErreurMetier);
  });

  it('les liens mènent aux pages dans la langue du courriel si elle est servie, sinon aux pages françaises', async () => {
    const dernierTexte = () => envoi.messages.at(-1)?.texte ?? '';
    // Anglais servi : le lien de confirmation et celui du mot de passe oublié mènent aux pages anglaises.
    const { usagerId } = await inscrire('liens-anglais', 'en');
    await traiterFileCourriels(optionsFile({ langues: ['fr', 'en'] }));
    expect(dernierTexte()).toContain(`${ADRESSE_SITE}/en/compte/verifier#jeton=`);
    await changerMotDePasse(usagerId, { actuel: MOT_DE_PASSE, nouveau: NOUVEAU }, options());
    await traiterFileCourriels(optionsFile({ langues: ['fr', 'en'] }));
    expect(envoi.messages.at(-1)?.sujet).toBe('Your BENEX ATHLETIC password was changed');
    expect(dernierTexte()).toContain(`${ADRESSE_SITE}/en/compte/mot-de-passe-oublie`);
    // L'avis de modération ouvre la page qui donne la décision et permet de la contester, dans la même langue.
    await stockage.transaction((d) => mettreEnFile(d, usagerId, 'moderation', horloge));
    await traiterFileCourriels(optionsFile({ langues: ['fr', 'en'] }));
    expect(envoi.messages.at(-1)?.sujet).toBe('A moderation decision concerns your BENEX ATHLETIC account');
    expect(dernierTexte()).toContain(`open this page:\n${ADRESSE_SITE}/en/mon-espace/moderation\n`);
    // Anglais non servi (réglage par défaut) : le courriel reste en anglais, ses liens mènent aux pages françaises.
    const { usagerId: sansAnglais } = await inscrire('liens-sans-anglais', 'en');
    await traiterFileCourriels(optionsFile({ langues: ['fr'] }));
    expect(envoi.messages.at(-1)?.sujet).toBe('Confirm your BENEX ATHLETIC email address');
    expect(dernierTexte()).toContain(`${ADRESSE_SITE}/compte/verifier#jeton=`);
    expect(dernierTexte()).not.toContain('/en/');
    await stockage.transaction((d) => mettreEnFile(d, sansAnglais, 'moderation', horloge));
    await traiterFileCourriels(optionsFile({ langues: ['fr'] }));
    expect(dernierTexte()).toContain(`open this page:\n${ADRESSE_SITE}/mon-espace/moderation\n`);
    // Compte en français : pages françaises, même si l'anglais est servi.
    await inscrire('liens-francais', 'fr');
    await traiterFileCourriels(optionsFile({ langues: ['fr', 'en'] }));
    expect(dernierTexte()).toContain(`${ADRESSE_SITE}/compte/verifier#jeton=`);
    expect(dernierTexte()).not.toContain('/en/');
  });
});

describe('mot de passe oublié', () => {
  it('une adresse sans compte ne met rien en file et ne lève aucune erreur', async () => {
    await demanderReinitialisation('personne@example.test', options());
    expect(await courriels()).toHaveLength(0);
  });

  it('une adresse connue met un lien en file ; au-delà de trois par heure, la demande est ignorée sans le dire', async () => {
    await inscrire('oubli');
    for (let i = 0; i < 5; i++) await demanderReinitialisation('oubli@example.test', options());
    const liens = (await courriels()).filter((c) => c.modele === 'reinitialisation');
    expect(liens).toHaveLength(3);
  });

  it('même durée de réponse, que l’adresse ait un compte ou non', async () => {
    await inscrire('duree');
    const mesurer = async (courriel: string) => {
      const debut = performance.now();
      await avecDureeMinimale(300, () => demanderReinitialisation(courriel, options()));
      return performance.now() - debut;
    };
    const connue = await mesurer('duree@example.test');
    const inconnue = await mesurer('inconnue@example.test');
    expect(connue).toBeGreaterThanOrEqual(295);
    expect(inconnue).toBeGreaterThanOrEqual(295);
    expect(Math.abs(connue - inconnue)).toBeLessThan(100);
  });

  it('la durée minimale vaut aussi quand le travail échoue', async () => {
    const attentes: number[] = [];
    const attendre = async (ms: number) => void attentes.push(ms);
    await expect(
      avecDureeMinimale(
        1000,
        async () => {
          throw new Error('panne');
        },
        attendre,
      ),
    ).rejects.toThrow('panne');
    expect(attentes).toHaveLength(1);
    expect(attentes[0]).toBeGreaterThan(900);
    attentes.length = 0;
    await avecDureeMinimale(1000, async () => 'fait', attendre);
    expect(attentes[0]).toBeGreaterThan(900);
  });

  it('le lien choisit un nouveau mot de passe, ferme toutes les sessions et envoie une notification sans le mot de passe', async () => {
    const { usagerId } = await inscrire('reinit');
    const autre = await connecter({ courriel: 'reinit@example.test', motDePasse: MOT_DE_PASSE }, options());
    expect(autre).not.toBeNull();
    await demanderReinitialisation('reinit@example.test', options());
    await traiterFileCourriels(optionsFile());
    const jeton = jetonDuDernierLien('/compte/reinitialiser');
    expect(envoi.messages.at(-1)?.sujet).toBe('Réinitialiser votre mot de passe BENEX ATHLETIC');

    avancer(5 * MINUTE);
    await reinitialiserMotDePasse(jeton, NOUVEAU, options());
    const sessions = await sessionsDe(usagerId);
    expect(sessions).toHaveLength(0);
    expect(await connecter({ courriel: 'reinit@example.test', motDePasse: MOT_DE_PASSE }, options())).toBeNull();
    expect(await connecter({ courriel: 'reinit@example.test', motDePasse: NOUVEAU }, options())).not.toBeNull();
    // Le lien prouve la réception des courriels : l'adresse est confirmée.
    expect((await usager(usagerId)).courrielVerifieLe).not.toBeNull();

    await traiterFileCourriels(optionsFile());
    const notification = envoi.messages.at(-1);
    expect(notification?.sujet).toBe('Votre mot de passe BENEX ATHLETIC a été modifié');
    expect(notification?.texte).not.toContain(NOUVEAU);
    expect(notification?.texte).not.toContain(MOT_DE_PASSE);
    expect(notification?.texte).toContain(`${ADRESSE_SITE}/compte/mot-de-passe-oublie`);

    await expect(reinitialiserMotDePasse(jeton, 'encore une phrase de test', options())).rejects.toThrow(
      MESSAGE_LIEN_INVALIDE,
    );
  });

  it('un lien de réinitialisation expire après 60 minutes', async () => {
    await inscrire('soixante');
    await demanderReinitialisation('soixante@example.test', options());
    await traiterFileCourriels(optionsFile());
    const jeton = jetonDuDernierLien('/compte/reinitialiser');
    avancer(60 * MINUTE);
    await expect(reinitialiserMotDePasse(jeton, NOUVEAU, options())).rejects.toThrow(MESSAGE_LIEN_INVALIDE);
  });

  it('utiliser un lien rend les autres liens de réinitialisation inutilisables', async () => {
    await inscrire('deux-liens');
    await demanderReinitialisation('deux-liens@example.test', options());
    await traiterFileCourriels(optionsFile());
    const premier = jetonDuDernierLien('/compte/reinitialiser');
    await demanderReinitialisation('deux-liens@example.test', options());
    await traiterFileCourriels(optionsFile());
    const second = jetonDuDernierLien('/compte/reinitialiser');
    await reinitialiserMotDePasse(second, NOUVEAU, options());
    await expect(reinitialiserMotDePasse(premier, 'une troisième phrase de test', options())).rejects.toThrow(
      MESSAGE_LIEN_INVALIDE,
    );
  });

  it('un lien de confirmation d’adresse ne sert pas à changer le mot de passe', async () => {
    await inscrire('mauvais-type');
    await traiterFileCourriels(optionsFile());
    const jeton = jetonDuDernierLien('/compte/verifier');
    await expect(reinitialiserMotDePasse(jeton, NOUVEAU, options())).rejects.toThrow(MESSAGE_LIEN_INVALIDE);
  });

  it('une demande restée trop longtemps en file n’est plus envoyée', async () => {
    await inscrire('perime');
    await traiterFileCourriels(optionsFile());
    await demanderReinitialisation('perime@example.test', options());
    avancer(61 * MINUTE);
    expect(await traiterFileCourriels(optionsFile())).toMatchObject({ envoyes: 0, annules: 1 });
  });
});

describe('changement du mot de passe', () => {
  it('exige le mot de passe actuel et un mot de passe différent', async () => {
    const { usagerId } = await inscrire('change-refus');
    await expect(
      changerMotDePasse(usagerId, { actuel: 'pas le bon du tout', nouveau: NOUVEAU }, options()),
    ).rejects.toThrow('Le mot de passe actuel est incorrect.');
    await expect(
      changerMotDePasse(usagerId, { actuel: MOT_DE_PASSE, nouveau: MOT_DE_PASSE }, options()),
    ).rejects.toThrow(ErreurMetier);
  });

  it('ferme toutes les sessions, en ouvre une pour cet appareil, retire les liens en attente et notifie', async () => {
    const { usagerId, jeton: premiereSession } = await inscrire('change');
    await demanderReinitialisation('change@example.test', options());
    await traiterFileCourriels(optionsFile());
    const lienEnAttente = jetonDuDernierLien('/compte/reinitialiser');

    const { jeton } = await changerMotDePasse(usagerId, { actuel: MOT_DE_PASSE, nouveau: NOUVEAU }, options());
    const sessions = await sessionsDe(usagerId);
    expect(sessions.map((s) => s.empreinte)).toEqual([empreinteJeton(jeton)]);
    expect(sessions.map((s) => s.empreinte)).not.toContain(empreinteJeton(premiereSession));
    await expect(reinitialiserMotDePasse(lienEnAttente, 'une phrase choisie par un tiers', options())).rejects.toThrow(
      MESSAGE_LIEN_INVALIDE,
    );
    await traiterFileCourriels(optionsFile());
    expect(envoi.messages.at(-1)?.sujet).toBe('Votre mot de passe BENEX ATHLETIC a été modifié');
    expect(envoi.messages.at(-1)?.texte).not.toContain(NOUVEAU);
  });
});

describe('changement de l’adresse courriel', () => {
  const demander = (usagerId: string, nouvelle: string, motDePasse = MOT_DE_PASSE) =>
    demanderChangementAdresse(usagerId, { nouvelle, motDePasse }, options());

  it('exige une adresse valide, différente de l’actuelle, et le mot de passe actuel ; l’adresse du compte ne change pas encore', async () => {
    const { usagerId } = await inscrire('demande');
    await expect(demander(usagerId, 'pas-une-adresse')).rejects.toThrow('Entrez une adresse courriel valide.');
    await expect(demander(usagerId, ' Demande@Example.TEST ')).rejects.toThrow('C’est déjà l’adresse de votre compte.');
    await expect(demander(usagerId, 'nouvelle-demande@example.test', 'pas le bon du tout')).rejects.toThrow(
      'Le mot de passe actuel est incorrect.',
    );
    expect((await usager(usagerId)).courrielEnAttente).toBeNull();

    expect(await demander(usagerId, ' Nouvelle-Demande@Example.test ')).toBe('en-file');
    const compte = await usager(usagerId);
    expect(compte.courriel).toBe('demande@example.test');
    expect(compte.courrielEnAttente).toBe('nouvelle-demande@example.test');
    expect(compte.courrielEnAttenteLe).toBe(DEBUT.toISOString());
    const message = (await courriels()).find((c) => c.modele === 'changement-adresse');
    expect(message).toMatchObject({ statut: 'en-attente', usagerId, destinataire: null });
  });

  it('le lien part vers la nouvelle adresse ; l’ouvrir remplace l’adresse, la confirme, retire les autres liens et avertit l’ancienne', async () => {
    const { usagerId } = await inscrire('ancienne');
    const session = await connecter({ courriel: 'ancienne@example.test', motDePasse: MOT_DE_PASSE }, options());
    await traiterFileCourriels(optionsFile());
    const verification = jetonDuDernierLien('/compte/verifier');
    await demanderReinitialisation('ancienne@example.test', options());
    await traiterFileCourriels(optionsFile());
    const reinitialisation = jetonDuDernierLien('/compte/reinitialiser');

    await demander(usagerId, 'nouvelle@example.test');
    await traiterFileCourriels(optionsFile());
    const lien = envoi.messages.at(-1);
    expect(lien?.a).toBe('nouvelle@example.test');
    expect(lien?.sujet).toBe('Confirmez la nouvelle adresse de votre compte BENEX ATHLETIC');
    const jeton = jetonDuDernierLien('/compte/changer-adresse');
    // Le lien ne sert ni à confirmer l'adresse, ni à choisir un mot de passe.
    await expect(confirmerAdresse(jeton, options())).rejects.toThrow(MESSAGE_LIEN_INVALIDE);
    await expect(reinitialiserMotDePasse(jeton, NOUVEAU, options())).rejects.toThrow(MESSAGE_LIEN_INVALIDE);

    avancer(10 * MINUTE);
    await confirmerChangementAdresse(jeton, options());
    const compte = await usager(usagerId);
    expect(compte).toMatchObject({
      courriel: 'nouvelle@example.test',
      courrielVerifieLe: horloge.toISOString(),
      courrielEnAttente: null,
      courrielEnAttenteLe: null,
    });
    // Les liens partis vers l'ancienne adresse ne servent plus ; le lien utilisé non plus.
    await expect(confirmerAdresse(verification, options())).rejects.toThrow(MESSAGE_LIEN_INVALIDE);
    await expect(reinitialiserMotDePasse(reinitialisation, NOUVEAU, options())).rejects.toThrow(MESSAGE_LIEN_INVALIDE);
    await expect(confirmerChangementAdresse(jeton, options())).rejects.toThrow(MESSAGE_LIEN_INVALIDE);
    // La session reste ouverte : le mot de passe n'a pas changé. On se connecte désormais avec la nouvelle adresse.
    expect((await sessionsDe(usagerId)).map((s) => s.empreinte)).toContain(empreinteJeton(session?.jeton ?? ''));
    expect(await connecter({ courriel: 'ancienne@example.test', motDePasse: MOT_DE_PASSE }, options())).toBeNull();
    expect(await connecter({ courriel: 'nouvelle@example.test', motDePasse: MOT_DE_PASSE }, options())).not.toBeNull();

    // L'avis part vers l'ancienne adresse, la seule que la file garde, et l'oublie une fois envoyé ; seul le lien
    // « Ce n'était pas moi » qu'il porte garde encore cette adresse, le temps qu'il vaut.
    expect((await courriels()).find((c) => c.modele === 'adresse-modifiee')).toMatchObject({
      statut: 'en-attente',
      destinataire: 'ancienne@example.test',
    });
    await traiterFileCourriels(optionsFile());
    const avis = envoi.messages.at(-1);
    expect(avis?.a).toBe('ancienne@example.test');
    expect(avis?.sujet).toBe('L’adresse courriel de votre compte BENEX ATHLETIC a été changée');
    expect(avis?.texte).toContain(CONTACT);
    expect(avis?.texte).toContain(`${ADRESSE_SITE}/compte/retablir-adresse#jeton=`);
    expect(avis?.texte).not.toContain('nouvelle@example.test');
    expect((await courriels()).find((c) => c.modele === 'adresse-modifiee')).toMatchObject({
      statut: 'envoye',
      destinataire: null,
    });
    const fichier = await lireTout();
    expect(JSON.stringify(fichier.courriels)).not.toContain('ancienne@example.test');
    expect(JSON.stringify(fichier.jetons)).not.toContain(jetonDuDernierLien('/compte/retablir-adresse'));
    expect(
      (fichier.jetons ?? []).filter((j) => JSON.stringify(j).includes('ancienne@example.test')).map((j) => j.type),
    ).toEqual(['retablissement-adresse']);
  });

  it('une nouvelle demande remplace la précédente : ses liens cessent de servir, un message encore en file part vers la dernière adresse', async () => {
    const { usagerId } = await inscrire('remplace');
    await traiterFileCourriels(optionsFile());
    await demander(usagerId, 'premiere@example.test');
    await traiterFileCourriels(optionsFile());
    const premier = jetonDuDernierLien('/compte/changer-adresse');

    await demander(usagerId, 'seconde@example.test');
    await expect(confirmerChangementAdresse(premier, options())).rejects.toThrow(MESSAGE_LIEN_INVALIDE);
    // Deux demandes de suite, sans envoi entre elles : les deux messages partent vers la dernière adresse demandée.
    await demander(usagerId, 'troisieme@example.test');
    await traiterFileCourriels(optionsFile());
    const destinataires = envoi.messages.filter((m) => m.sujet.includes('nouvelle adresse')).map((m) => m.a);
    expect(destinataires).toEqual(['premiere@example.test', 'troisieme@example.test', 'troisieme@example.test']);
    await confirmerChangementAdresse(jetonDuDernierLien('/compte/changer-adresse'), options());
    expect((await usager(usagerId)).courriel).toBe('troisieme@example.test');
  });

  it('annuler la demande rend le lien inutilisable et annule un message encore en file', async () => {
    const { usagerId } = await inscrire('annule');
    await traiterFileCourriels(optionsFile());
    await demander(usagerId, 'annulee@example.test');
    await traiterFileCourriels(optionsFile());
    const jeton = jetonDuDernierLien('/compte/changer-adresse');
    await annulerChangementAdresse(usagerId, options());
    expect((await usager(usagerId)).courrielEnAttente).toBeNull();
    await expect(confirmerChangementAdresse(jeton, options())).rejects.toThrow(MESSAGE_LIEN_INVALIDE);

    await demander(usagerId, 'annulee@example.test');
    await annulerChangementAdresse(usagerId, options());
    expect(await traiterFileCourriels(optionsFile())).toMatchObject({ envoyes: 0, annules: 1 });
    // Sans demande en cours, annuler ne fait rien.
    await annulerChangementAdresse(usagerId, options());
    expect((await usager(usagerId)).courriel).toBe('annule@example.test');
  });

  it('une adresse déjà prise : même réponse à la demande ; seule la personne qui reçoit le lien l’apprend, et rien ne change', async () => {
    await inscrire('titulaire');
    const { usagerId } = await inscrire('demandeur');
    await traiterFileCourriels(optionsFile());
    expect(await demander(usagerId, 'titulaire@example.test')).toBe('en-file');
    await traiterFileCourriels(optionsFile());
    expect(envoi.messages.at(-1)?.a).toBe('titulaire@example.test');
    await expect(confirmerChangementAdresse(jetonDuDernierLien('/compte/changer-adresse'), options())).rejects.toThrow(
      MESSAGE_ADRESSE_PRISE,
    );
    expect(await usager(usagerId)).toMatchObject({ courriel: 'demandeur@example.test', courrielEnAttente: null });
    expect((await courriels()).some((c) => c.modele === 'adresse-modifiee')).toBe(false);
  });

  it('l’adresse prise entre la demande et la confirmation n’est pas volée à son nouveau compte', async () => {
    const { usagerId } = await inscrire('lent');
    await traiterFileCourriels(optionsFile());
    await demander(usagerId, 'convoitee@example.test');
    await traiterFileCourriels(optionsFile());
    const jeton = jetonDuDernierLien('/compte/changer-adresse');
    await inscrire('convoitee');
    await expect(confirmerChangementAdresse(jeton, options())).rejects.toThrow(MESSAGE_ADRESSE_PRISE);
    expect((await usager(usagerId)).courriel).toBe('lent@example.test');
  });

  it('le lien expire après 24 heures ; la demande est retirée par la purge après 2 jours', async () => {
    const { usagerId } = await inscrire('expire');
    await traiterFileCourriels(optionsFile());
    await demander(usagerId, 'expiree@example.test');
    await traiterFileCourriels(optionsFile());
    const jeton = jetonDuDernierLien('/compte/changer-adresse');
    avancer(24 * 60 * MINUTE);
    await expect(confirmerChangementAdresse(jeton, options())).rejects.toThrow(MESSAGE_LIEN_INVALIDE);

    expect((await purgerDonneesExpirees(options())).adressesEnAttente).toBe(0);
    avancer(24 * 60 * MINUTE + MINUTE);
    expect((await purgerDonneesExpirees(options())).adressesEnAttente).toBe(1);
    expect(await usager(usagerId)).toMatchObject({ courrielEnAttente: null, courrielEnAttenteLe: null });
  });

  it('trois demandes par heure au plus ; au-delà, la demande en cours ne change pas', async () => {
    const { usagerId } = await inscrire('limite-adresse');
    for (const n of [1, 2, 3]) expect(await demander(usagerId, `essai-${n}@example.test`)).toBe('en-file');
    expect(await demander(usagerId, 'essai-4@example.test')).toBe('limite');
    expect((await usager(usagerId)).courrielEnAttente).toBe('essai-3@example.test');
    avancer(61 * MINUTE);
    expect(await demander(usagerId, 'essai-4@example.test')).toBe('en-file');
  });

  it('un nouveau mot de passe choisi depuis le lien « oublié » annule le changement en cours', async () => {
    const { usagerId } = await inscrire('reprise');
    await traiterFileCourriels(optionsFile());
    await demander(usagerId, 'tiers@example.test');
    await traiterFileCourriels(optionsFile());
    const lienTiers = jetonDuDernierLien('/compte/changer-adresse');
    await demanderReinitialisation('reprise@example.test', options());
    await traiterFileCourriels(optionsFile());
    await reinitialiserMotDePasse(jetonDuDernierLien('/compte/reinitialiser'), NOUVEAU, options());
    expect((await usager(usagerId)).courrielEnAttente).toBeNull();
    await expect(confirmerChangementAdresse(lienTiers, options())).rejects.toThrow(MESSAGE_LIEN_INVALIDE);
    expect((await usager(usagerId)).courriel).toBe('reprise@example.test');
  });

  it('l’export décrit la demande en cours et l’avis à envoyer, sans jeton', async () => {
    const { usagerId } = await inscrire('export-adresse');
    await traiterFileCourriels(optionsFile());
    await demander(usagerId, 'export-nouvelle@example.test');
    await traiterFileCourriels(optionsFile());
    const jeton = jetonDuDernierLien('/compte/changer-adresse');
    const avant = await exporterDonnees(usagerId, options());
    expect(avant.compte).toMatchObject({
      changementAdresseEnCours: { nouvelleAdresse: 'export-nouvelle@example.test', demandeLe: DEBUT.toISOString() },
    });
    expect(JSON.stringify(avant)).not.toContain(jeton);
    await confirmerChangementAdresse(jeton, options());
    const apres = await exporterDonnees(usagerId, options());
    expect(apres.compte).toMatchObject({ courriel: 'export-nouvelle@example.test', changementAdresseEnCours: null });
    expect(apres.courrielsDeService).toContainEqual(
      expect.objectContaining({ modele: 'adresse-modifiee', destinataire: 'export-adresse@example.test' }),
    );
  });
});

describe('« Ce n’était pas moi » : rétablir l’ancienne adresse', () => {
  /**
   * Un tiers connaît le mot de passe : il change l'adresse pour la sienne, confirme depuis sa boîte, puis change le mot
   * de passe. La personne reçoit l'avis à son adresse.
   */
  async function compteDetourne(nom: string, adresses: string[] = [`${nom}-tiers@example.test`]) {
    const { usagerId } = await inscrire(nom);
    await traiterFileCourriels(optionsFile());
    for (const adresse of adresses) {
      // Chaque changement demande d'ouvrir un lien reçu : quelques minutes au moins entre deux.
      avancer(5 * MINUTE);
      await demanderChangementAdresse(usagerId, { nouvelle: adresse, motDePasse: MOT_DE_PASSE }, options());
      await traiterFileCourriels(optionsFile());
      await confirmerChangementAdresse(jetonDuDernierLien('/compte/changer-adresse'), options());
      await traiterFileCourriels(optionsFile());
    }
    return usagerId;
  }

  it('le lien de l’avis rétablit l’adresse, impose un nouveau mot de passe, ferme les sessions et avertit l’adresse remplacée', async () => {
    const usagerId = await compteDetourne('victime');
    const lien = jetonDuDernierLien('/compte/retablir-adresse');
    expect(envoi.messages.at(-1)?.a).toBe('victime@example.test');
    // Le tiers ouvre une session et change le mot de passe : le lien reste valable.
    const sessionTiers = await connecter(
      { courriel: 'victime-tiers@example.test', motDePasse: MOT_DE_PASSE },
      options(),
    );
    expect(sessionTiers).not.toBeNull();
    await changerMotDePasse(usagerId, { actuel: MOT_DE_PASSE, nouveau: 'le mot de passe du tiers' }, options());
    await demanderChangementAdresse(
      usagerId,
      { nouvelle: 'victime-tiers-2@example.test', motDePasse: 'le mot de passe du tiers' },
      options(),
    );
    await traiterFileCourriels(optionsFile());
    const envoisAvant = envoi.messages.length;

    avancer(3 * 24 * 60 * MINUTE);
    await retablirAncienneAdresse(lien, NOUVEAU, options());
    expect(await usager(usagerId)).toMatchObject({
      courriel: 'victime@example.test',
      courrielVerifieLe: horloge.toISOString(),
      courrielEnAttente: null,
    });
    expect(await sessionsDe(usagerId)).toEqual([]);
    expect(
      await connecter({ courriel: 'victime@example.test', motDePasse: 'le mot de passe du tiers' }, options()),
    ).toBeNull();
    expect(await connecter({ courriel: 'victime-tiers@example.test', motDePasse: NOUVEAU }, options())).toBeNull();
    expect(await connecter({ courriel: 'victime@example.test', motDePasse: NOUVEAU }, options())).not.toBeNull();
    // Le lien ne sert qu'une fois ; le changement que le tiers avait demandé ne peut plus aboutir.
    await expect(retablirAncienneAdresse(lien, NOUVEAU, options())).rejects.toThrow(MESSAGE_LIEN_INVALIDE);
    await expect(confirmerChangementAdresse(jetonDuDernierLien('/compte/changer-adresse'), options())).rejects.toThrow(
      MESSAGE_LIEN_INVALIDE,
    );

    // Un avis sans lien part vers l'adresse remplacée ; aucune notification de mot de passe vers la personne.
    await traiterFileCourriels(optionsFile());
    const nouveaux = envoi.messages.slice(envoisAvant);
    expect(nouveaux.map((m) => [m.a, m.sujet])).toEqual([
      ['victime-tiers@example.test', 'Votre compte BENEX ATHLETIC n’utilise plus cette adresse'],
    ]);
    expect(nouveaux[0]?.texte).not.toContain('#jeton=');
    expect(nouveaux[0]?.texte).not.toContain('victime@example.test');
    expect(nouveaux[0]?.texte).toContain(CONTACT);
    expect(JSON.stringify((await lireTout()).courriels)).not.toContain('victime-tiers@example.test');
  });

  it('dès le changement, l’ancienne adresse reste réservée : ni inscription ni changement d’adresse ne la prennent', async () => {
    const { usagerId } = await inscrire('reservee');
    const { usagerId: autreId } = await inscrire('autre-compte');
    await traiterFileCourriels(optionsFile());
    const squat = () =>
      creerCompte(
        { pseudo: 'test-squat', courriel: 'reservee@example.test', motDePasse: MOT_DE_PASSE, ...QUEBEC },
        options(),
      );
    const demandeAutre = () =>
      demanderChangementAdresse(autreId, { nouvelle: 'reservee@example.test', motDePasse: MOT_DE_PASSE }, options());
    // Un autre compte demande cette adresse pendant qu'elle est encore celle du compte : le lien part vers elle.
    expect(await demandeAutre()).toBe('en-file');
    await traiterFileCourriels(optionsFile());
    const lienAutre = jetonDuDernierLien('/compte/changer-adresse');
    await demanderChangementAdresse(
      usagerId,
      { nouvelle: 'reservee-tiers@example.test', motDePasse: MOT_DE_PASSE },
      options(),
    );
    await traiterFileCourriels(optionsFile());
    await confirmerChangementAdresse(jetonDuDernierLien('/compte/changer-adresse'), options());

    // L'avis attend encore son envoi : la file garde l'adresse, qui reste réservée. Même refus qu'une adresse prise.
    expect((await courriels()).find((c) => c.modele === 'adresse-modifiee')?.statut).toBe('en-attente');
    await expect(squat()).rejects.toThrow('Impossible de créer ce compte.');
    await expect(confirmerChangementAdresse(lienAutre, options())).rejects.toThrow(MESSAGE_ADRESSE_PRISE);

    // Avis envoyé : le lien « Ce n'était pas moi » garde la réservation.
    await traiterFileCourriels(optionsFile());
    expect((await courriels()).find((c) => c.modele === 'adresse-modifiee')?.statut).toBe('envoye');
    await expect(squat()).rejects.toThrow('Impossible de créer ce compte.');
    expect(await demandeAutre()).toBe('en-file');
    await traiterFileCourriels(optionsFile());
    await expect(confirmerChangementAdresse(jetonDuDernierLien('/compte/changer-adresse'), options())).rejects.toThrow(
      MESSAGE_ADRESSE_PRISE,
    );
    expect((await usager(autreId)).courriel).toBe('autre-compte@example.test');

    // Le lien expiré, l'adresse se libère.
    avancer(7 * 24 * 60 * MINUTE);
    await squat();
  });

  it('l’adresse la plus ancienne garde le dernier mot : une suite de changements ne rend pas le compte à son auteur', async () => {
    const usagerId = await compteDetourne('chaine', ['chaine-tiers-1@example.test', 'chaine-tiers-2@example.test']);
    const liens = envoi.messages
      .filter((m) => m.sujet === 'L’adresse courriel de votre compte BENEX ATHLETIC a été changée')
      .map((m) => ({ a: m.a, jeton: /retablir-adresse#jeton=([A-Za-z0-9_-]+)/.exec(m.texte)?.[1] ?? '' }));
    expect(liens.map((l) => l.a)).toEqual(['chaine@example.test', 'chaine-tiers-1@example.test']);
    const [premier, second] = liens;

    // Le lien reçu à la première adresse du tiers ne retire pas celui de la personne, envoyé avant.
    await retablirAncienneAdresse(second?.jeton ?? '', 'le mot de passe du tiers', options());
    expect((await usager(usagerId)).courriel).toBe('chaine-tiers-1@example.test');
    await retablirAncienneAdresse(premier?.jeton ?? '', NOUVEAU, options());
    expect((await usager(usagerId)).courriel).toBe('chaine@example.test');

    // Dans l'autre ordre : le lien de la personne retire celui envoyé après lui.
    const autre = await compteDetourne('chaine-b', ['chaine-b-tiers-1@example.test', 'chaine-b-tiers-2@example.test']);
    const liensB = envoi.messages
      .filter((m) => m.a.startsWith('chaine-b') && m.sujet.startsWith('L’adresse courriel'))
      .map((m) => /retablir-adresse#jeton=([A-Za-z0-9_-]+)/.exec(m.texte)?.[1] ?? '');
    await retablirAncienneAdresse(liensB[0] ?? '', NOUVEAU, options());
    await expect(retablirAncienneAdresse(liensB[1] ?? '', 'le mot de passe du tiers', options())).rejects.toThrow(
      MESSAGE_LIEN_INVALIDE,
    );
    expect((await usager(autre)).courriel).toBe('chaine-b@example.test');
  });

  it('une réinitialisation du mot de passe ne retire pas le lien ; il expire après 7 jours et la purge retire l’adresse', async () => {
    const usagerId = await compteDetourne('delai');
    const lien = jetonDuDernierLien('/compte/retablir-adresse');
    // Le tiers reçoit désormais les courriels du compte et réinitialise le mot de passe : le lien vaut toujours.
    await demanderReinitialisation('delai-tiers@example.test', options());
    await traiterFileCourriels(optionsFile());
    await reinitialiserMotDePasse(jetonDuDernierLien('/compte/reinitialiser'), 'le mot de passe du tiers', options());
    expect(JSON.stringify((await lireTout()).jetons)).toContain('delai@example.test');

    avancer(7 * 24 * 60 * MINUTE);
    await expect(retablirAncienneAdresse(lien, NOUVEAU, options())).rejects.toThrow(MESSAGE_LIEN_INVALIDE);
    expect((await usager(usagerId)).courriel).toBe('delai-tiers@example.test');
    // La purge retire les liens expirés avant son passage : au tour suivant.
    avancer(MINUTE);
    await purgerDonneesExpirees(options());
    expect(await readFile(path.join(dossier, NOM_FICHIER), 'utf8')).not.toContain('delai@example.test');
  });

  it('chaque lien ne sert qu’à sa propre règle', async () => {
    const { usagerId } = await inscrire('types');
    await traiterFileCourriels(optionsFile());
    const verification = jetonDuDernierLien('/compte/verifier');
    await expect(retablirAncienneAdresse(verification, NOUVEAU, options())).rejects.toThrow(MESSAGE_LIEN_INVALIDE);
    await demanderChangementAdresse(
      usagerId,
      { nouvelle: 'types-2@example.test', motDePasse: MOT_DE_PASSE },
      options(),
    );
    await traiterFileCourriels(optionsFile());
    await confirmerChangementAdresse(jetonDuDernierLien('/compte/changer-adresse'), options());
    await traiterFileCourriels(optionsFile());
    const lien = jetonDuDernierLien('/compte/retablir-adresse');
    await expect(confirmerAdresse(lien, options())).rejects.toThrow(MESSAGE_LIEN_INVALIDE);
    await expect(reinitialiserMotDePasse(lien, NOUVEAU, options())).rejects.toThrow(MESSAGE_LIEN_INVALIDE);
    await expect(confirmerChangementAdresse(lien, options())).rejects.toThrow(MESSAGE_LIEN_INVALIDE);
    await expect(retablirAncienneAdresse('', NOUVEAU, options())).rejects.toThrow(MESSAGE_LIEN_INVALIDE);
    expect((await usager(usagerId)).courriel).toBe('types-2@example.test');
  });

  it('l’export décrit l’adresse que le lien rétablit, sans le lien', async () => {
    const usagerId = await compteDetourne('export-retablir');
    const lien = jetonDuDernierLien('/compte/retablir-adresse');
    const donnees = await exporterDonnees(usagerId, options());
    expect(donnees.compte).toMatchObject({
      courriel: 'export-retablir-tiers@example.test',
      adressesARetablir: [expect.objectContaining({ adresse: 'export-retablir@example.test', utiliseLe: null })],
    });
    expect(JSON.stringify(donnees)).not.toContain(lien);
    expect(JSON.stringify(donnees)).not.toContain(empreinteJeton(lien));
  });

  it('une adresse donnée à un autre compte (restauration d’une sauvegarde) : rien n’est écrit, le lien resservira', async () => {
    const usagerId = await compteDetourne('restauree');
    const lien = jetonDuDernierLien('/compte/retablir-adresse');
    // Écriture directe, sans les règles : seule une restauration pourrait produire cet état.
    const intrus = { ...(await usager(usagerId)), id: 'compte-restaure', pseudo: 'test-restaure' };
    await stockage.transaction((d) =>
      d.usagers.inserer({
        ...intrus,
        pseudoNormalise: 'test-restaure',
        courriel: 'restauree@example.test',
        courrielEnAttente: null,
        courrielEnAttenteLe: null,
      }),
    );
    await expect(retablirAncienneAdresse(lien, NOUVEAU, options())).rejects.toThrow(MESSAGE_RETABLISSEMENT_IMPOSSIBLE);
    expect((await usager(usagerId)).courriel).toBe('restauree-tiers@example.test');
    await stockage.transaction((d) => d.usagers.supprimer('compte-restaure'));
    await retablirAncienneAdresse(lien, NOUVEAU, options());
    expect((await usager(usagerId)).courriel).toBe('restauree@example.test');
  });
});

describe('droits de l’équipe', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('une adresse de l’équipe ne donne aucun droit tant qu’elle n’est pas confirmée', async () => {
    vi.stubEnv('RUNAX_ADMIN_EMAILS', 'equipe@example.test, autre-equipe@example.test');
    vi.resetModules();
    const { estAdministrateur } = await import('@/lib/serveur/vue');
    expect(estAdministrateur('equipe@example.test', null)).toBe(false);
    expect(estAdministrateur(' Equipe@Example.test ', DEBUT.toISOString())).toBe(true);
    expect(estAdministrateur('membre@example.test', DEBUT.toISOString())).toBe(false);
  });
});

describe('file d’envoi', () => {
  const panneSmtp = (): EnvoiCourriel => ({
    mode: 'smtp',
    async envoyer() {
      throw new ErreurEnvoiCourriel('Échec de l’envoi SMTP (réponse 451).', 'EENVELOPE');
    },
  });

  it('réessaie après 1, 5, 15 puis 60 minutes, puis abandonne au 5e échec', async () => {
    await inscrire('pannes');
    const panne = panneSmtp();
    for (let essai = 1; essai <= ESSAIS_MAX; essai++) {
      const bilan = await traiterFileCourriels(optionsFile({ envoi: panne }));
      const [message] = await courriels();
      expect(message?.tentatives).toBe(essai);
      expect(message?.erreur).toBe('smtp-451');
      if (essai < ESSAIS_MAX) {
        expect(bilan.reportes).toBe(1);
        expect(message?.statut).toBe('en-attente');
        const delai = DELAIS_ESSAIS_MS[essai - 1] ?? 0;
        expect(Date.parse(message?.aEnvoyerLe ?? '')).toBe(horloge.getTime() + delai);
        // Rien ne repart avant l'heure prévue.
        expect(await traiterFileCourriels(optionsFile({ envoi: panne }))).toMatchObject({ reportes: 0 });
        avancer(delai);
      } else {
        expect(bilan.echecs).toBe(1);
        expect(message?.statut).toBe('echec');
      }
    }
    // Le jeton de chaque essai manqué a été retiré.
    expect((await lireTout()).jetons ?? []).toHaveLength(0);
  });

  it('abandonne aussitôt un message refusé par nos contrôles (liste blanche)', async () => {
    await inscrire('refus');
    const refus: EnvoiCourriel = {
      mode: 'smtp',
      async envoyer() {
        throw new ErreurEnvoiCourriel('Destinataire hors de la liste blanche des essais : message non envoyé.');
      },
    };
    expect(await traiterFileCourriels(optionsFile({ envoi: refus }))).toMatchObject({ echecs: 1 });
    expect((await courriels())[0]).toMatchObject({ statut: 'echec', erreur: 'refus', tentatives: 1 });
  });

  it('reprend un message resté « en-cours » après une interruption', async () => {
    const { usagerId } = await inscrire('reprise');
    const [message] = await courriels();
    if (!message) throw new Error('Message attendu.');
    await stockage.transaction((d) =>
      d.courriels.modifier(message.id, { statut: 'en-cours', verrouilleLe: horloge.toISOString(), tentatives: 1 }),
    );
    expect(await traiterFileCourriels(optionsFile())).toMatchObject({ envoyes: 0 });
    avancer(REPRISE_MS);
    expect(await traiterFileCourriels(optionsFile())).toMatchObject({ envoyes: 1 });
    expect((await courriels())[0]).toMatchObject({ statut: 'envoye', tentatives: 2, usagerId });
  });

  it('traite au plus la limite demandée par tour', async () => {
    for (const nom of ['lot-a', 'lot-b', 'lot-c']) await inscrire(nom);
    expect(await traiterFileCourriels(optionsFile({ limite: 2 }))).toMatchObject({ envoyes: 2 });
    expect(await traiterFileCourriels(optionsFile({ limite: 2 }))).toMatchObject({ envoyes: 1 });
  });

  it('la suppression du compte retire ses messages et ses jetons ; l’export les décrit sans jeton', async () => {
    const { usagerId } = await inscrire('suppression');
    await traiterFileCourriels(optionsFile());
    const jeton = jetonDuDernierLien('/compte/verifier');
    const exporte = JSON.stringify(await exporterDonnees(usagerId, options()));
    expect(exporte).toContain('courrielsDeService');
    expect(exporte).not.toContain(jeton);
    expect(exporte).not.toContain(empreinteJeton(jeton));
    await supprimerCompte(usagerId, options());
    const tout = await lireTout();
    expect(tout.courriels ?? []).toHaveLength(0);
    expect(tout.jetons ?? []).toHaveLength(0);
  });
});

describe('journaux', () => {
  it('ni adresse ni jeton dans les journaux, sur tout le parcours', async () => {
    const espions = (['log', 'info', 'warn', 'error', 'debug'] as const).map((n) =>
      vi.spyOn(console, n).mockImplementation(() => {}),
    );
    try {
      const { usagerId } = await inscrire('journaux');
      await traiterFileCourriels(optionsFile());
      const verification = jetonDuDernierLien('/compte/verifier');
      await confirmerAdresse(verification, options());
      await demanderReinitialisation('journaux@example.test', options());
      await traiterFileCourriels(optionsFile());
      const reinit = jetonDuDernierLien('/compte/reinitialiser');
      await reinitialiserMotDePasse(reinit, NOUVEAU, options());
      await traiterFileCourriels(optionsFile({ envoi: panneSmtpAvecAdresse() }));
      await tourDeTaches({ ...optionsFile(), stockage: stockageEnPanne() });
      await changerMotDePasse(usagerId, { actuel: NOUVEAU, nouveau: MOT_DE_PASSE }, options());
      // Changement d'adresse, puis rétablissement de l'ancienne : ni l'une ni l'autre adresse, ni les liens.
      await demanderChangementAdresse(
        usagerId,
        { nouvelle: 'journaux-nouvelle@example.test', motDePasse: MOT_DE_PASSE },
        options(),
      );
      await traiterFileCourriels(optionsFile());
      const changement = jetonDuDernierLien('/compte/changer-adresse');
      await confirmerChangementAdresse(changement, options());
      await traiterFileCourriels(optionsFile({ envoi: panneSmtpAvecAdresse() }));
      avancer(2 * MINUTE);
      await traiterFileCourriels(optionsFile());
      const retablissement = jetonDuDernierLien('/compte/retablir-adresse');
      await retablirAncienneAdresse(retablissement, NOUVEAU, options());
      await traiterFileCourriels(optionsFile({ envoi: panneSmtpAvecAdresse() }));

      const ecrit = [
        ...lignes,
        ...espions.flatMap((espion) => espion.mock.calls.map((appel) => appel.map(String).join(' '))),
      ];
      expect(lignes.length).toBeGreaterThan(0);
      for (const ligne of ecrit) {
        expect(ligne).not.toContain('journaux@example.test');
        expect(ligne).not.toContain('journaux-nouvelle@example.test');
        expect(ligne).not.toContain(changement);
        expect(ligne).not.toContain(retablissement);
        expect(ligne).not.toContain(verification);
        expect(ligne).not.toContain(reinit);
        expect(ligne).not.toContain(empreinteJeton(reinit));
        expect(ligne).not.toContain(NOUVEAU);
      }
    } finally {
      for (const espion of espions) espion.mockRestore();
    }
  });

  /** Panne dont le message brut cite l'adresse : seul le code doit sortir. */
  function panneSmtpAvecAdresse(): EnvoiCourriel {
    return {
      mode: 'smtp',
      async envoyer(message) {
        const erreur = new ErreurEnvoiCourriel('Échec de l’envoi SMTP (réponse 550).', 'EENVELOPE');
        Object.assign(erreur, { detail: `refusé pour ${message.a}` });
        throw erreur;
      },
    };
  }

  /** Stockage dont la panne cite une adresse dans son message. */
  function stockageEnPanne(): Stockage {
    const panne = () => {
      const erreur = new Error('échec pour journaux@example.test');
      erreur.name = 'ErreurBase';
      throw erreur;
    };
    return { ...stockage, transaction: panne, lire: panne } as Stockage;
  }
});

describe('communauté réservée aux adresses confirmées', () => {
  const sortie = {
    date: '2026-12-12',
    type: 'facile' as const,
    ...COURSE,
    titre: 'Sortie de test',
    distanceM: 5000,
    dureeS: 1800,
    deniveleM: null,
    notes: '',
    ressenti: '',
    rpe: null,
  };

  it('partager une sortie et commenter exigent une adresse confirmée', async () => {
    const auteur = await inscrire('auteur');
    const lecteur = await inscrire('lecteur');
    const sortieId = await creerSortie(auteur.usagerId, sortie, 'saisie', options());
    await expect(definirPartage(auteur.usagerId, sortieId, 'membres', true, options())).rejects.toThrow(
      MESSAGE_ADRESSE_A_CONFIRMER,
    );

    await traiterFileCourriels(optionsFile());
    for (const message of envoi.messages) {
      const jeton = /#jeton=([A-Za-z0-9_-]+)/.exec(message.texte)?.[1];
      if (jeton && message.a === 'auteur@example.test') await confirmerAdresse(jeton, options());
    }
    await definirPartage(auteur.usagerId, sortieId, 'membres', true, options());

    const vueLecteur = { usagerId: lecteur.usagerId, estAdmin: false };
    await expect(commenter(vueLecteur, sortieId, 'Bravo !', options())).rejects.toThrow(MESSAGE_ADRESSE_A_CONFIRMER);
    const jetonLecteur = envoi.messages
      .filter((m) => m.a === 'lecteur@example.test')
      .map((m) => /#jeton=([A-Za-z0-9_-]+)/.exec(m.texte)?.[1])
      .find(Boolean);
    await confirmerAdresse(jetonLecteur ?? '', options());
    await commenter(vueLecteur, sortieId, 'Bravo !', options());
  });

  it('chaque refus du partage porte la clé de son message, montré dans la langue de la page', async () => {
    const auteur = await inscrire('partage');
    const autre = await inscrire('autre-partage');
    const sortieId = await creerSortie(auteur.usagerId, sortie, 'saisie', options());
    const strava = await creerSortie(auteur.usagerId, sortie, 'strava', options());
    const refus = async (promesse: Promise<unknown>) => {
      const erreur = await promesse.then(
        () => null,
        (e: unknown) => e,
      );
      expect(erreur).toBeInstanceOf(ErreurMetier);
      const metier = erreur as ErreurMetier;
      return [metier.cle, metier.message, metier.dans('en')];
    };
    // Sans la case de consentement, rien n'est partagé.
    expect(await refus(definirPartage(auteur.usagerId, sortieId, 'membres', false, options()))).toEqual([
      'run.share.consent',
      'Cochez la case pour confirmer le partage de cette sortie avec les membres.',
      'Tick the box to confirm sharing this run with members.',
    ]);
    // Une sortie importée de Strava ne se partage pas, même avec la case.
    expect(await refus(definirPartage(auteur.usagerId, strava, 'membres', true, options()))).toEqual([
      'run.share.notAllowed',
      'Cette sortie ne peut pas être partagée avec les membres.',
      'This run cannot be shared with members.',
    ]);
    // Adresse pas encore confirmée.
    expect(await refus(definirPartage(auteur.usagerId, sortieId, 'membres', true, options()))).toEqual([
      'account.errors.confirmAddressFirst',
      MESSAGE_ADRESSE_A_CONFIRMER,
      'First confirm your email address: open the link received when you signed up, or request a new one from My space.',
    ]);
    // La sortie d'une autre personne est introuvable, même pour la rendre privée.
    expect(await refus(definirPartage(autre.usagerId, sortieId, 'prive', false, options()))).toEqual([
      'run.save.notFound',
      'Cette sortie est introuvable.',
      'This run cannot be found.',
    ]);
    // Rendre sa sortie privée ne demande ni la case ni une adresse confirmée.
    await definirPartage(auteur.usagerId, sortieId, 'prive', false, options());
  });
});

describe('tâches planifiées', () => {
  it('lit l’intervalle : défaut 60 s, 0 arrête, plafond d’une heure, valeur invalide ignorée', () => {
    expect(intervalleTaches({})).toBe(60_000);
    expect(intervalleTaches({ RUNAX_TACHES_INTERVALLE_S: '0' })).toBeNull();
    expect(intervalleTaches({ RUNAX_TACHES_INTERVALLE_S: '5' })).toBe(5000);
    expect(intervalleTaches({ RUNAX_TACHES_INTERVALLE_S: '99999' })).toBe(3_600_000);
    expect(intervalleTaches({ RUNAX_TACHES_INTERVALLE_S: '-3' })).toBe(60_000);
    expect(intervalleTaches({ RUNAX_TACHES_INTERVALLE_S: 'vite' })).toBe(60_000);
  });

  it('purge les jetons expirés et les messages traités depuis plus de 30 jours, garde le reste', async () => {
    const { usagerId } = await inscrire('purge');
    await traiterFileCourriels(optionsFile());
    await renvoyerConfirmation(usagerId, options());
    avancer(31 * 24 * 60 * MINUTE);
    const bilan = await purgerDonneesExpirees(options());
    expect(bilan.jetons).toBe(1);
    // Le premier message, envoyé il y a 31 jours, part ; le second, jamais traité, reste.
    expect(bilan.courriels).toBe(1);
    const restants = await courriels();
    expect(restants).toHaveLength(1);
    expect(restants[0]?.statut).toBe('en-attente');
  });
});
