/**
 * Suite donnée à un profil signalé, jouée sur chaque adaptateur de stockage : fichier JSON dans tests/unit,
 * PostgreSQL dans tests/postgres.
 *
 * - L'équipe ne masque pas un compte : elle remplace le pseudo par un pseudo neutre, retire la présentation, ou les
 *   deux, avec la règle enfreinte et une explication, comme pour un contenu.
 * - Le pseudo retiré est gardé tant que la décision est en vigueur : personne ne le reprend, pas même la personne visée.
 * - La présentation retirée est gardée le temps de la contestation, pour pouvoir la rendre.
 * - Contestation acceptée : ce qui a été retiré est rendu, sauf ce que la personne a remplacé entre-temps.
 * - Contestation rejetée : la présentation retirée est effacée ; le pseudo reste retiré.
 * - La page suit la langue de la personne ; l'équipe, en français, voit la langue de ses courriels.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Vue } from '@/lib/domain/communaute';
import { PSEUDO_NEUTRE_REGLE, pseudoNeutre, type MesuresProfil } from '@/lib/domain/moderation';
import { profilPublic, signalementsPourEquipe, signaler, traiterSignalement } from '@/lib/serveur/communaute';
import { creerCompte, exporterDonnees, modifierProfil, supprimerCompte } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import {
  contestationsPourEquipe,
  contesterDecision,
  decisionsPourAuteur,
  mesuresSurMonProfil,
  pseudoNeutreLibre,
  repondreContestation,
  signalementsDe,
} from '@/lib/serveur/moderation';
import { insererUsagers, QUEBEC, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const MAINTENANT = new Date('2026-12-13T15:00:00Z');
const PLUS_TARD = new Date('2026-12-13T18:00:00Z');
const EQUIPE: Vue = { usagerId: 'equipe', estAdmin: true };
const MEMBRE: Vue = { usagerId: 'membre', estAdmin: false };
const TEMOIN: Vue = { usagerId: 'temoin', estAdmin: false };

const PRESENTATION = 'Présentation de test : texte à retirer du profil.';
const MOTIFS = {
  regle: 'respect',
  explication: 'Texte de test : le pseudo et la présentation visent un autre membre.',
} as const;
const CONTESTATION = 'Texte de test : je ne visais personne, ce pseudo est un surnom.';
const REPONSE = 'Texte de test : réponse de l’équipe après relecture du profil.';
const LES_DEUX: MesuresProfil = { pseudo: true, presentation: true };
const PSEUDO_SEUL: MesuresProfil = { pseudo: true, presentation: false };
const PRESENTATION_SEULE: MesuresProfil = { pseudo: false, presentation: true };

export function suiteModerationProfils(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;

  function options(maintenant: Date = MAINTENANT) {
    return { stockage, maintenant };
  }

  /** Signale le profil et renvoie l'identifiant du signalement ouvert de cette personne. */
  async function signalerProfil(vue: Vue, cibleId = 'visee'): Promise<string> {
    await signaler(vue, { type: 'membre', id: cibleId, sortieId: null }, 'harcelement', '', options());
    const envoyes = await stockage.lire((d) => d.signalements.envoyesPar(vue.usagerId ?? ''));
    return envoyes.find((g) => g.cibleId === cibleId && g.statut === 'ouvert')?.id ?? '';
  }

  /** Signale le profil puis applique les mesures ; renvoie la décision prise. */
  async function moderer(mesures: MesuresProfil, vue: Vue = MEMBRE, cibleId = 'visee') {
    const signalementId = await signalerProfil(vue, cibleId);
    await traiterSignalement(EQUIPE, signalementId, 'masquer', { ...MOTIFS, mesures }, options());
    const decisions = await stockage.lire((d) => d.decisions.deAuteur(cibleId));
    const decision = decisions.find((x) => x.signalementId === signalementId);
    if (!decision) throw new Error('Décision introuvable après les mesures.');
    return { signalementId, decision };
  }

  const usager = (id: string) => stockage.lire((d) => d.usagers.parId(id));
  const decision = (id: string) => stockage.lire((d) => d.decisions.parId(id));
  const actions = async () => (await stockage.lire((d) => d.audit.recents(50))).map((e) => e.action).reverse();
  const avis = async (usagerId: string) =>
    (await stockage.lire((d) => d.courriels.de(usagerId))).filter((c) => c.modele === 'moderation');
  const profil = (pseudo: string, biographie: string) => ({ pseudo, biographie, profilPublic: true });

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(
      stockage,
      usagerDeTest('equipe'),
      { ...usagerDeTest('visee'), profilPublic: true, biographie: PRESENTATION },
      usagerDeTest('membre'),
      { ...usagerDeTest('temoin'), profilPublic: true },
    );
  });

  afterEach(async () => {
    await base.fermer();
  });

  describe('mesures sur un profil signalé', () => {
    it('remplace le pseudo, retire la présentation, garde les deux dans la décision et prévient la personne', async () => {
      const premier = await signalerProfil(MEMBRE);
      const second = await signalerProfil(TEMOIN);
      await traiterSignalement(EQUIPE, premier, 'masquer', { ...MOTIFS, mesures: LES_DEUX }, options());

      const apres = await usager('visee');
      const neutre = apres?.pseudo ?? '';
      expect(neutre).toMatch(PSEUDO_NEUTRE_REGLE);
      expect(apres).toMatchObject({
        pseudoNormalise: neutre,
        biographie: '',
        profilPublic: true,
        courriel: 'visee@example.test',
      });
      const decisions = await stockage.lire((d) => d.decisions.deAuteur('visee'));
      expect(decisions).toHaveLength(1);
      expect(decisions[0]).toMatchObject({
        signalementId: premier,
        cibleType: 'membre',
        cibleId: 'visee',
        sortieId: null,
        auteurId: 'visee',
        regle: 'respect',
        explication: MOTIFS.explication,
        decideLe: MAINTENANT.toISOString(),
        etat: 'en-vigueur',
        contestation: 'aucune',
        pseudoRemplace: true,
        ancienPseudo: 'test-visee',
        pseudoAttribue: neutre,
        presentationRetiree: true,
        anciennePresentation: PRESENTATION,
      });
      for (const id of [premier, second]) {
        expect(await stockage.lire((d) => d.signalements.parId(id))).toMatchObject({
          statut: 'traite',
          fermeLe: MAINTENANT.toISOString(),
        });
      }
      expect(await avis('visee')).toHaveLength(1);
      const [trace] = await stockage.lire((d) => d.audit.recents(1));
      expect(trace).toMatchObject({
        action: 'profil.moderer',
        acteurId: 'equipe',
        acteurRole: 'administrateur',
        cibleType: 'membre',
        cibleId: 'visee',
        signalementId: premier,
      });
      // Le journal de l'équipe ne garde ni le pseudo retiré ni la présentation.
      expect(JSON.stringify(trace)).not.toContain('test-visee');
      expect(JSON.stringify(trace)).not.toContain(PRESENTATION);
      // Les membres voient le profil sous le pseudo neutre, sans présentation ; l'ancien pseudo ne mène plus à rien.
      expect(await profilPublic(MEMBRE, neutre, options())).toMatchObject({ pseudo: neutre, biographie: '' });
      expect(await profilPublic(MEMBRE, 'test-visee', options())).toBeNull();
      // Les signalements sont fermés : l'équipe ne peut pas décider deux fois.
      await expect(
        traiterSignalement(EQUIPE, second, 'masquer', { ...MOTIFS, mesures: LES_DEUX }, options()),
      ).rejects.toThrow(/déjà traité/);
    });

    it('une seule mesure ne touche que ce qu’elle vise', async () => {
      const { decision: surPresentation } = await moderer(PRESENTATION_SEULE);
      expect(await usager('visee')).toMatchObject({ pseudo: 'test-visee', biographie: '' });
      expect(surPresentation).toMatchObject({
        pseudoRemplace: false,
        ancienPseudo: '',
        pseudoAttribue: '',
        presentationRetiree: true,
        anciennePresentation: PRESENTATION,
      });

      await modifierProfil('temoin', profil('test-temoin', 'Présentation de test du témoin.'), options());
      const { decision: surPseudo } = await moderer(PSEUDO_SEUL, MEMBRE, 'temoin');
      expect(await usager('temoin')).toMatchObject({
        pseudo: surPseudo.pseudoAttribue,
        biographie: 'Présentation de test du témoin.',
      });
      expect(surPseudo).toMatchObject({
        pseudoRemplace: true,
        ancienPseudo: 'test-temoin',
        presentationRetiree: false,
        anciennePresentation: '',
      });
      expect(await actions()).toEqual(['profil.moderer', 'profil.moderer']);
    });

    it('refuse sans mesure, sans présentation à retirer, sans motifs, ou pour rétablir : rien ne change', async () => {
      const surVisee = await signalerProfil(MEMBRE);
      const surTemoin = await signalerProfil(MEMBRE, 'temoin');
      const refus: [
        string,
        Parameters<typeof traiterSignalement>[2],
        Parameters<typeof traiterSignalement>[3],
        RegExp,
      ][] = [
        [surVisee, 'masquer', { ...MOTIFS }, /au moins une mesure/],
        [surVisee, 'masquer', { ...MOTIFS, mesures: { pseudo: false, presentation: false } }, /au moins une mesure/],
        [surVisee, 'masquer', { regle: 'respect', mesures: LES_DEUX }, /Expliquez la décision/],
        [surVisee, 'retablir', {}, /se lève par la contestation/],
        [surTemoin, 'masquer', { ...MOTIFS, mesures: PRESENTATION_SEULE }, /pas de présentation à retirer/],
      ];
      for (const [signalementId, choix, motifs, message] of refus) {
        await expect(traiterSignalement(EQUIPE, signalementId, choix, motifs, options())).rejects.toThrow(message);
      }
      expect(await usager('visee')).toMatchObject({ pseudo: 'test-visee', biographie: PRESENTATION });
      expect(await usager('temoin')).toMatchObject({ pseudo: 'test-temoin', biographie: '' });
      for (const id of [surVisee, surTemoin]) {
        expect(await stockage.lire((d) => d.signalements.parId(id))).toMatchObject({ statut: 'ouvert' });
      }
      expect(await stockage.lire((d) => d.decisions.deAuteur('visee'))).toEqual([]);
      expect(await stockage.lire((d) => d.decisions.deAuteur('temoin'))).toEqual([]);
      expect(await avis('visee')).toEqual([]);
      expect(await actions()).toEqual([]);
      // Classer reste possible, sans décision ni avis.
      await traiterSignalement(EQUIPE, surVisee, 'classer', {}, options());
      expect(await stockage.lire((d) => d.signalements.parId(surVisee))).toMatchObject({ statut: 'classe' });
      expect(await avis('visee')).toEqual([]);
    });

    it('un compte supprimé avant la décision ne reçoit aucune mesure', async () => {
      const signalementId = await signalerProfil(MEMBRE);
      await supprimerCompte('visee', options());
      await expect(
        traiterSignalement(EQUIPE, signalementId, 'masquer', { ...MOTIFS, mesures: LES_DEUX }, options()),
      ).rejects.toThrow(/n’existe plus/);
      expect(await stockage.lire((d) => d.decisions.deAuteur('visee'))).toEqual([]);
      expect((await signalementsDe('membre', 'fr', options())).map((g) => g.statut)).toEqual([
        'Compte supprimé depuis le signalement',
      ]);
    });
  });

  describe('pseudo retiré et pseudo neutre', () => {
    it('le pseudo retiré ne se reprend pas tant que la décision est en vigueur, par personne', async () => {
      await moderer(LES_DEUX);
      const indisponible = /n’est pas disponible/;
      await expect(modifierProfil('visee', profil('test-visee', ''), options())).rejects.toThrow(indisponible);
      await expect(modifierProfil('visee', profil('TEST-Visee', ''), options())).rejects.toThrow(indisponible);
      await expect(modifierProfil('temoin', profil('test-visee', ''), options())).rejects.toThrow(indisponible);
      await expect(
        creerCompte(
          { pseudo: 'Test-Visee', courriel: 'nouveau@example.test', motDePasse: 'mot de passe de test 1', ...QUEBEC },
          options(),
        ),
      ).rejects.toThrow(/Impossible de créer ce compte/);
      expect(await stockage.lire((d) => d.usagers.parCourriel('nouveau@example.test'))).toBeNull();
      // La personne visée peut choisir un autre pseudo et écrire une nouvelle présentation.
      await modifierProfil('visee', profil('test-visee-bis', 'Nouvelle présentation de test.'), options());
      expect(await usager('visee')).toMatchObject({
        pseudo: 'test-visee-bis',
        biographie: 'Nouvelle présentation de test.',
      });
      expect(await stockage.lire((d) => d.decisions.pseudosRetires())).toEqual(['test-visee']);
    });

    it('Mon profil sait quelles mesures sont en vigueur', async () => {
      expect(await mesuresSurMonProfil('visee', options())).toBeNull();
      await moderer(PRESENTATION_SEULE);
      expect(await mesuresSurMonProfil('visee', options())).toEqual({
        pseudoRemplace: false,
        presentationRetiree: true,
      });
      expect(await mesuresSurMonProfil('membre', options())).toBeNull();
    });

    it('le pseudo neutre évite les pseudos portés et retirés, et renonce après 8 tirages', async () => {
      await modifierProfil('temoin', profil('membre-000002', ''), options());
      await moderer(PSEUDO_SEUL, MEMBRE, 'temoin');
      await modifierProfil('membre', profil('membre-000001', ''), options());
      expect(await stockage.lire((d) => d.decisions.pseudosRetires())).toEqual(['membre-000002']);

      const tirages = [
        [0, 0, 1],
        [0, 0, 2],
        [0, 0, 3],
      ];
      let rang = 0;
      const suivant = () => Uint8Array.from(tirages[rang++] ?? [0, 0, 0]);
      expect(await stockage.lire((d) => pseudoNeutreLibre(d, suivant))).toBe('membre-000003');
      expect(rang).toBe(3);

      let essais = 0;
      const toujoursPris = () => {
        essais += 1;
        return Uint8Array.from([0, 0, 1]);
      };
      await expect(stockage.lire((d) => pseudoNeutreLibre(d, toujoursPris))).rejects.toThrow(
        /Aucun pseudo neutre libre/,
      );
      expect(essais).toBe(8);
      expect(pseudoNeutre(Uint8Array.from([0, 0, 3]))).toBe('membre-000003');
    });
  });

  describe('exposé des motifs et contestation', () => {
    it('la personne visée lit la décision et ce qui a été retiré, sans savoir qui a signalé', async () => {
      const { decision: prise } = await moderer(LES_DEUX);
      const vues = await decisionsPourAuteur('visee', 'fr', options());
      expect(vues).toEqual([
        expect.objectContaining({
          id: prise.id,
          contenu: {
            type: 'membre',
            disponible: true,
            titre: 'Votre profil',
            extrait: PRESENTATION,
            profil: {
              pseudoRemplace: true,
              ancienPseudo: 'test-visee',
              pseudoAttribue: prise.pseudoAttribue,
              presentationRetiree: true,
            },
          },
          lienSortie: null,
          regle: 'Respect des personnes',
          explication: MOTIFS.explication,
          etat: 'en-vigueur',
          contestable: true,
        }),
      ]);
      const texte = JSON.stringify(vues);
      for (const interdit of ['test-membre', '"equipe"', 'signalementId', 'signaleParId', 'acteurId']) {
        expect(texte).not.toContain(interdit);
      }
      expect(await decisionsPourAuteur('membre', 'fr', options())).toEqual([]);
      await expect(contesterDecision('membre', prise.id, CONTESTATION, options())).rejects.toThrow(/introuvable/);
    });

    it('en anglais, la décision parle de « Your profile » et le signalement d’une mesure, sans dire laquelle ; le reste est tel quel', async () => {
      const { decision: prise } = await moderer(LES_DEUX);
      const [francais] = await decisionsPourAuteur('visee', 'fr', options());
      const [anglais] = await decisionsPourAuteur('visee', 'en', options());
      expect(anglais).toEqual({
        ...francais,
        regle: 'Respect for people',
        regleDescription: 'No insults, hateful or discriminatory remarks, and no sexual or violent content.',
        contenu: { ...francais?.contenu, titre: 'Your profile' },
      });
      expect(anglais?.contenu.extrait).toBe(PRESENTATION);
      const lus = async () => (await signalementsDe('membre', 'en', options())).map((g) => [g.type, g.motif, g.statut]);
      expect(await lus()).toEqual([['A profile', 'Harassment or threat', 'Measure taken on the profile by the team']]);
      await contesterDecision('visee', prise.id, CONTESTATION, options());
      await repondreContestation(EQUIPE, prise.id, true, REPONSE, options());
      expect(await lus()).toEqual([
        ['A profile', 'Harassment or threat', 'Measure taken on the profile, then lifted after re-examination'],
      ]);
    });

    it('l’équipe voit la langue des courriels de la personne visée, sur le signalement comme sur la contestation', async () => {
      await insererUsagers(stockage, { ...usagerDeTest('anglophone'), langue: 'en', profilPublic: true });
      await signalerProfil(MEMBRE);
      await signalerProfil(TEMOIN, 'anglophone');
      const cibles = async () =>
        (await signalementsPourEquipe(EQUIPE, options())).map((g) => [g.cible.titre, g.cible.langueAuteur]).sort();
      expect(await cibles()).toEqual([
        ['Profil de test-anglophone', 'en'],
        ['Profil de test-visee', 'fr'],
      ]);
      const { decision: prise } = await moderer(PSEUDO_SEUL, MEMBRE, 'anglophone');
      await contesterDecision('anglophone', prise.id, 'Test text: this username is a nickname.', options());
      expect(await contestationsPourEquipe(EQUIPE, options())).toEqual([
        expect.objectContaining({
          contenu: expect.objectContaining({ titre: `Profil de ${prise.pseudoAttribue}` }),
          langueAuteur: 'en',
          regle: 'Respect des personnes',
        }),
      ]);
    });

    it('l’équipe lit la contestation avec le profil sous son pseudo actuel et ce qui a été retiré', async () => {
      const { decision: prise } = await moderer(LES_DEUX);
      await contesterDecision('visee', prise.id, CONTESTATION, options(PLUS_TARD));
      expect(await contestationsPourEquipe(EQUIPE, options())).toEqual([
        expect.objectContaining({
          decisionId: prise.id,
          contenu: expect.objectContaining({
            type: 'membre',
            disponible: true,
            titre: `Profil de ${prise.pseudoAttribue}`,
            extrait: PRESENTATION,
          }),
          auteur: prise.pseudoAttribue,
          contestationTexte: CONTESTATION,
          contesteLe: PLUS_TARD.toISOString(),
        }),
      ]);
    });

    it('contestation acceptée : le pseudo et la présentation sont rendus, la décision est levée', async () => {
      const { decision: prise } = await moderer(LES_DEUX);
      await contesterDecision('visee', prise.id, CONTESTATION, options());
      await repondreContestation(EQUIPE, prise.id, true, REPONSE, options(PLUS_TARD));

      expect(await usager('visee')).toMatchObject({
        pseudo: 'test-visee',
        pseudoNormalise: 'test-visee',
        biographie: PRESENTATION,
      });
      expect(await decision(prise.id)).toMatchObject({
        etat: 'levee',
        leveeLe: PLUS_TARD.toISOString(),
        contestation: 'acceptee',
        reponse: REPONSE,
        pseudoRemplace: true,
        ancienPseudo: '',
        pseudoAttribue: prise.pseudoAttribue,
        presentationRetiree: true,
        anciennePresentation: '',
      });
      expect(await stockage.lire((d) => d.decisions.pseudosRetires())).toEqual([]);
      expect(await mesuresSurMonProfil('visee', options())).toBeNull();
      expect(await actions()).toEqual(['profil.moderer', 'decision.contester', 'contestation.accepter']);
      expect(await avis('visee')).toHaveLength(2);
      // La personne qui a signalé apprend que la mesure a été levée, sans lire la contestation ni la réponse.
      const vueSignaleur = await signalementsDe('membre', 'fr', options(PLUS_TARD));
      expect(vueSignaleur.map((g) => [g.type, g.statut])).toEqual([
        ['Un profil', 'Mesure prise sur le profil, puis levée après réexamen'],
      ]);
      expect(JSON.stringify(vueSignaleur)).not.toContain(CONTESTATION);
      expect(JSON.stringify(vueSignaleur)).not.toContain(REPONSE);
    });

    it('contestation acceptée : ce que la personne a remplacé entre-temps est gardé', async () => {
      const { decision: prise } = await moderer(LES_DEUX);
      await modifierProfil('visee', profil('test-visee-bis', 'Nouvelle présentation de test.'), options());
      await contesterDecision('visee', prise.id, CONTESTATION, options());
      await repondreContestation(EQUIPE, prise.id, true, REPONSE, options(PLUS_TARD));

      expect(await usager('visee')).toMatchObject({
        pseudo: 'test-visee-bis',
        biographie: 'Nouvelle présentation de test.',
      });
      // Le pseudo d'origine n'est plus retiré : la personne peut le reprendre elle-même.
      await modifierProfil('visee', profil('test-visee', 'Nouvelle présentation de test.'), options());
      expect((await usager('visee'))?.pseudo).toBe('test-visee');
    });

    it('contestation acceptée : un pseudo d’origine pris entre-temps n’est pas rendu', async () => {
      const { decision: prise } = await moderer(PSEUDO_SEUL);
      await contesterDecision('visee', prise.id, CONTESTATION, options());
      // Cas extrême : le pseudo d'origine a été pris malgré le blocage (données importées, par exemple).
      await stockage.transaction((d) =>
        d.usagers.modifierProfil('temoin', {
          pseudo: 'test-visee',
          pseudoNormalise: 'test-visee',
          biographie: '',
          profilPublic: true,
        }),
      );
      await repondreContestation(EQUIPE, prise.id, true, REPONSE, options(PLUS_TARD));
      expect((await usager('visee'))?.pseudo).toBe(prise.pseudoAttribue);
      expect(await decision(prise.id)).toMatchObject({ etat: 'levee', ancienPseudo: '' });
    });

    it('contestation rejetée : la présentation retirée est effacée, le pseudo reste retiré', async () => {
      const { decision: prise } = await moderer(LES_DEUX);
      await contesterDecision('visee', prise.id, CONTESTATION, options());
      await repondreContestation(EQUIPE, prise.id, false, REPONSE, options(PLUS_TARD));

      expect(await usager('visee')).toMatchObject({ pseudo: prise.pseudoAttribue, biographie: '' });
      expect(await decision(prise.id)).toMatchObject({
        etat: 'en-vigueur',
        contestation: 'rejetee',
        ancienPseudo: 'test-visee',
        anciennePresentation: '',
      });
      expect(await stockage.lire((d) => d.decisions.pseudosRetires())).toEqual(['test-visee']);
      expect((await decisionsPourAuteur('visee', 'fr', options()))[0]?.contenu.extrait).toBeNull();
      expect((await signalementsDe('membre', 'fr', options())).map((g) => g.statut)).toEqual([
        'Mesure prise sur le profil par l’équipe',
      ]);
    });

    it('plusieurs décisions peuvent viser le même profil ; la plus ancienne est la première en vigueur', async () => {
      const { decision: premiere } = await moderer(PRESENTATION_SEULE);
      await modifierProfil('visee', profil('test-visee', 'Autre présentation de test.'), options());
      const { decision: seconde } = await moderer(LES_DEUX, TEMOIN);
      expect(seconde.anciennePresentation).toBe('Autre présentation de test.');
      expect((await stockage.lire((d) => d.decisions.deAuteur('visee'))).map((x) => [x.id, x.etat]).sort()).toEqual(
        [
          [premiere.id, 'en-vigueur'],
          [seconde.id, 'en-vigueur'],
        ].sort(),
      );
      expect((await stockage.lire((d) => d.decisions.enVigueurSur('membre', 'visee')))?.id).toBe(premiere.id);
      expect(await mesuresSurMonProfil('visee', options())).toEqual({
        pseudoRemplace: true,
        presentationRetiree: true,
      });
    });
  });

  describe('export et suppression', () => {
    it('l’export de la personne visée contient les mesures et ce qui est gardé, sans la personne qui a signalé', async () => {
      const { decision: prise } = await moderer(LES_DEUX);
      const exportVisee = await exporterDonnees('visee', options());
      expect(exportVisee.decisionsDeModeration).toEqual([
        {
          contenu: 'membre',
          regle: 'Respect des personnes',
          explication: MOTIFS.explication,
          decideLe: MAINTENANT.toISOString(),
          etat: 'en-vigueur',
          leveeLe: null,
          contestation: 'aucune',
          contestationTexte: '',
          contesteLe: null,
          reponse: '',
          reponduLe: null,
          pseudoRemplace: true,
          ancienPseudo: 'test-visee',
          pseudoAttribue: prise.pseudoAttribue,
          presentationRetiree: true,
          anciennePresentation: PRESENTATION,
        },
      ]);
      expect(JSON.stringify(exportVisee)).not.toContain('test-membre');
      const exportMembre = await exporterDonnees('membre', options());
      expect(JSON.stringify(exportMembre)).not.toContain(PRESENTATION);
      expect(JSON.stringify(exportMembre)).not.toContain(MOTIFS.explication);
    });

    it('la décision part avec le compte : le pseudo retiré redevient libre', async () => {
      await moderer(LES_DEUX);
      await supprimerCompte('visee', options());
      expect(await stockage.lire((d) => d.decisions.deAuteur('visee'))).toEqual([]);
      expect(await stockage.lire((d) => d.decisions.pseudosRetires())).toEqual([]);
      await modifierProfil('temoin', profil('test-visee', ''), options());
      expect((await usager('temoin'))?.pseudo).toBe('test-visee');
      expect((await signalementsDe('membre', 'fr', options())).map((g) => g.statut)).toEqual([
        'Mesure prise sur le profil par l’équipe',
      ]);
    });
  });
}
