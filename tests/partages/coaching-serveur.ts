/**
 * Règles du coaching (lib/serveur/coaching.ts), jouées sur chaque adaptateur de stockage :
 * fichier JSON dans tests/unit, PostgreSQL dans tests/postgres.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { StatutProgramme } from '@/lib/domain/coaching';
import type { Vue } from '@/lib/domain/communaute';
import { typographier } from '@/lib/i18n/typographie';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import {
  accorderRoleCoach,
  affectationsPourEquipe,
  athletesDeCoach,
  changerStatutProgramme,
  coachingDeAthlete,
  coachingPourExport,
  coachsPourEquipe,
  enregistrerProgramme,
  espaceCoachPour,
  estCoach,
  modifierProgramme,
  programmesPubliesPour,
  proposerAffectation,
  repondreAProposition,
  retirerCoachingDe,
  retirerRoleCoach,
  terminerAffectationParEquipe,
  terminerMonCoaching,
} from '@/lib/serveur/coaching';
import type { Stockage } from '@/lib/serveur/depots';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

export const MAINTENANT = new Date('2026-12-12T15:00:00Z');
const EQUIPE: Vue = { usagerId: 'equipe', estAdmin: true };
const MEMBRE: Vue = { usagerId: 'tiers', estAdmin: false };
const CHAMPS = { titre: 'Programme de test', contenu: 'Texte de test, sans valeur réelle : trois sorties faciles.' };

export function suiteCoachingServeur(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;

  function options() {
    return { stockage, maintenant: MAINTENANT };
  }

  /** Un suivi actif : le rôle est accordé, la proposition est faite et l'athlète l'accepte. Renvoie son identifiant. */
  async function suiviActif(): Promise<string> {
    const affectationId = await proposerEtRecuperer();
    await repondreAProposition('athlete', affectationId, true, { ...options(), avertissementLu: true });
    return affectationId;
  }

  /** Version actuelle d'un programme (sa date de modification), telle que la page la transmet aux formulaires. */
  async function versionDe(programmeId: string): Promise<string> {
    return (await stockage.lire((d) => d.programmes.parId(programmeId)))?.modifieLe ?? '';
  }

  /** Le coach publie son programme depuis une page à jour. */
  async function publier(programmeId: string): Promise<string> {
    const versionLue = await versionDe(programmeId);
    return changerStatutProgramme('coach', programmeId, { statut: 'publie', versionLue }, options());
  }

  /** Accorde le rôle coach et propose l'affectation à l'athlète de test. Renvoie l'identifiant de l'affectation. */
  async function proposerEtRecuperer(): Promise<string> {
    await accorderRoleCoach(EQUIPE, 'test-coach', options());
    await proposerAffectation(EQUIPE, { coachPseudo: 'test-coach', athletePseudo: 'test-athlete' }, options());
    return (await stockage.lire((d) => d.affectations.toutes()))[0]?.id ?? '';
  }

  /** Refus attendu : son message français (journaux, équipe), puis celui de la page anglaise. */
  async function messagesDuRefus(appel: Promise<unknown>): Promise<[string, string]> {
    const refus = await appel.catch((erreur: unknown) => erreur);
    if (!(refus instanceof ErreurMetier)) throw new Error('Un refus était attendu.');
    return [refus.message, refus.dans('en')];
  }

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(
      stockage,
      usagerDeTest('equipe'),
      usagerDeTest('coach'),
      usagerDeTest('athlete'),
      usagerDeTest('tiers'),
    );
  });

  afterEach(async () => {
    await base.fermer();
  });

  describe('rôle coach', () => {
    it('seule l’équipe accorde le rôle, une seule fois, à un compte existant', async () => {
      await expect(accorderRoleCoach(MEMBRE, 'test-coach', options())).rejects.toThrow(ErreurMetier);
      expect(await estCoach('coach', options())).toBe(false);

      expect(await accorderRoleCoach(EQUIPE, 'test-coach', options())).toBe('test-coach');
      expect(await estCoach('coach', options())).toBe(true);
      expect(await coachsPourEquipe(EQUIPE, options())).toEqual([expect.objectContaining({ pseudo: 'test-coach' })]);
      await expect(accorderRoleCoach(EQUIPE, 'test-coach', options())).rejects.toThrow(
        'Ce compte a déjà le rôle coach.',
      );
      await expect(accorderRoleCoach(EQUIPE, 'test-inconnu', options())).rejects.toThrow(
        'Aucun compte ne porte ce pseudo.',
      );
    });

    it('retirer le rôle termine les affectations et archive les programmes publiés', async () => {
      const affectationId = await suiviActif();
      const programmeId = await enregistrerProgramme('coach', affectationId, CHAMPS, options());
      await publier(programmeId);
      expect(await programmesPubliesPour('athlete', options())).toHaveLength(1);

      await retirerRoleCoach(EQUIPE, 'coach', options());

      expect(await estCoach('coach', options())).toBe(false);
      expect(await programmesPubliesPour('athlete', options())).toEqual([]);
      expect(await coachingDeAthlete('athlete', options())).toEqual({ propositions: [], actifs: [] });
      expect((await stockage.lire((d) => d.affectations.toutes())).map((a) => a.statut)).toEqual(['terminee']);
      expect((await stockage.lire((d) => d.programmes.deCoach('coach'))).map((p) => p.statut)).toEqual(['archive']);
      await expect(retirerRoleCoach(EQUIPE, 'coach', options())).rejects.toThrow('Ce compte n’a pas le rôle coach.');
    });
  });

  describe('affectation', () => {
    it('une proposition exige un compte coach, et une seule affectation ouverte par athlète', async () => {
      await expect(
        proposerAffectation(EQUIPE, { coachPseudo: 'test-coach', athletePseudo: 'test-athlete' }, options()),
      ).rejects.toThrow('Ce compte n’a pas le rôle coach.');

      await proposerEtRecuperer();
      await expect(
        proposerAffectation(EQUIPE, { coachPseudo: 'test-coach', athletePseudo: 'test-athlete' }, options()),
      ).rejects.toThrow('Cette personne a déjà un coach ou une proposition en attente.');
      await expect(
        proposerAffectation(EQUIPE, { coachPseudo: 'test-coach', athletePseudo: 'test-coach' }, options()),
      ).rejects.toThrow('Le coach et l’athlète doivent être deux comptes différents.');
      await expect(
        proposerAffectation(MEMBRE, { coachPseudo: 'test-coach', athletePseudo: 'test-tiers' }, options()),
      ).rejects.toThrow(ErreurMetier);
    });

    it('l’athlète accepte, le coach rédige puis publie : seule son athlète voit le programme publié', async () => {
      const affectationId = await proposerEtRecuperer();
      await expect(enregistrerProgramme('coach', affectationId, CHAMPS, options())).rejects.toThrow(
        'Ce suivi n’est pas actif.',
      );
      expect(await coachingDeAthlete('athlete', options())).toMatchObject({
        propositions: [{ coachPseudo: 'test-coach', statut: 'proposee' }],
        actifs: [],
      });

      await repondreAProposition('athlete', affectationId, true, { ...options(), avertissementLu: true });
      const programmeId = await enregistrerProgramme('coach', affectationId, CHAMPS, options());

      // Un brouillon n'est visible de personne d'autre que le coach.
      expect(await programmesPubliesPour('athlete', options())).toEqual([]);
      expect(await espaceCoachPour('coach', affectationId, options())).toMatchObject({
        athletePseudo: 'test-athlete',
        programmes: [{ id: programmeId, statut: 'brouillon' }],
      });

      await publier(programmeId);
      expect(await programmesPubliesPour('athlete', options())).toEqual([
        expect.objectContaining({ titre: CHAMPS.titre, coachPseudo: 'test-coach' }),
      ]);
      expect(await programmesPubliesPour('tiers', options())).toEqual([]);
      expect(await athletesDeCoach('coach', options())).toEqual([
        expect.objectContaining({ athletePseudo: 'test-athlete', nbProgrammesPublies: 1 }),
      ]);
    });

    it('un refus n’ouvre aucun accès, et une réponse ne peut pas être donnée deux fois', async () => {
      const affectationId = await proposerEtRecuperer();
      await expect(
        repondreAProposition('tiers', affectationId, true, { ...options(), avertissementLu: true }),
      ).rejects.toThrow('Cette proposition est introuvable ou n’est plus en attente.');

      await repondreAProposition('athlete', affectationId, false, options());

      await expect(enregistrerProgramme('coach', affectationId, CHAMPS, options())).rejects.toThrow(
        'Ce suivi n’est pas actif.',
      );
      expect(await coachingDeAthlete('athlete', options())).toEqual({ propositions: [], actifs: [] });
      expect(await athletesDeCoach('coach', options())).toEqual([]);
      await expect(
        repondreAProposition('athlete', affectationId, true, { ...options(), avertissementLu: true }),
      ).rejects.toThrow('Cette proposition est introuvable ou n’est plus en attente.');
    });

    it('les refus que l’athlète peut recevoir sont traduits ; ceux de l’équipe restent en français', async () => {
      const affectationId = await proposerEtRecuperer();
      const accepte = { ...options(), avertissementLu: true };
      expect(await messagesDuRefus(repondreAProposition('tiers', affectationId, true, accepte))).toEqual([
        'Cette proposition est introuvable ou n’est plus en attente.',
        'This proposal cannot be found or is no longer pending.',
      ]);
      expect(await messagesDuRefus(terminerMonCoaching('athlete', affectationId, options()))).toEqual([
        'Ce suivi est introuvable ou déjà terminé.',
        'This coaching cannot be found or has already ended.',
      ]);
      // Le rôle retiré pendant que la page de l'athlète est ouverte : sa proposition ne peut plus être acceptée.
      await stockage.transaction((d) => d.coachs.supprimer('coach'));
      expect(await messagesDuRefus(repondreAProposition('athlete', affectationId, true, accepte))).toEqual([
        'Ce compte n’a pas le rôle coach.',
        'This account does not have the coach role.',
      ]);
      const equipe = 'Cette affectation est introuvable ou déjà terminée.';
      expect(await messagesDuRefus(terminerAffectationParEquipe(EQUIPE, 'inconnue', options()))).toEqual([
        equipe,
        equipe,
      ]);
    });

    it('les refus que le coach peut recevoir sont traduits aussi', async () => {
      const affectationId = await proposerEtRecuperer();
      expect(await messagesDuRefus(enregistrerProgramme('coach', affectationId, CHAMPS, options()))).toEqual([
        'Ce suivi n’est pas actif.',
        'This coaching is not active.',
      ]);
      expect(await messagesDuRefus(enregistrerProgramme('tiers', affectationId, CHAMPS, options()))).toEqual([
        'Ce compte n’a pas le rôle coach.',
        'This account does not have the coach role.',
      ]);
      await repondreAProposition('athlete', affectationId, true, { ...options(), avertissementLu: true });
      const programmeId = await enregistrerProgramme('coach', affectationId, CHAMPS, options());
      const versionLue = await versionDe(programmeId);
      const introuvable = ['Ce programme est introuvable.', 'This program cannot be found.'];
      expect(
        await messagesDuRefus(modifierProgramme('coach', 'inconnu', { ...CHAMPS, versionLue }, options())),
      ).toEqual(introuvable);
      expect(
        await messagesDuRefus(changerStatutProgramme('coach', 'inconnu', { statut: 'publie', versionLue }, options())),
      ).toEqual(introuvable);
      expect(
        await messagesDuRefus(
          changerStatutProgramme(
            'coach',
            programmeId,
            { statut: 'supprime' as StatutProgramme, versionLue },
            options(),
          ),
        ),
      ).toEqual(['Statut de programme inconnu.', 'Unknown program status.']);
      expect(
        await messagesDuRefus(modifierProgramme('coach', programmeId, { ...CHAMPS, versionLue: 'périmée' }, options())),
      ).toEqual([
        'Ce programme a été modifié entre-temps, dans un autre onglet ou sur un autre appareil. Rechargez la page pour partir de sa dernière version.',
        'This program was edited in the meantime, in another tab or on another device. Reload the page to start from its latest version.',
      ]);
      await terminerMonCoaching('athlete', affectationId, options());
      expect(
        await messagesDuRefus(modifierProgramme('coach', programmeId, { ...CHAMPS, versionLue }, options())),
      ).toEqual([
        typographier('Ce suivi n’est plus actif : ce programme ne peut plus être modifié ni publié.'),
        'This coaching is no longer active: this program can no longer be edited or published.',
      ]);
    });

    it('mettre fin au suivi archive les programmes publiés et laisse les brouillons', async () => {
      const affectationId = await suiviActif();
      const publieId = await enregistrerProgramme('coach', affectationId, CHAMPS, options());
      await publier(publieId);
      const brouillonId = await enregistrerProgramme(
        'coach',
        affectationId,
        { ...CHAMPS, titre: 'Brouillon de test' },
        options(),
      );

      await terminerMonCoaching('athlete', affectationId, options());

      expect(await programmesPubliesPour('athlete', options())).toEqual([]);
      const programmes = await stockage.lire((d) => d.programmes.deCoach('coach'));
      expect(programmes.find((p) => p.id === publieId)?.statut).toBe('archive');
      expect(programmes.find((p) => p.id === brouillonId)?.statut).toBe('brouillon');
      const versionLue = await versionDe(publieId);
      await expect(modifierProgramme('coach', publieId, { ...CHAMPS, versionLue }, options())).rejects.toThrow(
        'Ce suivi n’est plus actif',
      );
      await expect(terminerMonCoaching('athlete', affectationId, options())).rejects.toThrow(
        'Ce suivi est introuvable ou déjà terminé.',
      );
    });

    it('l’équipe met fin à une affectation proposée, une seule fois, et seule l’équipe le peut', async () => {
      const affectationId = await proposerEtRecuperer();
      await expect(terminerAffectationParEquipe(MEMBRE, affectationId, options())).rejects.toThrow(ErreurMetier);

      await terminerAffectationParEquipe(EQUIPE, affectationId, options());

      expect((await affectationsPourEquipe(EQUIPE, options())).map((a) => a.statut)).toEqual(['terminee']);
      await expect(terminerAffectationParEquipe(EQUIPE, affectationId, options())).rejects.toThrow(
        'Cette affectation est introuvable ou déjà terminée.',
      );
    });
  });

  describe('verrou optimiste des programmes', () => {
    const PERIMEE = /modifié entre-temps/;

    it('une modification partant d’une version périmée est refusée et ne change rien', async () => {
      const affectationId = await suiviActif();
      const programmeId = await enregistrerProgramme('coach', affectationId, CHAMPS, options());
      const versionAffichee = await versionDe(programmeId);

      // Premier onglet : la modification passe et change la version, même dans la même milliseconde.
      const nouvelle = await modifierProgramme(
        'coach',
        programmeId,
        { ...CHAMPS, titre: 'Version du premier onglet', versionLue: versionAffichee },
        options(),
      );
      expect(nouvelle > versionAffichee).toBe(true);

      // Second onglet, ouvert avant : sa modification part de l'ancienne version et n'écrase rien.
      await expect(
        modifierProgramme(
          'coach',
          programmeId,
          { ...CHAMPS, titre: 'Version du second onglet', versionLue: versionAffichee },
          options(),
        ),
      ).rejects.toThrow(PERIMEE);
      expect((await espaceCoachPour('coach', affectationId, options()))?.programmes).toEqual([
        expect.objectContaining({ titre: 'Version du premier onglet', modifieLe: nouvelle }),
      ]);
    });

    it('publier depuis une page périmée est refusé : le coach publie ce qu’il a vu', async () => {
      const affectationId = await suiviActif();
      const programmeId = await enregistrerProgramme('coach', affectationId, CHAMPS, options());
      const versionAffichee = await versionDe(programmeId);
      const nouvelle = await modifierProgramme(
        'coach',
        programmeId,
        { ...CHAMPS, contenu: 'Texte de test modifié ailleurs.', versionLue: versionAffichee },
        options(),
      );

      await expect(
        changerStatutProgramme('coach', programmeId, { statut: 'publie', versionLue: versionAffichee }, options()),
      ).rejects.toThrow(PERIMEE);
      expect(await programmesPubliesPour('athlete', options())).toEqual([]);

      await changerStatutProgramme('coach', programmeId, { statut: 'publie', versionLue: nouvelle }, options());
      expect(await programmesPubliesPour('athlete', options())).toEqual([
        expect.objectContaining({ contenu: 'Texte de test modifié ailleurs.' }),
      ]);
    });

    it('une écriture sans version est refusée', async () => {
      const affectationId = await suiviActif();
      const programmeId = await enregistrerProgramme('coach', affectationId, CHAMPS, options());
      await expect(modifierProgramme('coach', programmeId, { ...CHAMPS, versionLue: '' }, options())).rejects.toThrow(
        PERIMEE,
      );
      await expect(
        changerStatutProgramme('coach', programmeId, { statut: 'archive', versionLue: '' }, options()),
      ).rejects.toThrow(PERIMEE);
    });
  });

  describe('journal et suppression', () => {
    it('la trace d’équipe enregistre les décisions sans aucun texte saisi', async () => {
      await proposerEtRecuperer();

      // Du plus récent au plus ancien : à horodatage égal, la dernière entrée ajoutée passe en premier.
      const journal = await stockage.lire((d) => d.audit.recents(100));
      expect(journal.map((e) => e.action)).toEqual(['affectation.proposer', 'coach.accorder']);
      expect(journal.every((e) => e.acteurId === 'equipe' && e.acteurRole === 'administrateur')).toBe(true);
      const texte = JSON.stringify(journal);
      for (const saisie of ['test-coach', 'test-athlete', 'example.test', CHAMPS.titre]) {
        expect(texte).not.toContain(saisie);
      }
    });

    it('la suppression d’un compte retire ses liens et ses programmes ; l’export les décrit', async () => {
      const affectationId = await suiviActif();
      const programmeId = await enregistrerProgramme('coach', affectationId, CHAMPS, options());
      await publier(programmeId);

      const exportCoach = await stockage.lire((d) => coachingPourExport(d, 'coach'));
      expect(exportCoach.roleCoach).toEqual({ accordeLe: MAINTENANT.toISOString() });
      expect(exportCoach.programmesRediges).toEqual([
        expect.objectContaining({ athlete: 'test-athlete', titre: CHAMPS.titre, statut: 'publie' }),
      ]);
      const exportAthlete = await stockage.lire((d) => coachingPourExport(d, 'athlete'));
      expect(exportAthlete.roleCoach).toBeNull();
      expect(exportAthlete.programmesRecus).toEqual([
        expect.objectContaining({ coach: 'test-coach', statut: 'publie' }),
      ]);

      await stockage.transaction((d) => retirerCoachingDe(d, 'athlete', MAINTENANT));

      expect(await stockage.lire((d) => d.affectations.toutes())).toEqual([]);
      expect(await stockage.lire((d) => d.programmes.impliquant('coach'))).toEqual([]);
      expect((await stockage.lire((d) => d.coachs.tous())).map((c) => c.usagerId)).toEqual(['coach']);
    });
  });
}
