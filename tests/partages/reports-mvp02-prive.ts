import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS } from '@/app/api/rapport-charge-volume/route';
import { POLITIQUE_VERSION } from '@/lib/domain/comptes';
import type { SortieValidee } from '@/lib/domain/sorties';
import { ajouterJoursIso, dateDuJour } from '@/lib/domain/validation';
import { accorderConsentement } from '@/lib/serveur/consentements';
import type { Stockage } from '@/lib/serveur/depots';
import { creerSortie } from '@/lib/serveur/journal';
import { compteRapportEssai, lireRapportChargeVolumePrive } from '@/lib/serveur/rapport-charge-volume-prive';
import { lireContratDomaineDe } from '@/lib/serveur/science';
import { empreinteJeton, NOM_COOKIE } from '@/lib/serveur/sessions';
import { construireRapportChargeVolume } from '@/lib/science/reports/charge-volume';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const etat = vi.hoisted(() => ({
  stockage: null as Stockage | null,
  lectures: 0,
  jeton: undefined as string | undefined,
  cookiesLus: 0,
  avantSecondCookie: null as (() => Promise<void>) | null,
}));

// Seules frontières du runtime Next et choix de l'instance sont remplacés : vraies route, session, politique,
// projection, moteur canonique et dépôts JSON ou PostgreSQL.
vi.mock('next/headers', () => ({
  cookies: async () => {
    etat.cookiesLus++;
    if (etat.cookiesLus === 2 && etat.avantSecondCookie) await etat.avantSecondCookie();
    return { get: (nom: string) => (nom === NOM_COOKIE && etat.jeton ? { name: nom, value: etat.jeton } : undefined) };
  },
}));
vi.mock('@/lib/serveur/depots', async (original) => ({
  ...(await original<typeof import('@/lib/serveur/depots')>()),
  stockageDeInstance: () => {
    etat.lectures++;
    if (!etat.stockage) throw new Error('Instance de test absente');
    return etat.stockage;
  },
}));

const URL = 'https://example.test/api/rapport-charge-volume';
const CORPS = 'rapport=charge-volume';
const ENTETES = {
  origin: 'https://example.test',
  'sec-fetch-site': 'same-origin',
  'content-type': 'application/x-www-form-urlencoded',
};
const jetonDe = (id: string) => 'fixture-session-rapport-' + id;
const JOUR = dateDuJour(new Date());

function requete({
  url = URL,
  corps = CORPS,
  entetes = ENTETES,
}: { url?: string; corps?: string; entetes?: Record<string, string> } = {}) {
  return new Request(url, { method: 'POST', headers: entetes, body: corps });
}
function course(champs: Partial<SortieValidee> = {}): SortieValidee {
  return {
    date: JOUR,
    type: 'facile',
    sport: 'course',
    terrain: 'route',
    titre: 'PRIVATE_FIXTURE_TITLE',
    distanceM: 5000,
    dureeS: 1800,
    deniveleM: null,
    notes: 'PRIVATE_FIXTURE_NOTES',
    ressenti: 'PRIVATE_FIXTURE_FEELING',
    rpe: 6,
    ...champs,
  };
}
async function verifierRefus(reponse: Response, status: number) {
  expect(reponse.status).toBe(status);
  expect(reponse.headers.get('cache-control')).toContain('no-store');
  expect(reponse.headers.get('content-disposition')).toBeNull();
  expect(await reponse.text()).not.toMatch(/schema|mesures|PRIVATE_FIXTURE|example\.test/);
}

export function suiteReportsMvp02Prive(fabrique: FabriqueStockage) {
  describe('REPORTS-MVP-02 · vraie route privée sur stockage de test', () => {
    let base: StockageDeTest;
    const options = () => ({ stockage: base.stockage });
    const ouvrir = async (id: string, expireLe = '2099-01-01T00:00:00.000Z') => {
      await base.stockage.transaction((d) =>
        d.sessions.inserer({
          empreinte: empreinteJeton(jetonDe(id)),
          usagerId: id,
          creeLe: '2026-12-01T00:00:00.000Z',
          expireLe,
        }),
      );
      etat.jeton = jetonDe(id);
    };
    beforeEach(async () => {
      vi.stubEnv('RUNAX_ENVIRONNEMENT', 'essai');
      vi.stubEnv('RUNAX_REPORTS_ESSAI', '1');
      base = await fabrique();
      etat.stockage = base.stockage;
      etat.lectures = etat.cookiesLus = 0;
      etat.jeton = undefined;
      etat.avantSecondCookie = null;
      await insererUsagers(
        base.stockage,
        { ...usagerDeTest('rapport-a'), politiqueVersion: POLITIQUE_VERSION },
        { ...usagerDeTest('rapport-b'), politiqueVersion: POLITIQUE_VERSION },
        { ...usagerDeTest('rapport-ancien'), politiqueVersion: '2026-12-12' },
        { ...usagerDeTest('rapport-externe'), politiqueVersion: POLITIQUE_VERSION, courriel: 'fictif@example.invalid' },
      );
    });
    afterEach(async () => {
      vi.unstubAllEnvs();
      etat.stockage = null;
      await base.fermer();
    });

    it.each([
      ['production', '1'],
      ['Production', '1'],
      ['developpement', '1'],
      ['', '1'],
      [' essai ', '1'],
      ['inconnu', '1'],
      ['essai', ''],
      ['essai', '0'],
      ['essai', 'true'],
      [undefined, '1'],
      ['essai', undefined],
    ] as const)('reste fermé avant session pour environnement %s / flag %s', async (env, flag) => {
      vi.stubEnv('RUNAX_ENVIRONNEMENT', env);
      vi.stubEnv('RUNAX_REPORTS_ESSAI', flag);
      await verifierRefus(await POST(requete()), 404);
      expect(etat.lectures).toBe(0);
      expect(etat.cookiesLus).toBe(0);
      expect(compteRapportEssai('a@example.test')).toBe(false);
    });

    it('refuse compte non synthétique même avec session et garde d’essai', async () => {
      await ouvrir('rapport-externe');
      await verifierRefus(await POST(requete()), 404);
      expect(await lireRapportChargeVolumePrive(jetonDe('rapport-externe'))).toBeNull();
    });

    it('refuse absence, jeton forgé, session expirée et politique ancienne', async () => {
      await verifierRefus(await POST(requete()), 401);
      etat.jeton = 'jeton-inexistant';
      await verifierRefus(await POST(requete()), 401);
      await ouvrir('rapport-a', '2000-01-01T00:00:00.000Z');
      await verifierRefus(await POST(requete()), 401);
      await ouvrir('rapport-ancien');
      await verifierRefus(await POST(requete()), 401);
    });

    it('rejette chaque méthode non POST et le POST cross-site, sans lire le compte', async () => {
      for (const methode of [GET, PUT, PATCH, DELETE, OPTIONS]) {
        const r = methode();
        expect(r.headers.get('allow')).toBe('POST');
        await verifierRefus(r, 405);
      }
      expect(HEAD().status).toBe(405);
      expect(await HEAD().text()).toBe('');
      for (const entetes of [
        { ...ENTETES, origin: 'https://other.example.test' },
        { ...ENTETES, origin: 'null' },
        { ...ENTETES, origin: '' },
        { ...ENTETES, 'sec-fetch-site': 'cross-site' },
        { ...ENTETES, 'sec-fetch-site': 'same-site' },
        { ...ENTETES, 'sec-fetch-site': '' },
      ])
        await verifierRefus(await POST(requete({ entetes })), 403);
      expect(etat.lectures).toBe(0);
    });

    it('refuse sujet forgé dans URL ou corps, contenu alternatif, taille et répétition de champ', async () => {
      await ouvrir('rapport-a');
      for (const url of [URL + '?usagerId=rapport-b', URL + '?periode=2026', URL + '?key=secret'])
        await verifierRefus(await POST(requete({ url })), 400);
      for (const corps of [
        CORPS + '&usagerId=rapport-b',
        CORPS + '&rapport=charge-volume',
        'rapport=other',
        '',
        'x'.repeat(65536),
      ]) {
        await verifierRefus(await POST(requete({ corps })), 400);
      }
      await verifierRefus(
        await POST(
          requete({
            corps: '{"rapport":"charge-volume"}',
            entetes: { ...ENTETES, 'content-type': 'application/json' },
          }),
        ),
        400,
      );
      await verifierRefus(await POST(requete({ entetes: { ...ENTETES, 'content-length': '9999999' } })), 400);
      expect(etat.lectures).toBe(0);
    });

    it('lit A et B exclusivement, mêmes lectures métier canoniques, aucune donnée brute ni écriture supplémentaire', async () => {
      await accorderConsentement('rapport-a', 'sante', 'fr', options());
      await creerSortie('rapport-a', course(), 'fichier', options(), { fcMoyenne: 163, fcMax: 191 });
      await creerSortie(
        'rapport-a',
        course({ date: ajouterJoursIso(JOUR, -1), distanceM: 2000, rpe: null }),
        'saisie',
        options(),
      );
      // Strava bien réel dans le dépôt de test, exactement concurrent de la sortie autorisée.
      await creerSortie('rapport-a', course({ distanceM: 5000, dureeS: 1800, rpe: 9 }), 'strava', options());
      await creerSortie('rapport-b', course({ distanceM: 23000, dureeS: 7500, rpe: 7 }), 'saisie', options());
      const avant = await base.stockage.lire(async (d) => [
        await d.sorties.deAuteur('rapport-a'),
        await d.sorties.deAuteur('rapport-b'),
      ]);
      expect(avant[0]!.some((s) => s.fcMoyenne === 163 && s.fcMax === 191)).toBe(true);
      expect(avant[0]!.some((s) => s.origine === 'strava')).toBe(true);
      await ouvrir('rapport-a');
      const reponse = await POST(requete());
      expect(reponse.status).toBe(200);
      expect(reponse.headers.get('cache-control')).toBe('private, no-store');
      expect(reponse.headers.get('content-type')).toContain('application/json');
      expect(reponse.headers.get('content-disposition')).toBe('attachment; filename="benex-charge-volume.json"');
      expect(reponse.headers.get('x-content-type-options')).toBe('nosniff');
      const json = await reponse.text();
      expect(json).not.toMatch(
        /PRIVATE_FIXTURE|example\.test|rapport-a|rapport-b|"rpe"|fcMoyenne|fcMax|traceGps|gps|"bilan"|bilanSante|bilanRecuperation|strava|23000|163|191/i,
      );
      const rapport = JSON.parse(json);
      expect(rapport.mesures).toMatchObject([
        {
          etat: 'partielle',
          valeur: 180,
          natureValeur: 'sous-total-connu',
          eligibleComparaison: false,
          couverture: { connues: 1, inconnues: 1 },
        },
        { etat: 'complete', valeur: 7000 },
      ]);
      expect(rapport).toEqual(
        construireRapportChargeVolume((await lireContratDomaineDe('rapport-a', options())).canonique),
      );
      // Nouveau POST volontaire même session : pas d'écriture ni de duplication du rapport.
      expect(await (await POST(requete())).text()).toBe(json);
      await ouvrir('rapport-b');
      const b = await (await POST(requete())).json();
      expect(b.mesures).toMatchObject([{ valeur: 875 }, { valeur: 23000 }]);
      expect(
        await base.stockage.lire(async (d) => [
          await d.sorties.deAuteur('rapport-a'),
          await d.sorties.deAuteur('rapport-b'),
        ]),
      ).toEqual(avant);
    });

    it('vrai zéro, vide, indisponible et partiel préservés sans valeur artificielle', async () => {
      await ouvrir('rapport-a');
      const lire = async () => (await (await POST(requete())).json()).mesures;
      expect(await lire()).toMatchObject([
        { etat: 'vide', valeur: null },
        { etat: 'vide', valeur: null },
      ]);
      await creerSortie('rapport-a', course({ rpe: null, distanceM: 2000 }), 'saisie', options());
      expect(await lire()).toMatchObject([
        { etat: 'indisponible', valeur: null },
        { etat: 'complete', valeur: 2000 },
      ]);
      await ouvrir('rapport-b');
      await creerSortie('rapport-b', course({ rpe: 1, dureeS: 1, distanceM: 1 }), 'saisie', options());
      expect(await lire()).toMatchObject([{ etat: 'complete', valeur: 0, natureValeur: 'total-connu' }, { valeur: 1 }]);
      await creerSortie('rapport-b', course({ rpe: null, distanceM: 4000 }), 'saisie', options());
      expect(await lire()).toMatchObject([
        { etat: 'partielle', valeur: 0, eligibleComparaison: false },
        { valeur: 4001 },
      ]);
    });

    it('recontrôle politique et domaine après la garde ordinaire, sans restitution si le compte change', async () => {
      await ouvrir('rapport-a');
      await creerSortie('rapport-a', course(), 'saisie', options());
      etat.avantSecondCookie = () =>
        base.stockage.transaction((d) =>
          d.usagers.accepterPolitique('rapport-a', '2026-12-12', new Date().toISOString()),
        );
      await verifierRefus(await POST(requete()), 401);
      expect(etat.cookiesLus).toBe(2);
      etat.cookiesLus = 0;
      await base.stockage.transaction((d) =>
        d.usagers.accepterPolitique('rapport-a', POLITIQUE_VERSION, new Date().toISOString()),
      );
      etat.avantSecondCookie = () =>
        base.stockage.transaction((d) =>
          d.usagers.remplacerCourriel('rapport-a', 'fictif-a@example.invalid', new Date().toISOString()),
        );
      await verifierRefus(await POST(requete()), 401);
      expect(etat.cookiesLus).toBe(2);
    });

    it('recontrôle la session avant la projection : retrait entre garde ordinaire et lecture ferme la réponse', async () => {
      await ouvrir('rapport-a');
      await creerSortie('rapport-a', course(), 'saisie', options());
      etat.avantSecondCookie = () => base.stockage.transaction((d) => d.sessions.supprimerDe('rapport-a'));
      await verifierRefus(await POST(requete()), 401);
      expect(etat.cookiesLus).toBe(2);
      // Rejeu d'une session supprimée, même payload et même compte, reste refusé.
      await verifierRefus(await POST(requete()), 401);
    });
  });
}
