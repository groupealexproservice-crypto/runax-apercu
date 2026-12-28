/** Même preuve d'isolation et de projection sur les dépôts JSON et PostgreSQL jetables. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/rapport-charge-volume/route';
import { POLITIQUE_VERSION } from '@/lib/domain/comptes';
import type { SortieValidee } from '@/lib/domain/sorties';
import { ajouterJoursIso, dateDuJour } from '@/lib/domain/validation';
import { construireRapportChargeVolume } from '@/lib/science/reports/charge-volume';
import { accorderConsentement } from '@/lib/serveur/consentements';
import type { Depots, Stockage } from '@/lib/serveur/depots';
import type { SortiePourRapportChargeVolume } from '@/lib/serveur/depots/types';
import { creerSortie, sortieNeuve } from '@/lib/serveur/journal';
import { lireContratDomaineDe } from '@/lib/serveur/science';
import { empreinteJeton, NOM_COOKIE } from '@/lib/serveur/sessions';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const etat = vi.hoisted(() => ({
  stockage: null as Stockage | null,
  jeton: undefined as string | undefined,
  sujets: [] as string[],
  interdits: [] as string[],
  remplacerLecture: null as ((rows: SortiePourRapportChargeVolume[]) => SortiePourRapportChargeVolume[]) | null,
}));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (nom: string) => (nom === NOM_COOKIE && etat.jeton ? { name: nom, value: etat.jeton } : undefined),
  }),
}));
vi.mock('@/lib/serveur/depots', async (original) => ({
  ...(await original<typeof import('@/lib/serveur/depots')>()),
  stockageDeInstance: () => {
    if (!etat.stockage) throw new Error('Fixture sans stockage');
    return etat.stockage;
  },
}));

export const COLONNES_RAPPORT = [
  'id',
  'date',
  'debutLe',
  'distanceM',
  'dureeS',
  'rpe',
  'sport',
  'origine',
  'distincte',
  'empreinteFichier',
  'creeLe',
].sort();
const JOUR = dateDuJour(new Date());
const JETON = (id: string) => 'fixture-minimal-' + id;
const URL = 'https://example.test/api/rapport-charge-volume';

export function sortieMinimaleFixture(champs: Partial<SortieValidee> = {}): SortieValidee {
  return {
    date: JOUR,
    type: 'facile',
    sport: 'course',
    terrain: 'route',
    titre: 'PRIVATE_MINIMAL_TITLE',
    distanceM: 5000,
    dureeS: 1800,
    deniveleM: null,
    notes: 'PRIVATE_MINIMAL_NOTES',
    ressenti: 'PRIVATE_MINIMAL_FEELING',
    rpe: 6,
    ...champs,
  };
}

function demande(): Request {
  return new Request(URL, {
    method: 'POST',
    headers: {
      origin: 'https://example.test',
      'sec-fetch-site': 'same-origin',
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: 'rapport=charge-volume',
  });
}

function interdit(nom: string | symbol): never {
  etat.interdits.push(String(nom));
  throw new Error('Lecture non autorisée par la fixture de minimisation');
}

/** Garde expérimentale du test : aucun autre dépôt que session, compte, projection dédiée ne peut être appelé. */
function lecturesMinimales(stockage: Stockage): Stockage {
  return {
    ...stockage,
    lire: (action) =>
      stockage.lire((d) =>
        action(
          new Proxy(d, {
            get(depots, nom) {
              if (nom === 'sorties') {
                return new Proxy(depots.sorties, {
                  get(sorties, methode) {
                    if (methode !== 'pourRapportChargeVolumeDe') return interdit(methode);
                    return async (id: string) => {
                      etat.sujets.push(id);
                      const rows = await sorties.pourRapportChargeVolumeDe(id);
                      for (const row of rows) expect(Object.keys(row).sort()).toEqual(COLONNES_RAPPORT);
                      return etat.remplacerLecture ? etat.remplacerLecture(rows) : rows;
                    };
                  },
                });
              }
              if (nom === 'sessions' || nom === 'usagers') {
                const attendu = nom === 'sessions' ? 'parEmpreinte' : 'parId';
                return new Proxy(depots[nom], {
                  get(table, methode) {
                    if (methode !== attendu) return interdit(methode);
                    return Reflect.get(table, methode);
                  },
                });
              }
              return interdit(nom);
            },
          }) as Depots,
        ),
      ),
    transaction: async () => interdit('transaction'),
  };
}

export function suiteReportsMvp03MinimalQuery(fabrique: FabriqueStockage): void {
  describe('REPORTS-MVP-03 · projection dédiée du rapport propriétaire', () => {
    let base: StockageDeTest;
    const options = () => ({ stockage: base.stockage });
    const ouvre = async (id: string) => {
      await base.stockage.transaction((d) =>
        d.sessions.inserer({
          empreinte: empreinteJeton(JETON(id)),
          usagerId: id,
          creeLe: '2026-12-01T00:00:00.000Z',
          expireLe: '2099-01-01T00:00:00.000Z',
        }),
      );
      etat.jeton = JETON(id);
    };
    beforeEach(async () => {
      vi.stubEnv('RUNAX_ENVIRONNEMENT', 'essai');
      vi.stubEnv('RUNAX_REPORTS_ESSAI', '1');
      base = await fabrique();
      etat.stockage = lecturesMinimales(base.stockage);
      etat.jeton = undefined;
      etat.sujets = [];
      etat.interdits = [];
      etat.remplacerLecture = null;
      await insererUsagers(
        base.stockage,
        { ...usagerDeTest('min-a'), politiqueVersion: POLITIQUE_VERSION },
        { ...usagerDeTest('min-b'), politiqueVersion: POLITIQUE_VERSION },
      );
    });
    afterEach(async () => {
      vi.unstubAllEnvs();
      etat.stockage = null;
      await base.fermer();
    });

    it('projection : onze clés exactes, compte A/B isolé, Strava écartée dans le dépôt et FC réellement gardées hors projection', async () => {
      await accorderConsentement('min-a', 'sante', 'fr', options());
      const a = await creerSortie('min-a', sortieMinimaleFixture(), 'fichier', options(), {
        fcMoyenne: 163,
        fcMax: 191,
      });
      await creerSortie('min-a', sortieMinimaleFixture({ distanceM: 8000 }), 'strava', options());
      const b = await creerSortie('min-b', sortieMinimaleFixture({ distanceM: 12000 }), 'saisie', options());
      const complet = await base.stockage.lire((d) => d.sorties.deAuteur('min-a'));
      expect(complet).toHaveLength(2);
      expect(complet.find((s) => s.id === a)).toMatchObject({
        fcMoyenne: 163,
        fcMax: 191,
        titre: 'PRIVATE_MINIMAL_TITLE',
        notes: 'PRIVATE_MINIMAL_NOTES',
      });
      const [projetA, projetB] = await base.stockage.lire(
        async (d) =>
          [
            await d.sorties.pourRapportChargeVolumeDe('min-a'),
            await d.sorties.pourRapportChargeVolumeDe('min-b'),
          ] as const,
      );
      expect(projetA).toHaveLength(1);
      expect(projetB).toHaveLength(1);
      expect(projetA[0]).toMatchObject({ id: a, rpe: 6, distanceM: 5000, dureeS: 1800, origine: 'fichier' });
      expect(projetB[0]).toMatchObject({ id: b, distanceM: 12000, origine: 'saisie' });
      for (const row of [...projetA, ...projetB]) expect(Object.keys(row).sort()).toEqual(COLONNES_RAPPORT);
      expect(JSON.stringify(projetA)).not.toMatch(/PRIVATE_MINIMAL|fcMoyenne|fcMax|traceGps|strava|"auteurId"/i);
      expect(await base.stockage.lire((d) => d.sorties.pourRapportChargeVolumeDe("min-a' OR TRUE --"))).toEqual([]);
    });

    it('vraie route : seul dépôt minimal autorisé, parité du canonique, doublon mesuré retenu, Strava concurrente écartée, génération sans écriture', async () => {
      await creerSortie('min-a', sortieMinimaleFixture({ rpe: 10 }), 'strava', options());
      await creerSortie('min-a', sortieMinimaleFixture({ rpe: 7 }), 'saisie', options());
      await creerSortie(
        'min-a',
        sortieMinimaleFixture({ distanceM: 5020, dureeS: 1810, rpe: 6 }),
        'fichier',
        options(),
      );
      await creerSortie(
        'min-a',
        sortieMinimaleFixture({ date: ajouterJoursIso(JOUR, -1), distanceM: 2000, dureeS: 900, rpe: null }),
        'saisie',
        options(),
      );
      await creerSortie(
        'min-b',
        sortieMinimaleFixture({ distanceM: 23000, dureeS: 7500, rpe: 7 }),
        'saisie',
        options(),
      );
      const attendu = construireRapportChargeVolume((await lireContratDomaineDe('min-a', options())).canonique);
      const avant = await base.stockage.lire((d) => d.sorties.deAuteur('min-a'));
      await ouvre('min-a');
      const reponse = await POST(demande());
      expect(reponse.status).toBe(200);
      expect(reponse.headers.get('cache-control')).toBe('private, no-store');
      expect(reponse.headers.get('content-disposition')).toBe('attachment; filename="runax-charge-volume.json"');
      const r = await reponse.json();
      expect(r).toEqual(attendu);
      expect(r.mesures).toMatchObject([
        { valeur: 181, etat: 'partielle', couverture: { connues: 1, inconnues: 1 } },
        { valeur: 7020, etat: 'complete' },
      ]);
      expect(etat.sujets).toEqual(['min-a']);
      expect(etat.interdits).toEqual([]);
      await ouvre('min-b');
      expect((await (await POST(demande())).json()).mesures).toMatchObject([{ valeur: 875 }, { valeur: 23000 }]);
      expect(etat.sujets).toEqual(['min-a', 'min-b']);
      expect(etat.interdits).toEqual([]);
      expect(await base.stockage.lire((d) => d.sorties.deAuteur('min-a'))).toEqual(avant);
    });

    it('fichier gardé sans effort : la note écrite sur la saisie répétée compte, comme au journal, et la charge est complète', async () => {
      await creerSortie('min-a', sortieMinimaleFixture({ rpe: 7 }), 'saisie', options());
      await creerSortie('min-a', sortieMinimaleFixture({ rpe: null }), 'fichier', options());
      await ouvre('min-a');
      const r = await (await POST(demande())).json();
      expect(r).toEqual(construireRapportChargeVolume((await lireContratDomaineDe('min-a', options())).canonique));
      expect(r.mesures).toMatchObject([
        { valeur: 210, etat: 'complete', couverture: { connues: 1, inconnues: 0 } },
        { valeur: 5000, etat: 'complete' },
      ]);
    });

    it('une course hors fenêtre peut dédoublonner une course dans la fenêtre : ne pas tronquer l’historique avant la règle canonique', async () => {
      const avant = ajouterJoursIso(JOUR, -7);
      const dedans = ajouterJoursIso(JOUR, -6);
      const decalage = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Montreal', timeZoneName: 'longOffset' })
        .formatToParts(new Date(avant + 'T12:00:00Z'))
        .find((p) => p.type === 'timeZoneName')!
        .value.slice(3);
      const debut = new Date(avant + 'T23:55:00' + decalage);
      const suit = new Date(debut.getTime() + 10 * 60_000);
      // Fichier mesuré hors fenêtre prioritaire, course saisie dedans qui chevauche plus de la moitié.
      await creerSortie('min-a', sortieMinimaleFixture({ date: avant, dureeS: 1800 }), 'fichier', {
        ...options(),
        depart: { debutLe: debut.toISOString(), fuseau: 'America/Montreal' },
      });
      await creerSortie('min-a', sortieMinimaleFixture({ date: dedans, dureeS: 1800 }), 'saisie', {
        ...options(),
        depart: { debutLe: suit.toISOString(), fuseau: 'America/Montreal' },
      });
      await ouvre('min-a');
      const res = await POST(demande());
      expect(res.status).toBe(200);
      const r = await res.json();
      expect(r).toEqual(construireRapportChargeVolume((await lireContratDomaineDe('min-a', options())).canonique));
      expect(r.mesures).toMatchObject([
        { etat: 'vide', valeur: null },
        { etat: 'vide', valeur: null },
      ]);
      expect(etat.interdits).toEqual([]);
    });

    it('fixture de frontière injectée dans la projection : RPE NaN, hors bornes et distance NaN restent inconnus, jamais zéro', async () => {
      await creerSortie('min-a', sortieMinimaleFixture(), 'saisie', options());
      await creerSortie(
        'min-a',
        sortieMinimaleFixture({ date: ajouterJoursIso(JOUR, -1), distanceM: 2000 }),
        'saisie',
        options(),
      );
      await ouvre('min-a');
      etat.remplacerLecture = (rows) =>
        rows.map((row, i) => ({
          ...row,
          rpe: i === 0 ? Number.NaN : 11,
          distanceM: i === 0 ? Number.NaN : row.distanceM,
        }));
      const res = await POST(demande());
      expect(res.status).toBe(200);
      expect((await res.json()).mesures).toMatchObject([
        { etat: 'indisponible', valeur: null, couverture: { connues: 0, inconnues: 2 } },
        { etat: 'partielle', valeur: 2000, eligibleComparaison: false, couverture: { connues: 1, inconnues: 1 } },
      ]);
      expect(etat.interdits).toEqual([]);
    });

    it('distance NaN persistée en PG (null dans JSON), RPE absent : service réel s’abstient pour les deux grandeurs', async () => {
      await base.stockage.transaction((d) =>
        d.sorties.inserer(
          sortieNeuve('min-a', sortieMinimaleFixture({ distanceM: Number.NaN, rpe: null }), 'saisie', new Date()),
        ),
      );
      const rows = await base.stockage.lire((d) => d.sorties.pourRapportChargeVolumeDe('min-a'));
      expect(rows).toHaveLength(1);
      expect(rows[0]?.distanceM).toBe(base.stockage.type === 'postgres' ? Number.NaN : null);
      await ouvre('min-a');
      const res = await POST(demande());
      expect(res.status).toBe(200);
      expect((await res.json()).mesures).toMatchObject([
        { etat: 'indisponible', valeur: null, couverture: { connues: 0, inconnues: 1 } },
        { etat: 'indisponible', valeur: null, couverture: { connues: 0, inconnues: 1 } },
      ]);
      expect(etat.interdits).toEqual([]);
    });

    it('anonyme, retrait et flag fermé : aucune projection même si les sorties existent', async () => {
      await creerSortie('min-a', sortieMinimaleFixture(), 'saisie', options());
      expect((await POST(demande())).status).toBe(401);
      await ouvre('min-a');
      await base.stockage.transaction((d) => d.sessions.supprimerDe('min-a'));
      expect((await POST(demande())).status).toBe(401);
      vi.stubEnv('RUNAX_ENVIRONNEMENT', 'production');
      expect((await POST(demande())).status).toBe(404);
      expect(etat.sujets).toEqual([]);
      expect(etat.interdits).toEqual([]);
    });
  });
}
