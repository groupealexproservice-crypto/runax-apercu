/**
 * Avis aux personnes touchées par un incident de confidentialité (lib/serveur/avis-incident.ts), joués sur chaque
 * adaptateur de stockage : fichier JSON dans tests/unit, PostgreSQL dans tests/postgres. Comptes de test et adaptateur
 * d'envoi en mémoire : aucun courriel ne part.
 *
 * - La préparation est réservée à l'équipe et demande le texte complet dans les deux langues. Les comptes choisis se
 *   donnent par pseudo ou adresse exacte ; une ligne sans compte bloque tout, et rien n'est gardé.
 * - À la relecture, le nombre de comptes est celui qui recevrait l'avis maintenant : un compte supprimé depuis la
 *   préparation ne compte plus.
 * - L'envoi demande ENVOYER. Il met un message par compte dans la file, note « avis.envoyer » au journal de l'équipe et
 *   vide la liste des comptes choisis. Un deuxième envoi, une version de plus de 7 jours et un avis dont aucun compte
 *   n'existe plus sont refusés, sans rien mettre en file.
 * - Dans la file, chaque compte reçoit le texte de sa langue, avec les coordonnées de la personne responsable ou, à
 *   défaut, le contact de BENEX ATHLETIC. Un message qui ne renvoie pas à un avis envoyé ne part pas. Le journal du serveur ne
 *   reçoit que des nombres.
 * - Seule une version préparée s'abandonne. La purge retire les versions préparées après 7 jours et les avis envoyés
 *   après 60 jours, avec leurs messages. L'export des données d'un compte reprend le texte qu'il a reçu.
 */
import { afterEach, describe, expect, it } from 'vitest';
import {
  LANGUES_AVIS,
  nomChamp,
  RUBRIQUES_AVIS,
  TITRES_RUBRIQUES,
  type LangueAvis,
  type RubriqueAvis,
} from '@/lib/domain/avis-incident';
import type { Vue } from '@/lib/domain/communaute';
import {
  abandonnerAvis,
  avisPourEquipe,
  avisRecents,
  envoyerAvis,
  preparerAvis,
  type SaisieAvis,
} from '@/lib/serveur/avis-incident';
import { exporterDonnees } from '@/lib/serveur/comptes';
import { creerEnvoiMemoire } from '@/lib/serveur/courriel/memoire';
import type { Stockage } from '@/lib/serveur/depots';
import { traiterFileCourriels } from '@/lib/serveur/file-courriels';
import { purgerDonneesExpirees } from '@/lib/serveur/taches';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const MAINTENANT = new Date('2026-12-14T15:00:00.000Z');
const MINUTE = 60 * 1000;
const JOUR = 24 * 60 * MINUTE;
const EQUIPE: Vue = { usagerId: 'equipe', estAdmin: true };
const MEMBRE: Vue = { usagerId: 'ana', estAdmin: false };
const CONTACT = 'https://runax.example.test/contact';
const RESPONSABLE = 'Responsable de test, vie-privee@example.test';
const REFUS_EQUIPE = 'Accès réservé à l’équipe BENEX ATHLETIC.';
/** Durées annoncées (7 jours pour une version préparée, 60 jours pour un avis envoyé), écrites en clair ici. */
const VALIDITE_BROUILLON = 7;
const CONSERVATION_ENVOYES = 60;

function plus(ms: number): Date {
  return new Date(MAINTENANT.getTime() + ms);
}

/** Texte de test d'une rubrique, reconnaissable à sa langue et à sa rubrique. */
function texte(langue: LangueAvis, rubrique: RubriqueAvis): string {
  return langue === 'fr' ? `Texte de test, rubrique ${rubrique}.` : `Test text, section ${rubrique}.`;
}

function champs(): Record<string, string> {
  return Object.fromEntries(
    LANGUES_AVIS.flatMap((langue) => RUBRIQUES_AVIS.map((r) => [nomChamp(langue, r), texte(langue, r)])),
  );
}

function saisie(cible: string, destinataires = ''): SaisieAvis {
  return { cible, destinataires, champs: champs() };
}

function journalDeTest() {
  const lignes: string[] = [];
  const noter = (ligne: string) => {
    lignes.push(ligne);
  };
  return { lignes, journal: { info: noter, warn: noter } };
}

export function suiteAvisIncident(fabrique: FabriqueStockage): void {
  const ouvertes: StockageDeTest[] = [];

  /** L'équipe, deux membres qui lisent leurs courriels en français et un en anglais. */
  async function nouveauStockage(): Promise<Stockage> {
    const base = await fabrique();
    ouvertes.push(base);
    await insererUsagers(
      base.stockage,
      usagerDeTest('equipe'),
      usagerDeTest('ana', 'test-Ana'),
      { ...usagerDeTest('ben'), langue: 'en' },
      usagerDeTest('cleo'),
    );
    return base.stockage;
  }

  afterEach(async () => {
    for (const base of ouvertes.splice(0)) await base.fermer();
  });

  async function preparer(stockage: Stockage, s: SaisieAvis, maintenant = MAINTENANT): Promise<string> {
    const resultat = await preparerAvis(EQUIPE, s, { stockage, maintenant });
    if (!resultat.ok) throw new Error(`Préparation refusée : ${JSON.stringify(resultat.erreurs)}`);
    return resultat.valeur;
  }

  async function envoyer(stockage: Stockage, id: string, maintenant = MAINTENANT): Promise<number> {
    return envoyerAvis(EQUIPE, id, 'ENVOYER', { stockage, maintenant, journal: journalDeTest().journal });
  }

  async function messagesDe(stockage: Stockage, usagerId: string) {
    return (await stockage.lire((d) => d.courriels.de(usagerId))).filter((c) => c.modele === 'avis-incident');
  }

  async function nombreAvis(stockage: Stockage): Promise<number> {
    return (await stockage.lire((d) => d.avisIncidents.recents(50))).length;
  }

  describe('avis d’incident : préparation', () => {
    it('est réservée à l’équipe, comme la liste et la relecture', async () => {
      const stockage = await nouveauStockage();
      const options = { stockage, maintenant: MAINTENANT };
      await expect(preparerAvis(MEMBRE, saisie('tous'), options)).rejects.toThrow(REFUS_EQUIPE);
      await expect(preparerAvis({ usagerId: null, estAdmin: true }, saisie('tous'), options)).rejects.toThrow(
        REFUS_EQUIPE,
      );
      await expect(avisRecents(MEMBRE, options)).rejects.toThrow(REFUS_EQUIPE);
      await expect(avisPourEquipe(MEMBRE, 'inconnu', options)).rejects.toThrow(REFUS_EQUIPE);
      expect(await nombreAvis(stockage)).toBe(0);
    });

    it('demande les comptes visés et chaque rubrique dans les deux langues, sans rien garder', async () => {
      const stockage = await nouveauStockage();
      const options = { stockage, maintenant: MAINTENANT };
      const vide = await preparerAvis(EQUIPE, { cible: 'quelques-uns', destinataires: '', champs: {} }, options);
      expect(vide.ok).toBe(false);
      if (vide.ok) return;
      expect(vide.erreurs).toContainEqual({ champ: 'cible', message: 'Choisissez les comptes à aviser.' });
      expect(vide.erreurs).toContainEqual({ champ: 'fr-circonstances', message: 'Rubrique obligatoire.' });
      expect(vide.erreurs).toContainEqual({ champ: 'en-conseils', message: 'Rubrique obligatoire, en anglais.' });
      expect(vide.erreurs).toHaveLength(1 + LANGUES_AVIS.length * RUBRIQUES_AVIS.length);

      expect(await preparerAvis(EQUIPE, saisie('choisis', ' \n , ; '), options)).toEqual({
        ok: false,
        erreurs: [
          { champ: 'destinataires', message: 'Indiquez au moins un compte : un pseudo ou une adresse par ligne.' },
        ],
      });
      const tropLongue = Array.from({ length: 1001 }, (_, i) => `test-${i}`).join('\n');
      expect(await preparerAvis(EQUIPE, saisie('choisis', tropLongue), options)).toEqual({
        ok: false,
        erreurs: [
          {
            champ: 'destinataires',
            message: 'Au plus 1000 comptes dans la liste : au-delà, choisissez « Tous les comptes ».',
          },
        ],
      });
      expect(await nombreAvis(stockage)).toBe(0);
    });

    it('refuse toute la liste si une ligne ne correspond à aucun compte, et le dit ligne par ligne', async () => {
      const stockage = await nouveauStockage();
      const options = { stockage, maintenant: MAINTENANT };
      expect(await preparerAvis(EQUIPE, saisie('choisis', 'test-ana\ninconnu@example.test'), options)).toEqual({
        ok: false,
        erreurs: [
          {
            champ: 'destinataires',
            message:
              'Aucun compte ne correspond à cette ligne : inconnu@example.test. Corrigez-la ou retirez-la : rien n’a été gardé.',
          },
        ],
      });
      const inconnues = Array.from({ length: 12 }, (_, i) => `test-absent-${i + 1}`);
      const refus = await preparerAvis(EQUIPE, saisie('choisis', ['test-ana', ...inconnues].join('\n')), options);
      expect(refus).toEqual({
        ok: false,
        erreurs: [
          {
            champ: 'destinataires',
            message:
              `Aucun compte ne correspond à ces 12 lignes : ${inconnues.slice(0, 10).join(', ')} (et 2 autres). ` +
              'Corrigez-les ou retirez-les : rien n’a été gardé.',
          },
        ],
      });
      expect(await nombreAvis(stockage)).toBe(0);
    });

    it('trouve chaque compte par pseudo ou adresse exacte, une seule fois, et ne met rien en file', async () => {
      const stockage = await nouveauStockage();
      // Majuscules, espaces, séparateurs mêlés, même compte nommé deux fois : un destinataire par compte, dans l'ordre.
      const id = await preparer(
        stockage,
        saisie('choisis', ' BEN@example.test ; TEST-ana\ntest-ana, ana@example.test'),
      );
      expect(await stockage.lire((d) => d.avisIncidents.parId(id))).toEqual({
        id,
        creeLe: MAINTENANT.toISOString(),
        statut: 'brouillon',
        cible: 'choisis',
        destinataires: ['ben', 'ana'],
        contenu: {
          fr: Object.fromEntries(RUBRIQUES_AVIS.map((r) => [r, texte('fr', r)])),
          en: Object.fromEntries(RUBRIQUES_AVIS.map((r) => [r, texte('en', r)])),
        },
        envoyeLe: null,
        nombre: null,
      });
      expect(await messagesDe(stockage, 'ana')).toEqual([]);
      expect(await messagesDe(stockage, 'ben')).toEqual([]);
      expect(await stockage.lire((d) => d.audit.recents(10))).toEqual([]);
    });
  });

  describe('avis d’incident : relecture', () => {
    it('compte les comptes qui recevraient l’avis maintenant et montre les pseudos choisis dans l’ordre', async () => {
      const stockage = await nouveauStockage();
      const tous = await preparer(stockage, saisie('tous'));
      const choisis = await preparer(stockage, saisie('choisis', 'cleo@example.test\nben@example.test\ntest-ana'));
      const options = { stockage, maintenant: plus(MINUTE) };
      expect(await avisPourEquipe(EQUIPE, tous, options)).toMatchObject({
        statut: 'brouillon',
        cible: 'tous',
        nombre: 4,
        pseudos: [],
        envoyeLe: null,
        envoyerAvant: plus(7 * JOUR).toISOString(),
        perime: false,
        bilan: null,
      });
      expect(await avisPourEquipe(EQUIPE, choisis, options)).toMatchObject({
        nombre: 3,
        pseudos: ['test-cleo', 'test-ben', 'test-Ana'],
      });

      // Un compte supprimé depuis la préparation ne recevra rien : il ne compte plus.
      await stockage.transaction((d) => d.usagers.supprimer('cleo'));
      expect(await avisPourEquipe(EQUIPE, tous, options)).toMatchObject({ nombre: 3 });
      expect(await avisPourEquipe(EQUIPE, choisis, options)).toMatchObject({
        nombre: 2,
        pseudos: ['test-ben', 'test-Ana'],
      });
      expect(await avisPourEquipe(EQUIPE, 'inconnu', options)).toBeNull();

      // Liste de l'outil : du plus récent au plus ancien, reconnaissable au début du texte français.
      const liste = await avisRecents(EQUIPE, options);
      expect(liste.map((a) => a.id)).toEqual([choisis, tous]);
      expect(liste[1]).toEqual({
        id: tous,
        creeLe: MAINTENANT.toISOString(),
        statut: 'brouillon',
        cible: 'tous',
        envoyeLe: null,
        nombre: null,
        perime: false,
        apercu: texte('fr', 'circonstances'),
      });

      // Au bout de 7 jours, la version préparée ne peut plus partir.
      const apres = { stockage, maintenant: plus(7 * JOUR) };
      expect(await avisPourEquipe(EQUIPE, tous, apres)).toMatchObject({ perime: true });
      expect((await avisRecents(EQUIPE, apres)).every((a) => a.perime)).toBe(true);
    });

    it('raccourcit l’aperçu à la première ligne et à 90 caractères', async () => {
      const stockage = await nouveauStockage();
      const long = { ...champs(), 'fr-circonstances': `${'é'.repeat(120)}\nSuite du texte de test.` };
      const id = await preparer(stockage, { cible: 'tous', destinataires: '', champs: long });
      const [resume] = await avisRecents(EQUIPE, { stockage, maintenant: MAINTENANT });
      expect(resume?.id).toBe(id);
      expect(resume?.apercu).toBe(`${'é'.repeat(89)}…`);
    });
  });

  describe('avis d’incident : envoi', () => {
    it('met un message par compte choisi dans la file, note l’envoi au journal de l’équipe et vide la liste', async () => {
      const stockage = await nouveauStockage();
      const id = await preparer(stockage, saisie('choisis', 'test-ana\nben@example.test'));
      const { lignes, journal } = journalDeTest();
      const envoi = plus(60 * MINUTE);
      expect(await envoyerAvis(EQUIPE, id, ' ENVOYER ', { stockage, maintenant: envoi, journal })).toBe(2);

      expect(await stockage.lire((d) => d.avisIncidents.parId(id))).toMatchObject({
        statut: 'envoye',
        envoyeLe: envoi.toISOString(),
        nombre: 2,
        destinataires: [],
      });
      for (const usagerId of ['ana', 'ben']) {
        expect(await messagesDe(stockage, usagerId)).toEqual([
          expect.objectContaining({
            usagerId,
            avisId: id,
            statut: 'en-attente',
            creeLe: envoi.toISOString(),
            aEnvoyerLe: envoi.toISOString(),
            perimeLe: new Date(envoi.getTime() + 30 * JOUR).toISOString(),
            tentatives: 0,
            destinataire: null,
          }),
        ]);
      }
      expect(await messagesDe(stockage, 'cleo')).toEqual([]);
      expect(await messagesDe(stockage, 'equipe')).toEqual([]);
      expect(await stockage.lire((d) => d.audit.recents(10))).toEqual([
        expect.objectContaining({
          action: 'avis.envoyer',
          acteurId: 'equipe',
          acteurRole: 'administrateur',
          cibleType: 'avis',
          cibleId: id,
          creeLe: envoi.toISOString(),
          signalementId: null,
        }),
      ]);
      // Le journal du serveur : un nombre, ni texte, ni pseudo, ni adresse.
      expect(lignes).toEqual(["[avis] avis d'incident envoyé : 2 message(s) mis en file."]);
      expect(await avisPourEquipe(EQUIPE, id, { stockage, maintenant: envoi })).toMatchObject({
        statut: 'envoye',
        nombre: 2,
        envoyerAvant: null,
        pseudos: [],
        perime: false,
        bilan: { 'en-attente': 2, 'en-cours': 0, envoye: 0, echec: 0, annule: 0 },
      });
      expect((await avisRecents(EQUIPE, { stockage, maintenant: envoi }))[0]).toMatchObject({
        statut: 'envoye',
        envoyeLe: envoi.toISOString(),
        nombre: 2,
      });
    });

    it('avise tous les comptes, ceux de l’équipe compris', async () => {
      const stockage = await nouveauStockage();
      const id = await preparer(stockage, saisie('tous'));
      expect(await envoyer(stockage, id)).toBe(4);
      for (const usagerId of ['equipe', 'ana', 'ben', 'cleo']) {
        expect(await messagesDe(stockage, usagerId)).toHaveLength(1);
      }
    });

    it('refuse sans ENVOYER, hors de l’équipe, après 7 jours, sans compte ou une deuxième fois, sans rien mettre en file', async () => {
      const stockage = await nouveauStockage();
      const { lignes, journal } = journalDeTest();
      const options = { stockage, maintenant: MAINTENANT, journal };
      const id = await preparer(stockage, saisie('choisis', 'test-ana'));
      await expect(envoyerAvis(EQUIPE, id, 'envoyer', options)).rejects.toThrow(
        'Écrivez ENVOYER, en majuscules, pour confirmer l’envoi : rien n’est parti.',
      );
      await expect(envoyerAvis(MEMBRE, id, 'ENVOYER', options)).rejects.toThrow(REFUS_EQUIPE);
      await expect(envoyerAvis(EQUIPE, 'inconnu', 'ENVOYER', options)).rejects.toThrow(
        'Cet avis n’existe plus : il a été abandonné, ou retiré après 7 jours.',
      );
      // 7 jours après la préparation, la version est périmée.
      await expect(envoyerAvis(EQUIPE, id, 'ENVOYER', { ...options, maintenant: plus(7 * JOUR) })).rejects.toThrow(
        'Cette version a plus de 7 jours : préparez-en une nouvelle, relue avec les informations à jour.',
      );
      expect(await messagesDe(stockage, 'ana')).toEqual([]);

      // Les comptes choisis ont été supprimés depuis la préparation : rien ne part, la version reste à abandonner.
      const sansCompte = await preparer(stockage, saisie('choisis', 'cleo@example.test'));
      await stockage.transaction((d) => d.usagers.supprimer('cleo'));
      await expect(envoyerAvis(EQUIPE, sansCompte, 'ENVOYER', options)).rejects.toThrow(
        'Aucun des comptes visés n’existe encore : rien n’est parti.',
      );
      expect(await stockage.lire((d) => d.avisIncidents.parId(sansCompte))).toMatchObject({
        statut: 'brouillon',
        destinataires: ['cleo'],
      });
      expect(await stockage.lire((d) => d.audit.recents(10))).toEqual([]);
      expect(lignes).toEqual([]);

      // Juste avant les 7 jours, l'avis part ; il ne repart pas.
      expect(await envoyerAvis(EQUIPE, id, 'ENVOYER', { ...options, maintenant: plus(7 * JOUR - 1) })).toBe(1);
      await expect(envoyerAvis(EQUIPE, id, 'ENVOYER', options)).rejects.toThrow(
        'Cet avis est déjà envoyé : ses messages sont dans la file.',
      );
      expect(await messagesDe(stockage, 'ana')).toHaveLength(1);
      expect(await stockage.lire((d) => d.audit.recents(10))).toHaveLength(1);
      expect(lignes).toHaveLength(1);
    });
  });

  describe('avis d’incident : file d’envoi', () => {
    it('chaque compte reçoit le texte de sa langue et les coordonnées de la personne responsable ; le journal ne reçoit que des nombres', async () => {
      const stockage = await nouveauStockage();
      const id = await preparer(stockage, saisie('choisis', 'test-ana\nben@example.test'));
      await envoyer(stockage, id);
      const envoi = creerEnvoiMemoire();
      const { lignes, journal } = journalDeTest();
      const bilan = await traiterFileCourriels({
        stockage,
        envoi,
        horloge: () => plus(MINUTE),
        contact: CONTACT,
        responsable: RESPONSABLE,
        journal,
      });
      expect(bilan).toEqual({ envoyes: 2, reportes: 0, echecs: 0, annules: 0 });
      const parAdresse = new Map(envoi.messages.map((m) => [m.a, m]));
      expect([...parAdresse.keys()].sort()).toEqual(['ana@example.test', 'ben@example.test']);
      const fr = parAdresse.get('ana@example.test');
      const en = parAdresse.get('ben@example.test');
      expect(fr?.sujet).toBe('Avis d’incident de confidentialité concernant votre compte BENEX ATHLETIC');
      expect(en?.sujet).toBe('Privacy incident notice about your BENEX ATHLETIC account');
      expect(fr?.texte).toContain('Bonjour test-Ana,');
      expect(en?.texte).toContain('Hello test-ben,');
      for (const rubrique of RUBRIQUES_AVIS) {
        expect(fr?.texte).toContain(`${TITRES_RUBRIQUES.fr[rubrique]}\n${texte('fr', rubrique)}`);
        expect(en?.texte).toContain(`${TITRES_RUBRIQUES.en[rubrique]}\n${texte('en', rubrique)}`);
        expect(fr?.texte).not.toContain(texte('en', rubrique));
        expect(en?.texte).not.toContain(texte('fr', rubrique));
      }
      expect(fr?.texte).toContain(
        `écrivez à la personne responsable de la protection des renseignements personnels de BENEX ATHLETIC :\n${RESPONSABLE}`,
      );
      expect(en?.texte).toContain(RESPONSABLE);
      // Aucun lien : la personne avisée n'a rien à ouvrir, et un faux avis se reconnaît plus facilement.
      for (const message of [fr, en]) {
        expect(message?.texte).not.toContain(CONTACT);
        expect(message?.texte).not.toMatch(/https?:\/\//);
      }
      expect(fr?.texte).toContain('BENEX ATHLETIC ne vous demandera jamais votre mot de passe.');

      expect(await avisPourEquipe(EQUIPE, id, { stockage, maintenant: plus(MINUTE) })).toMatchObject({
        bilan: { 'en-attente': 0, 'en-cours': 0, envoye: 2, echec: 0, annule: 0 },
      });
      expect(lignes.join('\n')).not.toMatch(/example\.test|test-Ana|test-ben|Texte de test|Test text/);
    });

    it('sans personne responsable désignée, renvoie au contact de BENEX ATHLETIC', async () => {
      const stockage = await nouveauStockage();
      await envoyer(stockage, await preparer(stockage, saisie('choisis', 'test-ana\nben@example.test')));
      const envoi = creerEnvoiMemoire();
      await traiterFileCourriels({
        stockage,
        envoi,
        horloge: () => plus(MINUTE),
        contact: CONTACT,
        responsable: '',
        journal: journalDeTest().journal,
      });
      const fr = envoi.messages.find((m) => m.a === 'ana@example.test');
      const en = envoi.messages.find((m) => m.a === 'ben@example.test');
      expect(fr?.texte).toContain(`Pour en savoir plus, écrivez à l’équipe BENEX ATHLETIC :\n${CONTACT}`);
      expect(fr?.texte).not.toContain('personne responsable');
      expect(en?.texte).toContain(CONTACT);
    });

    it('un message qui ne renvoie pas à un avis envoyé est annulé, sans rien envoyer', async () => {
      const stockage = await nouveauStockage();
      const brouillon = await preparer(stockage, saisie('tous'));
      await stockage.transaction((d) =>
        d.courriels.inserer({
          id: 'message-de-test',
          modele: 'avis-incident',
          usagerId: 'ana',
          creeLe: MAINTENANT.toISOString(),
          aEnvoyerLe: MAINTENANT.toISOString(),
          perimeLe: plus(30 * JOUR).toISOString(),
          statut: 'en-attente',
          tentatives: 0,
          verrouilleLe: null,
          traiteLe: null,
          erreur: null,
          destinataire: null,
          avisId: brouillon,
        }),
      );
      const envoi = creerEnvoiMemoire();
      const bilan = await traiterFileCourriels({
        stockage,
        envoi,
        horloge: () => plus(MINUTE),
        contact: CONTACT,
        responsable: RESPONSABLE,
        journal: journalDeTest().journal,
      });
      expect(bilan).toEqual({ envoyes: 0, reportes: 0, echecs: 0, annules: 1 });
      expect(envoi.messages).toEqual([]);
      expect(await stockage.lire((d) => d.courriels.parId('message-de-test'))).toMatchObject({ statut: 'annule' });
    });
  });

  describe('avis d’incident : abandon, conservation et export', () => {
    it('abandonne une version préparée ; un avis envoyé reste', async () => {
      const stockage = await nouveauStockage();
      const options = { stockage, maintenant: MAINTENANT };
      const brouillon = await preparer(stockage, saisie('tous'));
      await expect(abandonnerAvis(MEMBRE, brouillon, options)).rejects.toThrow(REFUS_EQUIPE);
      await abandonnerAvis(EQUIPE, brouillon, options);
      expect(await stockage.lire((d) => d.avisIncidents.parId(brouillon))).toBeNull();
      await expect(abandonnerAvis(EQUIPE, brouillon, options)).rejects.toThrow('Cet avis n’existe plus.');

      const envoye = await preparer(stockage, saisie('choisis', 'test-ana'));
      await envoyer(stockage, envoye);
      await expect(abandonnerAvis(EQUIPE, envoye, options)).rejects.toThrow(
        'Un avis envoyé ne s’abandonne pas : ses messages sont déjà dans la file.',
      );
      expect(await messagesDe(stockage, 'ana')).toHaveLength(1);
    });

    it('purge les versions préparées après 7 jours et les avis envoyés après 60 jours, avec leurs messages', async () => {
      const stockage = await nouveauStockage();
      const brouillon = await preparer(stockage, saisie('tous'));
      const envoye = await preparer(stockage, saisie('choisis', 'test-ana\nben@example.test'));
      await envoyer(stockage, envoye);
      const purger = async (jours: number, ms = 0) =>
        (await purgerDonneesExpirees({ stockage, maintenant: plus(jours * JOUR + ms) })).avisIncidents;

      expect(await purger(VALIDITE_BROUILLON)).toBe(0);
      expect(await purger(VALIDITE_BROUILLON, 1)).toBe(1);
      expect(await stockage.lire((d) => d.avisIncidents.parId(brouillon))).toBeNull();
      expect(await purger(CONSERVATION_ENVOYES)).toBe(0);
      // Messages jamais traités (envoi en panne, par exemple) : seule la purge de l'avis les retire.
      expect(await messagesDe(stockage, 'ana')).toHaveLength(1);
      expect(await purger(CONSERVATION_ENVOYES, 1)).toBe(1);
      expect(await nombreAvis(stockage)).toBe(0);
      expect(await messagesDe(stockage, 'ana')).toEqual([]);
      expect(await messagesDe(stockage, 'ben')).toEqual([]);
    });

    it('l’export des données reprend le texte reçu, dans la langue du compte, tant que l’avis est conservé', async () => {
      const stockage = await nouveauStockage();
      const id = await preparer(stockage, saisie('choisis', 'test-ana\nben@example.test'));
      await envoyer(stockage, id);
      const contenu = (await stockage.lire((d) => d.avisIncidents.parId(id)))?.contenu;
      expect((await exporterDonnees('ana', { stockage })).courrielsDeService).toEqual([
        {
          modele: 'avis-incident',
          creeLe: MAINTENANT.toISOString(),
          statut: 'en-attente',
          traiteLe: null,
          avisIncident: contenu?.fr,
        },
      ]);
      expect((await exporterDonnees('ben', { stockage })).courrielsDeService).toEqual([
        expect.objectContaining({ modele: 'avis-incident', avisIncident: contenu?.en }),
      ]);
      // Ni la liste des comptes avisés ni l'identifiant de l'avis ne sortent dans l'export.
      expect(JSON.stringify(await exporterDonnees('ana', { stockage }))).not.toMatch(new RegExp(`${id}|test-ben`));
      expect((await exporterDonnees('cleo', { stockage })).courrielsDeService).toEqual([]);
    });
  });
}
