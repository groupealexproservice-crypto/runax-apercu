/**
 * Règles de conformité (C1), jouées sur chaque adaptateur de stockage : fichier JSON dans tests/unit, PostgreSQL dans
 * tests/postgres.
 *
 * - La fréquence cardiaque d'un fichier importé n'est gardée qu'avec l'accord « sante » en cours.
 * - Retirer cet accord efface la fréquence cardiaque de cette personne et garde la preuve de l'accord passé.
 * - Accepter un suivi exige l'avertissement de responsabilité, enregistré dans le registre des consentements.
 * - L'export contient le pays, l'âge minimal appliqué, les accords et les fréquences ; la suppression efface tout.
 * - La fréquence cardiaque n'apparaît dans aucune vue d'un autre membre, du coach ou de l'équipe.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TEXTES_CONSENTEMENT } from '@/lib/domain/consentements';
import type { Vue } from '@/lib/domain/communaute';
import type { SortieValidee } from '@/lib/domain/sorties';
import {
  accorderRoleCoach,
  athletesDeCoach,
  coachingDeAthlete,
  espaceCoachPour,
  proposerAffectation,
  repondreAProposition,
} from '@/lib/serveur/coaching';
import {
  filCommunautaire,
  profilPublic,
  signalementsPourEquipe,
  signaler,
  sortieCommunautaire,
} from '@/lib/serveur/communaute';
import { POLITIQUE_VERSION } from '@/lib/domain/comptes';
import { accepterPolitique, exporterDonnees, supprimerCompte } from '@/lib/serveur/comptes';
import { accorderConsentement, consentementsDe, retirerConsentement } from '@/lib/serveur/consentements';
import type { Stockage } from '@/lib/serveur/depots';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { creerSortie, definirPartage, journalDe } from '@/lib/serveur/journal';
import { COURSE, insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

export const MAINTENANT = new Date('2026-12-13T15:00:00Z');
const EQUIPE: Vue = { usagerId: 'equipe', estAdmin: true };
const MEMBRE: Vue = { usagerId: 'membre', estAdmin: false };

/** Valeurs choisies pour être reconnaissables : aucune autre donnée de test ne les porte. */
const FC = { fcMoyenne: 163, fcMax: 191 } as const;
const SANS_FC = { fcMoyenne: null, fcMax: null } as const;

const SORTIE: SortieValidee = {
  date: '2026-12-10',
  type: 'facile',
  ...COURSE,
  titre: 'Sortie de test importée',
  distanceM: 10000,
  dureeS: 3000,
  deniveleM: 40,
  notes: 'Donnée de test, sans valeur réelle.',
  ressenti: '',
  rpe: null,
};

/** Tous les nombres d'une valeur, à toute profondeur : sert à vérifier qu'une fréquence n'a pas fui sous un autre nom. */
function nombresDe(valeur: unknown): number[] {
  if (typeof valeur === 'number') return [valeur];
  if (Array.isArray(valeur)) return valeur.flatMap(nombresDe);
  if (valeur !== null && typeof valeur === 'object') return Object.values(valeur).flatMap(nombresDe);
  return [];
}

/** Ni clé de fréquence cardiaque ni valeur reconnaissable. */
function sansFrequence(vue: unknown): void {
  expect(JSON.stringify(vue)).not.toMatch(/fc(Moyenne|Max)|frequence/i);
  expect(nombresDe(vue)).not.toContain(FC.fcMoyenne);
  expect(nombresDe(vue)).not.toContain(FC.fcMax);
}

export function suiteConformite(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;

  function options() {
    return { stockage, maintenant: MAINTENANT };
  }

  async function frequencesDe(sortieId: string): Promise<{ fcMoyenne: number | null; fcMax: number | null }> {
    const s = await stockage.lire((d) => d.sorties.parId(sortieId));
    return { fcMoyenne: s?.fcMoyenne ?? null, fcMax: s?.fcMax ?? null };
  }

  /** Le rôle coach est accordé et l'équipe propose un suivi à cette athlète. Renvoie l'identifiant de l'affectation. */
  async function proposerSuivi(athletePseudo: string): Promise<string> {
    if (!(await stockage.lire((d) => d.coachs.tous())).length) {
      await accorderRoleCoach(EQUIPE, 'test-coach', options());
    }
    await proposerAffectation(EQUIPE, { coachPseudo: 'test-coach', athletePseudo }, options());
    const affectations = await stockage.lire((d) => d.affectations.toutes());
    return affectations.find((a) => a.statut === 'proposee')?.id ?? '';
  }

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(
      stockage,
      usagerDeTest('equipe'),
      { ...usagerDeTest('autrice'), profilPublic: true },
      usagerDeTest('membre'),
      usagerDeTest('coach'),
      { ...usagerDeTest('athlete'), pays: 'FR', ageMinimum: 15 },
    );
  });

  afterEach(async () => {
    await base.fermer();
  });

  describe('fréquence cardiaque et accord « sante »', () => {
    it('n’est gardée que pour un fichier importé, avec l’accord en cours', async () => {
      const sansAccord = await creerSortie('autrice', SORTIE, 'fichier', options(), FC);
      expect(await frequencesDe(sansAccord)).toEqual(SANS_FC);

      await accorderConsentement('autrice', 'sante', 'fr', options());
      const avecAccord = await creerSortie('autrice', SORTIE, 'fichier', options(), FC);
      expect(await frequencesDe(avecAccord)).toEqual(FC);

      // Une saisie à la main ne porte jamais de fréquence, même avec l'accord.
      const saisie = await creerSortie('autrice', SORTIE, 'saisie', options(), FC);
      expect(await frequencesDe(saisie)).toEqual(SANS_FC);
    });

    it('écarte les valeurs hors bornes et un maximum plus bas que la moyenne', async () => {
      await accorderConsentement('autrice', 'sante', 'fr', options());
      const horsBornes = await creerSortie('autrice', SORTIE, 'fichier', options(), { fcMoyenne: 150, fcMax: 300 });
      expect(await frequencesDe(horsBornes)).toEqual({ fcMoyenne: 150, fcMax: null });
      const incoherente = await creerSortie('autrice', SORTIE, 'fichier', options(), { fcMoyenne: 170, fcMax: 160 });
      expect(await frequencesDe(incoherente)).toEqual(SANS_FC);
    });

    it('accorder deux fois ne crée qu’une ligne, même dans l’autre langue : la première garde sa langue', async () => {
      await accorderConsentement('autrice', 'sante', 'fr', options());
      await accorderConsentement('autrice', 'sante', 'fr', { stockage, maintenant: new Date('2026-12-13T16:00:00Z') });
      await accorderConsentement('autrice', 'sante', 'en', { stockage, maintenant: new Date('2026-12-13T17:00:00Z') });
      const accords = await consentementsDe('autrice', options());
      expect(accords).toHaveLength(1);
      expect(accords[0]).toMatchObject({
        type: 'sante',
        version: TEXTES_CONSENTEMENT.sante.version,
        langue: 'fr',
        accordeLe: MAINTENANT.toISOString(),
        retireLe: null,
      });
    });

    it('un accord donné sur le texte anglais enregistre sa langue ; redonné après un retrait, sur le texte français', async () => {
      await accorderConsentement('autrice', 'sante', 'en', options());
      const plusTard = new Date('2026-12-13T17:00:00Z');
      expect(await retirerConsentement('autrice', 'sante', { stockage, maintenant: plusTard })).toBe(true);
      await accorderConsentement('autrice', 'sante', 'fr', { stockage, maintenant: plusTard });
      const accords = await consentementsDe('autrice', options());
      expect(accords.map((a) => [a.langue, a.accordeLe, a.retireLe])).toEqual([
        ['en', MAINTENANT.toISOString(), plusTard.toISOString()],
        ['fr', plusTard.toISOString(), null],
      ]);
      // L'accord vaut quelle que soit la langue du texte lu : la fréquence d'un fichier est gardée.
      const sortie = await creerSortie('autrice', SORTIE, 'fichier', options(), FC);
      expect(await frequencesDe(sortie)).toEqual(FC);
    });

    it('un accord donné sur un texte plus ancien ne suffit pas et prend fin au nouvel accord', async () => {
      await stockage.transaction((d) =>
        d.consentements.inserer({
          id: 'accord-ancien',
          usagerId: 'autrice',
          type: 'sante',
          version: '2026-01-01',
          langue: 'fr',
          accordeLe: '2026-01-02T10:00:00.000Z',
          retireLe: null,
        }),
      );
      const avecTexteAncien = await creerSortie('autrice', SORTIE, 'fichier', options(), FC);
      expect(await frequencesDe(avecTexteAncien)).toEqual(SANS_FC);

      await accorderConsentement('autrice', 'sante', 'fr', options());
      const accords = await consentementsDe('autrice', options());
      expect(accords.map((a) => [a.version, a.retireLe])).toEqual([
        ['2026-01-01', MAINTENANT.toISOString()],
        [TEXTES_CONSENTEMENT.sante.version, null],
      ]);
      const avecTexteActuel = await creerSortie('autrice', SORTIE, 'fichier', options(), FC);
      expect(await frequencesDe(avecTexteActuel)).toEqual(FC);
    });

    it('le retrait efface les fréquences de cette personne seulement et garde la preuve de l’accord', async () => {
      await accorderConsentement('autrice', 'sante', 'fr', options());
      await accorderConsentement('membre', 'sante', 'fr', options());
      const sienne = await creerSortie('autrice', SORTIE, 'fichier', options(), FC);
      const autre = await creerSortie('membre', SORTIE, 'fichier', options(), FC);

      const plusTard = new Date('2026-12-13T17:00:00Z');
      expect(await retirerConsentement('autrice', 'sante', { stockage, maintenant: plusTard })).toBe(true);
      expect(await frequencesDe(sienne)).toEqual(SANS_FC);
      expect(await frequencesDe(autre)).toEqual(FC);

      const preuve = await consentementsDe('autrice', options());
      expect(preuve).toEqual([
        expect.objectContaining({
          type: 'sante',
          accordeLe: MAINTENANT.toISOString(),
          retireLe: plusTard.toISOString(),
        }),
      ]);
      // Un second retrait ne trouve plus d'accord actif ; un nouvel import ne garde plus la fréquence.
      expect(await retirerConsentement('autrice', 'sante', options())).toBe(false);
      const apres = await creerSortie('autrice', SORTIE, 'fichier', options(), FC);
      expect(await frequencesDe(apres)).toEqual(SANS_FC);
    });

    it('un import et un retrait lancés ensemble ne laissent aucune fréquence', async () => {
      for (let i = 0; i < 8; i += 1) {
        await accorderConsentement('autrice', 'sante', 'fr', options());
        const [sortieId] = await Promise.all([
          creerSortie('autrice', { ...SORTIE, titre: `Import concurrent ${i}` }, 'fichier', options(), FC, undefined, {
            cadenceMoyenne: null,
            empreinteFichier: null,
            tours: { v: 1, items: [{ distanceM: 1000, dureeS: 300, fcMoyenne: FC.fcMoyenne, cadence: null }] },
          }),
          retirerConsentement('autrice', 'sante', options()),
        ]);
        expect(await frequencesDe(sortieId)).toEqual(SANS_FC);
        const restantes = await stockage.lire((d) => d.sorties.deAuteur('autrice'));
        expect(restantes.every((sortie) => sortie.fcMoyenne === null && sortie.fcMax === null)).toBe(true);
        expect(restantes.every((sortie) => (sortie.tours?.items ?? []).every((tour) => tour.fcMoyenne === null))).toBe(
          true,
        );
      }
    });

    it('refuse un accord pour un compte qui n’existe pas, avec un message traduit', async () => {
      const accord = await accorderConsentement('inconnu', 'sante', 'en', options()).catch((e: unknown) => e);
      expect(accord).toBeInstanceOf(ErreurMetier);
      expect((accord as ErreurMetier).message).toBe('Compte introuvable.');
      expect((accord as ErreurMetier).dans('en')).toBe('Account not found.');
      const retrait = await retirerConsentement('inconnu', 'sante', options()).catch((e: unknown) => e);
      expect((retrait as ErreurMetier).dans('fr')).toBe('Compte introuvable.');
      expect((retrait as ErreurMetier).dans('en')).toBe('Account not found.');
    });
  });

  describe('avertissement de responsabilité du coaching', () => {
    it('accepter sans l’avertissement est refusé, avec un message traduit, et ne change rien', async () => {
      const affectationId = await proposerSuivi('test-athlete');
      const refus = await repondreAProposition('athlete', affectationId, true, options()).catch((e: unknown) => e);
      expect(refus).toBeInstanceOf(ErreurMetier);
      expect((refus as ErreurMetier).message).toBe(
        'Lisez l’avertissement de responsabilité, puis cochez la case pour accepter le suivi.',
      );
      expect((refus as ErreurMetier).dans('en')).toBe(
        'Read the liability notice, then tick the box to accept the coaching.',
      );
      // La langue de la page ne remplace pas la case : le refus est le même.
      await expect(
        repondreAProposition('athlete', affectationId, true, { ...options(), langue: 'en' }),
      ).rejects.toThrow(ErreurMetier);
      expect((await coachingDeAthlete('athlete', options())).propositions).toHaveLength(1);
      expect(await consentementsDe('athlete', options())).toEqual([]);
    });

    it('accepter avec l’avertissement l’inscrit au registre, à la version lue et dans sa langue', async () => {
      const affectationId = await proposerSuivi('test-athlete');
      await repondreAProposition('athlete', affectationId, true, { ...options(), avertissementLu: true });
      expect((await coachingDeAthlete('athlete', options())).actifs).toHaveLength(1);
      expect(await consentementsDe('athlete', options())).toEqual([
        expect.objectContaining({
          type: 'avertissement-coaching',
          version: TEXTES_CONSENTEMENT['avertissement-coaching'].version,
          // Sans précision, l'avertissement est celui de la page française.
          langue: 'fr',
          accordeLe: MAINTENANT.toISOString(),
          retireLe: null,
        }),
      ]);
    });

    it('lu sur la page anglaise, l’avertissement est inscrit en anglais ; l’export en redonne le texte anglais', async () => {
      const texte = TEXTES_CONSENTEMENT['avertissement-coaching'];
      const affectationId = await proposerSuivi('test-athlete');
      await repondreAProposition('athlete', affectationId, true, {
        ...options(),
        avertissementLu: true,
        langue: 'en',
      });
      expect((await coachingDeAthlete('athlete', options())).actifs).toHaveLength(1);
      expect((await exporterDonnees('athlete', options())).consentements).toEqual([
        {
          type: 'avertissement-coaching',
          titre: texte.textes.en.titre,
          version: texte.version,
          langue: 'en',
          accordeLe: MAINTENANT.toISOString(),
          retireLe: null,
          causeFin: null,
          texteLu: texte.textes.en.texte,
        },
      ]);
    });

    it('refuser ne demande pas l’avertissement et n’inscrit rien, quelle que soit la langue', async () => {
      const affectationId = await proposerSuivi('test-athlete');
      await repondreAProposition('athlete', affectationId, false, { ...options(), langue: 'en' });
      expect(await coachingDeAthlete('athlete', options())).toEqual({ propositions: [], actifs: [] });
      expect(await consentementsDe('athlete', options())).toEqual([]);
    });
  });

  describe('nouvel accord à la politique', () => {
    it('remplace la version acceptée et sa date, visibles dans l’export, pour ce compte seulement', async () => {
      // Les comptes de test ont accepté une version antérieure (2026-12-12).
      expect((await exporterDonnees('athlete', options())).compte).toMatchObject({ politiqueVersion: '2026-12-12' });
      await accepterPolitique('athlete', options());
      expect((await exporterDonnees('athlete', options())).compte).toMatchObject({
        politiqueVersion: POLITIQUE_VERSION,
        consentementLe: MAINTENANT.toISOString(),
      });
      expect(await stockage.lire((d) => d.usagers.parId('membre'))).toMatchObject({ politiqueVersion: '2026-12-12' });
    });
  });

  describe('export et suppression', () => {
    it('l’export contient le pays, l’âge minimal appliqué, les accords et les fréquences', async () => {
      await accorderConsentement('athlete', 'sante', 'fr', options());
      await creerSortie('athlete', SORTIE, 'fichier', options(), FC);
      const exporte = await exporterDonnees('athlete', options());
      expect(exporte.compte).toMatchObject({ paysDeResidence: 'FR', ageMinimumApplique: 15 });
      expect(JSON.stringify(exporte)).not.toMatch(/naissance/i);
      expect(exporte.consentements).toEqual([
        {
          type: 'sante',
          titre: TEXTES_CONSENTEMENT.sante.textes.fr.titre,
          version: TEXTES_CONSENTEMENT.sante.version,
          langue: 'fr',
          accordeLe: MAINTENANT.toISOString(),
          retireLe: null,
          causeFin: null,
          texteLu: TEXTES_CONSENTEMENT.sante.textes.fr.texte,
        },
      ]);
      expect(exporte.sorties).toEqual([expect.objectContaining(FC)]);
    });

    it('l’export reprend chaque accord dans la langue du texte lu ; le texte d’une version remplacée n’y est plus', async () => {
      await stockage.transaction((d) =>
        d.consentements.inserer({
          id: 'accord-ancien',
          usagerId: 'athlete',
          type: 'sante',
          version: '2026-01-01',
          langue: 'fr',
          accordeLe: '2026-01-02T10:00:00.000Z',
          retireLe: null,
        }),
      );
      await accorderConsentement('athlete', 'sante', 'en', options());
      const exporte = await exporterDonnees('athlete', options());
      expect(exporte.consentements).toEqual([
        {
          type: 'sante',
          titre: 'Fréquence cardiaque de mes sorties importées',
          version: '2026-01-01',
          langue: 'fr',
          accordeLe: '2026-01-02T10:00:00.000Z',
          retireLe: MAINTENANT.toISOString(),
          causeFin: 'renouvellement',
          texteLu: null,
        },
        {
          type: 'sante',
          titre: 'Heart rate of my imported activities',
          version: TEXTES_CONSENTEMENT.sante.version,
          langue: 'en',
          accordeLe: MAINTENANT.toISOString(),
          retireLe: null,
          causeFin: null,
          texteLu: TEXTES_CONSENTEMENT.sante.textes.en.texte,
        },
      ]);
      expect(TEXTES_CONSENTEMENT.sante.textes.en.texte).toMatch(/^I agree that RUNAX keeps the average and maximum/);
    });

    it('la suppression du compte efface l’historique de ses accords, et seulement le sien', async () => {
      await accorderConsentement('athlete', 'sante', 'fr', options());
      await accorderConsentement('membre', 'sante', 'fr', options());
      await supprimerCompte('athlete', options());
      expect(await consentementsDe('athlete', options())).toEqual([]);
      expect(await consentementsDe('membre', options())).toHaveLength(1);
      const restants = await stockage.lire((d) => d.consentements.de('athlete'));
      expect(restants).toEqual([]);
    });
  });

  describe('la fréquence cardiaque reste privée', () => {
    it('aucune vue d’un autre membre, du coach ou de l’équipe ne la montre', async () => {
      await accorderConsentement('autrice', 'sante', 'fr', options());
      const sortieId = await creerSortie('autrice', SORTIE, 'fichier', options(), FC);
      await definirPartage('autrice', sortieId, 'membres', true, options());

      // Témoin : l'autrice voit bien ses valeurs dans son propre journal.
      expect(await journalDe('autrice', options())).toEqual([expect.objectContaining(FC)]);

      const fil = await filCommunautaire(MEMBRE, 1, options());
      expect(fil.elements.map((c) => c.id)).toEqual([sortieId]);
      sansFrequence(fil);
      const detail = await sortieCommunautaire(MEMBRE, sortieId, options());
      expect(detail?.id).toBe(sortieId);
      sansFrequence(detail);
      const partage = JSON.stringify({ fil, detail });
      expect(partage).not.toMatch(/"lat"|"lon"|"traceGps"|"points"/);
      const profil = await profilPublic(MEMBRE, 'test-autrice', options());
      expect(profil?.sorties.map((c) => c.id)).toEqual([sortieId]);
      sansFrequence(profil);

      expect(
        await signaler(MEMBRE, { type: 'sortie', id: sortieId, sortieId: null }, 'autre', 'Test.', options()),
      ).toBe('envoye');
      const signalements = await signalementsPourEquipe(EQUIPE, options());
      expect(signalements).toHaveLength(1);
      sansFrequence(signalements);
      sansFrequence(await sortieCommunautaire(EQUIPE, sortieId, options()));

      const affectationId = await proposerSuivi('test-autrice');
      await repondreAProposition('autrice', affectationId, true, { ...options(), avertissementLu: true });
      const athletes = await athletesDeCoach('coach', options());
      expect(athletes.map((a) => a.athletePseudo)).toEqual(['test-autrice']);
      sansFrequence(athletes);
      const espace = await espaceCoachPour('coach', affectationId, options());
      expect(espace?.athletePseudo).toBe('test-autrice');
      sansFrequence(espace);
    });
  });
}
