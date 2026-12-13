/**
 * Sauvegardes chiffrées de RUNAX (A3). Politique, planification et procédure de restauration : docs/sauvegardes.md.
 *
 *   npm run sauvegarde:creer [-- --raison planifiee|avant-migration|manuelle] [--source postgres|fichier]
 *   npm run sauvegarde:controler [-- --alerter] [--rapide]
 *   npm run sauvegarde:restaurer -- --fichier <chemin.sauvegarde> --base <nom>        (PostgreSQL)
 *   npm run sauvegarde:restaurer -- --fichier <chemin.sauvegarde> --vers-dossier <d>  (fichier JSON)
 *   npm run sauvegarde:lister
 *
 * Variables : RUNAX_SAUVEGARDE_DOSSIER (obligatoire), RUNAX_SAUVEGARDE_CLE (32 octets en base64, obligatoire),
 * RUNAX_SAUVEGARDE_CLES_PRECEDENTES, RUNAX_SAUVEGARDE_RETENTION_JOURS (30), RUNAX_SAUVEGARDE_AGE_MAX_HEURES (26),
 * RUNAX_SAUVEGARDE_ALERTE_COURRIEL, RUNAX_SAUVEGARDE_PG_BIN ; la base vient de RUNAX_DATABASE_URL (sauvegarde) ou de
 * RUNAX_RESTAURATION_DATABASE_URL (restauration, jamais la base de production par défaut).
 * Rien de secret n'est affiché : ni clé, ni chaîne de connexion, ni donnée.
 */
import path from 'node:path';
import pg from 'pg';
import { lireConfigurationStockage } from '@/lib/serveur/depots/configuration';
import { creerEnvoiCourriel } from '@/lib/serveur/courriel';
import { lireConfigurationCourriel } from '@/lib/serveur/courriel/configuration';
import { lireCles } from '@/lib/serveur/sauvegarde/chiffrement';
import { AGE_MAX_HEURES_PAR_DEFAUT, controlerSauvegardes, envoyerAlerte } from '@/lib/serveur/sauvegarde/controle';
import { restaurerFichier, sauvegarderFichier } from '@/lib/serveur/sauvegarde/fichier';
import {
  appliquerRotation,
  ecrireEtat,
  listerSauvegardes,
  preparerDossier,
  RETENTION_JOURS_PAR_DEFAUT,
} from '@/lib/serveur/sauvegarde/manifeste';
import { restaurerPostgres, sauvegarderPostgres } from '@/lib/serveur/sauvegarde/postgres';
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

function options(args: string[]): Map<string, string> {
  const lues = new Map<string, string>();
  for (let i = 0; i < args.length; i += 1) {
    const cle = args[i] ?? '';
    if (!cle.startsWith('--')) throw new ErreurSauvegarde(`Option mal formée : ${cle}.`, 'configuration');
    const valeur = args[i + 1];
    if (valeur === undefined || valeur.startsWith('--')) {
      lues.set(cle.slice(2), '');
    } else {
      lues.set(cle.slice(2), valeur);
      i += 1;
    }
  }
  return lues;
}

function exigerVariable(env: Env, nom: string): string {
  const valeur = env[nom]?.trim();
  if (!valeur) throw new ErreurSauvegarde(`${nom} est absente.`, 'configuration');
  return valeur;
}

function exigerBase(lues: Map<string, string>): string {
  const base = lues.get('base')?.trim();
  if (!base) throw new ErreurSauvegarde("L'option --base est requise : nom de la base vierge visée.", 'configuration');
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
  console.log(`Durée totale : ${secondes(performance.now() - debut)}.`);
  if (rapport.manifeste.source === 'postgres') {
    console.log(
      'Si le code déployé est plus récent que la sauvegarde, appliquez ensuite les migrations (npm run db:migrer).',
    );
  }
}

async function lister(env: Env): Promise<void> {
  const dossier = path.resolve(exigerVariable(env, 'RUNAX_SAUVEGARDE_DOSSIER'));
  const { sauvegardes, invalides } = await listerSauvegardes(dossier);
  if (sauvegardes.length === 0) console.log('Aucune sauvegarde.');
  for (const m of sauvegardes) console.log(`${m.creeLe}  ${m.raison.padEnd(15)}  ${m.fichier.nom}  ${resume(m)}`);
  if (invalides.length > 0) console.log(`Manifestes illisibles : ${invalides.join(', ')}`);
}

const [commande, ...reste] = process.argv.slice(2);
try {
  const lues = options(reste);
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
    default:
      throw new ErreurSauvegarde(
        'Commande attendue : creer, controler, restaurer ou lister (docs/sauvegardes.md).',
        'configuration',
      );
  }
} catch (erreur) {
  if (erreur instanceof ErreurSauvegarde) {
    console.error(`Refus (${erreur.code}) : ${erreur.message}`);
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
