/**
 * Récupération dans le temps : la personne relit ce qu'elle a déclaré, sous son accord, relu à chaque ouverture. Un jour
 * sans bilan reste vide, rien n'est comblé, et sans accord rien ne s'affiche. Vraie page, vrais services et stockage
 * réel ; données fictives.
 */
import { createElement, type ReactNode } from 'react';
import { renderToReadableStream } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TEXTES_CONSENTEMENT } from '@/lib/domain/consentements';
import type { BilanRecuperation } from '@/lib/domain/recuperation';
import { ajouterJoursIso } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import type { OptionsStockage, Stockage } from '@/lib/serveur/depots';
import { liens, textes, verifierAnglais } from './pages-rendues';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const [A, B, COACH] = ['recup-a', 'recup-b', 'recup-coach'] as const;
/** Le mercredi 3 mars 2027, à Montréal : les sept jours passent d'un mois à l'autre. */
const AUJOURDHUI = '2027-03-03';
const NOTE = 'Note fictive : réveil à trois heures.';
const IMPOSSIBLE = 'Trop peu de réponses pour une moyenne : il en faut au moins 3 sur 7 jours.';

const etat = vi.hoisted(() => ({ langue: 'fr' as Locale, acteur: '', stockage: null as Stockage | null }));

vi.mock('@/lib/i18n/serveur', () => ({
  langueDeLaRequete: async () => etat.langue,
  adresseDansLaLangue: async (href: string) => href,
}));
vi.mock('@/lib/serveur/vue', () => {
  const usager = async () => ({ id: etat.acteur, prenom: '' });
  return { exigerUsager: usager, usagerCourant: usager, usagerConnecte: usager };
});
vi.mock('next/navigation', async (original) => ({
  ...(await original<typeof import('next/navigation')>()),
  usePathname: () => '/',
}));
vi.mock('@/lib/serveur/depots', async (original) => {
  const reel = await original<typeof import('@/lib/serveur/depots')>();
  return { ...reel, stockageDe: (options?: OptionsStockage) => options?.stockage ?? etat.stockage };
});

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const { default: PageAccueil } = await import('@/app/mon-espace/page');
const { default: Page } = await import('@/app/mon-espace/recuperation/page');
const { accorderConsentement, retirerConsentement } = await import('@/lib/serveur/consentements');
const { enregistrerBilanDuJour } = await import('@/lib/serveur/recuperation');
const { lireTendance } = await import('@/lib/serveur/tendance-recuperation');

async function rendre(acteur: string, langue: Locale, page: () => Promise<ReactNode>): Promise<string> {
  etat.acteur = acteur;
  etat.langue = langue;
  const contenu = createElement(FournisseurLangue, { langue, langues: ['fr', 'en'] }, await page());
  const html = await new Response(await renderToReadableStream(contenu)).text();
  return html.replaceAll('<!-- -->', '').replace(/[\u00a0\u202f]/g, ' ');
}

const ouvrir = (acteur: string, jours?: string | string[], langue: Locale = 'fr') =>
  rendre(acteur, langue, () => Page({ searchParams: Promise.resolve(jours === undefined ? {} : { jours }) }));

/** Lignes d'un tableau, d'après l'identifiant de sa légende : le texte de chaque case. */
function lignes(html: string, legende: 'jours-legende' | 'moyennes-legende'): string[][] {
  const tableau = html.split('<table ').find((morceau) => morceau.includes(`<caption id="${legende}">`)) ?? '';
  const corps = /<tbody>([\s\S]*?)<\/tbody>/.exec(tableau)?.[1] ?? '';
  return [...corps.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(([, ligne = '']) =>
    [...ligne.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map(([, contenu = '']) => textes(contenu).join(' | ')),
  );
}

export function suiteTendanceRecuperation(fabrique: FabriqueStockage): void {
  describe('récupération dans le temps', () => {
    let base: StockageDeTest;
    /** À midi, `recul` jours avant aujourd'hui. */
    const le = (recul: number) => ({
      stockage: base.stockage,
      maintenant: new Date(`${ajouterJoursIso(AUJOURDHUI, -recul)}T17:00:00.000Z`),
    });
    const accorder = (usagerId: string, recul = 40) => accorderConsentement(usagerId, 'recuperation', 'fr', le(recul));
    const noter = (usagerId: string, recul: number, champs: Partial<BilanRecuperation>) =>
      enregistrerBilanDuJour(
        usagerId,
        { ...{ fatigue: null, sommeilMin: null, qualiteSommeil: null, note: null }, ...champs },
        le(recul),
      );
    /** L'accord en cours porte sur un texte plus ancien, comme après un changement de version. */
    const vieillirLeTexte = () =>
      base.stockage.transaction(async (d) => {
        const [accord] = await d.consentements.de(A);
        await d.consentements.supprimerDe(A);
        await d.consentements.inserer({ ...accord!, version: '2026-01-01' });
      });
    const montreRien = (html: string) => {
      expect(html).not.toContain('<table');
      expect(html).not.toContain(NOTE);
      expect(html).not.toContain('name="fatigue"');
      expect(textes(html).join(' ')).not.toMatch(/\d bilans? sur|modérée|7 h 30|28 jours/);
    };

    beforeEach(async () => {
      vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${AUJOURDHUI}T22:00:00.000Z`) });
      base = await fabrique();
      etat.stockage = base.stockage;
      await insererUsagers(base.stockage, usagerDeTest(A), usagerDeTest(B), usagerDeTest(COACH));
    });
    afterEach(async () => {
      vi.useRealTimers();
      etat.stockage = null;
      await base.fermer();
    });

    it('sans accord, la page montre le texte à accepter et rien d’autre, même s’il restait un bilan', async () => {
      const vide = { accordeLe: null, gardes: 0, lecture: null };
      expect(await lireTendance(A, 7, le(0))).toEqual(vide);
      await base.stockage.transaction((d) =>
        d.bilansRecuperation.enregistrer({
          ...{ athleteId: A, dateBilan: AUJOURDHUI, fatigue: 3, sommeilMin: 450, qualiteSommeil: 4, note: NOTE },
          ...{ saisiLe: `${AUJOURDHUI}T12:00:00.000Z`, affectationId: null, consentementId: null },
        }),
      );
      expect(await lireTendance(A, 7, le(0))).toEqual(vide);
      const html = await ouvrir(A);
      expect(textes(html)).toEqual(
        expect.arrayContaining(['Votre accord', TEXTES_CONSENTEMENT.recuperation.textes.fr.titre]),
      );
      montreRien(html);
    });

    it('sous accord et sans bilan, elle le dit et propose celui du jour', async () => {
      await accorder(A);
      const html = await ouvrir(A);
      expect(textes(html)).toContain('Aucun bilan pour l’instant. Notez celui d’aujourd’hui : il s’affichera ici.');
      expect(liens(html)).toContain('#bilan-du-jour');
      expect(html).toContain('id="bilan-du-jour"');
      expect(html).toContain('name="fatigue"');
      expect(html).not.toContain('<table');
      expect(html).not.toContain('?jours=28');
    });

    it('chaque jour a sa ligne : ce qui est déclaré, « Sans réponse » pour une question laissée, rien pour un jour vide', async () => {
      await accorder(A);
      await noter(A, 1, { fatigue: 3, sommeilMin: 450, qualiteSommeil: 4, note: NOTE });
      await noter(A, 3, { sommeilMin: 405 });
      await noter(A, 5, { note: 'Autre note fictive.' });
      const html = await ouvrir(A);
      expect(lignes(html, 'jours-legende')).toEqual([
        ['mer. 3 mars', 'Aucun bilan'],
        ['mar. 2 mars', '3 · modérée', '7 h 30', '4 · bonne'],
        ['lun. 1er mars', 'Aucun bilan'],
        ['dim. 28 févr.', 'Sans réponse', '6 h 45', 'Sans réponse'],
        ['sam. 27 févr.', 'Aucun bilan'],
        ['ven. 26 févr.', 'Sans réponse', 'Sans réponse', 'Sans réponse'],
        ['jeu. 25 févr.', 'Aucun bilan'],
      ]);
      const lus = textes(html);
      expect(lus).toContain('Bilans du 25 février au 3 mars 2027');
      expect(lus).toContain('3 bilans sur 7 jours. Un jour sans bilan reste vide.');
      expect(lus).toContain(IMPOSSIBLE);
      expect(lignes(html, 'moyennes-legende')).toEqual([]);
      // Les notes, telles qu'écrites, dans un volet fermé.
      const volet = /<details class="signalement"><summary>Lire vos 2 notes<\/summary>[\s\S]*?<\/details>/.exec(html);
      expect(textes(volet?.[0] ?? '')).toEqual([
        ...['Lire vos 2 notes', '2 mars 2027', NOTE, '26 février 2027', 'Autre note fictive.'],
      ]);
      // Un trait par réponse, jamais pour une question laissée ni un jour vide.
      expect(html.match(/class="trait"/g)).toHaveLength(4);
    });

    it('28 jours : quatre moyennes, chacune sur ses seules réponses ; une semaine trop peu remplie n’en a pas', async () => {
      await accorder(A);
      for (const [recul, fatigue, sommeilMin] of [
        ...([
          [0, 2, 420],
          [2, 3, 450],
          [6, 3, 480],
        ] as const),
        ...([
          [7, 5, null],
          [13, 5, null],
        ] as const),
        ...([
          [21, 1, null],
          [22, 1, null],
          [27, 2, 400],
        ] as const),
      ]) {
        await noter(A, recul, { fatigue, sommeilMin });
      }
      const html = await ouvrir(A, '28');
      expect(lignes(html, 'moyennes-legende')).toEqual([
        ['Du 25 février au 3 mars 2027', '2,7 sur 5 | 3 réponses', '7 h 30 | 3 réponses', 'Aucune réponse'],
        ['Du 18 au 24 février 2027', 'Trop peu : 2 réponses', 'Aucune réponse', 'Aucune réponse'],
        ['Du 11 au 17 février 2027', 'Aucune réponse', 'Aucune réponse', 'Aucune réponse'],
        ['Du 4 au 10 février 2027', '1,3 sur 5 | 3 réponses', 'Trop peu : 1 réponse', 'Aucune réponse'],
      ]);
      const jours = lignes(html, 'jours-legende');
      expect(jours).toHaveLength(28);
      const titres = (page: string) => [...page.matchAll(/<h2 id="(jours|moyennes)"/g)].map(([, id]) => id);
      expect(titres(html)).toEqual(['moyennes', 'jours']);
      expect(jours.filter(([, reponse]) => reponse !== 'Aucun bilan')).toHaveLength(8);
      expect(html).toMatch(/<a [^>]*aria-current="page"[^>]*href="\/mon-espace\/recuperation\?jours=28"/);
      // Sept jours, ou une valeur inconnue : la même page courte, sans rien d'avant.
      for (const choix of [undefined, '7', '365', ['28', '28']]) {
        const court = await ouvrir(A, choix);
        expect(lignes(court, 'jours-legende'), String(choix)).toHaveLength(7);
        expect(lignes(court, 'moyennes-legende'), String(choix)).toHaveLength(1);
        expect(titres(court), String(choix)).toEqual(['jours', 'moyennes']);
      }
    });

    it('aucun bilan sur la période : elle dit la date du plus récent, sans tableau vide', async () => {
      await accorder(A);
      await noter(A, 10, { fatigue: 3 });
      const html = await ouvrir(A);
      expect(textes(html)).toContain('Aucun bilan sur ces 7 jours. Le plus récent date du 21 février 2027.');
      expect(html).not.toContain('<table');
      expect(lignes(await ouvrir(A, '28'), 'jours-legende')).toHaveLength(28);
    });

    it('l’accord retiré, plus rien ne s’affiche ; donné de nouveau, rien ne revient', async () => {
      await accorder(A);
      await noter(A, 1, { fatigue: 3, sommeilMin: 450, note: NOTE });
      expect(await ouvrir(A)).toContain(NOTE);
      expect(await retirerConsentement(A, 'recuperation', le(0))).toBe(true);
      montreRien(await ouvrir(A));
      await accorder(A, 0);
      const html = await ouvrir(A, '28');
      expect(html).not.toContain(NOTE);
      expect(textes(html)).toContain('Aucun bilan pour l’instant. Notez celui d’aujourd’hui : il s’affichera ici.');
    });

    it('accord donné sur un texte plus ancien : le nombre de bilans, pas leur contenu, puis tout après le nouvel accord', async () => {
      await accorder(A);
      await noter(A, 1, { fatigue: 3, sommeilMin: 450, note: NOTE });
      await vieillirLeTexte();
      expect(await lireTendance(A, 7, le(0))).toMatchObject({ gardes: 1, lecture: null });
      const html = await ouvrir(A);
      montreRien(html);
      expect(textes(html).join(' ')).toMatch(/1 bilan est gardé\.[\s\S]*Le texte a changé depuis votre accord\./);
      expect(textes(html)).toContain(
        'Vos bilans gardés ne s’affichent plus ici tant que vous n’avez pas accepté le texte actuel. Ils restent dans l’export de vos données.',
      );
      await accorder(A, 0);
      expect(lignes(await ouvrir(A), 'jours-legende')[1]).toEqual([
        ...['mar. 2 mars', '3 · modérée', '7 h 30', 'Sans réponse'],
      ]);
    });

    it('une autre personne, ou le coach, n’y lit que ses propres bilans', async () => {
      await base.stockage.transaction(async (d) => {
        const debut = `${ajouterJoursIso(AUJOURDHUI, -40)}T12:00:00.000Z`;
        await d.coachs.inserer({ usagerId: COACH, accordeLe: debut, accordeParId: COACH });
        await d.affectations.inserer({
          ...{ id: 'suivi-recup', coachId: COACH, athleteId: A, statut: 'active' },
          ...{ proposeeLe: debut, proposeeParId: COACH, repondueLe: debut, termineeLe: null },
        });
      });
      for (const personne of [A, B, COACH]) await accorder(personne);
      await noter(A, 1, { fatigue: 3, sommeilMin: 450, note: NOTE });
      await noter(B, 2, { fatigue: 5 });
      expect(lignes(await ouvrir(B), 'jours-legende').filter(([, reponse]) => reponse !== 'Aucun bilan')).toEqual([
        ...[['lun. 1er mars', '5 · très forte', 'Sans réponse', 'Sans réponse']],
      ]);
      const coach = await ouvrir(COACH, '28');
      expect(coach).not.toContain('<table');
      expect(coach).not.toContain(NOTE);
    });

    it('l’accord et les bilans viennent d’une seule lecture : un retrait au même moment n’en laisse passer aucun', async () => {
      await accorder(A);
      await noter(A, 1, { fatigue: 3 });
      const lire = vi.spyOn(base.stockage, 'lire');
      const { lecture } = await lireTendance(A, 7, le(0));
      expect(lecture?.tendance.remplis).toBe(1);
      expect(lire).toHaveBeenCalledTimes(1);
      lire.mockRestore();
    });

    it('l’accueil mène à cette page dès l’accord donné, et plus du tout une fois l’accord retiré', async () => {
      const menent = async (langue: Locale = 'fr') =>
        liens(await rendre(A, langue, () => PageAccueil())).filter((href) => href.includes('/recuperation'));
      expect(await menent()).toEqual([]);
      await accorder(A);
      expect(await menent()).toEqual(['/mon-espace/recuperation']);
      expect(await menent('en')).toEqual(['/en/mon-espace/recuperation']);
      await retirerConsentement(A, 'recuperation', le(0));
      expect(await menent()).toEqual([]);
    });

    it('en anglais, la page dit la même chose sans un mot de français', async () => {
      await accorder(A);
      for (const recul of [0, 1, 2]) await noter(A, recul, { fatigue: recul + 1, sommeilMin: 450 });
      const html = await ouvrir(A, undefined, 'en');
      verifierAnglais(html);
      expect(lignes(html, 'jours-legende').slice(1, 4)).toEqual([
        ['Tue, Mar 2', '2 · light', '7 h 30 min', 'No answer'],
        ['Mon, Mar 1', '3 · moderate', '7 h 30 min', 'No answer'],
        ['Sun, Feb 28', 'No check-in'],
      ]);
      expect(lignes(html, 'moyennes-legende')).toEqual([
        ['From February 25 to March 3, 2027', '2.0 out of 5 | 3 answers', '7 h 30 min | 3 answers', 'No answer'],
      ]);
      await retirerConsentement(A, 'recuperation', le(0));
      verifierAnglais(await ouvrir(A, undefined, 'en'));
    });
  });
}
