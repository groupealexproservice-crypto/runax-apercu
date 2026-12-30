import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/mon-espace/export/lisible/route';
import type { TraceStockee } from '@/lib/domain/trace-stockee';
import { ExportLisibleIncompatible, rendreExportLisible } from '@/lib/export/lisible';
import { champsExportLisible } from '@/lib/i18n/textes/export-lisible';
import { exporterDonnees } from '@/lib/serveur/comptes';
import { retirerConsentement } from '@/lib/serveur/consentements';
import type { Stockage } from '@/lib/serveur/depots';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import { creerSortie } from '@/lib/serveur/journal';
import type { Donnees } from '@/lib/serveur/modele';
import { creerMagasin, NOM_FICHIER } from '@/lib/serveur/stockage';
import { genererDonneesFictives } from '../../scripts/donnees-fictives';

const session = vi.hoisted(() => ({
  usager: null as { id: string } | null,
  stockage: null as Stockage | null,
  nouvelleCle: false,
  tracePrimitive: false,
  causesFin: false,
}));

vi.mock('@/lib/serveur/vue', () => ({ usagerConnecte: async () => session.usager }));
vi.mock('@/lib/serveur/comptes', async (original) => {
  const comptes = await original<typeof import('@/lib/serveur/comptes')>();
  return {
    ...comptes,
    async exporterDonnees(id: string) {
      const rapport = await comptes.exporterDonnees(id, {
        stockage: session.stockage!,
        maintenant: new Date('2026-12-29T12:00:00Z'),
      });
      if (session.nouvelleCle) return { ...rapport, champInconnu: 'marqueur-confidentiel' };
      if (session.tracePrimitive) {
        const sorties = rapport.sorties as Record<string, unknown>[];
        return { ...rapport, sorties: [{ ...sorties[0], traceGps: TRACE_PRIMITIVE }, ...sorties.slice(1)] };
      }
      if (session.causesFin) {
        // La base L-06 précède le contrat qui expose la cause de fin.
        const [accord] = rapport.consentements as Record<string, unknown>[];
        return {
          ...rapport,
          consentements: ['renouvellement', 'retrait', null].map((causeFin) => ({
            ...accord,
            retireLe: '2026-12-28T12:00:00Z',
            causeFin,
          })),
        };
      }
      return rapport;
    },
  };
});

const exporte = (langue: 'fr' | 'en', parametres = '') =>
  GET(new Request(`http://localhost/mon-espace/export/lisible?lang=${langue}${parametres}`));
const MARQUEUR = 'Note fictive <balise> & guillemets "privés"';
const SECRET = 'secret-de-fixture-a-ne-pas-exporter';
const TRACE_PRIMITIVE = 'trace-fictive-hors-format';
const TRACE_CANONIQUE = {
  v: 1,
  w: 1000,
  h: 600,
  pts: [
    [80, 60],
    [120, 96],
    [180, 170],
  ],
  coupes: [2],
} satisfies TraceStockee;

function verifierLibelles(valeur: unknown, manquants: Set<string>): void {
  if (Array.isArray(valeur)) {
    valeur.forEach((element) => verifierLibelles(element, manquants));
  } else if (valeur !== null && typeof valeur === 'object') {
    for (const [cle, contenu] of Object.entries(valeur)) {
      const libelles = champsExportLisible[cle as keyof typeof champsExportLisible];
      if (!Object.hasOwn(champsExportLisible, cle) || !libelles.every((libelle) => libelle.length > 0)) {
        manquants.add(cle);
      }
      verifierLibelles(contenu, manquants);
    }
  }
}

export function suiteExportLisible(
  preparer: (donnees: Donnees) => Promise<{ stockage: Stockage; fermer: () => Promise<void> }>,
  stockage: 'json' | 'postgres',
): void {
  const donnees = genererDonneesFictives(5);
  const [equipe, , coach, proprietaire, autre] = donnees.usagers;
  if (!equipe || !coach || !proprietaire || !autre) throw new Error('Fixture de comptes incomplète.');
  const sortie = donnees.sorties.find((s) => s.auteurId === proprietaire.id && s.fcMoyenne === null);
  if (!sortie) throw new Error('Aucune sortie fictive sans fréquence.');
  const sortieId = sortie.id;
  sortie.notes = MARQUEUR;
  proprietaire.secondFacteurSecret = SECRET;
  proprietaire.secondFacteurCodes = SECRET;
  if (donnees.jetons?.[0]) donnees.jetons[0].empreinte = SECRET;
  if (donnees.sessions[0]) donnees.sessions[0].empreinte = SECRET;
  describe('L-06 · export lisible des comptes fictifs', () => {
    let fermer: (() => Promise<void>) | undefined;

    beforeEach(async () => {
      const service = await preparer(structuredClone(donnees));
      session.stockage = service.stockage;
      session.usager = proprietaire;
      session.nouvelleCle = false;
      session.tracePrimitive = false;
      session.causesFin = false;
      fermer = service.fermer;
    });

    afterEach(async () => {
      session.usager = null;
      session.stockage = null;
      await fermer?.();
      fermer = undefined;
    });
    it.each(['fr', 'en'] as const)('rend le contrat complet dans la langue %s', async (langue) => {
      const projections = await Promise.all(
        donnees.usagers.map(
          async (usager) => JSON.parse(JSON.stringify(await exporterDonnees(usager.id))) as Record<string, unknown>,
        ),
      );
      const manquants = new Set<string>();
      projections.forEach((projection) => verifierLibelles(projection, manquants));
      expect([...manquants].sort(), 'Clés sans libellé').toEqual([]);
      for (const json of projections) {
        expect(rendreExportLisible(json, langue)).toContain(`<html lang="${langue}-CA">`);
      }
      const reponse = await exporte(langue);
      const html = await reponse.text();
      expect(reponse.status).toBe(200);
      expect(reponse.headers.get('content-type')).toBe('text/html; charset=utf-8');
      expect(reponse.headers.get('cache-control')).toBe('private, no-store');
      expect(reponse.headers.get('content-disposition')).toMatch(/^attachment; filename="runax-.+\.html"$/);
      expect(reponse.headers.get('content-security-policy')).toContain("default-src 'none'");
      expect(html).toContain('Note fictive &lt;balise&gt; &amp; guillemets &quot;privés&quot;');
      expect(html).toContain(proprietaire.courriel);
      expect(html).not.toContain(autre.courriel);
      expect(html).not.toContain(SECRET);
      expect(html).not.toMatch(/data-cle="(?:latitude|longitude|motDePasse|secondFacteurSecret|jetons|sessions)"/);
      expect(html).toContain('data-etat="nul"');
      expect(html).toContain(langue === 'fr' ? 'Aucune mesure exportée' : 'No measurement exported');
    });

    it.each(['fr', 'en'] as const)(
      'refuse l’accès à la copie d’autrui en %s, même pour le coach ou l’équipe',
      async (langue) => {
        for (const acteur of [coach, autre, equipe]) {
          session.usager = acteur;
          const requeteIndue = await exporte(langue, '&usagerId=' + encodeURIComponent(proprietaire.id));
          expect(requeteIndue.status).toBe(400);
          expect(await requeteIndue.text()).not.toContain(proprietaire.courriel);
          const copiePropre = await exporte(langue);
          expect(copiePropre.status).toBe(200);
          const html = await copiePropre.text();
          expect(html).toContain(acteur.courriel);
          expect(html).not.toContain(proprietaire.courriel);
          expect(html).not.toContain('Note fictive &lt;balise&gt;');
        }
        session.usager = null;
        const visiteur = await exporte(langue);
        expect(visiteur.status).toBe(401);
        expect(visiteur.headers.get('cache-control')).toBe('private, no-store');
        expect(await visiteur.text()).not.toContain(proprietaire.courriel);
      },
    );

    it('produit la même projection que le fichier JSON semé avec les mêmes données', async () => {
      const dossier = await mkdtemp(join(tmpdir(), 'runax-export-reference-'));
      try {
        await writeFile(join(dossier, NOM_FICHIER), JSON.stringify(donnees));
        const comptes = await vi.importActual<typeof import('@/lib/serveur/comptes')>('@/lib/serveur/comptes');
        const reference = await comptes.exporterDonnees(proprietaire.id, {
          stockage: creerStockageJson(creerMagasin(dossier)),
          maintenant: new Date('2026-12-29T12:00:00Z'),
        });
        const reelle = await exporterDonnees(proprietaire.id);
        expect(JSON.parse(JSON.stringify(reelle))).toEqual(JSON.parse(JSON.stringify(reference)));
      } finally {
        await rm(dossier, { recursive: true, force: true });
      }
    });

    it('reflète le retrait des accords de santé et de récupération sur les deux langues', async () => {
      const options = { stockage: session.stockage!, maintenant: new Date('2026-12-29T12:01:00Z') };
      await creerSortie(
        proprietaire.id,
        {
          date: '2026-12-28',
          titre: 'Sortie fictive avec mesure',
          type: 'facile',
          sport: 'course',
          terrain: 'route',
          distanceM: 4300,
          dureeS: 1540,
          deniveleM: null,
          notes: '',
          ressenti: '',
          rpe: null,
        },
        'fichier',
        options,
        { fcMoyenne: 144, fcMax: 166 },
      );
      const avant = await exporterDonnees(proprietaire.id);
      expect(avant.bilansRecuperation).not.toEqual([]);
      expect((avant.sorties as { fcMoyenne: number | null }[]).some((sortie) => sortie.fcMoyenne !== null)).toBe(true);
      expect(await retirerConsentement(proprietaire.id, 'sante', options)).toBe(true);
      expect(await retirerConsentement(proprietaire.id, 'recuperation', options)).toBe(true);
      for (const langue of ['fr', 'en'] as const) {
        const copie = await exporte(langue);
        expect(copie.status).toBe(200);
        const html = await copie.text();
        expect(html).toContain('<section data-cle="bilansRecuperation">');
        expect(html).toContain(langue === 'fr' ? 'accord de santé manquant' : 'health consent missing');
        expect(html).toContain(langue === 'fr' ? 'accord de récupération manquant' : 'recovery consent missing');
        expect(html).not.toMatch(/data-cle="fc(?:Moyenne|Max)"><dt>[^<]+<\/dt><dd><span/);
      }
      expect((await exporterDonnees(proprietaire.id)).bilansRecuperation).toEqual([]);
    });

    it('ferme la réponse entière lorsque la projection contient une nouvelle clé non libellée', async () => {
      session.nouvelleCle = true;
      const reponse = await exporte('fr');
      expect(reponse.status).toBe(503);
      const corps = await reponse.text();
      expect(corps).not.toMatch(/champInconnu|marqueur-confidentiel|Note fictive/);
    });

    it('affiche les trois causes de fin du contrat stable dans les deux langues', async () => {
      session.causesFin = true;
      for (const [langue, renouvellement, retrait, inconnue] of [
        ['fr', 'Renouvellement (renouvellement)', 'Retrait explicite (retrait)', 'Cause inconnue'],
        ['en', 'Renewal (renouvellement)', 'Explicit withdrawal (retrait)', 'Unknown cause'],
      ] as const) {
        const reponse = await exporte(langue);
        expect(reponse.status, langue).toBe(200);
        const html = await reponse.text();
        for (const valeur of [renouvellement, retrait, inconnue]) expect(html).toContain(valeur);
      }
    });

    it.each([
      ['primitive', TRACE_PRIMITIVE],
      ['propriété supplémentaire', { ...TRACE_CANONIQUE, note: 'champ-fictif-de-trace' }],
      [
        'points malformés',
        {
          ...TRACE_CANONIQUE,
          pts: [
            [80, 60],
            [-1, 96],
            [180, 170],
          ],
        },
      ],
    ])('refuse une trace %s en FR et EN sans produire de copie partielle', async (description, trace) => {
      const mettreEnBase = () =>
        session.stockage!.transaction((d) => d.sorties.definirTrace(sortieId, trace as unknown as TraceStockee));
      if (description === 'primitive' && stockage === 'postgres') {
        await expect(mettreEnBase()).rejects.toMatchObject({ constraint: 'sorties_trace_gps_json_check' });
        // PostgreSQL refuse la primitive au stockage ; vérifier aussi le dernier garde sur la projection.
        session.tracePrimitive = true;
      } else {
        await mettreEnBase();
      }
      for (const langue of ['fr', 'en'] as const) {
        const reponse = await exporte(langue);
        expect(reponse.status, langue).toBe(503);
        expect(reponse.headers.get('content-disposition')).toBeNull();
        expect(reponse.headers.get('cache-control')).toBe('private, no-store');
        expect(await reponse.text()).not.toMatch(/trace-fictive-hors-format|champ-fictif-de-trace|Note fictive/);
      }
    });

    it('rend les points et coupures d’un dessin valide, sans altérer la projection JSON', async () => {
      await session.stockage!.transaction((d) => d.sorties.definirTrace(sortieId, TRACE_CANONIQUE));
      for (const langue of ['fr', 'en'] as const) {
        const reponse = await exporte(langue);
        expect(reponse.status, langue).toBe(200);
        const html = await reponse.text();
        expect(html).toContain('data-cle="pts"');
        expect(html).toContain('data-cle="coupes"');
        expect(html).toContain('<span class="valeur">180</span>');
      }
      const json = await exporterDonnees(proprietaire.id);
      expect(json.sorties).toEqual(expect.arrayContaining([expect.objectContaining({ traceGps: TRACE_CANONIQUE })]));
    });
  });
}

export function suiteStructureExportLisible(): void {
  it('« avant » et « après » : deux périodes dans un rapport, deux allures dans un écart proposé', () => {
    const donnees = {
      performanceLab: { rapports: [{ contenu: { blocs: { avant: 1, apres: 2 } } }] },
      plansEnregistres: [{ ecartsAllure: [{ seances: [{ avant: 3, apres: 4 }] }] }],
    };
    const lus = (langue: 'fr' | 'en') =>
      [...rendreExportLisible(donnees, langue).matchAll(/<dt>([^<]*)<\/dt><dd><span class="valeur">(\d)</g)].map(
        ([, nom, valeur]) => `${valeur} ${nom}`,
      );
    expect(lus('fr')).toEqual([
      '1 Période d’avant',
      '2 Période du rapport',
      '3 Allures avant (s/km)',
      '4 Allures après (s/km)',
    ]);
    expect(lus('en')).toEqual([
      '1 Period before',
      '2 Period of the report',
      '3 Paces before (s/km)',
      '4 Paces after (s/km)',
    ]);
  });

  it('refuse une nouvelle clé imbriquée, les propriétés héritées et un tracé hors format', () => {
    for (const donnees of [
      { pilotage: { latitude: 45.5 } },
      { compte: JSON.parse('{"__proto__":"fictif"}') as object },
      { sorties: [{ traceGps: { pts: [[45.5, -73.5]] } }] },
      { sorties: [{ traceGps: 42 }] },
      { sorties: [{ traceGps: true }] },
      { consentements: [{ causeFin: 'hors-contrat' }] },
    ]) {
      expect(() => rendreExportLisible(donnees, 'fr')).toThrow(ExportLisibleIncompatible);
      expect(() => rendreExportLisible(donnees, 'en')).toThrow(ExportLisibleIncompatible);
    }
  });
}
