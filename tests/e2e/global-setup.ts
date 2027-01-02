import { rmSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { sansAttendreLeDisque } from '../postgres/connexion';
import { demarrerCapteurSmtp } from './courriels';

/** Tables de l'application (db/migrations). La table de suivi des migrations n'est pas touchée. */
const TABLES = [
  'usagers',
  'sessions',
  'sorties',
  'commentaires',
  'bravos',
  'blocages',
  'signalements',
  'evenements_audit',
  'plans_enregistres',
  'coachs',
  'affectations',
  'partages_suivi',
  'chaussures',
  'sorties_chaussures',
  'revocations',
  'programmes',
  'jetons',
  'courriels',
  'consentements',
  'decisions_moderation',
  'avis_incidents',
  'profils_coureur',
  'abonnements',
  'evenements_paiement',
  'messages_coach',
  'syntheses_hebdo',
  'alertes_suivi',
  'preferences_rappels',
  'rappels_envoyes',
  'bilans_recuperation',
  'clubs',
  'club_membres',
  'challenges',
  'challenge_participants',
  'evenements_sportifs',
  'evenement_participants',
  'campagnes',
  'campagne_regles',
  'campagne_periodes',
  'campagne_inscriptions',
  'campagne_contributions',
  'campagne_compteurs',
  'campagne_admissibilites',
  'connexions',
  'receptions',
  'sorties_ecartees',
  'club_invitations',
  'club_exclusions',
  'club_publications',
  'avis',
  'preferences_avis',
  'marques',
  'marque_acces',
  'partenariats',
  'lots',
  'avantages',
  'codes_remis',
  'demandes_partenariat',
  'concours',
  'concours_validations',
  'tirages',
  'gagnants',
  'lab_profils',
  'lab_mesures',
  'lab_prevus',
  'lab_courses',
  'lab_tests',
  'lab_selection',
  'lab_avis',
  'lab_conditions',
  'lab_comparaisons',
  'lab_rapports',
  'lab_rapports_partages',
  'coach_echanges',
  'objectifs_course',
  'stages',
  'stage_jours',
  'stage_interets',
  'academie_essais',
  'organisations',
  'organisation_membres',
  'organisation_invitations',
  'organisation_gestes',
  'ajustements_allure',
  'references_allure',
  'strategies_course',
  'repetitions_course',
  'factures_abonnement',
  'remboursements_abonnement',
  'relances_paiement',
];

/**
 * Vide les données de test avant chaque série : aucun compte d'une série précédente ne subsiste. Démarre ensuite le
 * capteur SMTP local (tests/e2e/courriels.ts).
 * Le dossier doit correspondre à DOSSIER_DONNEES_TEST dans playwright.config.ts.
 *
 * Avec RUNAX_STOCKAGE=postgres, les tables de l'application sont aussi vidées. Par précaution, seulement sur une
 * base locale (socket ou localhost) dont le nom finit par _test ou _e2e : une erreur de configuration ne peut pas
 * vider une autre base.
 */
export default async function globalSetup(): Promise<() => Promise<void>> {
  rmSync(path.resolve(process.cwd(), '.donnees-e2e'), { recursive: true, force: true });
  let remettreLeDisque = async () => {};
  if (process.env.RUNAX_STOCKAGE?.trim() === 'postgres') {
    const url = process.env.RUNAX_DATABASE_URL?.trim() ?? '';
    await viderBaseDeTest(url);
    remettreLeDisque = await sansAttendreLeDisque(url);
  }
  // Capteur des courriels de la série : arrêté par la fonction renvoyée, à la fin des parcours.
  const arreterCapteur = await demarrerCapteurSmtp();
  return async () => {
    await arreterCapteur();
    await remettreLeDisque();
  };
}

async function viderBaseDeTest(url: string): Promise<void> {
  const client = new pg.Client({ connectionString: url, application_name: 'runax-e2e' });
  const locale = client.host.startsWith('/') || ['localhost', '127.0.0.1', '::1'].includes(client.host);
  if (!locale || !/_(test|e2e)$/.test(client.database ?? '')) {
    throw new Error(
      'Parcours sur PostgreSQL : RUNAX_DATABASE_URL doit désigner une base locale dont le nom finit par _test ou _e2e.',
    );
  }
  await client.connect();
  try {
    // Le compteur de tentatives n'est pas une donnée transférée depuis JSON (hors de TABLES) : on le vide aussi, sinon
    // les tentatives de la série précédente, gardées une heure, pourraient bloquer celle-ci.
    const vider = `TRUNCATE ${[...TABLES, 'limitation_tentatives'].join(', ')} RESTART IDENTITY`;
    // Le serveur est déjà lancé : sa première tournée de tâches peut croiser ce vidage. PostgreSQL arrête alors l'un des
    // deux (40P01) : on recommence, comme l'application, puis on abandonne si le croisement dure.
    for (let essai = 1; ; essai += 1) {
      try {
        await client.query(vider);
        return;
      } catch (erreur) {
        if (essai === 4 || (erreur as { code?: string }).code !== '40P01') throw erreur;
      }
    }
  } finally {
    await client.end();
  }
}
