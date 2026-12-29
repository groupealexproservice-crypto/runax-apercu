/**
 * Outil de migration (A2.5) sur PostgreSQL : import tout ou rien, refus, retour au fichier, et mêmes lectures des
 * règles métier sur les deux stockages. Données fictives uniquement (scripts/donnees-fictives.ts).
 */
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { afterEach, beforeEach, expect, it } from 'vitest';
import type { Vue } from '@/lib/domain/communaute';
import { journalPourEquipe } from '@/lib/serveur/audit';
import {
  affectationsPourEquipe,
  athletesDeCoach,
  coachingDeAthlete,
  coachsPourEquipe,
  programmesPubliesPour,
} from '@/lib/serveur/coaching';
import { filCommunautaire, profilPublic, signalementsPourEquipe } from '@/lib/serveur/communaute';
import { exporterDonnees, profilDe } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import { creerStockagePostgres } from '@/lib/serveur/depots/postgres';
import { calculerEmpreintes } from '@/lib/serveur/migration/empreinte';
import { CHAMPS_COMMENTAIRE, COLLECTIONS, NOMS_COLLECTIONS } from '@/lib/serveur/migration/schema';
import {
  compterLignes,
  ecrireDonneesJson,
  exporterDepuisPostgres,
  lireFichierDonnees,
  MESSAGE_DONNEES_REELLES,
  migrerVersPostgres,
} from '@/lib/serveur/migration/transfert';
import type { Donnees } from '@/lib/serveur/modele';
import { plansDe } from '@/lib/serveur/plans-enregistres';
import { creerMagasin } from '@/lib/serveur/stockage';
import { genererDonneesFictives } from '../../scripts/donnees-fictives';
import { creerSchemaDeTest, decrireSiPostgres, type SchemaDeTest } from './aide';

const MAINTENANT = new Date('2026-12-13T12:00:00.000Z');
const EQUIPE: Vue = { usagerId: 'equipe', estAdmin: true };

async function nomDeBase(pool: pg.Pool): Promise<string> {
  const { rows } = await pool.query<{ nom: string }>('SELECT current_database() AS nom');
  return rows[0]?.nom ?? '';
}

async function totalLignes(pool: pg.Pool): Promise<number> {
  const client = await pool.connect();
  try {
    return Object.values(await compterLignes(client)).reduce((somme, n) => somme + n, 0);
  } finally {
    client.release();
  }
}

decrireSiPostgres('migration des données vers PostgreSQL', () => {
  let base: SchemaDeTest;
  let nom: string;
  let dossier: string;

  beforeEach(async () => {
    base = await creerSchemaDeTest();
    nom = await nomDeBase(base.pool);
    dossier = await mkdtemp(path.join(tmpdir(), 'runax-migration-pg-'));
  });

  afterEach(async () => {
    await base.fermer();
    await rm(dossier, { recursive: true, force: true });
  });

  it('importe, relit à l’identique, puis rend les données au fichier sans écart', async () => {
    const donnees = genererDonneesFictives(3);
    const remplace = donnees.consentements?.find((accord) => accord.retireLe !== null);
    expect(remplace).toBeDefined();
    remplace!.causeFin = 'renouvellement';
    const attendues = calculerEmpreintes(donnees);
    const resultat = await migrerVersPostgres(donnees, base.pool, { baseConfirmee: nom });
    expect(resultat.empreintes).toEqual(attendues);
    expect(resultat.analyse.problemes).toEqual([]);

    const exportees = await exporterDepuisPostgres(base.pool, nom);
    expect(calculerEmpreintes(exportees)).toEqual(attendues);
    expect(exportees).toEqual(structuredClone(donnees));

    // La description de lib/serveur/migration/schema.ts correspond exactement aux champs relus dans PostgreSQL.
    for (const collection of NOMS_COLLECTIONS) {
      const lus: object[] = exportees[collection] ?? [];
      expect(lus.length, collection).toBeGreaterThan(0);
      const champs = Object.keys(COLLECTIONS[collection].champs).sort();
      for (const enregistrement of lus) expect(Object.keys(enregistrement).sort(), collection).toEqual(champs);
    }
    const commentaires = exportees.sorties.flatMap((sortie) => sortie.commentaires);
    expect(commentaires.length).toBeGreaterThan(0);
    for (const c of commentaires) expect(Object.keys(c).sort()).toEqual(Object.keys(CHAMPS_COMMENTAIRE).sort());

    const ecrit = await ecrireDonneesJson(exportees, dossier);
    expect(ecrit.empreintes).toEqual(attendues);
    await expect(ecrireDonneesJson(exportees, dossier)).rejects.toThrow(/aucun écrasement/);
  });

  it('importe une sortie avec son dessin, ses tours, ses passages et ses accords', async () => {
    // Le jeu fictif n'en porte aucun : la base range leurs clés à sa façon, sans rien perdre du contenu.
    const donnees = genererDonneesFictives(3);
    const [sortie] = donnees.sorties;
    const tours = { v: 1, items: [{ distanceM: 1000, dureeS: 300, fcMoyenne: null, cadence: 170 }] };
    const traceGps = {
      v: 1,
      w: 1000,
      h: 600,
      pts: [
        [20, 20],
        [980, 580],
      ],
    };
    Object.assign(sortie!, { tours, traceGps, passages: { v: 1, secondes: [300, 310] } });
    const resultat = await migrerVersPostgres(donnees, base.pool, { baseConfirmee: nom });
    expect(resultat.analyse.problemes).toEqual([]);
    const exportees = await exporterDepuisPostgres(base.pool, nom);
    expect(exportees).toEqual(structuredClone(donnees));
    expect(calculerEmpreintes(exportees)).toEqual(calculerEmpreintes(donnees));
  });

  it('importe des signalements d’avant la modération (C2), complétés comme l’application les lit', async () => {
    // L'analyse ne voit dans une date de fermeture absente qu'un champ facultatif : sans la valeur complétée par
    // l'outil, un signalement fermé ferait échouer l'import sur la contrainte de la base (migration 0004).
    const ancien = genererDonneesFictives(1) as unknown as { signalements: Record<string, unknown>[] };
    expect(ancien.signalements.some((g) => g.statut !== 'ouvert')).toBe(true);
    for (const g of ancien.signalements) delete g.fermeLe;
    await writeFile(path.join(dossier, 'donnees.json'), JSON.stringify(ancien));
    const lu = (await lireFichierDonnees(dossier)) as Donnees;
    const resultat = await migrerVersPostgres(lu, base.pool, { baseConfirmee: nom });
    expect(resultat.analyse.problemes).toEqual([]);
    expect(await exporterDepuisPostgres(base.pool, nom)).toEqual(structuredClone(lu));
  });

  it('refuse une seconde migration sans rien changer', async () => {
    const donnees = genererDonneesFictives(1);
    await migrerVersPostgres(donnees, base.pool, { baseConfirmee: nom });
    const avant = calculerEmpreintes(await exporterDepuisPostgres(base.pool, nom));
    await expect(migrerVersPostgres(genererDonneesFictives(2), base.pool, { baseConfirmee: nom })).rejects.toThrow(
      /contient déjà des données \(usagers : 12/,
    );
    expect(calculerEmpreintes(await exporterDepuisPostgres(base.pool, nom))).toEqual(avant);
  });

  it('refuse une base qui n’est pas celle confirmée', async () => {
    await expect(
      migrerVersPostgres(genererDonneesFictives(1), base.pool, { baseConfirmee: 'runax_production' }),
    ).rejects.toThrow(/pas « runax_production »/);
    expect(await totalLignes(base.pool)).toBe(0);
  });

  it('refuse un schéma sans migration', async () => {
    const vide = await creerSchemaDeTest({ migrer: false });
    try {
      const baseConfirmee = await nomDeBase(vide.pool);
      await expect(migrerVersPostgres(genererDonneesFictives(1), vide.pool, { baseConfirmee })).rejects.toThrow(
        /Schéma non prêt : aucune migration appliquée/,
      );
    } finally {
      await vide.fermer();
    }
  });

  it('refuse des données à problème ou des comptes non fictifs, sans rien écrire', async () => {
    const aProbleme = structuredClone(genererDonneesFictives(1));
    aProbleme.sorties[0]!.auteurId = 'compte-absent';
    await expect(migrerVersPostgres(aProbleme, base.pool, { baseConfirmee: nom })).rejects.toThrow(
      /1 problème\(s\) relevé\(s\)/,
    );

    const reelles = structuredClone(genererDonneesFictives(1));
    reelles.usagers[0]!.courriel = 'quelqu-un@exemple.org';
    await expect(migrerVersPostgres(reelles, base.pool, { baseConfirmee: nom })).rejects.toThrow(
      MESSAGE_DONNEES_REELLES,
    );
    expect(await totalLignes(base.pool)).toBe(0);
  });

  it('annule tout si la relecture diffère de la source', async () => {
    const donnees = genererDonneesFictives(1);
    await expect(
      migrerVersPostgres(donnees, base.pool, {
        baseConfirmee: nom,
        avantVerification: async (client) => {
          await client.query("UPDATE commentaires SET texte = texte || ' (altéré)' WHERE ordre = 1");
        },
      }),
    ).rejects.toThrow(/La relecture diffère de la source pour : sorties\. Tout est annulé/);
    expect(await totalLignes(base.pool)).toBe(0);
  });

  it('refuse une connexion dont les dates ne sont pas au format ISO', async () => {
    const pool = new pg.Pool({
      connectionString: base.url,
      options: `-c search_path=${base.schema} -c DateStyle=SQL,DMY`,
      max: 2,
    });
    try {
      await expect(migrerVersPostgres(genererDonneesFictives(1), pool, { baseConfirmee: nom })).rejects.toThrow(
        /DateStyle vaut « SQL, DMY » ; ISO est requis/,
      );
    } finally {
      await pool.end();
    }
    expect(await totalLignes(base.pool)).toBe(0);
  });

  it('donne les mêmes lectures aux règles métier sur le fichier et sur PostgreSQL', async () => {
    const donnees = genererDonneesFictives(5);
    await ecrireDonneesJson(donnees, dossier);
    await migrerVersPostgres(donnees, base.pool, { baseConfirmee: nom });
    const json: Stockage = creerStockageJson(creerMagasin(dossier));
    const postgres: Stockage = creerStockagePostgres(base.pool);

    async function memeLecture<T>(lecture: (options: { stockage: Stockage; maintenant: Date }) => Promise<T>) {
      const surFichier = await lecture({ stockage: json, maintenant: MAINTENANT });
      const surBase = await lecture({ stockage: postgres, maintenant: MAINTENANT });
      expect(surBase).toEqual(surFichier);
    }

    for (const usager of donnees.usagers) {
      const vue: Vue = { usagerId: usager.id, estAdmin: false };
      await memeLecture((o) => exporterDonnees(usager.id, o));
      await memeLecture((o) => profilDe(usager.id, o));
      await memeLecture((o) => filCommunautaire(vue, 1, o));
      await memeLecture((o) => plansDe(usager.id, o));
      await memeLecture((o) => coachingDeAthlete(usager.id, o));
      await memeLecture((o) => programmesPubliesPour(usager.id, o));
      await memeLecture((o) => athletesDeCoach(usager.id, o));
      for (const autre of donnees.usagers) await memeLecture((o) => profilPublic(vue, autre.pseudo, o));
    }
    await memeLecture((o) => filCommunautaire(EQUIPE, 1, o));
    await memeLecture((o) => signalementsPourEquipe(EQUIPE, o));
    await memeLecture((o) => journalPourEquipe(EQUIPE, 50, o));
    await memeLecture((o) => coachsPourEquipe(EQUIPE, o));
    await memeLecture((o) => affectationsPourEquipe(EQUIPE, o));
  });
});
