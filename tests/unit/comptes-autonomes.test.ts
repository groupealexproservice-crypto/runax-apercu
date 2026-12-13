/**
 * Comptes autonomes (A1, 2e partie) : vérification de l'adresse, mot de passe oublié, changement du mot de passe, file
 * d'envoi et purge. Stockage JSON temporaire et adaptateur d'envoi en mémoire : aucun courriel ne part.
 * Comptes de test : pseudos « test-… », adresses en example.test.
 */
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { composerCourriel } from '@/lib/serveur/courriel/gabarits';
import { creerEnvoiMemoire, type EnvoiMemoire } from '@/lib/serveur/courriel/memoire';
import { ErreurEnvoiCourriel, type EnvoiCourriel } from '@/lib/serveur/courriel';
import { connecter, creerCompte, exporterDonnees, supprimerCompte } from '@/lib/serveur/comptes';
import { commenter } from '@/lib/serveur/communaute';
import type { Stockage } from '@/lib/serveur/depots';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { DELAIS_ESSAIS_MS, ESSAIS_MAX, REPRISE_MS, traiterFileCourriels } from '@/lib/serveur/file-courriels';
import { creerSortie, definirPartage } from '@/lib/serveur/journal';
import { avecDureeMinimale } from '@/lib/serveur/limitation';
import { MODELES_COURRIEL, type CourrielStocke, type LangueCourriel } from '@/lib/serveur/modele';
import {
  changerLangueCourriels,
  changerMotDePasse,
  confirmerAdresse,
  demanderReinitialisation,
  MESSAGE_ADRESSE_A_CONFIRMER,
  MESSAGE_LIEN_INVALIDE,
  reinitialiserMotDePasse,
  renvoyerConfirmation,
} from '@/lib/serveur/securite-compte';
import { empreinteJeton } from '@/lib/serveur/sessions';
import { creerMagasin, NOM_FICHIER } from '@/lib/serveur/stockage';
import { QUEBEC } from '../partages/stockages';
import { intervalleTaches, purgerDonneesExpirees, tourDeTaches } from '@/lib/serveur/taches';

const ADRESSE_SITE = 'https://www.runax.example';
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
const optionsFile = (autres: { envoi?: EnvoiCourriel; limite?: number } = {}) => ({
  stockage,
  envoi,
  adresseSite: ADRESSE_SITE,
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
    jetons?: { empreinte: string }[];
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
function jetonDuDernierLien(page: '/compte/verifier' | '/compte/reinitialiser'): string {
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
  };
  const modeles = [...MODELES_COURRIEL];

  it.each(modeles)('compose « %s » en français et en anglais, avec des sujets différents', (modele) => {
    const fr = composerCourriel(modele, 'fr', variables);
    const en = composerCourriel(modele, 'en', variables);
    for (const contenu of [fr, en]) {
      expect(contenu.sujet).toContain('RUNAX');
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
    expect(envoi.messages[0]?.sujet).toBe('Confirmez votre adresse courriel RUNAX');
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
    expect(envoi.messages[0]?.sujet).toBe('Confirm your RUNAX email address');
    await expect(changerLangueCourriels(usagerId, 'de', options())).rejects.toThrow(ErreurMetier);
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
    expect(envoi.messages.at(-1)?.sujet).toBe('Réinitialiser votre mot de passe RUNAX');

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
    expect(notification?.sujet).toBe('Votre mot de passe RUNAX a été modifié');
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
    expect(envoi.messages.at(-1)?.sujet).toBe('Votre mot de passe RUNAX a été modifié');
    expect(envoi.messages.at(-1)?.texte).not.toContain(NOUVEAU);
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

      const ecrit = [
        ...lignes,
        ...espions.flatMap((espion) => espion.mock.calls.map((appel) => appel.map(String).join(' '))),
      ];
      expect(lignes.length).toBeGreaterThan(0);
      for (const ligne of ecrit) {
        expect(ligne).not.toContain('journaux@example.test');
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
    titre: 'Sortie de test',
    distanceM: 5000,
    dureeS: 1800,
    deniveleM: null,
    notes: '',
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
