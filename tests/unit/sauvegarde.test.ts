/**
 * Sauvegardes chiffrées (A3), sans base de données : format chiffré et altérations, clés, manifestes et rotation,
 * stockage fichier, contrôle et alerte, connexion des outils PostgreSQL, sauvegarde avant migration, commande.
 * La partie PostgreSQL (pg_dump, pg_restore, base vierge) est dans tests/postgres/sauvegarde.test.ts.
 */
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  copyFile,
  mkdir,
  mkdtemp,
  open,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { lireFichierDonnees } from '@/lib/serveur/migration/transfert';
import { creerEnvoiMemoire } from '@/lib/serveur/courriel/memoire';
import { MARQUE_SUPPRESSION } from '@/lib/serveur/journal-suppressions';
import {
  chiffrerVersFichier,
  dechiffrerVersFichier,
  identifiantCle,
  lireCles,
  TAILLE_ENTETE,
  type CleSauvegarde,
} from '@/lib/serveur/sauvegarde/chiffrement';
import { controlerSauvegardes, envoyerAlerte } from '@/lib/serveur/sauvegarde/controle';
import { restaurerFichier, sauvegarderFichier } from '@/lib/serveur/sauvegarde/fichier';
import {
  aRetirer,
  appliquerRotation,
  cheminManifeste,
  cheminSauvegarde,
  ecrireEtat,
  ecrireManifeste,
  instantDuNom,
  listerSauvegardes,
  nomSauvegarde,
  validerManifeste,
} from '@/lib/serveur/sauvegarde/manifeste';
import {
  analyserUrlPostgres,
  echapperPgpass,
  preparerConnexionLibpq,
  resumerErreurs,
} from '@/lib/serveur/sauvegarde/outils-postgres';
import { ecartsEmpreintes } from '@/lib/serveur/sauvegarde/postgres';
import { ErreurSauvegarde, type Manifeste } from '@/lib/serveur/sauvegarde/types';
import { creerMagasin, NOM_FICHIER, NOM_FICHIER_REPRISE } from '@/lib/serveur/stockage';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import { exigenceSauvegarde } from '../../scripts/db-migrer.mjs';
import { genererDonneesFictives } from '../../scripts/donnees-fictives';

const HEURE = 60 * 60 * 1000;
const JOUR = 24 * HEURE;

function nouvelleCle(): CleSauvegarde {
  const cle = randomBytes(32);
  return { id: identifiantCle(cle), cle };
}

let dossier: string;

beforeEach(async () => {
  dossier = await mkdtemp(path.join(tmpdir(), 'runax-test-sauvegarde-'));
});

afterEach(async () => {
  await rm(dossier, { recursive: true, force: true });
});

async function refus(promesse: Promise<unknown>): Promise<ErreurSauvegarde> {
  try {
    await promesse;
  } catch (erreur) {
    if (erreur instanceof ErreurSauvegarde) return erreur;
    throw erreur;
  }
  throw new Error('Un refus était attendu.');
}

async function changerOctet(chemin: string, position: number): Promise<void> {
  const fichier = await open(chemin, 'r+');
  try {
    const octet = Buffer.alloc(1);
    await fichier.read(octet, 0, 1, position);
    octet[0] = (octet[0] ?? 0) ^ 0x01;
    await fichier.write(octet, 0, 1, position);
  } finally {
    await fichier.close();
  }
}

describe('chiffrement des sauvegardes (AES-256-GCM)', () => {
  it('aller-retour : les octets déchiffrés sont identiques, quelle que soit la taille', async () => {
    const cle = nouvelleCle();
    for (const taille of [0, 1, 65_535, 65_536 * 3 + 17]) {
      const clair = randomBytes(taille);
      const morceaux = [clair.subarray(0, Math.floor(taille / 3)), clair.subarray(Math.floor(taille / 3))];
      const chiffre = path.join(dossier, `f-${taille}.sauvegarde`);
      const resultat = await chiffrerVersFichier(morceaux, chiffre, cle);
      expect(resultat.tailleClaire).toBe(taille);
      expect(resultat.taille).toBe(TAILLE_ENTETE + taille + 16);
      const brut = await readFile(chiffre);
      expect(brut.subarray(0, 8).toString('ascii')).toBe('RUNAXSV1');
      expect((await stat(chiffre)).mode & 0o777).toBe(0o600);
      const sortie = path.join(dossier, `f-${taille}.clair`);
      await dechiffrerVersFichier(chiffre, [cle], sortie);
      expect((await readFile(sortie)).equals(clair)).toBe(true);
    }
  });

  it('un octet modifié dans l’en-tête, le corps ou l’étiquette fait refuser le déchiffrement, sans laisser de clair', async () => {
    const cle = nouvelleCle();
    const original = path.join(dossier, 'original.sauvegarde');
    const { taille } = await chiffrerVersFichier([randomBytes(5000)], original, cle);
    const positions = { 'identifiant de clé': 9, vecteur: 30, corps: TAILLE_ENTETE + 2500, etiquette: taille - 1 };
    for (const [lieu, position] of Object.entries(positions)) {
      const copie = path.join(dossier, `${lieu}.sauvegarde`);
      await copyFile(original, copie);
      await changerOctet(copie, position);
      const sortie = path.join(dossier, `${lieu}.clair`);
      const erreur = await refus(dechiffrerVersFichier(copie, [cle], sortie));
      expect(erreur.code).toBe(lieu === 'identifiant de clé' ? 'cle' : 'integrite');
      await expect(stat(sortie)).rejects.toThrow();
    }
  });

  it('refuse un fichier tronqué ou étranger', async () => {
    const cle = nouvelleCle();
    const original = path.join(dossier, 'original.sauvegarde');
    await chiffrerVersFichier([randomBytes(1000)], original, cle);
    const brut = await readFile(original);
    await writeFile(path.join(dossier, 'court'), brut.subarray(0, 40));
    expect((await refus(dechiffrerVersFichier(path.join(dossier, 'court'), [cle], path.join(dossier, 'a')))).code).toBe(
      'format',
    );
    await writeFile(path.join(dossier, 'tronque'), brut.subarray(0, brut.length - 10));
    expect(
      (await refus(dechiffrerVersFichier(path.join(dossier, 'tronque'), [cle], path.join(dossier, 'b')))).code,
    ).toBe('integrite');
    await writeFile(path.join(dossier, 'etranger'), randomBytes(500));
    expect(
      (await refus(dechiffrerVersFichier(path.join(dossier, 'etranger'), [cle], path.join(dossier, 'c')))).code,
    ).toBe('format');
  });

  it('mauvaise clé : refus clair ; l’ancienne clé, gardée dans les clés précédentes, permet encore de restaurer', async () => {
    const ancienne = randomBytes(32).toString('base64');
    const nouvelle = randomBytes(32).toString('base64');
    const [cleAncienne] = lireCles({ RUNAX_SAUVEGARDE_CLE: ancienne });
    const chiffre = path.join(dossier, 'ancienne.sauvegarde');
    await chiffrerVersFichier([Buffer.from('données fictives')], chiffre, cleAncienne!);
    const erreur = await refus(
      dechiffrerVersFichier(chiffre, lireCles({ RUNAX_SAUVEGARDE_CLE: nouvelle }), path.join(dossier, 'x')),
    );
    expect(erreur.code).toBe('cle');
    expect(erreur.message).toContain('RUNAX_SAUVEGARDE_CLES_PRECEDENTES');
    const cles = lireCles({ RUNAX_SAUVEGARDE_CLE: nouvelle, RUNAX_SAUVEGARDE_CLES_PRECEDENTES: ` ${ancienne} ,` });
    expect(cles).toHaveLength(2);
    await dechiffrerVersFichier(chiffre, cles, path.join(dossier, 'y'));
    expect(await readFile(path.join(dossier, 'y'), 'utf8')).toBe('données fictives');
  });

  it('refuse une clé absente ou mal formée, sans jamais la répéter', () => {
    expect(() => lireCles({})).toThrow(ErreurSauvegarde);
    for (const mauvaise of [
      'trop-courte-secrete',
      randomBytes(31).toString('base64'),
      randomBytes(33).toString('base64'),
    ]) {
      try {
        lireCles({ RUNAX_SAUVEGARDE_CLE: mauvaise });
        throw new Error('refus attendu');
      } catch (erreur) {
        expect(erreur).toBeInstanceOf(ErreurSauvegarde);
        expect((erreur as ErreurSauvegarde).code).toBe('configuration');
        expect((erreur as Error).message).not.toContain(mauvaise);
      }
    }
  });

  it('n’écrase jamais un fichier existant', async () => {
    const chemin = path.join(dossier, 'existant');
    await writeFile(chemin, 'à garder');
    await expect(chiffrerVersFichier([Buffer.from('x')], chemin, nouvelleCle())).rejects.toThrow();
    expect(await readFile(chemin, 'utf8')).toBe('à garder');
  });
});

function manifesteFictif(nom: string, creeLe: Date): Manifeste {
  return {
    format: 'runax-sauvegarde',
    version: 1,
    nom,
    source: 'fichier',
    raison: 'planifiee',
    creeLe: creeLe.toISOString(),
    dureeMs: 10,
    fichier: { nom: `${nom}.sauvegarde`, taille: 1, sha256: '0'.repeat(64) },
    chiffrement: { algorithme: 'AES-256-GCM', cle: 'a'.repeat(32) },
    base: null,
    versions: null,
    migrations: [],
    tables: {},
    sequences: {},
  };
}

describe('manifestes et rotation', () => {
  it('le nom d’une sauvegarde encode son instant (UTC, à la milliseconde)', () => {
    const instant = new Date('2026-12-13T05:07:09.045Z');
    const nom = nomSauvegarde('postgres', instant);
    expect(nom).toBe('runax-postgres-20261213T050709045Z');
    expect(instantDuNom(nom)?.toISOString()).toBe(instant.toISOString());
    expect(instantDuNom('runax-postgres-2026')).toBeNull();
    expect(instantDuNom('notes')).toBeNull();
  });

  it('garde 30 jours, et toujours les 7 plus récentes même si les sauvegardes se sont arrêtées', () => {
    const maintenant = new Date('2026-12-13T12:00:00.000Z');
    const quotidiennes = Array.from({ length: 40 }, (_, i) => {
      const creeLe = new Date(maintenant.getTime() - i * JOUR - HEURE);
      return manifesteFictif(nomSauvegarde('fichier', creeLe), creeLe);
    });
    const retirees = aRetirer(quotidiennes, maintenant);
    expect(retirees).toHaveLength(10);
    expect(retirees.every((m) => maintenant.getTime() - Date.parse(m.creeLe) > 30 * JOUR)).toBe(true);
    const anciennes = quotidiennes.map((m) => {
      const creeLe = new Date(Date.parse(m.creeLe) - 60 * JOUR);
      return manifesteFictif(nomSauvegarde('fichier', creeLe), creeLe);
    });
    expect(aRetirer(anciennes, maintenant)).toHaveLength(33);
  });

  it('la rotation ne touche que les fichiers de sauvegarde : restes partiels et orphelins anciens retirés', async () => {
    const maintenant = new Date('2026-12-13T12:00:00.000Z');
    for (let i = 0; i < 9; i += 1) {
      const creeLe = new Date(maintenant.getTime() - i * 5 * JOUR);
      const manifeste = manifesteFictif(nomSauvegarde('fichier', creeLe), creeLe);
      await writeFile(cheminSauvegarde(dossier, manifeste.nom), 'x');
      await ecrireManifeste(dossier, manifeste);
    }
    const ancien = nomSauvegarde('fichier', new Date(maintenant.getTime() - 40 * JOUR));
    const recent = nomSauvegarde('fichier', new Date(maintenant.getTime() - 2 * JOUR));
    await writeFile(path.join(dossier, `${ancien}.sauvegarde`), 'orphelin ancien');
    await writeFile(path.join(dossier, `${recent}.sauvegarde`), 'orphelin récent');
    await writeFile(path.join(dossier, `${recent}.sauvegarde.partiel`), 'partiel de plus d’un jour');
    await writeFile(path.join(dossier, 'notes.txt'), 'fichier de la personne');
    const retirees = await appliquerRotation(dossier, maintenant);
    // 9 sauvegardes tous les 5 jours : celles de 35 et 40 jours dépassent 30 jours et ne sont pas parmi les 7 dernières.
    expect(retirees.filter((r) => !r.includes('.'))).toHaveLength(2);
    const restants = await readdir(dossier);
    expect(restants).toContain('notes.txt');
    expect(restants).toContain(`${recent}.sauvegarde`);
    expect(restants).not.toContain(`${ancien}.sauvegarde`);
    expect(restants).not.toContain(`${recent}.sauvegarde.partiel`);
    expect((await listerSauvegardes(dossier)).sauvegardes).toHaveLength(7);
  });

  it('refuse un manifeste non conforme', () => {
    const bon = manifesteFictif(nomSauvegarde('fichier', new Date()), new Date());
    expect(validerManifeste(bon)).not.toBeNull();
    expect(validerManifeste({ ...bon, format: 'autre' })).toBeNull();
    expect(validerManifeste({ ...bon, fichier: { ...bon.fichier, nom: 'autre.sauvegarde' } })).toBeNull();
    expect(validerManifeste({ ...bon, tables: { t: { lignes: -1, empreinte: 'x' } } })).toBeNull();
    expect(validerManifeste({ ...bon, sequences: { 'public.s': '12' } })).not.toBeNull();
    expect(validerManifeste({ ...bon, sequences: { 'public.s': '1e3' } })).toBeNull();
    expect(validerManifeste({ ...bon, sequences: { 'public.s': 12 } })).toBeNull();
    expect(validerManifeste(null)).toBeNull();
  });

  it('signale les écarts entre deux jeux d’empreintes', () => {
    const attendu = {
      tables: { 'public.a': { lignes: 1, empreinte: 'x' }, 'public.b': { lignes: 2, empreinte: 'y' } },
      sequences: { 'public.a_ordre_seq': '5', 'public.b_ordre_seq': null, 'public.d_ordre_seq': '1' },
    };
    expect(ecartsEmpreintes(attendu, attendu)).toEqual([]);
    const lu = {
      tables: { 'public.a': { lignes: 1, empreinte: 'z' }, 'public.c': { lignes: 0, empreinte: 'w' } },
      sequences: { 'public.a_ordre_seq': '2', 'public.b_ordre_seq': '3', 'public.e_ordre_seq': null },
    };
    expect(ecartsEmpreintes(attendu, lu)).toEqual([
      'public.a : contenu différent',
      'table absente : public.b',
      'table en trop : public.c',
      "séquence public.a_ordre_seq en retard (2 au lieu d'au moins 5)",
      'séquence absente : public.d_ordre_seq',
      'séquence en trop : public.e_ordre_seq',
    ]);
  });

  it('accepte une séquence restaurée en avance (écritures pendant la sauvegarde), jamais en retard', () => {
    const avec = (valeur: string | null) => ({ tables: {}, sequences: { 'public.a_ordre_seq': valeur } });
    expect(ecartsEmpreintes(avec('5'), avec('5'))).toEqual([]);
    expect(ecartsEmpreintes(avec('5'), avec('9007199254740993'))).toEqual([]);
    expect(ecartsEmpreintes(avec(null), avec('12'))).toEqual([]);
    expect(ecartsEmpreintes(avec(null), avec(null))).toEqual([]);
    expect(ecartsEmpreintes(avec('9007199254740993'), avec('9007199254740992'))).toEqual([
      "séquence public.a_ordre_seq en retard (9007199254740992 au lieu d'au moins 9007199254740993)",
    ]);
    expect(ecartsEmpreintes(avec('5'), avec(null))).toEqual([
      "séquence public.a_ordre_seq en retard (jamais utilisée au lieu d'au moins 5)",
    ]);
  });
});

async function dossierDonnees(): Promise<{ chemin: string; texte: string }> {
  const chemin = path.join(dossier, 'donnees');
  await mkdir(chemin);
  const texte = JSON.stringify(genererDonneesFictives(3));
  await writeFile(path.join(chemin, NOM_FICHIER), texte);
  return { chemin, texte };
}

describe('sauvegarde du stockage fichier', () => {
  it('sauvegarde chiffrée puis restauration dans un dossier vide : mêmes octets, collections vérifiées', async () => {
    const { chemin, texte } = await dossierDonnees();
    const cle = nouvelleCle();
    const sauvegardes = path.join(dossier, 'sauvegardes');
    const manifeste = await sauvegarderFichier({
      dossierDonnees: chemin,
      dossier: sauvegardes,
      cle,
      raison: 'manuelle',
    });
    const donnees = JSON.parse(texte) as Record<string, unknown[]>;
    expect(manifeste.tables.usagers?.lignes).toBe(donnees.usagers?.length);
    expect(manifeste.chiffrement.cle).toBe(cle.id);
    const chiffre = await readFile(cheminSauvegarde(sauvegardes, manifeste.nom));
    expect(chiffre.includes(Buffer.from('test-coureur-01'))).toBe(false);
    expect(chiffre.includes(Buffer.from('@example.test'))).toBe(false);
    const manifesteTexte = await readFile(cheminManifeste(sauvegardes, manifeste.nom), 'utf8');
    expect(manifesteTexte).not.toContain('example.test');
    const cible = path.join(dossier, 'restauree');
    const rapport = await restaurerFichier({
      fichier: cheminSauvegarde(sauvegardes, manifeste.nom),
      versDossier: cible,
      cles: [cle],
    });
    expect(rapport.tables).toBe(Object.keys(manifeste.tables).length);
    // Tout revient à l'identique, sauf les partages choisis par les athlètes : fermés, ils sont à choisir de nouveau.
    type Partages = { retireLe: string | null }[];
    const lire = (t: string) =>
      JSON.parse(t) as { reprise?: object; partagesSuivi: Partages; labRapportsPartages: Partages };
    const copie = lire(await readFile(path.join(cible, NOM_FICHIER_REPRISE), 'utf8'));
    const { partagesSuivi, labRapportsPartages, reprise, ...reste } = copie;
    expect(reprise).toEqual({ sha256: manifeste.fichier.sha256 });
    const { partagesSuivi: suiviAvant, labRapportsPartages: rapportsAvant, ...attendu } = lire(texte);
    expect(reste).toEqual(attendu);
    for (const [partages, avant] of [
      [partagesSuivi, suiviAvant],
      [labRapportsPartages, rapportsAvant],
    ] as const) {
      expect(avant.filter((p) => p.retireLe === null).length).toBeGreaterThan(0);
      expect(partages).toEqual(avant.map((p) => ({ ...p, retireLe: p.retireLe ?? expect.any(String) })));
    }
    expect(rapport.partagesFermes).toBe([...suiviAvant, ...rapportsAvant].filter((p) => p.retireLe === null).length);
    expect((await stat(path.join(cible, NOM_FICHIER_REPRISE))).mode & 0o777).toBe(0o600);
    expect((await readdir(cible)).filter((f) => f.endsWith('.partiel'))).toEqual([]);
  });

  it('refuse un dossier cible qui contient déjà des données, sans y toucher', async () => {
    const { chemin } = await dossierDonnees();
    const cle = nouvelleCle();
    const sauvegardes = path.join(dossier, 'sauvegardes');
    const manifeste = await sauvegarderFichier({
      dossierDonnees: chemin,
      dossier: sauvegardes,
      cle,
      raison: 'manuelle',
    });
    await writeFile(path.join(chemin, NOM_FICHIER), '{"usagers":[]}');
    const erreur = await refus(
      restaurerFichier({ fichier: cheminSauvegarde(sauvegardes, manifeste.nom), versDossier: chemin, cles: [cle] }),
    );
    expect(erreur.code).toBe('cible');
    expect(await readFile(path.join(chemin, NOM_FICHIER), 'utf8')).toBe('{"usagers":[]}');
  });

  it('un fichier modifié est refusé avant tout déchiffrement (empreinte du manifeste)', async () => {
    const { chemin } = await dossierDonnees();
    const cle = nouvelleCle();
    const sauvegardes = path.join(dossier, 'sauvegardes');
    const manifeste = await sauvegarderFichier({
      dossierDonnees: chemin,
      dossier: sauvegardes,
      cle,
      raison: 'manuelle',
    });
    await changerOctet(cheminSauvegarde(sauvegardes, manifeste.nom), 100);
    const cible = path.join(dossier, 'restauree');
    const erreur = await refus(
      restaurerFichier({ fichier: cheminSauvegarde(sauvegardes, manifeste.nom), versDossier: cible, cles: [cle] }),
    );
    expect(erreur.code).toBe('integrite');
    await expect(stat(path.join(cible, NOM_FICHIER_REPRISE))).rejects.toThrow();
  });

  it('refuse une sauvegarde sans manifeste', async () => {
    const { chemin } = await dossierDonnees();
    const sauvegardes = path.join(dossier, 'sauvegardes');
    const cle = nouvelleCle();
    const manifeste = await sauvegarderFichier({
      dossierDonnees: chemin,
      dossier: sauvegardes,
      cle,
      raison: 'manuelle',
    });
    await rm(cheminManifeste(sauvegardes, manifeste.nom));
    const erreur = await refus(
      restaurerFichier({
        fichier: cheminSauvegarde(sauvegardes, manifeste.nom),
        versDossier: path.join(dossier, 'r'),
        cles: [cle],
      }),
    );
    expect(erreur.code).toBe('format');
  });
});

describe('contrôle des sauvegardes et alerte', () => {
  async function uneSauvegarde(): Promise<{ sauvegardes: string; manifeste: Manifeste }> {
    const { chemin } = await dossierDonnees();
    const sauvegardes = path.join(dossier, 'sauvegardes');
    const manifeste = await sauvegarderFichier({
      dossierDonnees: chemin,
      dossier: sauvegardes,
      cle: nouvelleCle(),
      raison: 'planifiee',
    });
    return { sauvegardes, manifeste };
  }

  it('conforme juste après une sauvegarde ; alerte au-delà de 26 heures', async () => {
    const { sauvegardes, manifeste } = await uneSauvegarde();
    const juste = await controlerSauvegardes({ dossier: sauvegardes });
    expect(juste.conforme).toBe(true);
    const tard = await controlerSauvegardes({
      dossier: sauvegardes,
      maintenant: new Date(Date.parse(manifeste.creeLe) + 27 * HEURE),
    });
    expect(tard.conforme).toBe(false);
    expect(tard.raisons.join(' ')).toContain('limite : 26 h');
  });

  it('alerte sans aucune sauvegarde, après une tentative en échec, et pour un fichier abîmé', async () => {
    const vide = path.join(dossier, 'vide');
    expect((await controlerSauvegardes({ dossier: vide })).raisons.join(' ')).toContain('Aucune sauvegarde réussie');
    const { sauvegardes, manifeste } = await uneSauvegarde();
    await ecrireEtat(sauvegardes, {
      derniereTentative: {
        le: new Date(Date.parse(manifeste.creeLe) + HEURE).toISOString(),
        resultat: 'echec',
        etape: 'outil',
      },
    });
    const apresEchec = await controlerSauvegardes({
      dossier: sauvegardes,
      maintenant: new Date(Date.parse(manifeste.creeLe) + 2 * HEURE),
    });
    expect(apresEchec.raisons.join(' ')).toContain('a échoué');
    expect(apresEchec.raisons.join(' ')).toContain('outil');
    await changerOctet(cheminSauvegarde(sauvegardes, manifeste.nom), 60);
    const abime = await controlerSauvegardes({ dossier: sauvegardes });
    expect(abime.raisons.join(' ')).toContain('absent ou abîmé');
    const rapide = await controlerSauvegardes({ dossier: sauvegardes, verifierEmpreinte: false });
    expect(rapide.raisons.join(' ')).not.toContain('absent ou abîmé');
    await writeFile(cheminManifeste(sauvegardes, nomSauvegarde('fichier', new Date())), '{pas du json');
    expect((await controlerSauvegardes({ dossier: sauvegardes })).raisons.join(' ')).toContain('illisible');
  });

  it('l’alerte par courriel ne contient que les constats', async () => {
    const envoi = creerEnvoiMemoire();
    await envoyerAlerte(['La dernière sauvegarde réussie date de 30 h (limite : 26 h).'], 'equipe@example.test', envoi);
    expect(envoi.messages).toHaveLength(1);
    const [message] = envoi.messages;
    expect(message?.sujet).toBe('RUNAX : alerte de sauvegarde');
    expect(message?.texte).toContain('30 h');
    expect(message?.texte).not.toContain(dossier);
  });
});

describe('connexion des outils PostgreSQL', () => {
  it('découpe les chaînes de connexion (socket local, encodage, IPv6, plusieurs hôtes)', () => {
    expect(analyserUrlPostgres('postgresql://root@/runax_e2e?host=/var/run/postgresql')).toMatchObject({
      utilisateur: 'root',
      motDePasse: null,
      hotes: null,
      base: 'runax_e2e',
      parametres: { host: '/var/run/postgresql' },
    });
    expect(
      analyserUrlPostgres(
        'postgres://u%40x:p%3Aa%2Fss@db.example.test:6543/base?sslmode=verify-full&sslrootcert=/etc/ca.pem',
      ),
    ).toMatchObject({
      utilisateur: 'u@x',
      motDePasse: 'p:a/ss',
      hotes: 'db.example.test',
      ports: '6543',
      base: 'base',
    });
    expect(analyserUrlPostgres('postgresql://[::1]:5433/b')).toMatchObject({ hotes: '::1', ports: '5433' });
    expect(analyserUrlPostgres('postgresql://h1:5432,h2:5433/b')).toMatchObject({ hotes: 'h1,h2', ports: '5432,5433' });
    expect(() => analyserUrlPostgres('mysql://x/y')).toThrow(ErreurSauvegarde);
  });

  it('variables libpq sans mot de passe dans l’environnement : fichier pgpass temporaire en 0600, effacé ensuite', async () => {
    const connexion = await preparerConnexionLibpq(
      'postgres://u%40x:p%3Aa%2Fss@db.example.test:6543/base?sslmode=no-verify',
      'runax-test',
      { PATH: '/usr/bin', PGPASSWORD: 'ne-doit-pas-passer', PGHOST: 'autre.example.test' },
    );
    try {
      expect(connexion.env).toMatchObject({
        PGHOST: 'db.example.test',
        PGPORT: '6543',
        PGUSER: 'u@x',
        PGDATABASE: 'base',
        PGSSLMODE: 'require',
        PGAPPNAME: 'runax-test',
      });
      expect(connexion.env.PGPASSWORD).toBeUndefined();
      expect(JSON.stringify(connexion.env)).not.toContain('p:a/ss');
      const pgpass = connexion.env.PGPASSFILE ?? '';
      expect(await readFile(pgpass, 'utf8')).toBe('*:*:*:*:p\\:a/ss\n');
      expect((await stat(pgpass)).mode & 0o777).toBe(0o600);
      await connexion.nettoyer();
      await expect(stat(pgpass)).rejects.toThrow();
    } finally {
      await connexion.nettoyer();
    }
  });

  it('refuse un paramètre inconnu sans citer le mot de passe', async () => {
    const erreur = await refus(preparerConnexionLibpq('postgres://u:secret-fictif@h/b?inconnu=1', 'runax-test', {}));
    expect(erreur.code).toBe('configuration');
    expect(erreur.message).toContain('inconnu');
    expect(erreur.message).not.toContain('secret-fictif');
  });

  it('échappe le fichier pgpass et retire les valeurs des messages d’erreur', () => {
    expect(echapperPgpass('a\\b:c')).toBe('a\\\\b\\:c');
    const resume = resumerErreurs(
      'pg_restore: error: COPY failed for table "usagers": ERROR:  duplicate key value violates unique constraint "usagers_courriel_key" DETAIL:  Key (courriel)=(personne@example.test) already exists.\nautre ligne',
    );
    expect(resume).toContain('usagers_courriel_key');
    expect(resume).not.toContain('personne@example.test');
  });
});

describe('sauvegarde avant migration', () => {
  it('obligatoire en production, refus de --sans-sauvegarde ; faite hors production si elle est configurée', () => {
    expect(exigenceSauvegarde({ RUNAX_ENVIRONNEMENT: 'production' }).mode).toBe('obligatoire');
    expect(exigenceSauvegarde({ RUNAX_ENVIRONNEMENT: 'production' }, { sansSauvegarde: true }).mode).toBe('refus');
    expect(exigenceSauvegarde({}).mode).toBe('aucune');
    expect(exigenceSauvegarde({ RUNAX_SAUVEGARDE_CLE: 'x', RUNAX_SAUVEGARDE_DOSSIER: '/tmp/s' }).mode).toBe(
      'obligatoire',
    );
    expect(
      exigenceSauvegarde({ RUNAX_SAUVEGARDE_CLE: 'x', RUNAX_SAUVEGARDE_DOSSIER: '/tmp/s' }, { sansSauvegarde: true })
        .mode,
    ).toBe('aucune');
  });
});

describe('commande npm run sauvegarde:* (stockage fichier)', () => {
  function lancer(args: string[], env: Record<string, string>) {
    const variables: Record<string, string> = { PATH: process.env.PATH ?? '', ...env };
    const resultat = spawnSync(
      process.execPath,
      ['--import', './scripts/chargeur-ts.mjs', 'scripts/sauvegarde.ts', ...args],
      { env: variables as NodeJS.ProcessEnv, encoding: 'utf8' },
    );
    return { code: resultat.status, sortie: `${resultat.stdout}${resultat.stderr}` };
  }

  it('crée, contrôle, liste et restaure sans jamais afficher la clé', async () => {
    const { chemin, texte } = await dossierDonnees();
    const cle = randomBytes(32).toString('base64');
    const sauvegardes = path.join(dossier, 'sauvegardes');
    const env = { RUNAX_DATA_DIR: chemin, RUNAX_SAUVEGARDE_DOSSIER: sauvegardes, RUNAX_SAUVEGARDE_CLE: cle };
    const creation = lancer(['creer', '--raison', 'planifiee'], env);
    expect(creation.code).toBe(0);
    expect(creation.sortie).toContain('Sauvegarde réussie');
    const controle = lancer(['controler'], env);
    expect(controle.code).toBe(0);
    expect(lancer(['lister'], env).sortie).toContain('planifiee');
    const [manifeste] = (await listerSauvegardes(sauvegardes)).sauvegardes;
    const cible = path.join(dossier, 'restauree');
    const restauration = lancer(
      ['restaurer', '--fichier', cheminSauvegarde(sauvegardes, manifeste?.nom ?? ''), '--vers-dossier', cible],
      env,
    );
    expect(restauration.code).toBe(0);
    expect(restauration.sortie).toContain("2 partage(s) d'athlètes fermé(s)");
    const sansPartages = (t: string) => ({
      ...(JSON.parse(t) as object),
      partagesSuivi: null,
      labRapportsPartages: null,
      reprise: null,
    });
    expect(sansPartages(await readFile(path.join(cible, NOM_FICHIER_REPRISE), 'utf8'))).toEqual(sansPartages(texte));
    for (const sortie of [creation.sortie, controle.sortie, restauration.sortie]) {
      expect(sortie).not.toContain(cle);
      expect(sortie).not.toContain('example.test');
    }
  }, 30_000);

  it('une tentative en échec est inscrite et fait échouer le contrôle', async () => {
    const sauvegardes = path.join(dossier, 'sauvegardes');
    const env = {
      RUNAX_DATA_DIR: path.join(dossier, 'absent'),
      RUNAX_SAUVEGARDE_DOSSIER: sauvegardes,
      RUNAX_SAUVEGARDE_CLE: randomBytes(32).toString('base64'),
    };
    const creation = lancer(['creer'], env);
    expect(creation.code).toBe(1);
    expect(creation.sortie).toContain('Refus (source)');
    const controle = lancer(['controler'], env);
    expect(controle.code).toBe(1);
    expect(controle.sortie).toContain('Aucune sauvegarde réussie');
    expect(controle.sortie).toContain('étape : source');
  }, 30_000);

  /** Copie de test, marquée comme la restauration le fait. */
  async function copieRestauree(): Promise<{ chemin: string; texte: string }> {
    const chemin = path.join(dossier, 'copie');
    await mkdir(chemin);
    const texte = JSON.stringify({ ...genererDonneesFictives(3), reprise: { sha256: 'a'.repeat(64) } });
    await writeFile(path.join(chemin, NOM_FICHIER_REPRISE), texte);
    return { chemin, texte };
  }

  it('les commandes de reprise refusent les données en service, par tout chemin, sans y toucher', async () => {
    const { chemin, texte } = await dossierDonnees();
    const env = { RUNAX_DATA_DIR: chemin };
    const journal = path.join(dossier, 'journal.log');
    const [compte] = genererDonneesFictives(3).usagers;
    await writeFile(journal, `${MARQUE_SUPPRESSION} evenement=e compte=${compte?.id} le=2026-12-10T10:00:00.000Z`);
    const lien = path.join(dossier, 'lien');
    await symlink(chemin, lien);
    // Un lien, ou une copie, qui donne au fichier en service le nom de la quarantaine : la marque manque.
    const deguise = path.join(dossier, 'deguise');
    await mkdir(deguise);
    await symlink(path.join(chemin, NOM_FICHIER), path.join(deguise, NOM_FICHIER_REPRISE));
    const cas = [
      [chemin, 'Aucune copie restaurée'],
      [`${chemin}/../donnees/.`, 'Aucune copie restaurée'],
      [lien, 'Aucune copie restaurée'],
      [deguise, 'ne porte pas la marque'],
    ] as const;
    const refuses = cas.map(([d, attendu], rang) => {
      const commande = rang % 2 ? ['fermer-acces'] : ['suppressions', '--journal', journal];
      return [lancer([...commande, '--dossier', d, '--appliquer'], env), attendu] as const;
    });
    for (const [resultat, attendu] of refuses) {
      expect(resultat.code).toBe(1);
      expect(resultat.sortie).toContain(attendu);
    }
    expect(lancer(['fermer-acces', '--dossier', chemin, '--essai', '--appliquer'], env).code).toBe(1);
    expect(await readFile(path.join(chemin, NOM_FICHIER), 'utf8')).toBe(texte);
    expect(await readdir(chemin)).toEqual([NOM_FICHIER]);
  }, 60_000);

  it('ferme tous les accès de la copie, qu’aucun serveur n’ouvre, même renommée', async () => {
    const { chemin, texte } = await copieRestauree();
    const env = { RUNAX_DATA_DIR: path.join(dossier, 'inutilise') };
    const essai = lancer(['fermer-acces', '--dossier', chemin], env);
    expect(essai).toMatchObject({ code: 0, sortie: expect.stringContaining('Essai, rien n’est écrit') });
    expect(await readFile(path.join(chemin, NOM_FICHIER_REPRISE), 'utf8')).toBe(texte);
    expect(lancer(['fermer-acces', '--dossier', chemin, '--effacer-sante', '--appliquer'], env).code).toBe(0);
    const encore = lancer(['fermer-acces', '--dossier', chemin, '--effacer-sante'], env).sortie.split('\n');
    const nombres = encore.filter((ligne) => ligne.startsWith('- '));
    expect(nombres).toHaveLength(20);
    for (const ligne of nombres) expect(ligne).toMatch(/ : 0$/);

    // Même après la commande : un serveur ne voit pas ce nom, et refuse le fichier renommé, en lecture comme en écriture.
    expect(await creerStockageJson(creerMagasin(chemin)).lire((d) => d.usagers.compter())).toBe(0);
    await rename(path.join(chemin, NOM_FICHIER_REPRISE), path.join(chemin, NOM_FICHIER));
    const service = creerStockageJson(creerMagasin(chemin));
    await expect(service.lire((d) => d.usagers.compter())).rejects.toThrow(/quarantaine/);
    await expect(service.transaction((d) => d.usagers.compter())).rejects.toThrow(/quarantaine/);
    await expect(lireFichierDonnees(chemin)).rejects.toThrow(/quarantaine/);
  }, 60_000);

  it('réapplique les suppressions lues dans les journaux du serveur : essai, puis pour de bon, puis sans effet', async () => {
    const { chemin, texte } = await copieRestauree();
    const donnees = JSON.parse(texte) as { usagers: { id: string; pseudo: string }[] };
    const [premier, second] = donnees.usagers;
    if (!premier || !second) throw new Error('Données fictives incomplètes.');
    const ligne = (evenement: string, compte: string, le: string) =>
      `${MARQUE_SUPPRESSION} evenement=${evenement} compte=${compte} le=${le}`;
    const journal = path.join(dossier, 'journal-hebergeur.log');
    await writeFile(
      journal,
      [
        '2026-12-10T10:00:00.000Z stdout F démarrage du serveur',
        JSON.stringify({ message: ligne('evt-1', premier.id, '2026-12-10T10:00:00.000Z') }),
        `2026-12-11T09:00:00.000Z stdout F ${ligne('evt-2', second.id, '2026-12-11T09:00:00.000Z')}`,
        ligne('evt-2', second.id, '2026-12-11T09:00:00.000Z'),
        ligne('evt-3', 'compte-supprime-avant-la-sauvegarde', '2026-12-01T09:00:00.000Z'),
        `${MARQUE_SUPPRESSION} evenement=evt-4 compte=`,
      ].join('\n'),
    );
    const env = { RUNAX_DATA_DIR: path.join(dossier, 'inutilise') };

    const essai = lancer(['suppressions', '--journal', journal, '--dossier', chemin, '--essai'], env);
    expect(essai.code).toBe(0);
    expect(essai.sortie).toContain('3 suppression(s) lue(s), 1 ligne(s) marquée(s) mais illisible(s)');
    expect(essai.sortie).toContain(
      'Essai, rien n’est écrit (--appliquer pour écrire) : 3 suppression(s) distincte(s), 2 compte(s)',
    );
    expect(await readFile(path.join(chemin, NOM_FICHIER_REPRISE), 'utf8')).toBe(texte);

    // Sans --appliquer, la commande simule.
    expect(lancer(['suppressions', '--journal', journal, '--dossier', chemin], env)).toEqual(essai);
    const reelle = lancer(['suppressions', '--journal', journal, '--dossier', chemin, '--appliquer'], env);
    expect(reelle.code).toBe(0);
    expect(reelle.sortie).toContain('2 compte(s) supprimé(s) à nouveau, 1 déjà absent(s)');
    const apres = JSON.parse(await readFile(path.join(chemin, NOM_FICHIER_REPRISE), 'utf8')) as {
      usagers: { id: string }[];
      audit: { id: string; cibleId: string; creeLe: string }[];
    };
    expect(apres.usagers.map((u) => u.id)).not.toContain(premier.id);
    expect(apres.usagers.map((u) => u.id)).not.toContain(second.id);
    expect(apres.usagers).toHaveLength(donnees.usagers.length - 2);
    expect(apres.audit).toContainEqual(
      expect.objectContaining({ id: 'evt-1', cibleId: premier.id, creeLe: '2026-12-10T10:00:00.000Z' }),
    );

    const encore = lancer(['suppressions', '--journal', journal, '--dossier', chemin, '--appliquer'], env);
    expect(encore.sortie).toContain('0 compte(s) supprimé(s) à nouveau, 3 déjà absent(s)');
    for (const sortie of [essai.sortie, reelle.sortie, encore.sortie]) {
      expect(sortie).not.toContain(premier.id);
      expect(sortie).not.toContain(premier.pseudo);
      expect(sortie).not.toContain('example.test');
    }
  }, 30_000);

  it('réapplication : refuse sans source, et un dossier sans données RUNAX, sans rien écrire', async () => {
    const env = { RUNAX_DATA_DIR: path.join(dossier, 'inutilise') };
    const sansSource = lancer(['suppressions', '--dossier', dossier], env);
    expect(sansSource.code).toBe(1);
    expect(sansSource.sortie).toContain('Indiquez au moins une source');
    const journal = path.join(dossier, 'journal.log');
    await writeFile(journal, '');
    const vide = path.join(dossier, 'vide');
    await mkdir(vide);
    const sansDonnees = lancer(['suppressions', '--journal', journal, '--dossier', vide], env);
    expect(sansDonnees.code).toBe(1);
    expect(sansDonnees.sortie).toContain('Aucune copie restaurée dans ce dossier');
    expect(await readdir(vide)).toEqual([]);
    const sansBase = lancer(['suppressions', '--journal', journal], env);
    expect(sansBase.code).toBe(1);
    expect(sansBase.sortie).toContain('--base');
  }, 30_000);
});
