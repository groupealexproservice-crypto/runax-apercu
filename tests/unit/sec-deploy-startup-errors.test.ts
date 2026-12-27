import { beforeEach, describe, expect, it, vi } from 'vitest';
import { migrerBaseHebergee, verifierBaseAuDemarrage } from '@/lib/serveur/demarrage';
import { VERSION_SCHEMA } from '@/lib/serveur/depots/postgres';

const doubles = vi.hoisted(() => ({
  client: vi.fn(),
  connect: vi.fn(),
  end: vi.fn(),
  query: vi.fn(),
  moteur: vi.fn(),
}));

vi.mock('pg', async (importOriginal) => {
  const pg = await importOriginal<typeof import('pg')>();
  return { ...pg, default: { ...pg.default, Client: doubles.client } };
});
vi.mock('../../scripts/moteur-migrations.mjs', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../scripts/moteur-migrations.mjs')>()),
  appliquerMigrations: doubles.moteur,
}));

const SECRET = 'FIXTURE_SECRET_A_NE_JAMAIS_RECOPIER';
const URL = `postgresql://fixture:${SECRET}@db.example.test/fixture`;
const BASE = { RUNAX_STOCKAGE: 'postgres', RUNAX_DATABASE_URL: URL };
const APERCU = { ...BASE, CURSOR_APP_ID: 'fixture', RUNAX_ENVIRONNEMENT: 'essai' };
const SHA = 'a'.repeat(64);
const FERME = {
  rows: [
    {
      valeur: `runax.reprise_quarantaine=integrite:${SHA}`,
      commentaire: `runax:reprise-quarantaine:integrite:${SHA}`,
    },
  ],
};
const OUVERT = { rows: [{ valeur: null, commentaire: null }] };

function erreurDuPilote() {
  return Object.assign(new Error(`connexion refusée : ${URL}`), { name: SECRET, code: SECRET, detail: URL });
}

function sondes() {
  return { arreter: vi.fn(), journal: { error: vi.fn(), warn: vi.fn() } };
}

function verifierRefus(sonde: ReturnType<typeof sondes>, motif: RegExp) {
  expect(sonde.arreter).toHaveBeenCalledExactlyOnceWith(1);
  expect(sonde.journal.error).toHaveBeenCalledTimes(1);
  const texte = String(sonde.journal.error.mock.calls[0]?.[0]);
  expect(texte).toMatch(motif);
  expect(texte).not.toContain(SECRET);
  expect(texte).not.toContain(URL);
  expect(texte).not.toContain('db.example.test');
}

beforeEach(() => {
  vi.resetAllMocks();
  doubles.client.mockImplementation(function () {
    return { connect: doubles.connect, end: doubles.end, query: doubles.query };
  });
  doubles.connect.mockResolvedValue(undefined);
  doubles.end.mockResolvedValue(undefined);
  doubles.query.mockResolvedValue(OUVERT);
  doubles.moteur.mockResolvedValue({ appliquees: [], dejaEnPlace: 28 });
});

describe('SEC-DEPLOY-01B : journaux de démarrage sans valeurs du pilote', () => {
  const chemins = [
    { nom: 'migration aperçu', appel: migrerBaseHebergee, env: APERCU, motif: /Migrations refusées/ },
    { nom: 'vérification base', appel: verifierBaseAuDemarrage, env: BASE, motif: /Base PostgreSQL refusée/ },
  ];

  it.each(chemins)('$nom : erreur de connexion ne transmet ni message, ni nom, ni code arbitraire', async (cas) => {
    doubles.connect.mockRejectedValueOnce(erreurDuPilote());
    const s = sondes();
    await expect(cas.appel(cas.env, s.arreter, s.journal)).resolves.toBeUndefined();
    verifierRefus(s, cas.motif);
    expect(doubles.query).not.toHaveBeenCalled();
    expect(doubles.moteur).not.toHaveBeenCalled();
    expect(doubles.end).toHaveBeenCalledTimes(1);
  });

  it.each(chemins)('$nom : exception constructeur intercepte et arrête sans connexion', async (cas) => {
    doubles.client.mockImplementationOnce(() => {
      throw erreurDuPilote();
    });
    const s = sondes();
    await expect(cas.appel(cas.env, s.arreter, s.journal)).resolves.toBeUndefined();
    verifierRefus(s, cas.motif);
    expect(doubles.connect).not.toHaveBeenCalled();
    expect(doubles.query).not.toHaveBeenCalled();
    expect(doubles.moteur).not.toHaveBeenCalled();
    expect(doubles.end).not.toHaveBeenCalled();
  });

  it.each(chemins)('$nom : lecture de catalogue en erreur bloque sans SQL suivant', async (cas) => {
    doubles.query.mockRejectedValueOnce(erreurDuPilote());
    const s = sondes();
    await expect(cas.appel(cas.env, s.arreter, s.journal)).resolves.toBeUndefined();
    verifierRefus(s, cas.motif);
    expect(doubles.query).toHaveBeenCalledTimes(1);
    expect(doubles.moteur).not.toHaveBeenCalled();
    expect(doubles.end).toHaveBeenCalledTimes(1);
  });

  it.each(chemins)(
    '$nom : exception texte reste expurgée et fermeture secondaire ne masque pas le refus',
    async (cas) => {
      doubles.connect.mockRejectedValueOnce(URL);
      doubles.end.mockImplementationOnce(() => {
        throw erreurDuPilote();
      });
      const s = sondes();
      await expect(cas.appel(cas.env, s.arreter, s.journal)).resolves.toBeUndefined();
      verifierRefus(s, cas.motif);
      expect(doubles.end).toHaveBeenCalledTimes(1);
    },
  );

  it('migration aperçu : moteur en erreur après contrôle de quarantaine ne transmet pas le secret', async () => {
    doubles.moteur.mockRejectedValueOnce(erreurDuPilote());
    const s = sondes();
    await migrerBaseHebergee(APERCU, s.arreter, s.journal);
    verifierRefus(s, /Migrations refusées/);
    expect(doubles.query).toHaveBeenCalledTimes(1);
    expect(doubles.moteur).toHaveBeenCalledTimes(1);
    expect(doubles.end).toHaveBeenCalledTimes(1);
  });

  it('vérification base : lecture schéma en erreur après catalogue ouvert ne révèle pas le secret', async () => {
    doubles.query.mockResolvedValueOnce(OUVERT).mockRejectedValueOnce(erreurDuPilote());
    const s = sondes();
    await verifierBaseAuDemarrage(BASE, s.arreter, s.journal);
    verifierRefus(s, /Base PostgreSQL refusée/);
    expect(doubles.query).toHaveBeenCalledTimes(2);
    expect(doubles.moteur).not.toHaveBeenCalled();
  });

  for (const traces of [FERME, { rows: [{ valeur: FERME.rows[0]?.valeur, commentaire: null }] }]) {
    it.each(chemins)('$nom : garde P0B refuse la cible restaurée sans requête suivante', async (cas) => {
      doubles.query.mockResolvedValueOnce(traces);
      const s = sondes();
      await cas.appel(cas.env, s.arreter, s.journal);
      verifierRefus(s, /quarantaine/);
      expect(doubles.query).toHaveBeenCalledTimes(1);
      expect(doubles.moteur).not.toHaveBeenCalled();
    });
  }

  it('aperçu explicite, cible ouverte : vérifie catalogue avant moteur et ne s’arrête pas', async () => {
    const s = sondes();
    await migrerBaseHebergee(APERCU, s.arreter, s.journal);
    expect(doubles.query).toHaveBeenCalledTimes(1);
    expect(doubles.query.mock.invocationCallOrder[0]).toBeLessThan(doubles.moteur.mock.invocationCallOrder[0]!);
    expect(doubles.moteur).toHaveBeenCalledTimes(1);
    expect(doubles.end).toHaveBeenCalledTimes(1);
    expect(s.arreter).not.toHaveBeenCalled();
    expect(s.journal.error).not.toHaveBeenCalled();
  });

  it('vérification : catalogue ouvert et version exacte ne s’arrêtent pas', async () => {
    doubles.query
      .mockResolvedValueOnce(OUVERT)
      .mockResolvedValueOnce({ rows: [{ existe: true }] })
      .mockResolvedValueOnce({ rows: [{ version: VERSION_SCHEMA }] });
    const s = sondes();
    await verifierBaseAuDemarrage(BASE, s.arreter, s.journal);
    expect(doubles.query).toHaveBeenCalledTimes(3);
    expect(doubles.moteur).not.toHaveBeenCalled();
    expect(s.arreter).not.toHaveBeenCalled();
    expect(s.journal.error).not.toHaveBeenCalled();
  });

  it('aucune migration hors aperçu, même production PG sans marqueur, ni aperçu JSON', async () => {
    const s = sondes();
    for (const env of [
      { ...BASE, RUNAX_ENVIRONNEMENT: 'production' },
      { ...APERCU, RUNAX_STOCKAGE: 'json' },
    ]) {
      await migrerBaseHebergee(env, s.arreter, s.journal);
    }
    expect(doubles.client).not.toHaveBeenCalled();
    expect(doubles.connect).not.toHaveBeenCalled();
    expect(doubles.moteur).not.toHaveBeenCalled();
    expect(s.arreter).not.toHaveBeenCalled();
  });
});
