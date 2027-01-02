/**
 * Connecteurs COROS et Garmin. Toutes les charges utiles viennent de tests/fixtures/coros-garmin
 * et sont marquées fictives. Aucun appel réel à Garmin ou COROS.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sortieDeSource } from '@/lib/domain/connecteurs';
import { usageIaAutorise } from '@/lib/domain/sorties';
import { retirerConsentement } from '@/lib/integrations/consentement';
import { dedoublonnerSources, type SortieImport } from '@/lib/integrations/dedoublonnage';
import { fenetreHistorique, importHistoriqueAutorise } from '@/lib/integrations/historique';
import { lireImportHub, sortieDepuisActivite } from '@/lib/integrations/hub-import';
import { jetonLisible } from '@/lib/integrations/jetons';
import { lireEnveloppeFictive, lirePingFictif, MENTION_FICTIVE } from '@/lib/integrations/normalisation';
import { commencerOauth, terminerOauth } from '@/lib/integrations/oauth';
import {
  GARMIN_OAUTH,
  partenaireOuvert,
  refusConnecteursPartenaires,
  refusPartenaire,
} from '@/lib/integrations/partenaires';
import { enregistrerLiaison, liaisonDe, reinitialiserStockagePartenaires } from '@/lib/integrations/stockage';
import { recevoirWebhookPartenaire } from '@/lib/integrations/webhook';
import { signer } from '@/lib/serveur/signature';
import { verifierDemarrage } from '@/lib/serveur/demarrage';

const MAINTENANT = new Date('2026-12-10T15:00:00Z');
const CLE = Buffer.alloc(32, 7).toString('base64');
const SECRET = 'secret-fictif-webhook-trente-deux-signes';
const DOSSIER = join(process.cwd(), 'tests/fixtures/coros-garmin');

function fixture(nom: string): unknown {
  return JSON.parse(readFileSync(join(DOSSIER, nom), 'utf8')) as unknown;
}

function envGarmin(plus: Record<string, string> = {}): Record<string, string> {
  return {
    RUNAX_GARMIN_ACTIF: 'true',
    RUNAX_GARMIN_CLIENT_ID: 'client-fictif-garmin',
    RUNAX_GARMIN_CLIENT_SECRET: 'secret-fictif-garmin',
    RUNAX_GARMIN_REDIRECT_URI: 'https://runax.example/api/integrations/garmin/rappel',
    RUNAX_GARMIN_WEBHOOK_SECRET: SECRET,
    RUNAX_GARMIN_PALIER: 'enterprise',
    RUNAX_CLE_CONNECTEURS: CLE,
    ...plus,
  };
}

function envCoros(plus: Record<string, string> = {}): Record<string, string> {
  return {
    RUNAX_COROS_ACTIF: 'true',
    RUNAX_COROS_CLIENT_ID: 'client-fictif-coros',
    RUNAX_COROS_CLIENT_SECRET: 'secret-fictif-coros',
    RUNAX_COROS_REDIRECT_URI: 'https://runax.example/api/integrations/coros/rappel',
    RUNAX_COROS_WEBHOOK_SECRET: SECRET,
    RUNAX_COROS_URL_AUTORISATION: 'https://partenaire.example/oauth/authorize',
    RUNAX_COROS_URL_JETON: 'https://partenaire.example/oauth/token',
    RUNAX_COROS_URL_RENOUVELLEMENT: 'https://partenaire.example/oauth/refresh',
    RUNAX_COROS_URL_RETRAIT: 'https://partenaire.example/oauth/deauthorize',
    RUNAX_CLE_CONNECTEURS: CLE,
    ...plus,
  };
}

beforeEach(() => {
  reinitialiserStockagePartenaires();
});

afterEach(() => {
  reinitialiserStockagePartenaires();
});

describe('configuration fermée par défaut', () => {
  it('reste fermée sans variables, et refuse une activation incomplète', () => {
    expect(partenaireOuvert('garmin', {})).toBe(false);
    expect(partenaireOuvert('coros', {})).toBe(false);
    expect(refusPartenaire('garmin', {})).toBeNull();
    expect(refusPartenaire('garmin', { RUNAX_GARMIN_ACTIF: 'true' })).toMatch(/CLIENT_ID/);
    expect(refusPartenaire('coros', { RUNAX_COROS_ACTIF: 'true' })).toMatch(/CLIENT_ID/);
    expect(
      refusPartenaire('coros', {
        ...envCoros(),
        RUNAX_COROS_URL_AUTORISATION: '',
        RUNAX_COROS_URL_JETON: '',
        RUNAX_COROS_URL_RENOUVELLEMENT: '',
        RUNAX_COROS_URL_RETRAIT: '',
      }),
    ).toMatch(/en attente de l’accès partenaire/);
    expect(partenaireOuvert('garmin', envGarmin())).toBe(true);
    expect(partenaireOuvert('coros', envCoros())).toBe(true);
  });

  it('n’invente aucune adresse COROS et reprend seulement les points Garmin publiés', () => {
    expect(GARMIN_OAUTH.autorisation).toBe('https://connect.garmin.com/oauth2Confirm');
    expect(GARMIN_OAUTH.jeton).toBe('https://connectapi.garmin.com/di-oauth2-service/oauth/token');
    expect(GARMIN_OAUTH.utilisateur).toBe('https://apis.garmin.com/wellness-api/rest/user/id');
    expect(GARMIN_OAUTH.retrait).toBe('https://apis.garmin.com/wellness-api/rest/user/registration');
    const source = readFileSync(join(process.cwd(), 'lib/integrations/partenaires.ts'), 'utf8');
    expect(source).not.toMatch(/open\.coros\.com/);
    expect(source).not.toMatch(/mcp\.coros\.com/);
  });

  it('arrête le démarrage si un partenaire est activé sans configuration complète', () => {
    const arreter = vi.fn();
    const journal = { error: vi.fn(), warn: vi.fn() };
    verifierDemarrage({ RUNAX_GARMIN_ACTIF: 'true' }, arreter, journal);
    expect(arreter).toHaveBeenCalledWith(1);
    expect(journal.error.mock.calls.map(String).join('\n')).toMatch(/RUNAX_GARMIN/);
  });
});

describe('normalisation des charges fictives', () => {
  it('lit une activité fictive Garmin vers le modèle RUNAX, sans GPS ni fréquence cardiaque', () => {
    const brut = fixture('garmin-activite-fictive.json') as { mention: string; fictif: boolean };
    expect(brut.fictif).toBe(true);
    expect(brut.mention).toBe(MENTION_FICTIVE);
    const lu = lireEnveloppeFictive('garmin', brut, MAINTENANT);
    expect(lu.ok).toBe(true);
    if (!lu.ok || lu.evenement.geste !== 'activite') throw new Error('activité attendue');
    expect(lu.evenement.activite).toMatchObject({
      id: 'fictif-garmin-act-1',
      distanceM: 5000,
      dureeS: 1500,
      debut: '2026-12-10T12:00:00.000Z',
    });
    expect(lu.evenement.activite).not.toHaveProperty('fc');
    expect(sortieDeSource(lu.evenement.activite, MAINTENANT)).toMatchObject({
      valeur: { distanceM: 5000, dureeS: 1500, sport: 'course' },
    });
  });

  it('refuse un message non marqué fictif : le schéma réel attend l’accès partenaire', () => {
    expect(lireEnveloppeFictive('garmin', fixture('message-non-fictif.json'), MAINTENANT)).toEqual({
      ok: false,
      raison: 'en-attente-acces-partenaire',
    });
    expect(lirePingFictif('garmin', fixture('garmin-ping-fictif.json'), MAINTENANT)).toEqual({
      ok: false,
      raison: 'en-attente-acces-partenaire',
    });
  });
});

describe('OAuth paramétré', () => {
  it('prépare une URL Garmin PKCE et refuse COROS sans URL partenaire', () => {
    const depart = commencerOauth('usager-fictif', 'garmin', MAINTENANT, envGarmin());
    expect(depart?.url.startsWith('https://connect.garmin.com/oauth2Confirm?')).toBe(true);
    expect(depart?.url).toMatch(/code_challenge_method=S256/);
    expect(commencerOauth('usager-fictif', 'coros', MAINTENANT, {})).toBeNull();
    expect(commencerOauth('usager-fictif', 'garmin', MAINTENANT, {})).toBeNull();
  });

  it('enregistre le consentement après un échange de jeton simulé, puis le retire', async () => {
    const env = envGarmin();
    const depart = commencerOauth('usager-fictif', 'garmin', MAINTENANT, env);
    if (!depart) throw new Error('départ OAuth');
    const fetchFn = vi.fn(async () =>
      Response.json({
        access_token: 'jeton-fictif-acces',
        refresh_token: 'jeton-fictif-renouvellement',
        expires_in: 86400,
      }),
    );
    const liaison = await terminerOauth(
      'garmin',
      'code-fictif',
      depart.etat,
      'fictif-garmin-compte-1',
      MAINTENANT,
      env,
      fetchFn,
    );
    expect(liaison?.statut).toBe('active');
    expect(liaison?.jetonAcces.startsWith('v1:')).toBe(true);
    expect(jetonLisible(liaison!.jetonAcces, env)).toBe('jeton-fictif-acces');
    expect(JSON.stringify(liaison)).not.toContain('jeton-fictif-acces');
    const retiree = await retirerConsentement('usager-fictif', 'garmin', MAINTENANT, env, fetchFn);
    expect(retiree?.statut).toBe('retiree');
    expect(liaisonDe('usager-fictif', 'garmin')?.jetonAcces).toBe('');
    expect(await terminerOauth('garmin', 'code-fictif', depart.etat, 'autre', MAINTENANT, env, fetchFn)).toBeNull();
  });
});

describe('webhook et dédoublonnage', () => {
  it('reçoit une activité fictive signée, ignore le second envoi, et dédoublonne Garmin, COROS, Strava et fichier', () => {
    const env = envGarmin();
    enregistrerLiaison({
      usagerId: 'usager-fictif',
      partenaire: 'garmin',
      compteExterne: 'fictif-garmin-compte-1',
      statut: 'active',
      consentementLe: MAINTENANT.toISOString(),
      retireeLe: null,
      retireePar: null,
      jetonAcces: 'v1:factice',
      jetonRenouvellement: '',
      expireLe: MAINTENANT.toISOString(),
    });
    const corps = JSON.stringify(fixture('garmin-activite-fictive.json'));
    const signature = signer(SECRET, corps, MAINTENANT.getTime());
    const premier = recevoirWebhookPartenaire('garmin', corps, signature, MAINTENANT, [], env);
    expect(premier).toMatchObject({ statut: 200, corps: 'normalisee', doublon: false });
    const second = recevoirWebhookPartenaire('garmin', corps, signature, MAINTENANT, [], env);
    expect(second).toMatchObject({ statut: 200, corps: 'deja-recu' });

    const garmin = sortieDepuisActivite(
      'g1',
      'garmin',
      {
        id: 'fictif-garmin-act-1',
        nom: 'Sortie fictive Garmin',
        sport: 'running',
        debut: '2026-12-10T12:00:00.000Z',
        fuseau: 'America/Montreal',
        dureeS: 1500,
        distanceM: 5000,
        deniveleM: 40,
      },
      MAINTENANT,
    );
    const coros = sortieDepuisActivite(
      'c1',
      'coros',
      {
        id: 'fictif-coros-act-1',
        nom: 'Sortie fictive COROS',
        sport: 'running',
        debut: '2026-12-10T12:00:30.000Z',
        fuseau: 'America/Montreal',
        dureeS: 1510,
        distanceM: 5020,
        deniveleM: 38,
      },
      MAINTENANT,
    );
    const fichier: SortieImport = { ...garmin!, id: 'f1', source: 'fichier', creeLe: '2026-12-10T12:10:00.000Z' };
    const strava: SortieImport = {
      ...garmin!,
      id: 's1',
      source: 'strava',
      creeLe: '2026-12-10T11:00:00.000Z',
    };
    const { retenues, doublons } = dedoublonnerSources([strava, fichier, garmin!, coros!]);
    expect(retenues).toHaveLength(1);
    expect(retenues[0]?.source).not.toBe('strava');
    expect(doublons.size).toBe(3);
    const hub = lireImportHub([strava, fichier, garmin!, coros!]);
    expect(hub.stravaExclues).toBe(1);
    expect(hub.retenues).toHaveLength(1);
    expect(hub.metres).toBe(5000);
    expect(usageIaAutorise('strava')).toBe(false);
    expect(usageIaAutorise('connecteur')).toBe(true);
  });

  it('reste fermé par défaut et refuse une signature absente', () => {
    const corps = JSON.stringify(fixture('garmin-activite-fictive.json'));
    expect(recevoirWebhookPartenaire('garmin', corps, '', MAINTENANT, [], {})).toMatchObject({ statut: 404 });
    expect(recevoirWebhookPartenaire('garmin', corps, '', MAINTENANT, [], envGarmin())).toMatchObject({ statut: 401 });
  });
});

describe('import historique autorisé', () => {
  it('refuse Garmin Starter, borne Enterprise et COROS selon les pages officielles', () => {
    expect(fenetreHistorique('garmin', envGarmin({ RUNAX_GARMIN_PALIER: 'starter' })).autorise).toBe(false);
    expect(fenetreHistorique('garmin', envGarmin()).joursMax).toBe(31);
    expect(fenetreHistorique('coros', envCoros())).toMatchObject({ joursMax: 30, retourJours: 92 });
    enregistrerLiaison({
      usagerId: 'usager-fictif',
      partenaire: 'garmin',
      compteExterne: 'fictif-garmin-compte-1',
      statut: 'active',
      consentementLe: MAINTENANT.toISOString(),
      retireeLe: null,
      retireePar: null,
      jetonAcces: 'v1:factice',
      jetonRenouvellement: '',
      expireLe: MAINTENANT.toISOString(),
    });
    expect(
      importHistoriqueAutorise(
        'usager-fictif',
        'garmin',
        new Date('2026-12-01T00:00:00Z'),
        new Date('2026-12-10T00:00:00Z'),
        MAINTENANT,
        envGarmin({ RUNAX_GARMIN_PALIER: 'starter' }),
      ).ok,
    ).toBe(false);
    expect(
      importHistoriqueAutorise(
        'usager-fictif',
        'garmin',
        new Date('2026-12-01T00:00:00Z'),
        new Date('2026-12-10T00:00:00Z'),
        MAINTENANT,
        envGarmin(),
      ),
    ).toEqual({ ok: true });
    expect(
      importHistoriqueAutorise(
        'autre',
        'garmin',
        new Date('2026-12-01T00:00:00Z'),
        new Date('2026-12-10T00:00:00Z'),
        MAINTENANT,
        envGarmin(),
      ),
    ).toMatchObject({ ok: false, raison: 'consentement-absent' });
  });
});

describe('démarrage sans activation', () => {
  it('ne refuse rien tant que les partenaires restent éteints', () => {
    expect(refusConnecteursPartenaires({})).toBeNull();
  });
});
