/**
 * Sauvegardes chiffrées de RUNAX (A3). Politique, planification et procédure de restauration : docs/sauvegardes.md.
 *
 *   npm run sauvegarde:creer [-- --raison planifiee|avant-migration|manuelle] [--source postgres|fichier]
 *   npm run sauvegarde:controler [-- --alerter] [--rapide]
 *   npm run sauvegarde:restaurer -- --fichier <chemin.sauvegarde> --base <nom>        (PostgreSQL)
 *   npm run sauvegarde:restaurer -- --fichier <chemin.sauvegarde> --vers-dossier <d>  (fichier JSON)
 *   npm run sauvegarde:lister
 *   npm run sauvegarde:suppressions -- --base <nom> [--journal <fichier>] [--ancienne-base] [--appliquer]   (PostgreSQL)
 *   npm run sauvegarde:suppressions -- --dossier <d> [--journal <fichier>] [--ancienne-base] [--appliquer] (fichier JSON)
 *   npm run sauvegarde:fermer-acces -- --base <nom> | --dossier <d> [--ancienne-base | --effacer-sante] [--appliquer]
 *     [--temoin <dossier> --journal <journaux du serveur> --coupure <instant ISO>]  (dit ce que le témoin prouve)
 *   Sans --appliquer, ces commandes simulent ; elles refusent d'écrire si un seul compte de la copie est réel.
 *   npm run sauvegarde:mettre-en-quarantaine -- --base <nom> [--appliquer]   (base rendue par le fournisseur)
 *   N'écrit que la quarantaine, jamais une donnée ; simule sans --appliquer.
 *
 * Variables : RUNAX_SAUVEGARDE_DOSSIER (obligatoire), RUNAX_SAUVEGARDE_CLE (32 octets en base64, obligatoire),
 * RUNAX_SAUVEGARDE_CLES_PRECEDENTES, RUNAX_SAUVEGARDE_RETENTION_JOURS (30), RUNAX_SAUVEGARDE_AGE_MAX_HEURES (26),
 * RUNAX_SAUVEGARDE_ALERTE_COURRIEL, RUNAX_SAUVEGARDE_PG_BIN ; la base vient de RUNAX_DATABASE_URL (sauvegarde) ou de
 * RUNAX_RESTAURATION_DATABASE_URL (restauration et réapplication des suppressions, jamais la base de production par
 * défaut) ; RUNAX_ANCIENNE_DATABASE_URL désigne l'ancienne base, lue seulement, quand elle est encore lisible.
 * Rien de secret n'est affiché : ni clé, ni chaîne de connexion, ni donnée.
 */
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import pg from 'pg';
import type { Stockage } from '@/lib/serveur/depots';
import { lireConfigurationStockage } from '@/lib/serveur/depots/configuration';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import {
  creerPoolPostgres,
  creerStockagePostgres,
  creerStockagePostgresPourReprise,
} from '@/lib/serveur/depots/postgres';
import { ecartSchemaPostgres } from '@/lib/serveur/demarrage';
import { ErreurConfigurationRevocations, lireConfigurationRevocations } from '@/lib/serveur/revocations/configuration';
import { deriverCles } from '@/lib/serveur/revocations/journal';
import { evaluerPreuve, suppressionsProuveesPar } from '@/lib/serveur/revocations/preuve';
import { lireAncres } from '@/lib/serveur/revocations/ancres';
import { creerTemoinDossier } from '@/lib/serveur/revocations/temoin';
import { lireSuppressions, type SuppressionCompte } from '@/lib/serveur/journal-suppressions';
import { creerMagasinDeReprise, ErreurQuarantaineFichier, NOM_FICHIER_REPRISE } from '@/lib/serveur/stockage';
import { creerEnvoiCourriel } from '@/lib/serveur/courriel';
import { lireConfigurationCourriel } from '@/lib/serveur/courriel/configuration';
import { lireCles } from '@/lib/serveur/sauvegarde/chiffrement';
import { AGE_MAX_HEURES_PAR_DEFAUT, controlerSauvegardes, envoyerAlerte } from '@/lib/serveur/sauvegarde/controle';
import {
  fermerAcces,
  retraitsDepuis,
  type BilanFermeture,
  type EffacementSante,
} from '@/lib/serveur/sauvegarde/fermeture';
import { restaurerFichier, sauvegarderFichier } from '@/lib/serveur/sauvegarde/fichier';
import {
  appliquerRotation,
  ecrireEtat,
  listerSauvegardes,
  preparerDossier,
  RETENTION_JOURS_PAR_DEFAUT,
} from '@/lib/serveur/sauvegarde/manifeste';
import { mettreEnQuarantaine } from '@/lib/serveur/sauvegarde/mise-en-quarantaine';
import { lireCommande } from '@/lib/serveur/sauvegarde/options';
import { restaurerPostgres, sauvegarderPostgres } from '@/lib/serveur/sauvegarde/postgres';
import { etatReprisePostgres } from '@/lib/serveur/sauvegarde/quarantaine-postgres';
import {
  fusionnerSuppressions,
  reappliquerSuppressions,
  suppressionsDuJournal,
} from '@/lib/serveur/sauvegarde/suppressions';
import {
  ErreurSauvegarde,
  RAISONS_SAUVEGARDE,
  SOURCES_SAUVEGARDE,
  type Env,
  type Manifeste,
  type RaisonSauvegarde,
  type SourceSauvegarde,
  type SuiviEtapes,
} from '@/lib/serveur/sauvegarde/types';

function exigerVariable(env: Env, nom: string): string {
  const valeur = env[nom]?.trim();
  if (!valeur) throw new ErreurSauvegarde(`${nom} est absente.`, 'configuration');
  return valeur;
}

function exigerBase(lues: Map<string, string>): string {
  const base = lues.get('base')?.trim();
  if (!base) throw new ErreurSauvegarde("L'option --base est requise : nom de la base visée.", 'configuration');
  return base;
}

function entierPositif(env: Env, nom: string, defaut: number): number {
  const brut = env[nom]?.trim();
  if (!brut) return defaut;
  const valeur = Number(brut);
  if (!Number.isInteger(valeur) || valeur <= 0) {
    throw new ErreurSauvegarde(`${nom} doit être un entier positif.`, 'configuration');
  }
  return valeur;
}

function taille(octets: number): string {
  if (octets < 1024) return `${octets} o`;
  if (octets < 1024 ** 2) return `${(octets / 1024).toFixed(1)} Kio`;
  if (octets < 1024 ** 3) return `${(octets / 1024 ** 2).toFixed(1)} Mio`;
  return `${(octets / 1024 ** 3).toFixed(2)} Gio`;
}

function secondes(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`;
}

const suiviConsole: SuiviEtapes = (etape, dureeMs) => console.log(`  ${etape.padEnd(34)} ${secondes(dureeMs)}`);

function resume(manifeste: Manifeste): string {
  const tables = Object.values(manifeste.tables);
  const lignes = tables.reduce((somme, t) => somme + t.lignes, 0);
  return `${tables.length} table(s), ${lignes} ligne(s), fichier ${taille(manifeste.fichier.taille)}`;
}

async function alerterSiDemande(env: Env, raisons: string[]): Promise<void> {
  const destinataire = env.RUNAX_SAUVEGARDE_ALERTE_COURRIEL?.trim();
  if (!destinataire) {
    console.error('Aucune alerte envoyée : RUNAX_SAUVEGARDE_ALERTE_COURRIEL est absente.');
    return;
  }
  try {
    await envoyerAlerte(raisons, destinataire, creerEnvoiCourriel(lireConfigurationCourriel(env)));
    console.error('Alerte envoyée à l’adresse de l’équipe.');
  } catch (erreur) {
    console.error(`Alerte non envoyée (${erreur instanceof Error ? erreur.name : 'erreur'}).`);
  }
}

async function creer(env: Env, lues: Map<string, string>): Promise<void> {
  const dossier = path.resolve(exigerVariable(env, 'RUNAX_SAUVEGARDE_DOSSIER'));
  const raison = (lues.get('raison') || 'manuelle') as RaisonSauvegarde;
  if (!RAISONS_SAUVEGARDE.includes(raison)) {
    throw new ErreurSauvegarde(`--raison attend ${RAISONS_SAUVEGARDE.join(', ')}.`, 'configuration');
  }
  let stockage;
  try {
    stockage = lireConfigurationStockage(env);
  } catch (erreur) {
    throw new ErreurSauvegarde(
      erreur instanceof Error ? erreur.message : 'Configuration du stockage invalide.',
      'configuration',
    );
  }
  const source = (lues.get('source') || (stockage.type === 'postgres' ? 'postgres' : 'fichier')) as SourceSauvegarde;
  if (!SOURCES_SAUVEGARDE.includes(source)) {
    throw new ErreurSauvegarde(`--source attend ${SOURCES_SAUVEGARDE.join(' ou ')}.`, 'configuration');
  }
  await preparerDossier(dossier);
  const maintenant = new Date();
  try {
    const [cle] = lireCles(env);
    if (!cle) throw new ErreurSauvegarde('RUNAX_SAUVEGARDE_CLE est absente.', 'configuration');
    console.log(`Sauvegarde ${source} (${raison}) :`);
    const manifeste =
      source === 'postgres'
        ? await sauvegarderPostgres({
            url: exigerVariable(env, 'RUNAX_DATABASE_URL'),
            dossier,
            cle,
            raison,
            env,
            suivi: suiviConsole,
          })
        : await sauvegarderFichier({
            dossierDonnees: path.resolve(env.RUNAX_DATA_DIR?.trim() || '.donnees'),
            dossier,
            cle,
            raison,
          });
    await ecrireEtat(dossier, { derniereTentative: { le: manifeste.creeLe, resultat: 'reussie', nom: manifeste.nom } });
    console.log(
      `Sauvegarde réussie : ${manifeste.fichier.nom} (${resume(manifeste)}, ${secondes(manifeste.dureeMs)}).`,
    );
    console.log(`SHA-256 du fichier chiffré : ${manifeste.fichier.sha256}`);
    if (!lues.has('sans-rotation')) {
      const retirees = await appliquerRotation(dossier, new Date(), {
        retentionJours: entierPositif(env, 'RUNAX_SAUVEGARDE_RETENTION_JOURS', RETENTION_JOURS_PAR_DEFAUT),
      });
      console.log(`Rotation : ${retirees.length} élément(s) retiré(s).`);
    }
  } catch (erreur) {
    const etape = erreur instanceof ErreurSauvegarde ? erreur.code : 'inattendue';
    await ecrireEtat(dossier, { derniereTentative: { le: maintenant.toISOString(), resultat: 'echec', etape } }).catch(
      () => {},
    );
    if (lues.has('alerter') || env.RUNAX_SAUVEGARDE_ALERTE_COURRIEL) {
      const message = erreur instanceof ErreurSauvegarde ? erreur.message : 'erreur inattendue';
      await alerterSiDemande(env, [`La sauvegarde ${source} a échoué : ${message}`]);
    }
    throw erreur;
  }
}

async function controler(env: Env, lues: Map<string, string>): Promise<void> {
  const dossier = path.resolve(exigerVariable(env, 'RUNAX_SAUVEGARDE_DOSSIER'));
  const resultat = await controlerSauvegardes({
    dossier,
    ageMaxHeures: entierPositif(env, 'RUNAX_SAUVEGARDE_AGE_MAX_HEURES', AGE_MAX_HEURES_PAR_DEFAUT),
    verifierEmpreinte: !lues.has('rapide'),
  });
  if (resultat.conforme && resultat.derniere) {
    console.log(
      `Sauvegardes conformes : dernière réussie ${resultat.derniere.nom}, il y a ${(resultat.ageHeures ?? 0).toFixed(1)} h (${resume(resultat.derniere)}).`,
    );
    return;
  }
  console.error('Alerte de sauvegarde :');
  for (const raison of resultat.raisons) console.error(`- ${raison}`);
  if (lues.has('alerter')) await alerterSiDemande(env, resultat.raisons);
  process.exitCode = 1;
}

async function restaurer(env: Env, lues: Map<string, string>): Promise<void> {
  const fichier = lues.get('fichier');
  if (!fichier) throw new ErreurSauvegarde("L'option --fichier est requise.", 'configuration');
  const cles = lireCles(env);
  const debut = performance.now();
  console.log(`Restauration de ${path.basename(fichier)} :`);
  const vers = lues.get('vers-dossier');
  const rapport = vers
    ? await restaurerFichier({
        fichier: path.resolve(fichier),
        versDossier: path.resolve(vers),
        cles,
        suivi: suiviConsole,
      })
    : await restaurerPostgres({
        fichier: path.resolve(fichier),
        url: exigerVariable(env, 'RUNAX_RESTAURATION_DATABASE_URL'),
        baseConfirmee: exigerBase(lues),
        cles,
        env,
        suivi: suiviConsole,
      });
  console.log(
    `Restauration vérifiée : ${rapport.tables} table(s), ${rapport.lignes} ligne(s), identiques au manifeste (sauvegarde du ${rapport.manifeste.creeLe}).`,
  );
  if (rapport.partagesFermes > 0) {
    console.log(
      `${rapport.partagesFermes} partage(s) d'athlètes fermé(s) : ils ont pu être retirés depuis la sauvegarde. Chaque athlète choisira de nouveau.`,
    );
  }
  console.log(`Durée totale : ${secondes(performance.now() - debut)}.`);
  console.log(
    'Copie restaurée en quarantaine : aucune application ne l’ouvre. Réappliquez les suppressions de comptes (suppressions), puis fermez les accès qui ont pu être retirés (fermer-acces). Aucune commande ne lève la quarantaine.',
  );
}

const SIMULATION = 'Essai, rien n’est écrit (--appliquer pour écrire)';

const LIBELLES_FERMETURE: Record<Exclude<keyof BilanFermeture, 'comptes'>, string> = {
  motsDePasse: 'mots de passe à choisir de nouveau',
  liens: 'liens envoyés par courriel',
  courrielsEnAttente: 'courriels en attente',
  accords: 'accords de santé ou de récupération',
  donneesSante: 'sorties avec fréquence cardiaque et bilans à effacer',
  suivis: 'suivis et propositions de suivi',
  coachs: 'rôles de coach',
  profilsPublics: 'profils publics',
  sortiesPartagees: 'sorties partagées',
  connexions: 'services connectés',
  avisParCourriel: 'avis par courriel',
  invitations: 'invitations de club',
  accesMarques: 'accès de partenaires',
  partenariats: 'partenariats affichés',
  stages: 'stages ouverts aux demandes',
  demandesStage: 'demandes de stage à refaire',
  commentaires: 'commentaires suspendus, à remettre ou à effacer par leur auteur',
  organisations: 'organisations ouvertes, appartenances et invitations à refaire',
  contenusCollectifs: 'clubs, challenges et événements visibles',
  avisIncident: 'avis d’incident arrêtés en cours d’envoi, à refaire',
};

/** Une commande de reprise simule, sauf demande expresse : elle efface des données pour de bon. */
function enEssai(lues: Map<string, string>): boolean {
  return !lues.has('appliquer');
}

/** Données restaurées à reprendre : dossier du stockage fichier, ou base en quarantaine dont le nom est retapé. */
async function ouvrirReprise(
  env: Env,
  lues: Map<string, string>,
): Promise<{ stockage: Stockage; fermer: () => Promise<void> }> {
  const dossier = lues.get('dossier');
  let stockage: Stockage;
  let fermer = async () => {};
  if (dossier) {
    const dossierCible = path.resolve(dossier);
    // Un dossier vide ou mal désigné ferait croire que tous les comptes sont déjà absents.
    if (!existsSync(path.join(dossierCible, NOM_FICHIER_REPRISE))) {
      throw new ErreurSauvegarde(
        `Aucune copie restaurée dans ce dossier (${NOM_FICHIER_REPRISE} absent) : rien n'a été fait. Cette commande ne touche jamais les données en service.`,
        'cible',
      );
    }
    stockage = creerStockageJson(creerMagasinDeReprise(dossierCible));
    // La marque est vérifiée tout de suite, comme en PostgreSQL : même sans rien à faire, pas de « terminé » hors d'une copie.
    await stockage.lire(async () => undefined);
  } else {
    const baseConfirmee = exigerBase(lues);
    const pool = creerPoolPostgres(exigerVariable(env, 'RUNAX_RESTAURATION_DATABASE_URL'), {
      nomApplication: 'runax-reprise',
    });
    fermer = () => pool.end();
    stockage = creerStockagePostgresPourReprise(pool);
    try {
      await exigerCopieRestauree(pool, baseConfirmee);
    } catch (erreur) {
      await fermer();
      throw erreur;
    }
  }
  return { stockage, fermer };
}

/** Refus expliqués avant la première lecture ; chaque transaction revérifie ensuite la quarantaine. */
async function exigerCopieRestauree(pool: pg.Pool, baseConfirmee: string): Promise<void> {
  const client = await pool.connect();
  try {
    const { rows } = await client.query<{ base: string }>('SELECT current_database() AS base');
    const etat = await etatReprisePostgres(client);
    let motif: string | null = null;
    if (rows[0]?.base !== baseConfirmee) {
      motif = `La connexion désigne la base « ${rows[0]?.base ?? '?'} », pas « ${baseConfirmee} » : rien n'a été fait.`;
    } else if (etat === null) {
      motif = `La base « ${baseConfirmee} » n'est pas une copie restaurée : rien n'a été fait. Cette commande ne touche jamais une base en service.`;
    } else if (etat.etape !== 'integrite') {
      motif = "Copie incomplète ou altérée : rien n'a été fait. Refaites la restauration dans une base vierge.";
    } else {
      const ecart = await ecartSchemaPostgres(client);
      if (ecart !== null) motif = `Copie à mettre à niveau d'abord, rien n'a été fait : ${ecart}`;
    }
    if (motif !== null) throw new ErreurSauvegarde(motif, 'cible');
  } finally {
    client.release();
  }
}

/**
 * Ce que le témoin des révocations prouve sur cette copie. N'ouvre rien et n'efface rien : tout se ferme de toute façon. Une
 * preuve incomplète donne le code 1, pour qu'aucune automatisation ne la prenne pour un feu vert.
 */
async function lirePreuve(env: Env, lues: Map<string, string>): Promise<((copie: Stockage) => Promise<void>) | null> {
  const [temoin, journal, coupure] = ['temoin', 'journal', 'coupure'].map((nom) => lues.get(nom));
  if (!temoin && !journal && !coupure) return null;
  if (!temoin || !journal || !coupure) {
    throw new ErreurSauvegarde('--temoin, --journal et --coupure vont ensemble.', 'configuration');
  }
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?Z$/.test(coupure) || Number.isNaN(Date.parse(coupure))) {
    throw new ErreurSauvegarde('--coupure attend un instant UTC, comme 2026-12-28T10:00:00Z.', 'configuration');
  }
  const configuration = lireConfigurationRevocations({ ...env, RUNAX_REVOCATIONS_DOSSIER: path.resolve(temoin) });
  if (configuration === null) throw new ErreurSauvegarde('RUNAX_REVOCATIONS_CLE est absente.', 'configuration');
  const cles = deriverCles(configuration.cle, configuration.precedentes);
  // Lus avant toute écriture : un chemin faux arrête la commande sans rien fermer à moitié.
  const { ancres, illisibles } = lireAncres(await readFile(path.resolve(journal), 'utf8'));
  const lecture = await creerTemoinDossier(configuration.dossier, cles).toutLire();
  return async (copie) => {
    const verdict = await evaluerPreuve(copie, lecture, ancres, cles, new Date(coupure).toISOString());
    const motifs = [...verdict.motifs, ...(illisibles > 0 ? [`${illisibles} ancre(s) illisible(s)`] : [])];
    const renouvellements = verdict.depuisLaCopie.filter((e) => e.type === 'renouvellement-accord').length;
    const retraits = verdict.depuisLaCopie.filter(
      (e) => e.type !== 'battement' && e.type !== 'ouverture' && e.type !== 'renouvellement-accord',
    ).length;
    const comptes = await suppressionsProuveesPar(verdict, copie, cles);
    console.log(
      motifs.length === 0 ? 'Preuve des retraits : complète jusqu’à la coupure.' : 'Preuve des retraits : INCOMPLÈTE.',
    );
    for (const motif of motifs.slice(0, 20)) console.log(`  motif : ${motif}`);
    if (motifs.length > 20) console.log(`  et ${motifs.length - 20} autre(s) motif(s)`);
    console.log(`  prouvé jusqu’à : ${verdict.prouveJusquA ?? 'rien'} ; ${retraits} retrait(s) depuis la sauvegarde.`);
    if (renouvellements > 0) console.log(`  ${renouvellements} accord(s) remplacé(s) depuis la sauvegarde.`);
    if (comptes > 0) console.log(`  ${comptes} compte(s) supprimé(s) encore dans la copie : passez « suppressions ».`);
    console.log('  La quarantaine reste, quel que soit ce résultat.');
    if (motifs.length > 0) process.exitCode = 1;
  };
}

/**
 * Étape 7 : ferme, dans la copie restaurée, tout accès qui a pu être retiré depuis la sauvegarde. N'affiche que des nombres, et ne lève pas la quarantaine.
 */
async function fermer(env: Env, lues: Map<string, string>): Promise<void> {
  const essai = enEssai(lues);
  const tous = lues.has('effacer-sante');
  const prouves = lues.has('ancienne-base');
  if (tous && prouves) {
    throw new ErreurSauvegarde(
      'Choisissez --effacer-sante (tous) ou --ancienne-base (retraits prouvés).',
      'configuration',
    );
  }
  const direPreuve = await lirePreuve(env, lues);
  const reprise = await ouvrirReprise(env, lues);
  try {
    await direPreuve?.(reprise.stockage);
    let effacerSante: EffacementSante = tous ? 'tous' : 'aucun';
    if (prouves) {
      const ancienne = creerPoolPostgres(exigerVariable(env, 'RUNAX_ANCIENNE_DATABASE_URL'), {
        nomApplication: 'runax-retraits',
      });
      try {
        effacerSante = await retraitsDepuis(creerStockagePostgres(ancienne), reprise.stockage);
        console.log(`Ancienne base : ${effacerSante.size} personne(s) ont retiré un accord depuis la sauvegarde.`);
      } finally {
        await ancienne.end();
      }
    }
    const { comptes, ...ouverts } = await fermerAcces(reprise.stockage, { essai, effacerSante });
    console.log(`${essai ? SIMULATION : 'Accès fermés'} : ${comptes} compte(s) lu(s).`);
    for (const [cle, nombre] of Object.entries(ouverts)) {
      console.log(`- ${LIBELLES_FERMETURE[cle as keyof typeof ouverts]} : ${nombre}`);
    }
  } finally {
    await reprise.fermer();
  }
}

/**
 * Étape 6 de la restauration : supprime à nouveau les comptes supprimés depuis la sauvegarde. Sources : journaux du
 * serveur (--journal) et journal de l'équipe de l'ancienne base (--ancienne-base). N'affiche que des nombres.
 */
async function suppressions(env: Env, lues: Map<string, string>): Promise<void> {
  const fichierJournal = lues.get('journal');
  const depuisAncienne = lues.has('ancienne-base');
  if (!fichierJournal && !depuisAncienne) {
    throw new ErreurSauvegarde(
      'Indiquez au moins une source : --journal <fichier> (journaux du serveur) ou --ancienne-base (RUNAX_ANCIENNE_DATABASE_URL).',
      'configuration',
    );
  }
  const essai = enEssai(lues);
  const { stockage, fermer } = await ouvrirReprise(env, lues);
  try {
    const sources: SuppressionCompte[][] = [];
    if (fichierJournal) {
      const lecture = lireSuppressions(await readFile(path.resolve(fichierJournal), 'utf8'));
      console.log(
        `Journaux du serveur : ${lecture.suppressions.length} suppression(s) lue(s)` +
          (lecture.illisibles > 0 ? `, ${lecture.illisibles} ligne(s) marquée(s) mais illisible(s), à examiner.` : '.'),
      );
      sources.push(lecture.suppressions);
    }
    if (depuisAncienne) {
      const ancienne = creerPoolPostgres(exigerVariable(env, 'RUNAX_ANCIENNE_DATABASE_URL'), {
        nomApplication: 'runax-suppressions',
      });
      try {
        const liste = await suppressionsDuJournal(creerStockagePostgres(ancienne));
        console.log(`Journal de l'équipe de l'ancienne base : ${liste.length} suppression(s) lue(s).`);
        sources.push(liste);
      } finally {
        await ancienne.end();
      }
    }
    const bilan = await reappliquerSuppressions(stockage, fusionnerSuppressions(...sources), { essai });
    console.log(
      `${essai ? SIMULATION : 'Réapplication terminée'} : ${bilan.lues} suppression(s) distincte(s), ` +
        `${bilan.reappliquees} compte(s) ${essai ? 'encore présent(s), à supprimer' : 'supprimé(s) à nouveau'}, ` +
        `${bilan.dejaAbsentes} déjà absent(s).`,
    );
  } finally {
    await fermer();
  }
}

/** Étape 2, quand le fournisseur rend une base à un instant passé : elle se ferme avant d'être reliée à un serveur. */
async function quarantaine(env: Env, lues: Map<string, string>): Promise<void> {
  const essai = enEssai(lues);
  const { sha256, dejaFait } = await mettreEnQuarantaine({
    url: exigerVariable(env, 'RUNAX_RESTAURATION_DATABASE_URL'),
    baseConfirmee: exigerBase(lues),
    urlEnService: env.RUNAX_DATABASE_URL?.trim(),
    essai,
  });
  if (dejaFait) console.log('Base déjà en quarantaine : rien à faire.');
  else if (essai) console.log(`${SIMULATION} : cette base peut être mise en quarantaine.`);
  else console.log('Base mise en quarantaine, aucune donnée modifiée : aucune application ne l’ouvre.');
  console.log(`Empreinte : ${sha256}`);
}

async function lister(env: Env): Promise<void> {
  const dossier = path.resolve(exigerVariable(env, 'RUNAX_SAUVEGARDE_DOSSIER'));
  const { sauvegardes, invalides } = await listerSauvegardes(dossier);
  if (sauvegardes.length === 0) console.log('Aucune sauvegarde.');
  for (const m of sauvegardes) console.log(`${m.creeLe}  ${m.raison.padEnd(15)}  ${m.fichier.nom}  ${resume(m)}`);
  if (invalides.length > 0) console.log(`Manifestes illisibles : ${invalides.join(', ')}`);
}

try {
  const { commande, lues } = lireCommande(process.argv.slice(2));
  switch (commande) {
    case 'creer':
      await creer(process.env, lues);
      break;
    case 'controler':
      await controler(process.env, lues);
      break;
    case 'restaurer':
      await restaurer(process.env, lues);
      break;
    case 'lister':
      await lister(process.env);
      break;
    case 'suppressions':
      await suppressions(process.env, lues);
      break;
    case 'fermer-acces':
      await fermer(process.env, lues);
      break;
    case 'mettre-en-quarantaine':
      await quarantaine(process.env, lues);
      break;
  }
} catch (erreur) {
  if (erreur instanceof ErreurSauvegarde) {
    console.error(`Refus (${erreur.code}) : ${erreur.message}`);
  } else if (erreur instanceof ErreurConfigurationRevocations) {
    console.error(`Refus (configuration) : ${erreur.message}`);
  } else if (erreur instanceof ErreurQuarantaineFichier) {
    console.error(`Refus (cible) : ${erreur.message}`);
  } else if (erreur instanceof pg.DatabaseError) {
    // Le message détaillé de PostgreSQL peut citer une valeur : seuls le code et la table sont affichés.
    console.error(`Erreur PostgreSQL ${erreur.code ?? '?'}${erreur.table ? ` (table ${erreur.table})` : ''}.`);
  } else {
    // Le message d'une erreur quelconque peut citer une valeur : seuls son nom et son code sont affichés.
    const code = (erreur as NodeJS.ErrnoException | undefined)?.code;
    console.error(`Erreur : ${erreur instanceof Error ? erreur.name : 'inconnue'}${code ? ` (${code})` : ''}.`);
  }
  process.exitCode = 1;
}
