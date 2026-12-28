/**
 * SEC-P0-B — test de sécurité diagnostique, sur deux bases PostgreSQL jetables et données fictives uniquement.
 * Le diagnostic rouge reste figé sur PR50. Cette suite ajoute le verrou et la preuve de reprise synthétique ;
 * aucune ouverture de production n'est proposée. Le garde-fou final de non-réanimation est conservé.
 */
import { spawnSync } from 'node:child_process';
import { createHmac, randomBytes } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { expect, it } from 'vitest';
import { accordEnCours } from '@/lib/domain/consentements';
import type { SortieValidee } from '@/lib/domain/sorties';
import { accorderConsentement, consentementsDe, retirerConsentement } from '@/lib/serveur/consentements';
import type { Stockage } from '@/lib/serveur/depots';
import {
  creerPoolPostgres,
  creerStockagePostgres,
  creerStockagePostgresPourReprise,
} from '@/lib/serveur/depots/postgres';
import { definirPartagesSuivi, espaceCoachPour, terminerMonCoaching } from '@/lib/serveur/coaching';
import { etatBasePostgres } from '@/lib/serveur/demarrage';
import { etatDuStockage } from '@/lib/serveur/sante';
import { creerSortie, journalDe } from '@/lib/serveur/journal';
import { bilansDe, bilansPourCoach, enregistrerBilanDuJour } from '@/lib/serveur/recuperation';
import { identifiantCle } from '@/lib/serveur/sauvegarde/chiffrement';
import { cheminSauvegarde } from '@/lib/serveur/sauvegarde/manifeste';
import { restaurerPostgres, sauvegarderPostgres } from '@/lib/serveur/sauvegarde/postgres';
import {
  etatReprisePostgres,
  exigerBaseOuverte,
  exigerVerrouRestauration,
} from '@/lib/serveur/sauvegarde/quarantaine-postgres';
import {
  octetsPreuveFixture,
  reconcilierPreuveFixture,
  type PreuveFixtureReprise,
} from '@/lib/serveur/sauvegarde/preuve-reprise';
import { appliquerMigrations } from '../../scripts/db-migrer.mjs';
import { COURSE, insererUsagers, usagerDeTest } from '../partages/stockages';
import { decrireSiPostgres, URL_TEST } from './aide';

const A = 'p0b-a';
const B = 'p0b-b';
const COACH = 'p0b-coach';
const ACCORD = new Date('2026-12-25T15:00:00.000Z');
const SORTIE: SortieValidee = {
  ...COURSE,
  date: '2026-12-24',
  type: 'facile',
  titre: 'Fixture de reprise',
  distanceM: 5000,
  dureeS: 1800,
  deniveleM: null,
  notes: '',
  ressenti: '',
  rpe: null,
};
const FC = { fcMoyenne: 140, fcMax: 160 } as const;
const BILAN = { fatigue: 3, sommeilMin: 420, qualiteSommeil: 3, note: '' } as const;

const CONSENTI = {
  comptePresent: true,
  santeActif: true,
  recuperationActive: true,
  historiqueRetraits: 0,
  sorties: 1,
  sortiesAvecFc: 1,
  bilans: 1,
  projectionsCoach: 1,
};
const RETIRE = {
  comptePresent: true,
  santeActif: false,
  recuperationActive: false,
  historiqueRetraits: 2,
  sorties: 1,
  sortiesAvecFc: 0,
  bilans: 0,
  projectionsCoach: 0,
};

/** L'URL de test CI doit désigner exclusivement le conteneur loopback, jamais une instance réelle. */
function urlAdministration(): URL {
  if (!URL_TEST) throw new Error('URL de test PostgreSQL absente.');
  const url = new URL(URL_TEST);
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.pathname !== '/runax_test' ||
    url.search !== '' ||
    url.hash !== ''
  ) {
    throw new Error('SEC-P0-B exige une instance PostgreSQL jetable loopback nommée runax_test, sans paramètres.');
  }
  return url;
}

async function administrer(sql: string): Promise<void> {
  const client = new pg.Client({ connectionString: urlAdministration().href });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

/** Ne renvoie que des indicateurs agrégés de fixture, jamais de donnée de santé ou de contenu. */
async function etat(stockage: Stockage, compte: string) {
  const options = { stockage };
  const accords = await consentementsDe(compte, options);
  const sorties = await journalDe(compte, options);
  return {
    comptePresent: (await stockage.lire((d) => d.usagers.parId(compte))) !== null,
    santeActif: accordEnCours(accords, 'sante') !== null,
    recuperationActive: accordEnCours(accords, 'recuperation') !== null,
    historiqueRetraits: accords.filter((a) => a.retireLe !== null).length,
    sorties: sorties.length,
    sortiesAvecFc: sorties.filter((s) => s.fcMoyenne !== null || s.fcMax !== null).length,
    bilans: (await bilansDe(compte, options)).length,
    // Ce que lit le coach d'un suivi actif, après accord.
    projectionsCoach: (await bilansPourCoach(COACH, compte, options)).length,
  };
}

decrireSiPostgres('SEC-P0-B : reprise antérieure à un retrait, sans suppression du compte', () => {
  it('avant exposition, réconcilie les retraits de A en conservant son compte, son journal non sensible et les droits de B', async () => {
    const urlTest = urlAdministration();
    const dossier = await mkdtemp(path.join(tmpdir(), 'runax-p0b-reprise-'));
    const bases: string[] = [];
    const pools: pg.Pool[] = [];
    const nouvelleBase = async () => {
      const nom = `runax_p0b_${randomBytes(6).toString('hex')}_test`;
      await administrer(`CREATE DATABASE ${nom}`);
      bases.push(nom);
      const url = new URL(urlTest.href);
      url.pathname = `/${nom}`;
      return { nom, url: url.href };
    };
    const poolDeBase = (url: string) => {
      const pool = creerPoolPostgres(url, { nomApplication: 'runax-test-p0b' });
      pools.push(pool);
      return pool;
    };
    try {
      const source = await nouvelleBase();
      const client = new pg.Client({ connectionString: source.url });
      await client.connect();
      try {
        await appliquerMigrations(client);
      } finally {
        await client.end();
      }
      const enService = creerStockagePostgres(poolDeBase(source.url));
      await insererUsagers(enService, usagerDeTest(A), usagerDeTest(B), usagerDeTest(COACH));
      await enService.transaction(async (d) => {
        const debut = '2026-12-20T10:00:00.000Z';
        await d.coachs.inserer({ usagerId: COACH, accordeLe: debut, accordeParId: COACH });
        for (const athleteId of [A, B]) {
          await d.affectations.inserer({
            id: `suivi-${athleteId}`,
            coachId: COACH,
            athleteId,
            statut: 'active',
            proposeeLe: debut,
            proposeeParId: COACH,
            repondueLe: debut,
            termineeLe: null,
          });
        }
      });
      for (const compte of [A, B]) {
        const options = { stockage: enService, maintenant: ACCORD };
        await accorderConsentement(compte, 'sante', 'fr', options);
        await accorderConsentement(compte, 'recuperation', 'fr', options);
        await creerSortie(compte, SORTIE, 'fichier', options, FC);
        await enregistrerBilanDuJour(compte, BILAN, options);
        expect(await etat(enService, compte)).toEqual(CONSENTI);
      }

      // Avant S, chacune partage son journal d'avant le suivi ; B ne changera pas d'avis.
      for (const compte of [A, B]) {
        await definirPartagesSuivi(compte, `suivi-${compte}`, ['journal'], { stockage: enService, maintenant: ACCORD });
      }
      const acces = async (stockage: Stockage, compte: string) => {
        const espace = await espaceCoachPour(COACH, `suivi-${compte}`, { stockage });
        return espace && espace.partages;
      };
      expect([await acces(enService, A), await acces(enService, B)]).toEqual([['journal'], ['journal']]);

      // S représente les deux accords avant retrait. Clé de fixture éphémère, non publiée.
      const brute = randomBytes(32);
      const cle = { id: identifiantCle(brute), cle: brute };
      const manifeste = await sauvegarderPostgres({ url: source.url, dossier, cle, raison: 'manuelle' });
      expect(manifeste.tables['public.usagers']?.lignes).toBe(3);
      expect(manifeste.tables['public.consentements']?.lignes).toBe(4);
      expect(manifeste.tables['public.sorties']?.lignes).toBe(2);
      expect(manifeste.tables['public.bilans_recuperation']?.lignes).toBe(2);

      // Retraits réels du service applicatif, après S et sans supprimer A.
      const retrait = new Date(Math.max(Date.now(), Date.parse(manifeste.creeLe) + 1));
      expect(retrait.getTime()).toBeGreaterThan(Date.parse(manifeste.creeLe));
      const optionsRetrait = { stockage: enService, maintenant: retrait };
      expect(await retirerConsentement(A, 'sante', optionsRetrait)).toBe(true);
      expect(await retirerConsentement(A, 'recuperation', optionsRetrait)).toBe(true);
      await terminerMonCoaching(A, `suivi-${A}`, optionsRetrait);
      expect(await acces(enService, A)).toBeNull();
      expect(await etat(enService, A)).toEqual(RETIRE);
      expect(await etat(enService, B)).toEqual(CONSENTI);
      expect(await enService.lire((d) => d.audit.suppressionsDeComptes())).toHaveLength(0);

      const cible = await nouvelleBase();
      // Connexion de pool ouverte AVANT la restauration, pour prouver que le marqueur n'est pas limité aux nouvelles sessions.
      const poolCible = poolDeBase(cible.url);
      await poolCible.query('SELECT 1');
      const verrouAvant = new pg.Client({ connectionString: cible.url });
      await verrouAvant.connect();
      try {
        // Avant même l'écriture des marqueurs, le verrou exclusif interdit les transactions applicatives.
        await exigerVerrouRestauration(verrouAvant);
        await expect(creerStockagePostgres(poolCible).lire(async () => 'lecture atteinte')).rejects.toThrow(
          /quarantaine/,
        );
        await expect(creerStockagePostgres(poolCible).transaction(async () => 'mutation atteinte')).rejects.toThrow(
          /quarantaine/,
        );
      } finally {
        await verrouAvant.end();
      }
      const rapport = await restaurerPostgres({
        fichier: cheminSauvegarde(dossier, manifeste.nom),
        url: cible.url,
        baseConfirmee: cible.nom,
        cles: [cle],
      });
      expect(rapport.tables).toBe(Object.keys(manifeste.tables).length);

      // Étape réelle documentée de réapplication des suppressions de comptes :
      // les deux sources sont disponibles, mais aucun compte n'a été supprimé.
      // Le journal est fictif et vide ; aucun journal d'hébergeur n'est consulté.
      const journal = path.join(dossier, 'journal-fixture.log');
      await writeFile(journal, '', { mode: 0o600 });
      const resultat = spawnSync(
        process.execPath,
        [
          '--import',
          './scripts/chargeur-ts.mjs',
          'scripts/sauvegarde.ts',
          'suppressions',
          '--base',
          cible.nom,
          '--journal',
          journal,
          '--ancienne-base',
          '--appliquer',
        ],
        {
          env: {
            PATH: process.env.PATH ?? '',
            NODE_ENV: 'test',
            RUNAX_RESTAURATION_DATABASE_URL: cible.url,
            RUNAX_ANCIENNE_DATABASE_URL: source.url,
          },
          encoding: 'utf8',
          timeout: 30_000,
        },
      );
      // Ne jamais réémettre les traces ou les chaînes de connexion.
      expect(resultat.status).toBe(0);
      expect(resultat.stdout).toContain('0 suppression(s) distincte(s)');
      expect(resultat.stdout).toContain('0 compte(s) supprimé(s) à nouveau');

      const restauree = creerStockagePostgres(poolCible);
      const maintenance = creerStockagePostgresPourReprise(poolCible, manifeste.fichier.sha256);
      // Intégrité seule et suppression 0 ne débloquent jamais l'application.
      await expect(etat(restauree, A)).rejects.toThrow(/quarantaine/);
      await expect(
        restauree.transaction(async () => {
          throw new Error('mutation atteinte');
        }),
      ).rejects.toThrow(/quarantaine/);
      expect(await etatDuStockage({ stockage: restauree, journal: { error: () => {} } })).toBe('indisponible');
      // Ne pas blanchir une cible non réconciliée en reprenant une nouvelle sauvegarde.
      await expect(
        sauvegarderPostgres({
          url: cible.url,
          dossier: path.join(dossier, 'copie-interdite'),
          cle,
          raison: 'manuelle',
        }),
      ).rejects.toThrow(/quarantaine/);
      await expect(etat(creerStockagePostgresPourReprise(poolCible, 'f'.repeat(64)), A)).rejects.toThrow(/quarantaine/);
      const clientCible = await poolCible.connect();
      try {
        expect(await etatBasePostgres(clientCible)).toMatch(/quarantaine/);
        expect(await etatReprisePostgres(clientCible)).toEqual({
          etape: 'integrite',
          sha256: manifeste.fichier.sha256,
        });
        // Une modification de GUC de session n'est pas le marqueur effectif de la base.
        await clientCible.query("SET runax.reprise_quarantaine TO ''");
        await expect(exigerBaseOuverte(clientCible)).rejects.toThrow(/quarantaine/);
      } finally {
        clientCible.release();
      }
      // Supprimer ou altérer une seule des trois traces attendues demeure un refus, même avec un pool déjà ouvert.
      expect(cible.nom).toMatch(/^runax_p0b_[a-f0-9]{12}_test$/);
      const marque = `integrite:${manifeste.fichier.sha256}`;
      const commentaire = `runax:reprise-quarantaine:${marque}`;
      await administrer(`ALTER DATABASE ${cible.nom} RESET runax.reprise_quarantaine`);
      await expect(etat(restauree, A)).rejects.toThrow(/quarantaine/);
      await expect(etat(maintenance, A)).rejects.toThrow(/quarantaine/);
      await administrer(`ALTER DATABASE ${cible.nom} SET runax.reprise_quarantaine TO '${marque}'`);
      await administrer(`COMMENT ON DATABASE ${cible.nom} IS NULL`);
      await expect(etat(restauree, A)).rejects.toThrow(/quarantaine/);
      await expect(etat(maintenance, A)).rejects.toThrow(/quarantaine/);
      await administrer(`COMMENT ON DATABASE ${cible.nom} IS 'runax:reprise-quarantaine:alteree'`);
      await expect(etat(restauree, A)).rejects.toThrow(/quarantaine/);
      await expect(etat(maintenance, A)).rejects.toThrow(/quarantaine/);
      await administrer(`COMMENT ON DATABASE ${cible.nom} IS '${commentaire}'`);
      for (const trace of ["'standard public schema'", 'NULL', "'runax:reprise-quarantaine:alteree'"]) {
        await poolCible.query(`COMMENT ON SCHEMA public IS ${trace}`);
        await expect(etat(restauree, A)).rejects.toThrow(/quarantaine/);
        await expect(etat(maintenance, A)).rejects.toThrow(/quarantaine/);
      }
      await poolCible.query(`COMMENT ON SCHEMA public IS '${commentaire}'`);
      expect(await etat(enService, A)).toEqual(RETIRE);
      expect(await etat(enService, B)).toEqual(CONSENTI);
      // Le contenu de S est bien restauré mais n'est accessible qu'en maintenance isolée.
      expect(await etat(maintenance, A)).toEqual(CONSENTI);
      expect(await etat(maintenance, B)).toEqual(CONSENTI);
      // Un partage peut avoir été retiré après S : la restauration n'en rouvre aucun, même sans preuve.
      expect(rapport.partagesFermes).toBe(2);
      expect([await acces(maintenance, A), await acces(maintenance, B)]).toEqual([[], []]);

      // HARNAIS SYNTHÉTIQUE : un émetteur de preuve indépendant fictif atteste une fenêtre exacte.
      // Il ne s'agit ni de l'ancienne base seule, ni d'une infrastructure de journal réelle.
      const cleFixture = randomBytes(32);
      const attendue = {
        sha256Sauvegarde: manifeste.fichier.sha256,
        sauvegardeLe: manifeste.creeLe,
        coupureLe: new Date(retrait.getTime() + 1).toISOString(),
      };
      const preuve: PreuveFixtureReprise = {
        ...attendue,
        version: 2,
        origine: 'fixture-independante',
        complet: true,
        total: 3,
        retraits: [
          { sequence: 1, evenement: 'p0b-retrait-1', compte: A, type: 'sante', retireLe: retrait.toISOString() },
          { sequence: 2, evenement: 'p0b-retrait-2', compte: A, type: 'recuperation', retireLe: retrait.toISOString() },
          {
            sequence: 3,
            evenement: 'p0b-fin-de-suivi',
            compte: A,
            type: 'suivi',
            affectation: `suivi-${A}`,
            retireLe: retrait.toISOString(),
          },
        ],
      };
      const signer = (p: PreuveFixtureReprise) => ({
        preuve: p,
        signature: createHmac('sha256', cleFixture).update(octetsPreuveFixture(p)).digest('hex'),
      });
      for (const invalide of [
        undefined,
        { ...signer(preuve), signature: '0'.repeat(64) },
        signer({ ...preuve, total: 4 }),
        signer({ ...preuve, retraits: [...preuve.retraits].reverse() }),
        signer({
          ...preuve,
          retraits: [preuve.retraits[0]!, { ...preuve.retraits[1]!, compte: 'inconnu' }, preuve.retraits[2]!],
        }),
        // Le suivi d'une autre personne : rien n'est appliqué, pas même les retraits valides qui précèdent.
        signer({
          ...preuve,
          retraits: [...preuve.retraits.slice(0, 2), { ...preuve.retraits[2]!, affectation: `suivi-${B}` } as never],
        }),
      ]) {
        await expect(reconcilierPreuveFixture(poolCible, invalide, attendue, cleFixture)).rejects.toThrow(
          /Preuve de retraits/,
        );
        expect(await etat(maintenance, A)).toEqual(CONSENTI);
        expect(await etat(maintenance, B)).toEqual(CONSENTI);
        await expect(etat(restauree, A)).rejects.toThrow(/quarantaine/);
      }
      // Même une preuve valide ne peut être traitée sur la base source de service.
      const poolSourceInadequat = poolDeBase(source.url);
      await expect(reconcilierPreuveFixture(poolSourceInadequat, signer(preuve), attendue, cleFixture)).rejects.toThrow(
        /quarantaine/,
      );
      expect(await etat(enService, B)).toEqual(CONSENTI);
      // Réapplication complète puis rejeu : aucune réanimation, aucune altération de B.
      for (let i = 0; i < 2; i++) {
        expect(await reconcilierPreuveFixture(poolCible, signer(preuve), attendue, cleFixture)).toBe(3);
        expect(await etat(maintenance, A)).toEqual(RETIRE);
        expect([await acces(maintenance, A), await acces(maintenance, B)]).toEqual([null, []]);
        expect(await etat(maintenance, B)).toEqual(CONSENTI);
        expect(await consentementsDe(A, { stockage: maintenance })).toEqual(
          await consentementsDe(A, { stockage: enService }),
        );
        await expect(etat(restauree, A)).rejects.toThrow(/quarantaine/);
      }
      // Un réaccord source postérieur n'est pas une instruction de ressusciter l'ancien instantané.
      const apresReaccord = new Date(Date.parse(attendue.coupureLe) + 1);
      await accorderConsentement(A, 'sante', 'fr', { stockage: enService, maintenant: apresReaccord });
      await accorderConsentement(A, 'recuperation', 'fr', { stockage: enService, maintenant: apresReaccord });
      expect(await etat(enService, A)).toEqual({ ...RETIRE, santeActif: true, recuperationActive: true });
      const autreFenetre = { ...attendue, coupureLe: new Date(apresReaccord.getTime() + 1).toISOString() };
      const preuveApresReaccord = { ...preuve, ...autreFenetre };
      expect(await reconcilierPreuveFixture(poolCible, signer(preuveApresReaccord), autreFenetre, cleFixture)).toBe(3);
      expect(await etat(maintenance, A)).toEqual(RETIRE);
      expect(await etat(maintenance, B)).toEqual(CONSENTI);
      await expect(etat(restauree, A)).rejects.toThrow(/quarantaine/);
      // Le marqueur n'est levé que par le HARNAIS DE TEST, après vérification de l'état.
      // Aucune fonction/commande d'ouverture production n'est livrée. Base randomisée locale uniquement.
      expect(cible.nom).toMatch(/^runax_p0b_[a-f0-9]{12}_test$/);
      await administrer(`ALTER DATABASE ${cible.nom} RESET runax.reprise_quarantaine`);
      // Enlever une trace, ou deux, même après preuve, ne peut pas ouvrir la base.
      await expect(etat(restauree, A)).rejects.toThrow(/quarantaine/);
      await administrer(`COMMENT ON DATABASE ${cible.nom} IS NULL`);
      await expect(etat(restauree, A)).rejects.toThrow(/quarantaine/);
      await poolCible.query("COMMENT ON SCHEMA public IS 'standard public schema'");
      const clientRepris = await poolCible.connect();
      try {
        expect(await etatReprisePostgres(clientRepris)).toBeNull();
        expect(await etatBasePostgres(clientRepris)).toBeNull();
      } finally {
        clientRepris.release();
      }
      expect(await etat(restauree, B)).toEqual(CONSENTI);
      // Garde-fou exact de PR50 : le compte et la sortie restent, accord/FC/bilan retirés.
      expect(await etat(restauree, A)).toEqual(RETIRE);
      expect([await acces(restauree, A), await acces(restauree, B)]).toEqual([null, []]);
    } finally {
      try {
        for (const pool of pools) await pool.end();
      } finally {
        try {
          while (bases.length > 0) await administrer(`DROP DATABASE IF EXISTS ${bases.pop()} WITH (FORCE)`);
        } finally {
          await rm(dossier, { recursive: true, force: true });
        }
      }
    }
  }, 90_000);
});
