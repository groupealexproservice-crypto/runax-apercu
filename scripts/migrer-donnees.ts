/**
 * Outil de migration des données entre le fichier JSON et PostgreSQL (A2.5). Mode d'emploi : docs/migration-donnees.md.
 *
 *   npm run donnees:migrer -- fictives --cible <dossier> [--graine <n>]
 *   npm run donnees:migrer -- analyser --source <dossier>
 *   npm run donnees:migrer -- empreinte --source <dossier>
 *   npm run donnees:migrer -- empreinte --base <nom>
 *   npm run donnees:migrer -- importer --source <dossier> --base <nom>
 *   npm run donnees:migrer -- exporter --base <nom> --cible <dossier>
 *
 * La chaîne de connexion vient de RUNAX_DATABASE_URL ; elle n'est jamais affichée. --base répète le nom de la base
 * visée : si la connexion désigne une autre base, rien n'est fait. Les rapports n'affichent aucune valeur lue dans les
 * données (ni courriel, ni pseudo, ni texte). Seules les données fictives passent : voir lib/serveur/migration/transfert.ts.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { creerPoolPostgres } from '@/lib/serveur/depots/postgres';
import { analyserDonnees, type RapportAnalyse } from '@/lib/serveur/migration/analyse';
import { calculerEmpreintes, type Empreintes } from '@/lib/serveur/migration/empreinte';
import { NOMS_COLLECTIONS } from '@/lib/serveur/migration/schema';
import {
  ecrireDonneesJson,
  ErreurMigration,
  exporterDepuisPostgres,
  lireFichierDonnees,
  migrerVersPostgres,
} from '@/lib/serveur/migration/transfert';
import type { Donnees } from '@/lib/serveur/modele';
import { NOM_FICHIER } from '@/lib/serveur/stockage';
import { genererDonneesFictives } from './donnees-fictives';

const PROBLEMES_AFFICHES = 50;

function options(args: string[]): Map<string, string> {
  const lues = new Map<string, string>();
  for (let i = 0; i < args.length; i += 2) {
    const cle = args[i];
    const valeur = args[i + 1];
    if (!cle?.startsWith('--') || valeur === undefined || valeur.startsWith('--')) {
      throw new ErreurMigration(`Option mal formée : ${cle ?? '(vide)'}. Format attendu : --nom valeur.`);
    }
    lues.set(cle.slice(2), valeur);
  }
  return lues;
}

function exiger(lues: Map<string, string>, nom: string): string {
  const valeur = lues.get(nom)?.trim();
  if (!valeur) throw new ErreurMigration(`L'option --${nom} est requise.`);
  return valeur;
}

function afficherRapport(rapport: RapportAnalyse): void {
  console.log('Effectifs :');
  for (const [nom, nombre] of Object.entries(rapport.effectifs)) console.log(`  ${nom.padEnd(14)} ${nombre}`);
  if (rapport.remarques.length > 0) {
    console.log('Remarques (sans perte, ne bloquent pas) :');
    for (const r of rapport.remarques) console.log(`  ${r.collection}.${r.champ} : ${r.nombre} × ${r.message}`);
  }
  if (rapport.problemes.length === 0) {
    console.log('Aucun problème : ces données peuvent être importées.');
    return;
  }
  console.log(`Problèmes bloquants : ${rapport.problemes.length}`);
  for (const p of rapport.problemes.slice(0, PROBLEMES_AFFICHES)) {
    const ou = [p.collection, p.position === null ? null : `position ${p.position}`, p.id ? `id ${p.id}` : null]
      .filter(Boolean)
      .join(', ');
    console.log(`  [${p.regle}] ${ou}${p.champ ? `, champ ${p.champ}` : ''} : ${p.message}`);
  }
  if (rapport.problemes.length > PROBLEMES_AFFICHES) {
    console.log(`  … et ${rapport.problemes.length - PROBLEMES_AFFICHES} autre(s).`);
  }
}

function afficherEmpreintes(empreintes: Empreintes): void {
  console.log(`Empreinte globale : ${empreintes.globale}`);
  for (const nom of NOMS_COLLECTIONS) console.log(`  ${nom.padEnd(14)} ${empreintes.collections[nom]}`);
}

function urlBase(): string {
  const url = process.env.RUNAX_DATABASE_URL?.trim();
  if (!url) throw new ErreurMigration('RUNAX_DATABASE_URL est absente : aucune base à joindre.');
  return url;
}

async function avecPool<T>(action: (pool: pg.Pool) => Promise<T>): Promise<T> {
  const pool = creerPoolPostgres(urlBase(), { nomApplication: 'runax-migration' });
  try {
    return await action(pool);
  } finally {
    await pool.end();
  }
}

async function dossierSansFichier(dossier: string): Promise<void> {
  await fs.mkdir(dossier, { recursive: true, mode: 0o700 });
  try {
    await fs.access(path.join(dossier, NOM_FICHIER));
  } catch {
    return;
  }
  throw new ErreurMigration(`Le dossier contient déjà ${NOM_FICHIER} : rien n'a été écrit (aucun écrasement).`);
}

async function executer(commande: string | undefined, lues: Map<string, string>): Promise<void> {
  switch (commande) {
    case 'fictives': {
      const cible = exiger(lues, 'cible');
      const graine = Number(lues.get('graine') ?? '1');
      if (!Number.isInteger(graine)) throw new ErreurMigration('--graine attend un nombre entier.');
      await dossierSansFichier(cible);
      const { empreintes } = await ecrireDonneesJson(genererDonneesFictives(graine), cible);
      console.log(`Données fictives écrites dans ${path.join(cible, NOM_FICHIER)} (graine ${graine}).`);
      afficherEmpreintes(empreintes);
      return;
    }
    case 'analyser': {
      const rapport = analyserDonnees(await lireFichierDonnees(exiger(lues, 'source')));
      afficherRapport(rapport);
      if (rapport.problemes.length > 0) process.exitCode = 1;
      return;
    }
    case 'empreinte': {
      if (lues.has('base')) {
        const base = exiger(lues, 'base');
        afficherEmpreintes(calculerEmpreintes(await avecPool((pool) => exporterDepuisPostgres(pool, base))));
        return;
      }
      const brutes = await lireFichierDonnees(exiger(lues, 'source'));
      const rapport = analyserDonnees(brutes);
      if (rapport.problemes.length > 0) {
        afficherRapport(rapport);
        throw new ErreurMigration("L'analyse relève des problèmes : l'empreinte n'aurait pas de sens.");
      }
      afficherEmpreintes(calculerEmpreintes(brutes as Donnees));
      return;
    }
    case 'importer': {
      const source = exiger(lues, 'source');
      const base = exiger(lues, 'base');
      const brutes = await lireFichierDonnees(source);
      const resultat = await avecPool((pool) => migrerVersPostgres(brutes, pool, { baseConfirmee: base }));
      afficherRapport(resultat.analyse);
      console.log(`Import terminé dans « ${base} » : relecture identique à la source, collection par collection.`);
      afficherEmpreintes(resultat.empreintes);
      return;
    }
    case 'exporter': {
      const base = exiger(lues, 'base');
      const cible = exiger(lues, 'cible');
      await dossierSansFichier(cible);
      const donnees = await avecPool((pool) => exporterDepuisPostgres(pool, base));
      const { empreintes } = await ecrireDonneesJson(donnees, cible);
      console.log(`Données de « ${base} » écrites dans ${path.join(cible, NOM_FICHIER)}, relues et identiques.`);
      afficherEmpreintes(empreintes);
      return;
    }
    default:
      throw new ErreurMigration(
        'Commande attendue : fictives, analyser, empreinte, importer ou exporter (voir docs/migration-donnees.md).',
      );
  }
}

const [commande, ...reste] = process.argv.slice(2);
try {
  await executer(commande, options(reste));
} catch (erreur) {
  if (erreur instanceof ErreurMigration) {
    if (erreur.rapport) afficherRapport(erreur.rapport);
    console.error(`Refus : ${erreur.message}`);
  } else if (erreur instanceof pg.DatabaseError) {
    // Le message détaillé de PostgreSQL peut citer une valeur : seuls le code, la table et la contrainte sont affichés.
    const lieu = [erreur.table && `table ${erreur.table}`, erreur.constraint && `contrainte ${erreur.constraint}`]
      .filter(Boolean)
      .join(', ');
    console.error(`Erreur PostgreSQL ${erreur.code ?? '?'}${lieu ? ` (${lieu})` : ''} : rien n'a été écrit.`);
  } else {
    // Le message d'une erreur quelconque peut citer un extrait des données : seuls son nom et son code sont affichés.
    const code = (erreur as NodeJS.ErrnoException | undefined)?.code;
    console.error(
      `Erreur : ${erreur instanceof Error ? erreur.name : 'inconnue'}${code ? ` (${code})` : ''}. Rien n'a été écrit.`,
    );
  }
  process.exitCode = 1;
}
