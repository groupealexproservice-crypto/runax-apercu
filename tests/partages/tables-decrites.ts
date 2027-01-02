/**
 * Tables décrites (lib/serveur/depots/decrites.ts), jouées sur chaque adaptateur : pour chaque table, écriture et
 * relecture exactes, refus d'un doublon sous le même nom de contrainte, filtres, modification, sommes, et ce qui arrive
 * aux lignes quand ce qu'elles désignent disparaît. Une table ajoutée au registre est essayée ici sans autre code.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { exporterDonnees } from '@/lib/serveur/comptes';
import { ErreurConflit, type DepotTable, type Depots } from '@/lib/serveur/depots';
import { colonneDe, NOMS_DECRITS, TABLES_DECRITES, type DescriptionTable } from '@/lib/serveur/depots/decrites';
import { importerDonnees } from '@/lib/serveur/migration/transfert';
import type { Donnees } from '@/lib/serveur/modele';
import type { NomDecrit } from '@/lib/serveur/modele-decrit';
import { genererDonneesFictives } from '../../scripts/donnees-fictives';
import type { FabriqueStockage, StockageDeTest } from './stockages';

type Ligne = Record<string, unknown>;
type Generique = DepotTable<Ligne>;

const depot = (d: Depots, nom: string) => (d as unknown as Record<string, Generique>)[nom] as Generique;
const lignesDe = (donnees: Donnees, nom: string) => (donnees as unknown as Record<string, Ligne[]>)[nom] ?? [];
const cleDe = (description: DescriptionTable<Ligne>, ligne: Ligne) =>
  Object.fromEntries(description.cle.map((champ) => [champ, ligne[champ]]));

/** Pour chaque règle de cohérence, des champs qui l'enfreignent sur une ligne par ailleurs juste. */
const ENTORSES: Record<string, { nom: NomDecrit; champs: Ligne }> = {
  campagnes_slug_check: { nom: 'campagnes', champs: { slug: 'Adresse Invalide' } },
  campagnes_dates_check: { nom: 'campagnes', champs: { fin: '2025-01-01' } },
  campagnes_objectif_m_check: { nom: 'campagnes', champs: { objectifM: 0 } },
  campagnes_publication_check: { nom: 'campagnes', champs: { statut: 'publiee', publieeLe: null } },
  campagnes_archivage_check: { nom: 'campagnes', champs: { archiveeLe: '2026-03-02T09:00:00.000Z' } },
  campagne_regles_version_check: { nom: 'campagneRegles', champs: { version: 0 } },
  campagne_periodes_dates_check: { nom: 'campagnePeriodes', champs: { fin: '2025-01-01' } },
  campagne_periodes_cloture_check: { nom: 'campagnePeriodes', champs: { metres: null } },
  campagne_inscriptions_depart_check: { nom: 'campagneInscriptions', champs: { statut: 'quittee', quitteeLe: null } },
  campagne_contributions_metres_check: { nom: 'campagneContributions', champs: { statut: 'comptee', metres: 0 } },
  campagne_admissibilites_raison_check: {
    nom: 'campagneAdmissibilites',
    champs: { admissible: true, raison: 'distance' },
  },
  connexions_retrait_check: { nom: 'connexions', champs: { statut: 'retiree', retireeLe: null } },
  receptions_etat_check: { nom: 'receptions', champs: { prochainEssaiLe: null } },
  receptions_contenu_check: {
    nom: 'receptions',
    champs: { statut: 'appliquee', raison: null, prochainEssaiLe: null, traiteeLe: '2026-03-02T09:00:00.000Z' },
  },
  receptions_motif_check: {
    nom: 'receptions',
    champs: {
      statut: 'ignoree',
      raison: null,
      contenu: null,
      prochainEssaiLe: null,
      traiteeLe: '2026-03-02T09:00:00.000Z',
    },
  },
  club_invitations_empreinte_check: { nom: 'clubInvitations', champs: { empreinte: 'le-lien-en-clair' } },
  club_invitations_echeance_check: { nom: 'clubInvitations', champs: { expireLe: '2026-03-08T09:00:00.000Z' } },
  club_invitations_places_check: { nom: 'clubInvitations', champs: { utilisees: 6 } },
  club_publications_vide_check: { nom: 'clubPublications', champs: { texte: '' } },
  avis_sortie_check: { nom: 'avis', champs: { evenementId: null } },
  avis_sujet_check: { nom: 'avis', champs: { campagneId: 'campagne-fictive-1' } },
  avis_semaine_check: { nom: 'avis', champs: { periodeId: 'semaine-fictive-1' } },
  marques_site_check: { nom: 'marques', champs: { site: 'http://exemple.test' } },
  marques_accord_check: { nom: 'marques', champs: { accordLe: null } },
  marques_fin_check: { nom: 'marques', champs: { termineeLe: '2026-03-02T09:00:00.000Z' } },
  partenariats_approbation_check: { nom: 'partenariats', champs: { approuveLe: null } },
  lots_semaine_check: { nom: 'lots', champs: { semaine: 61 } },
  lots_quantite_check: { nom: 'lots', champs: { quantite: 0 } },
  lots_valeur_check: { nom: 'lots', champs: { valeurCents: 0 } },
  lots_confirmation_check: { nom: 'lots', champs: { confirmePar: null } },
  avantages_code_check: { nom: 'avantages', champs: { code: 'code avec espaces' } },
  avantages_dates_check: { nom: 'avantages', champs: { fin: '2025-01-01' } },
  avantages_confirmation_check: { nom: 'avantages', champs: { confirmeLe: null } },
  avantages_utilisations_check: { nom: 'avantages', champs: { utilisationsLe: null } },
  demandes_partenariat_traitement_check: { nom: 'demandesPartenariat', champs: { statut: 'traitee' } },
  tirages_semaine_check: { nom: 'tirages', champs: { semaine: 61 } },
  tirages_preuve_check: { nom: 'tirages', champs: { graine: 'graine-lisible' } },
  gagnants_rang_check: { nom: 'gagnants', champs: { rang: 0 } },
  gagnants_ecart_check: { nom: 'gagnants', champs: { raison: 'refus' } },
  lab_profils_version_check: { nom: 'labProfils', champs: { version: 0 } },
  lab_mesures_correction_check: { nom: 'labMesures', champs: { corrigeeLe: '2020-01-01T00:00:00.000Z' } },
  lab_prevus_duree_s_check: { nom: 'labPrevus', champs: { dureeS: 0 } },
  lab_prevus_distance_m_check: { nom: 'labPrevus', champs: { distanceM: 0 } },
  lab_courses_distance_m_check: { nom: 'labCourses', champs: { distanceM: 0 } },
  lab_courses_objectif_s_check: { nom: 'labCourses', champs: { objectifS: 0 } },
  lab_courses_resultat_s_check: { nom: 'labCourses', champs: { resultatS: 0 } },
  lab_tests_distance_m_check: { nom: 'labTests', champs: { distanceM: 0 } },
  lab_tests_duree_s_check: { nom: 'labTests', champs: { dureeS: 0 } },
  lab_avis_publication_check: { nom: 'labAvis', champs: { statut: 'publie', publieLe: null } },
  lab_avis_texte_check: { nom: 'labAvis', champs: { texte: '' } },
  lab_conditions_temperature_c_check: { nom: 'labConditions', champs: { temperatureC: 51 } },
  lab_conditions_presence_check: { nom: 'labConditions', champs: { temperatureC: null, vent: null } },
  lab_comparaisons_paire_check: { nom: 'labComparaisons', champs: { sortieAId: 'z', sortieBId: 'a' } },
  lab_rapports_periode_check: { nom: 'labRapports', champs: { fin: '2020-01-01' } },
  ajustements_allure_delta_sec_km_check: { nom: 'ajustementsAllure', champs: { deltaSecKm: 0 } },
  ajustements_allure_raison_check: { nom: 'ajustementsAllure', champs: { raison: '' } },
  ajustements_allure_auteur_check: { nom: 'ajustementsAllure', champs: { raison: null } },
  ajustements_allure_versions_check: { nom: 'ajustementsAllure', champs: { versionAvant: 0 } },
  ajustements_allure_decision_check: { nom: 'ajustementsAllure', champs: { decideeLe: null } },
  ajustements_allure_retour_check: {
    nom: 'ajustementsAllure',
    champs: { annuleeLe: '2026-12-28T15:00:00.000Z' },
  },
  references_allure_version_check: { nom: 'referencesAllure', champs: { version: 0 } },
  references_allure_distance_m_check: { nom: 'referencesAllure', champs: { distanceM: 999 } },
  references_allure_duree_s_check: { nom: 'referencesAllure', champs: { dureeS: 0 } },
  references_allure_decision_check: { nom: 'referencesAllure', champs: { decideeLe: null } },
  strategies_course_nom_check: { nom: 'strategiesCourse', champs: { nom: '' } },
  strategies_course_distance_m_check: { nom: 'strategiesCourse', champs: { distanceM: 0 } },
  strategies_course_temps_s_check: { nom: 'strategiesCourse', champs: { tempsS: 0 } },
  repetitions_course_ravitaillement_check: { nom: 'repetitionsCourse', champs: { ravitaillement: 'a'.repeat(301) } },
  repetitions_course_bilan_check: { nom: 'repetitionsCourse', champs: { bilan: 'a'.repeat(301) } },
  factures_abonnement_ht_cents_check: { nom: 'facturesAbonnement', champs: { htCents: -1, ttcCents: 523 } },
  factures_abonnement_tps_cents_check: { nom: 'facturesAbonnement', champs: { tpsCents: -1, ttcCents: 3848 } },
  factures_abonnement_tvq_cents_check: { nom: 'facturesAbonnement', champs: { tvqCents: -1, ttcCents: 3674 } },
  factures_abonnement_ttc_cents_check: { nom: 'facturesAbonnement', champs: { ttcCents: -1 } },
  factures_abonnement_ttc_egal_check: { nom: 'facturesAbonnement', champs: { ttcCents: 1 } },
  remboursements_abonnement_montant_cents_check: { nom: 'remboursementsAbonnement', champs: { montantCents: 0 } },
  relances_paiement_rang_check: { nom: 'relancesPaiement', champs: { rang: 4 } },
  chaussures_distance_initiale_m_check: { nom: 'chaussures', champs: { distanceInitialeM: -1 } },
  revocations_numero_check: { nom: 'revocations', champs: { numero: 0 } },
  revocations_fin_lot_check: { nom: 'revocations', champs: { finLot: 0 } },
  coach_echanges_question_check: { nom: 'coachEchanges', champs: { question: '' } },
  coach_echanges_reponse_check: { nom: 'coachEchanges', champs: { reponse: '' } },
  objectifs_course_distance_m_check: { nom: 'objectifsCourse', champs: { distanceM: 0 } },
  objectifs_course_objectif_s_check: { nom: 'objectifsCourse', champs: { objectifS: 0 } },
  objectifs_course_resultat_s_check: { nom: 'objectifsCourse', champs: { resultatS: 0 } },
  objectifs_course_sujet_check: { nom: 'objectifsCourse', champs: { distanceM: null } },
  objectifs_course_conclusion_check: { nom: 'objectifsCourse', champs: { etat: 'prevu' } },
  stages_slug_check: { nom: 'stages', champs: { slug: 'Adresse Invalide' } },
  stages_dates_check: { nom: 'stages', champs: { fin: '2026-06-15' } },
  stages_places_check: { nom: 'stages', champs: { places: 0 } },
  stages_demandes_max_check: { nom: 'stages', champs: { demandesMax: 0 } },
  stages_contact_check: { nom: 'stages', champs: { contact: 'sans arobase' } },
  stages_version_check: { nom: 'stages', champs: { version: 0 } },
  stages_relecture_check: { nom: 'stages', champs: { reluLe: null } },
  stages_publication_check: { nom: 'stages', champs: { publieLe: null } },
  stages_fermeture_check: { nom: 'stages', champs: { motifFermeture: 'complet' } },
  stages_archivage_check: { nom: 'stages', champs: { archiveLe: '2026-03-02T09:00:00.000Z' } },
  stage_jours_numero_check: { nom: 'stageJours', champs: { numero: 32 } },
  stage_interets_version_lue_check: { nom: 'stageInterets', champs: { versionLue: 0 } },
  stage_interets_contact_check: { nom: 'stageInterets', champs: { contacteLe: '2026-01-01T09:00:00.000Z' } },
  academie_essais_numero_check: { nom: 'academieEssais', champs: { numero: 51 } },
  academie_essais_correction_check: { nom: 'academieEssais', champs: { correctes: 4 } },
  organisations_nom_court_check: { nom: 'organisations', champs: { nom: 'A' } },
  organisation_invitations_echeance_check: {
    nom: 'organisationInvitations',
    champs: { expireLe: '2026-03-08T09:00:00.000Z' },
  },
};

export function suiteTablesDecrites(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let donnees: Donnees;

  beforeEach(async () => {
    base = await fabrique();
    donnees = genererDonneesFictives(1);
    await base.stockage.transaction((d) => importerDonnees(d, donnees));
  });
  afterEach(() => base.fermer());

  const lire = <T>(action: (d: Depots) => Promise<T>) => base.stockage.lire(action);
  const ecrire = <T>(action: (d: Depots) => Promise<T>) => base.stockage.transaction(action);

  describe.each(NOMS_DECRITS.map((nom) => ({ nom })))('table $nom', ({ nom }) => {
    const description = TABLES_DECRITES[nom] as unknown as DescriptionTable<Ligne>;

    it('rend ce qui a été écrit, dans l’ordre d’écriture', async () => {
      const attendues = lignesDe(donnees, nom);
      expect(attendues.length).toBeGreaterThan(0);
      expect(await lire((d) => depot(d, nom).liste())).toEqual(attendues);
      expect(await lire((d) => depot(d, nom).compter())).toBe(attendues.length);
      for (const ligne of attendues) {
        expect(await lire((d) => depot(d, nom).trouver(cleDe(description, ligne)))).toEqual(ligne);
      }
    });

    it('refuse une seconde ligne de même clé, ou l’écarte sans erreur si on le demande', async () => {
      const premiere = lignesDe(donnees, nom)[0] as Ligne;
      const refus = await ecrire((d) => depot(d, nom).inserer(premiere)).catch((e: unknown) => e);
      expect(refus).toBeInstanceOf(ErreurConflit);
      expect((refus as ErreurConflit).contrainte).toBe(`${description.table}_pkey`);
      expect(await ecrire((d) => depot(d, nom).insererSiNouveau(premiere))).toBe(false);
      expect(await lire((d) => depot(d, nom).compter())).toBe(lignesDe(donnees, nom).length);
    });

    it('remplace la ligne de même clé, retire puis remet une ligne', async () => {
      const derniere = lignesDe(donnees, nom).at(-1) as Ligne;
      await ecrire((d) => depot(d, nom).enregistrer(derniere));
      expect(await lire((d) => depot(d, nom).trouver(cleDe(description, derniere)))).toEqual(derniere);
      expect(await ecrire((d) => depot(d, nom).supprimer(cleDe(description, derniere)))).toBe(1);
      expect(await lire((d) => depot(d, nom).trouver(cleDe(description, derniere)))).toBeNull();
      expect(await ecrire((d) => depot(d, nom).insererSiNouveau(derniere))).toBe(true);
    });
  });

  it('filtre, borne, limite, modifie, additionne et groupe de la même façon', async () => {
    await ecrire(async (d) => {
      const toutes = await d.campagneContributions.liste();
      const [une] = toutes;
      if (!une) throw new Error('Aucune contribution fictive.');
      const { campagneId, usagerId } = une;
      const siennes = toutes.filter((c) => c.campagneId === campagneId);

      expect(await d.campagneContributions.liste({ campagneId, statut: ['comptee', 'exclue'] })).toEqual(siennes);
      expect(await d.campagneContributions.liste({ statut: [] })).toEqual([]);
      expect(await d.campagneContributions.liste({ raison: null })).toEqual(toutes.filter((c) => c.raison === null));
      expect(await d.campagneContributions.liste({ metres: { min: 1 } })).toEqual(toutes.filter((c) => c.metres >= 1));
      expect(await d.campagneContributions.liste({ metres: { max: 0 } })).toEqual(toutes.filter((c) => c.metres <= 0));
      expect(await d.campagneContributions.liste({}, { limite: 1 })).toEqual([toutes[0]]);
      expect(await d.campagneContributions.liste({}, { limite: 1, recentes: true })).toEqual([toutes.at(-1)]);

      const somme = siennes.reduce((total, c) => total + c.metres, 0);
      expect(await d.campagneContributions.sommer('metres', { campagneId })).toBe(somme);
      expect(await d.campagneContributions.sommer('metres', { campagneId: 'absente' })).toBe(0);
      const groupes = await d.campagneContributions.grouper('usagerId', 'metres', { campagneId });
      expect(groupes.map((g) => g.cle)).toEqual([...new Set(siennes.map((c) => c.usagerId))].sort());
      expect(groupes.reduce((total, g) => total + g.somme, 0)).toBe(somme);
      expect(groupes.reduce((total, g) => total + g.lignes, 0)).toBe(siennes.length);

      expect(await d.campagneContributions.modifier({ campagneId, usagerId }, { revision: 7 })).toBe(
        siennes.filter((c) => c.usagerId === usagerId).length,
      );
      expect((await d.campagneContributions.liste({ campagneId, usagerId })).every((c) => c.revision === 7)).toBe(true);
    });
  });

  it('refuse une adresse de challenge déjà prise, à l’écriture comme à la modification', async () => {
    const [premiere] = await lire((d) => d.campagnes.liste());
    if (!premiere) throw new Error('Aucun challenge fictif.');
    const copie = { ...premiere, id: 'campagne-copie' };
    const refus = await ecrire((d) => d.campagnes.inserer(copie)).catch((e: unknown) => e);
    expect(refus).toMatchObject({ name: 'ErreurConflit', contrainte: 'campagnes_slug_key' });
    await ecrire((d) => d.campagnes.inserer({ ...copie, slug: 'autre-adresse' }));
    const second = await ecrire((d) => d.campagnes.modifier({ id: copie.id }, { slug: premiere.slug })).catch(
      (e: unknown) => e,
    );
    expect(second).toMatchObject({ name: 'ErreurConflit', contrainte: 'campagnes_slug_key' });
  });

  it('suit ce que chaque ligne désigne quand un compte, une sortie ou une table disparaît', async () => {
    // Pour chaque référence du registre : la cible retirée, la ligne part avec elle ou garde une valeur vide.
    for (const nom of NOMS_DECRITS) {
      const description = TABLES_DECRITES[nom] as unknown as DescriptionTable<Ligne>;
      for (const [champ, reference] of Object.entries(description.references ?? {})) {
        if (!reference) continue;
        const ligne = (await lire((d) => depot(d, nom).liste())).find((l) => l[champ] !== null);
        if (!ligne) continue;
        const cle = cleDe(description, ligne);
        const cible = ligne[champ] as string;
        const retirer = async (d: Depots) => {
          if (reference.vers === 'usagers') await d.usagers.supprimer(cible);
          else if (reference.vers === 'sorties') await d.sorties.supprimer(cible);
          else if (reference.vers === 'plans') await d.plans.supprimer(cible);
          else if (reference.vers === 'clubs') await d.social.supprimerClub(cible);
          else if (reference.vers === 'evenementsSportifs') await d.social.supprimerEvenement(cible);
          else await depot(d, reference.vers).supprimer({ id: cible });
        };
        // Annulé à la fin : chaque référence est essayée sur les mêmes données.
        await ecrire(async (d) => {
          await retirer(d);
          const apres = await depot(d, nom).trouver(cle);
          if (reference.siSupprime === 'nul') expect(apres, `${nom}.${champ}`).toMatchObject({ [champ]: null });
          else expect(apres, `${nom}.${champ}`).toBeNull();
          throw new Error('annuler');
        }).catch((erreur: unknown) => {
          if (!(erreur instanceof Error) || erreur.message !== 'annuler') throw erreur;
        });
      }
    }
  });

  /** Nom de la contrainte qui a refusé l'écriture : porté par l'erreur de la base, cité par celle du fichier. */
  async function refusDe(ecriture: Promise<unknown>): Promise<string> {
    const erreur = await ecriture.then(
      () => null,
      (e: unknown) => e as Error & { constraint?: string },
    );
    return erreur === null
      ? 'aucun refus'
      : (erreur.constraint ?? /« (.+) »/.exec(erreur.message)?.[1] ?? erreur.message);
  }

  it('refuse une ligne incohérente, sous le nom de la même règle sur les deux stockages', async () => {
    const regles = NOMS_DECRITS.flatMap((nom) =>
      (TABLES_DECRITES[nom].controles ?? []).map((controle) => controle.nom),
    );
    expect(Object.keys(ENTORSES).sort()).toEqual(regles.sort());
    for (const [regle, { nom, champs }] of Object.entries(ENTORSES)) {
      const ligne = lignesDe(donnees, nom)[0] as Ligne;
      const cle = cleDe(TABLES_DECRITES[nom] as unknown as DescriptionTable<Ligne>, ligne);
      expect(await refusDe(ecrire((d) => depot(d, nom).modifier(cle, champs))), regle).toBe(regle);
    }
  });

  it('compte la longueur d’un texte en caractères, émojis compris, avec la même limite', async () => {
    for (const nom of NOMS_DECRITS) {
      const description = TABLES_DECRITES[nom] as unknown as DescriptionTable<Ligne>;
      let cle = cleDe(description, lignesDe(donnees, nom)[0] as Ligne);
      for (const [champ, max] of Object.entries(description.longueurs ?? {})) {
        const texte = (n: number) => '🏃'.repeat(n);
        const contrainte = `${description.table}_${colonneDe(champ)}_check`;
        const plein = texte(max as number);
        expect(await ecrire((d) => depot(d, nom).modifier(cle, { [champ]: plein }))).toBe(1);
        // Un champ de la clé a changé avec elle.
        if (champ in cle) cle = { ...cle, [champ]: plein };
        const refus = await refusDe(
          ecrire((d) => depot(d, nom).modifier(cle, { [champ]: texte((max as number) + 1) })),
        );
        expect(refus, contrainte).toBe(contrainte);
      }
    }
  });

  it('met dans l’export d’un compte chaque ligne qui le désigne, ou dit pourquoi elle n’y est pas', async () => {
    for (const nom of NOMS_DECRITS) {
      const description = TABLES_DECRITES[nom] as unknown as DescriptionTable<Ligne>;
      const champs = Object.entries(description.references ?? {}).filter(([, r]) => r?.vers === 'usagers');
      if (champs.length === 0) continue;
      const choix = description.export;
      expect(choix, `${nom} désigne un compte : son export reste à décider`).toBeDefined();
      if (!choix || 'absente' in choix) continue;
      const ligne = lignesDe(donnees, nom).find((l) => l[champs[0]?.[0] ?? ''] !== null) as Ligne;
      const exporte = await exporterDonnees(ligne[champs[0]?.[0] ?? ''] as string, { stockage: base.stockage });
      expect(exporte[choix.section], `${nom} → ${choix.section}`).not.toEqual([]);
      expect(exporte[choix.section], `${nom} → ${choix.section}`).toBeDefined();
    }
  });
}
