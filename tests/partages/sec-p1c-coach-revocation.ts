import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Stockage, OptionsStockage } from '@/lib/serveur/depots';
import type { SortieValidee } from '@/lib/domain/sorties';
import { dateDuJour, ajouterJoursIso } from '@/lib/domain/validation';
import type { FabriqueStockage, StockageDeTest } from './stockages';
import { insererUsagers, usagerDeTest } from './stockages';

const A = 'p1c-athlete-a';
const B = 'p1c-athlete-b';
const C = 'p1c-coach-c';
const D = 'p1c-coach-d';
const E = 'p1c-equipe';
const AFF = 'p1c-aff-a';
const AUTRE = 'p1c-aff-b';
const SIGNAL = 'Le ressenti ou les notes citent une douleur, une blessure, une tendinite ou un épuisement.';
const TITRE = 'Sortie fictive P1C A';
const SOMMEIL = '7 h 13';
const ABSENT = 'SEC-P1C-NOT-FOUND';
const RECHARGE = 'SEC-P1C-RECHARGER';
const ANCIENNE = 'Sortie fictive P1C d’avant le suivi';

const etat = vi.hoisted(() => ({
  stockage: null as Stockage | null,
  maintenant: new Date(),
  acteur: '',
  apresListe: null as (() => Promise<void>) | null,
  apresDetail: null as (() => Promise<void>) | null,
  apresBilans: null as (() => Promise<void>) | null,
  apresPoste: null as (() => Promise<void>) | null,
  apresCourse: null as (() => Promise<void>) | null,
  apresEnsemble: null as (() => Promise<void>) | null,
  apresAlertes: null as (() => Promise<void>) | null,
}));

// Les lectures et écritures métier restent réelles. Seuls le contexte de requête et les deux barrières sont injectés.
vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }));
vi.mock('@/lib/i18n/serveur', () => ({
  langueDeLaRequete: async () => 'fr',
  adresseDansLaLangue: async (href: string) => href,
}));
vi.mock('@/lib/serveur/vue', () => ({
  exigerUsager: async () => ({ id: etat.acteur }),
  usagerCourant: async () => ({ id: etat.acteur }),
}));
vi.mock('next/navigation', async (original) => ({
  ...(await original<typeof import('next/navigation')>()),
  usePathname: () => '/',
  notFound: () => {
    throw new Error('SEC-P1C-NOT-FOUND');
  },
  redirect: () => {
    throw new Error('SEC-P1C-RECHARGER');
  },
}));
vi.mock('@/lib/serveur/depots', async (original) => {
  const reel = await original<typeof import('@/lib/serveur/depots')>();
  return {
    ...reel,
    stockageDe: (options?: OptionsStockage) => options?.stockage ?? etat.stockage ?? reel.stockageDe(options),
    maintenantDe: (options?: OptionsStockage) => options?.maintenant ?? etat.maintenant,
  };
});
vi.mock('@/lib/serveur/coaching', async (original) => {
  const reel = await original<typeof import('@/lib/serveur/coaching')>();
  return {
    ...reel,
    athletesDeCoach: async (...args: Parameters<typeof reel.athletesDeCoach>) => {
      const resultat = await reel.athletesDeCoach(...args);
      const suite = etat.apresListe;
      etat.apresListe = null;
      if (suite) await suite();
      return resultat;
    },
    espaceCoachPour: async (...args: Parameters<typeof reel.espaceCoachPour>) => {
      const resultat = await reel.espaceCoachPour(...args);
      const suite = etat.apresDetail;
      etat.apresDetail = null;
      if (suite) await suite();
      return resultat;
    },
  };
});

vi.mock('@/lib/serveur/recuperation', async (original) => {
  const reel = await original<typeof import('@/lib/serveur/recuperation')>();
  return {
    ...reel,
    bilansPourCoach: async (...args: Parameters<typeof reel.bilansPourCoach>) => {
      const resultat = await reel.bilansPourCoach(...args);
      const suite = etat.apresBilans;
      etat.apresBilans = null;
      if (suite) await suite();
      return resultat;
    },
  };
});
vi.mock('@/lib/serveur/journal', async (original) => {
  const reel = await original<typeof import('@/lib/serveur/journal')>();
  return {
    ...reel,
    ensemblePourCoach: async (...args: Parameters<typeof reel.ensemblePourCoach>) => {
      const resultat = await reel.ensemblePourCoach(...args);
      const suite = etat.apresEnsemble;
      etat.apresEnsemble = null;
      if (suite) await suite();
      return resultat;
    },
  };
});
vi.mock('@/lib/serveur/pilotage', async (original) => {
  const reel = await original<typeof import('@/lib/serveur/pilotage')>();
  return {
    ...reel,
    alertesDesAthletes: async (...args: Parameters<typeof reel.alertesDesAthletes>) => {
      const resultat = await reel.alertesDesAthletes(...args);
      const suite = etat.apresAlertes;
      etat.apresAlertes = null;
      if (suite) await suite();
      return resultat;
    },
    postePourCoach: async (...args: Parameters<typeof reel.postePourCoach>) => {
      const resultat = await reel.postePourCoach(...args);
      const suite = etat.apresPoste;
      etat.apresPoste = null;
      if (suite) await suite();
      return resultat;
    },
  };
});
vi.mock('@/lib/serveur/performance-lab', async (original) => {
  const reel = await original<typeof import('@/lib/serveur/performance-lab')>();
  return {
    ...reel,
    coursePourCoach: async (...args: Parameters<typeof reel.coursePourCoach>) => {
      const resultat = await reel.coursePourCoach(...args);
      const suite = etat.apresCourse;
      etat.apresCourse = null;
      if (suite) await suite();
      return resultat;
    },
  };
});

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const { default: Dashboard } = await import('@/app/mon-espace/coach/page');
const { default: Detail } = await import('@/app/mon-espace/coach/athletes/[id]/page');
const {
  athletesDeCoach,
  definirPartagesSuivi,
  espaceCoachPour,
  terminerMonCoaching,
  retirerRoleCoach,
  enregistrerProgramme,
} = await import('@/lib/serveur/coaching');
const { journalPourCoach, creerSortie, sortiePourLecteur } = await import('@/lib/serveur/journal');
const { accorderConsentement, retirerConsentement } = await import('@/lib/serveur/consentements');
const { enregistrerBilanDuJour, bilansPourCoach } = await import('@/lib/serveur/recuperation');
const { posteDe, deciderAlerte, postePourCoach } = await import('@/lib/serveur/pilotage');

async function rendre(page: () => Promise<ReactNode>): Promise<string> {
  try {
    return renderToStaticMarkup(
      createElement(FournisseurLangue, { langue: 'fr', langues: ['fr', 'en'] }, await page()),
    ).replace(/[\u00a0\u202f]/g, ' ');
  } catch (erreur) {
    if (erreur instanceof Error && [ABSENT, RECHARGE].includes(erreur.message)) return erreur.message;
    throw erreur;
  }
}
const dashboard = () => rendre(() => Dashboard({ searchParams: Promise.resolve({ athlete: AFF }) }));
const detail = (id = AFF) =>
  rendre(() => Detail({ params: Promise.resolve({ id }), searchParams: Promise.resolve({}) }));

export function suiteSecP1cCoachRevocation(fabrique: FabriqueStockage, testerCoursePg = false): void {
  describe('SEC-P1-C — accès après fin de suivi ou rôle coach', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    let alerte: string;
    let jour: string;
    const opts = () => ({ stockage, maintenant: etat.maintenant });
    const retirer = (mode: 'affectation' | 'role') =>
      mode === 'affectation'
        ? terminerMonCoaching(A, AFF, opts())
        : retirerRoleCoach({ usagerId: E, estAdmin: true }, C, opts());

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      etat.stockage = stockage;
      etat.acteur = C;
      jour = dateDuJour(new Date());
      etat.maintenant = new Date(jour + 'T17:00:00.000Z');
      etat.apresListe = etat.apresDetail = etat.apresBilans = etat.apresPoste = etat.apresCourse = null;
      etat.apresEnsemble = etat.apresAlertes = null;
      await insererUsagers(stockage, ...[A, B, C, D, E].map((id) => usagerDeTest(id)));
      const avant = ajouterJoursIso(jour, -4) + 'T17:00:00.000Z';
      await stockage.transaction(async (d) => {
        for (const [coachId, athleteId, id] of [
          [C, A, AFF],
          [D, B, AUTRE],
        ] as const) {
          await d.coachs.inserer({ usagerId: coachId, accordeLe: avant, accordeParId: E });
          await d.affectations.inserer({
            id,
            coachId,
            athleteId,
            statut: 'active',
            proposeeLe: avant,
            proposeeParId: E,
            repondueLe: avant,
            termineeLe: null,
          });
        }
      });
      const course: SortieValidee = {
        date: jour,
        type: 'facile',
        sport: 'course',
        terrain: 'route',
        titre: TITRE,
        distanceM: 5000,
        dureeS: 1800,
        deniveleM: null,
        notes: 'Douleur fictive P1C.',
        ressenti: '',
        rpe: 8,
      };
      for (const id of [A, B]) {
        await accorderConsentement(id, 'recuperation', 'fr', { stockage, maintenant: new Date(avant) });
        for (const recul of [2, 1, 0]) {
          await enregistrerBilanDuJour(
            id,
            { fatigue: 5, sommeilMin: id === A ? 433 : 481, qualiteSommeil: 1, note: 'Note synthétique non affichée.' },
            { stockage, maintenant: new Date(ajouterJoursIso(jour, -recul) + 'T17:00:00.000Z') },
          );
        }
        await creerSortie(id, { ...course, titre: id === A ? TITRE : 'Sortie fictive P1C B' }, 'saisie', opts());
      }
      alerte = (await posteDe(A, opts())).alertes.find((a) => a.affectationId && a.code === 'mots-cles')?.id ?? '';
      expect(alerte).not.toBe('');
      expect((await journalPourCoach(C, A, opts()))?.[0]?.titre).toBe(TITRE);
      expect(await journalPourCoach(C, B, opts())).toBeNull();
      expect(await espaceCoachPour(C, AUTRE, opts())).toBeNull();
      expect(await dashboard()).toContain(SOMMEIL);
      expect(await detail()).toContain(SIGNAL);
    });
    afterEach(async () => {
      etat.stockage = null;
      etat.apresListe = etat.apresDetail = etat.apresBilans = etat.apresPoste = etat.apresCourse = null;
      etat.apresEnsemble = etat.apresAlertes = null;
      await base.fermer();
    });

    for (const mode of ['affectation', 'role'] as const) {
      it('journal : retrait de ' + mode + ' entre garde et seconde lecture', async () => {
        let lectures = 0;
        let retraitAvantLecture = false;
        const barriere: Stockage = {
          ...stockage,
          lire: async (action) => {
            lectures++;
            if (lectures === 2) {
              await retirer(mode);
              retraitAvantLecture = true;
            }
            return stockage.lire(action);
          },
        };
        const resultat = await journalPourCoach(C, A, { stockage: barriere });
        if (retraitAvantLecture) {
          // Le retrait a réellement été commis AVANT la lecture des sorties, pas après une réponse déjà rendue.
          expect(resultat).toBeNull();
        } else {
          // Une lecture atomique peut avoir été entière avant le retrait ; on n'exige pas de rétracter cette réponse.
          expect(lectures).toBe(1);
          expect(resultat?.[0]?.titre).toBe(TITRE);
          await retirer(mode);
        }
        expect(await journalPourCoach(C, A, opts())).toBeNull();
        expect((await journalPourCoach(D, B, opts()))?.[0]?.titre).toBe('Sortie fictive P1C B');
      });

      it('dashboard : retrait de ' + mode + ' après liste autorisée et avant lecture santé', async () => {
        const barriere = vi.fn(() => retirer(mode));
        etat.apresListe = barriere;
        const html = await dashboard();
        expect(barriere).toHaveBeenCalledOnce();
        expect(html).not.toContain(SOMMEIL);
        expect(html).not.toContain(TITRE);
        expect(await dashboard()).not.toContain(SOMMEIL);
      });

      it('détail : retrait de ' + mode + ' après garde et avant poste de pilotage', async () => {
        const barriere = vi.fn(() => retirer(mode));
        etat.apresDetail = barriere;
        const html = await detail();
        expect(barriere).toHaveBeenCalledOnce();
        expect(html).not.toContain(SIGNAL);
        expect(html).not.toContain(alerte);
        expect(await detail()).toBe(ABSENT);
      });

      it('actions anciennes après ' + mode + ' : refus et isolement, accord santé distinct', async () => {
        const sortie = (await journalPourCoach(C, A, opts()))?.[0]?.id ?? '';
        expect(sortie).not.toBe('');
        await retirer(mode);
        expect(await sortiePourLecteur({ id: C, estAdmin: false }, sortie, opts())).toBeNull();
        expect(await espaceCoachPour(C, AFF, opts())).toBeNull();
        expect(await athletesDeCoach(C, opts())).toEqual([]);
        expect(await detail()).toBe(ABSENT);
        await expect(deciderAlerte(C, alerte, 'validee', '', opts())).rejects.toThrow();
        await expect(
          enregistrerProgramme(C, AFF, { titre: 'Programme fictif', contenu: 'Footing fictif' }, opts()),
        ).rejects.toThrow();
        expect((await stockage.lire((d) => d.messagesCoach.duFil(A, C))).length).toBe(0);
        expect((await posteDe(A, opts())).alertes.find((a) => a.id === alerte)?.code).toBe('mots-cles');
        expect((await journalPourCoach(D, B, opts()))?.[0]?.titre).toBe('Sortie fictive P1C B');
        etat.acteur = D;
        expect(await detail(AUTRE)).toContain(SIGNAL);
      });
    }
    it('point de contrôle final dashboard après collecte autorisée, avant rendu', async () => {
      const barriere = vi.fn(() => retirer('affectation'));
      etat.apresBilans = barriere;
      const html = await dashboard();
      expect(barriere).toHaveBeenCalledOnce();
      expect(html).not.toContain(SOMMEIL);
      expect(html).not.toContain(TITRE);
      expect(html).not.toContain(SIGNAL);
    });
    it('point de contrôle final détail après collecte autorisée, avant rendu', async () => {
      const barriere = vi.fn(() => retirer('role'));
      etat.apresPoste = barriere;
      expect(await detail()).toBe(ABSENT);
      expect(barriere).toHaveBeenCalledOnce();
    });
    describe('un choix de l’athlète change pendant la consultation', () => {
      const partager = (...categories: string[]) => definirPartagesSuivi(A, AFF, categories, opts());
      const retirerAccord = async () => void (await retirerConsentement(A, 'recuperation', opts()));
      const vue = { dashboard: () => dashboard(), detail: () => detail() };
      /** Une sortie et un test d'avant ce suivi : lisibles seulement si l'athlète les partage. */
      beforeEach(async () => {
        await stockage.transaction(async (d) => {
          const modele = (await d.sorties.deAuteur(A))[0]!;
          // Une autre distance : une copie exacte serait la même sortie, que la page ne nomme qu'une fois.
          const autre = { ...modele, id: 'p1c-ancienne', titre: ANCIENNE, distanceM: 8000 };
          await d.sorties.inserer({ ...autre, affectationId: null, notes: '' });
          await d.labTests.inserer({
            id: 'p1c-test-ancien',
            usagerId: A,
            protocole: '10km',
            contexte: '',
            date: ajouterJoursIso(jour, -30),
            distanceM: 10_000,
            dureeS: 3333,
            valideHumain: false,
            saisiLe: ajouterJoursIso(jour, -30) + 'T17:00:00.000Z',
            affectationId: null,
          });
        });
      });
      const CAS = [
        ['liste', 'dashboard', 'apresBilans', ['journal'], () => partager(), ANCIENNE],
        ['liste', 'dashboard', 'apresBilans', [], retirerAccord, SOMMEIL],
        ['suivi', 'detail', 'apresCourse', ['tests'], () => partager(), '55:33'],
        ['suivi', 'detail', 'apresCourse', [], retirerAccord, SIGNAL],
      ] as const;
      for (const [page, rendu, moment, categories, retrait, secret] of CAS) {
        it(`${page} : ${categories[0] ?? 'accord de récupération'} retiré après sa lecture, avant la réponse`, async () => {
          await partager(...categories);
          expect(await vue[rendu]()).toContain(secret);
          const barriere = vi.fn(retrait);
          etat[moment] = barriere;
          const pendant = await vue[rendu]();
          // Les deux pages relisent dans la même réponse : la donnée encore autorisée reste,
          // la donnée retirée est absente. Un rechargement ne prouverait pas cette absence.
          expect(pendant).not.toBe(RECHARGE);
          expect(pendant).not.toBe(ABSENT);
          if (rendu === 'detail') expect(pendant).toContain('Suivi de test-p1c-athlete-a');
          else {
            // Le titre de page ne suffit pas : la ligne de A doit rester, avec ce qui est encore autorisé.
            expect(pendant).toContain('test-p1c-athlete-a');
            expect(pendant).toContain(TITRE);
            if (secret === ANCIENNE) {
              expect(pendant).toContain(SOMMEIL);
              expect(pendant).not.toContain('8,00 km');
            } else {
              expect(pendant).not.toContain(SIGNAL);
            }
          }
          expect(pendant).not.toContain(secret);
          expect(barriere).toHaveBeenCalledOnce();
          const relu = await vue[rendu]();
          expect(relu).not.toContain(secret);
          if (rendu === 'dashboard') {
            expect(relu).toContain('test-p1c-athlete-a');
            expect(relu).toContain(TITRE);
          }
        });
      }
      it('partage donné puis retiré pendant la même consultation : rien n’en reste', async () => {
        etat.apresListe = () => partager('journal');
        etat.apresBilans = () => partager();
        const pendant = await dashboard();
        expect(pendant).toContain('test-p1c-athlete-a');
        expect(pendant).toContain(TITRE);
        expect(pendant).toContain(SOMMEIL);
        expect(pendant).not.toContain(ANCIENNE);
        expect(pendant).not.toContain('8,00 km');
        const relu = await dashboard();
        expect(relu).toContain('test-p1c-athlete-a');
        expect(relu).not.toContain(ANCIENNE);
        expect(relu).not.toContain('8,00 km');
      });
      it('sans changement, la page se rend normalement', async () => {
        await partager('journal', 'tests');
        expect(await dashboard()).toContain(ANCIENNE);
        expect(await detail()).toContain('55:33');
      });
    });
    describe('la vue d’ensemble : un autre athlète que la personne ouverte change ses choix pendant la consultation', () => {
      const [F, AFF_F, TOTAL] = ['p1c-athlete-f', 'p1c-aff-f', '43,21 km'];
      const partager = (...categories: string[]) => definirPartagesSuivi(F, AFF_F, categories, opts());
      /** La ligne de cette personne dans le tableau de la vue d'ensemble, sans balises. */
      const ligne = async (): Promise<string> => {
        const html = await dashboard();
        const [rangee = html] = html.match(/<tr>(?:(?!<\/tr>).)*test-p1c-athlete-f.*?<\/tr>/) ?? [];
        return rangee.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
      };
      /** Suivi par le même coach. Une longue sortie d'avant ce suivi, lisible seulement si elle est partagée, et une alerte. */
      beforeEach(async () => {
        await insererUsagers(stockage, usagerDeTest(F));
        const avant = ajouterJoursIso(jour, -4) + 'T17:00:00.000Z';
        await stockage.transaction(async (d) => {
          const suivi = (await d.affectations.parId(AFF))!;
          await d.affectations.inserer({ ...suivi, id: AFF_F, athleteId: F });
          const modele = (await d.sorties.deAuteur(A))[0]!;
          const ancienne = { id: 'p1c-ancienne-f', auteurId: F, distanceM: 43_210, date: ajouterJoursIso(jour, -5) };
          await d.sorties.inserer({ ...modele, ...ancienne, notes: '', affectationId: null });
        });
        await accorderConsentement(F, 'recuperation', 'fr', { stockage, maintenant: new Date(avant) });
        const course = { ...{ date: jour, type: 'facile', sport: 'course', terrain: 'route' }, titre: 'Fictive P1C F' };
        const effort = {
          distanceM: 1000,
          dureeS: 400,
          deniveleM: null,
          notes: 'Douleur fictive.',
          ressenti: '',
          rpe: 8,
        };
        await creerSortie(F, { ...course, ...effort } as SortieValidee, 'saisie', opts());
        await posteDe(F, opts());
        await partager('journal');
        expect(await ligne()).toMatch(/^\|test-p1c-athlete-f\|1\|44,21 km\|/);
      });
      const retirerAccord = async () => void (await retirerConsentement(F, 'recuperation', opts()));
      const RETRAITS = [
        ['journal', 'apresEnsemble', () => partager()],
        ['accord de récupération', 'apresAlertes', retirerAccord],
        ['suivi', 'apresAlertes', () => terminerMonCoaching(F, AFF_F, opts())],
      ] as const;
      /** Ligne du tableau pour ce pseudo. Chaîne vide si la ligne manque : l'appelant doit alors l'exiger ou l'interdire. */
      const rangeeDe = (html: string, pseudo: string): string => {
        const [rangee = ''] = html.match(new RegExp(`<tr>(?:(?!</tr>).)*${pseudo}.*?</tr>`)) ?? [];
        return rangee.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
      };
      const presenceDeA = (html: string) => {
        expect(html).toContain('test-p1c-athlete-a');
        expect(html).toContain(TITRE);
        expect(html).toContain(SOMMEIL);
        expect(html).toMatch(/id="resume-titre">test-p1c-athlete-a</);
      };
      const ligneDeA = (html: string) => {
        presenceDeA(html);
        const rangee = rangeeDe(html, 'test-p1c-athlete-a');
        expect(rangee).toMatch(/^\|test-p1c-athlete-a\|/);
        return rangee;
      };
      it.each(RETRAITS)(
        '%s retiré après sa lecture, avant la réponse : tout est relu',
        async (quoi, moment, retrait) => {
          const barriere = vi.fn(retrait);
          etat[moment] = barriere;
          const pendant = await dashboard();
          expect(pendant).not.toBe(RECHARGE);
          expect(pendant).not.toBe(ABSENT);
          if (quoi === 'suivi') presenceDeA(pendant);
          else ligneDeA(pendant);
          expect(barriere).toHaveBeenCalledOnce();
          if (quoi === 'suivi') {
            // Ligne absente : une extraction vide ne doit pas faire passer `not.toMatch`.
            expect(pendant).not.toContain('test-p1c-athlete-f');
            expect(pendant).not.toContain('44,21 km');
            expect(pendant).not.toContain(TOTAL);
            expect(pendant).not.toContain('43,21');
            expect(rangeeDe(pendant, 'test-p1c-athlete-f')).toBe('');
          } else {
            const rangee = rangeeDe(pendant, 'test-p1c-athlete-f');
            expect(rangee).toMatch(/^\|test-p1c-athlete-f\|/);
            expect(rangee).not.toMatch(/^\|test-p1c-athlete-f\|1\|44,21 km\|/);
            if (quoi === 'journal') {
              expect(pendant).not.toContain('44,21 km');
              expect(pendant).not.toContain(TOTAL);
              expect(pendant).not.toContain('43,21');
            } else {
              expect(rangee).not.toMatch(/^\|test-p1c-athlete-f\|1\|/);
            }
          }
          const relu = await dashboard();
          if (quoi === 'suivi') presenceDeA(relu);
          else ligneDeA(relu);
          if (quoi === 'suivi') {
            expect(relu).not.toContain('test-p1c-athlete-f');
            expect(relu).not.toContain('44,21 km');
            expect(relu).not.toContain(TOTAL);
          } else {
            expect(rangeeDe(relu, 'test-p1c-athlete-f')).not.toMatch(/^\|test-p1c-athlete-f\|1\|44,21 km\|/);
            if (quoi === 'journal') expect(relu).not.toContain('44,21 km');
          }
        },
      );
      it('partage donné puis retiré pendant la même consultation : rien n’en reste', async () => {
        await partager();
        etat.apresListe = () => partager('journal');
        etat.apresAlertes = () => partager();
        const pendant = await dashboard();
        expect(pendant).not.toBe(RECHARGE);
        ligneDeA(pendant);
        expect(pendant).toContain('test-p1c-athlete-f');
        expect(pendant).not.toContain(TOTAL);
        expect(pendant).not.toContain('44,21 km');
        const relu = await dashboard();
        ligneDeA(relu);
        expect(relu).not.toContain(TOTAL);
        expect(relu).not.toContain('44,21 km');
      });
      it('un suivi sans aucun partage, fini pendant la consultation : tout est relu', async () => {
        await partager();
        etat.apresAlertes = () => terminerMonCoaching(F, AFF_F, opts());
        const pendant = await dashboard();
        expect(pendant).not.toBe(RECHARGE);
        presenceDeA(pendant);
        expect(pendant).not.toContain('test-p1c-athlete-f');
        expect(pendant).not.toContain('44,21 km');
        expect(pendant).not.toContain(TOTAL);
        const relu = await dashboard();
        presenceDeA(relu);
        expect(relu).not.toContain('test-p1c-athlete-f');
        expect(relu).not.toContain('44,21 km');
      });
      it('le choix d’une personne que ce coach ne suit pas ne recharge rien', async () => {
        etat.apresAlertes = async () => void (await retirerConsentement(B, 'recuperation', opts()));
        expect(await ligne()).toContain('44,21 km');
        expect(etat.apresAlertes).toBeNull();
      });
      it('sans personne choisie, la vue d’ensemble est gardée de la même façon', async () => {
        const sansChoix = () => rendre(() => Dashboard({ searchParams: Promise.resolve({ q: 'personne' }) }));
        expect(await sansChoix()).toContain('44,21 km');
        etat.apresAlertes = () => partager();
        const pendant = await sansChoix();
        expect(pendant).not.toBe(RECHARGE);
        expect(pendant).toContain('Vue d’ensemble');
        expect(pendant).toContain('test-p1c-athlete-a');
        expect(pendant).not.toContain('44,21 km');
        expect(pendant).not.toContain(TOTAL);
        const relu = await sansChoix();
        expect(relu).toContain('test-p1c-athlete-a');
        expect(relu).not.toContain('44,21 km');
        expect(relu).not.toContain(TOTAL);
      });
    });
    it('acteur courant : sommeil minimal, poste autorisé, décision positive ; témoin et acteur croisé', async () => {
      expect((await bilansPourCoach(C, A, opts())).map((b) => b.sommeilMin)).toEqual([433, 433, 433]);
      expect((await bilansPourCoach(C, A, opts())).every((b) => b.fatigue === null && b.note === null)).toBe(true);
      expect(await bilansPourCoach(D, A, opts())).toEqual([]);
      expect(await postePourCoach(D, A, opts())).toBeNull();
      expect((await postePourCoach(C, A, opts()))?.alertes.map((a) => a.id)).toContain(alerte);
      await deciderAlerte(C, alerte, 'validee', '', opts());
      expect((await stockage.lire((d) => d.messagesCoach.duFil(A, C))).map((m) => m.alerteCode)).toEqual(['mots-cles']);
      expect((await postePourCoach(D, B, opts()))?.alertes.some((a) => a.code === 'mots-cles')).toBe(true);
    });

    if (testerCoursePg) {
      it.each(['affectation', 'role'] as const)(
        'PG : décision démarrée, retrait de %s commis après lecture du lien et avant verrou/mutation',
        async (mode) => {
          let declenchee = false;
          const barriere: Stockage = {
            ...stockage,
            transaction: (action) =>
              stockage.transaction(async (d) => {
                const deAthlete = d.affectations.deAthlete;
                return action({
                  ...d,
                  affectations: {
                    ...d.affectations,
                    deAthlete: async (id) => {
                      const lignes = await deAthlete(id);
                      if (id === A && !declenchee) {
                        declenchee = true;
                        await retirer(mode);
                      }
                      return lignes;
                    },
                  },
                });
              }),
          };
          await expect(
            deciderAlerte(C, alerte, 'validee', '', { stockage: barriere, maintenant: etat.maintenant }),
          ).rejects.toThrow();
          expect(declenchee).toBe(true);
          expect(await stockage.lire((d) => d.messagesCoach.duFil(A, C))).toEqual([]);
          expect((await stockage.lire((d) => d.alertesSuivi.de(alerte)))?.statut).toBe('a_valider_coach');
        },
      );
    }
    it('consentement santé retiré indépendamment du suivi : journal autorisé, santé absente, acteur B refusé', async () => {
      await retirerConsentement(A, 'recuperation', opts());
      expect(await dashboard()).not.toContain(SOMMEIL);
      expect(await detail()).not.toContain(SIGNAL);
      expect((await journalPourCoach(C, A, opts()))?.[0]?.titre).toBe(TITRE);
      etat.acteur = D;
      expect(await detail()).toBe(ABSENT);
      expect(await journalPourCoach(D, A, opts())).toBeNull();
    });
  });
}
