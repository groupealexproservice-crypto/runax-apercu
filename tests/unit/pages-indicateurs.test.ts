import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFINITIONS } from '@/lib/domain/indicateurs';
import type { LectureIndicateurs } from '@/lib/serveur/indicateurs';
import { liens, textes } from '../partages/pages-rendues';

/**
 * Page des indicateurs, pour l'équipe : chaque nombre avec ce qu'il compte, rien sous cinq comptes, et « Non mesuré » là où
 * le site ne sait pas. Compte et données simulés ; calculs dans tests/unit/indicateurs.test.ts, lecture dans
 * tests/partages/indicateurs-serveur.ts.
 */
const RIEN: LectureIndicateurs = {
  leJour: '2026-12-25',
  adresses: { nombre: 0, sur: 0 },
  activation: { nombre: 0, sur: 0 },
  retour: [],
  actifs: { nombre: 0, sur: 1 },
  semaines: [],
  doublons: 0,
  messages: { nombre: 0, sur: 0 },
  codes: [],
};
const etat = vi.hoisted(() => ({
  compte: { id: 'equipe', estAdmin: true } as { id: string; estAdmin: boolean } | null,
  lu: null as LectureIndicateurs | null,
}));

vi.mock('server-only', () => ({}));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
  notFound: () => {
    throw new Error('page introuvable');
  },
  redirect: (adresse: string) => {
    throw new Error(`redirection vers ${adresse}`);
  },
}));
vi.mock('@/lib/serveur/vue', () => ({
  usagerCourant: async () => etat.compte,
  vueDe: (compte: { id: string; estAdmin: boolean }) => ({ usagerId: compte.id, estAdmin: compte.estAdmin }),
}));
vi.mock('@/lib/serveur/indicateurs', () => ({ lireIndicateurs: async () => etat.lu }));

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const { default: Page } = await import('@/app/administration/indicateurs/page');
const { default: Pilotage } = await import('@/app/administration/page');

async function rendre(page: () => Promise<React.ReactNode>): Promise<string> {
  return renderToStaticMarkup(createElement(FournisseurLangue, { langue: 'fr', langues: ['fr'] }, await page()));
}
/** Les textes de la page, espaces insécables ramenées à des espaces. */
const lignes = async () => textes(await rendre(Page)).map((texte) => texte.replace(/[\u00a0\u202f]/g, ' '));

beforeEach(() => {
  etat.compte = { id: 'equipe', estAdmin: true };
  etat.lu = RIEN;
});

describe('page des indicateurs', () => {
  it('n’existe que pour l’équipe, qui y arrive par le pilotage', async () => {
    etat.compte = null;
    await expect(rendre(Page)).rejects.toThrow('redirection vers /compte/connexion?suite=/administration/indicateurs');
    etat.compte = { id: 'ana', estAdmin: false };
    await expect(rendre(Page)).rejects.toThrow('page introuvable');
    etat.compte = { id: 'equipe', estAdmin: true };
    expect(liens(await rendre(Pilotage))).toContain('/administration/indicateurs');
  });

  it('donne à chaque nombre ce qu’il compte, et dit « Non mesuré » là où rien ne mesure', async () => {
    const lues = await lignes();
    for (const { nom, texte, mesure } of Object.values(DEFINITIONS)) {
      const place = lues.indexOf(nom);
      expect(place, nom).toBeGreaterThan(-1);
      expect(lues, nom).toContain(texte.replace(/[\u00a0\u202f]/g, ' '));
      expect(lues[place + 1] === 'Non mesuré', nom).toBe(!mesure);
    }
  });

  it('sans rien à compter, le dit en mots', async () => {
    const lues = await lignes();
    for (const phrase of [
      'Aucun compte à compter encore',
      'Moins de 5 comptes',
      'Aucun message',
      'Aucune semaine close pour l’instant.',
      'Aucun code pour l’instant.',
    ]) {
      expect(lues, phrase).toContain(phrase);
    }
    expect(lues.join(' ')).toContain('Au 25 décembre 2026.');
  });

  it('montre les parts, jamais celle d’un petit groupe', async () => {
    etat.lu = {
      ...RIEN,
      adresses: { nombre: 30, sur: 40 },
      activation: { nombre: 12, sur: 25 },
      retour: [
        { mois: '2026-12', comptes: 25, j7: { nombre: 3, sur: 4 }, j28: { nombre: 0, sur: 0 } },
        { mois: '2026-11', comptes: 40, j7: { nombre: 20, sur: 40 }, j28: { nombre: 8, sur: 40 } },
      ],
      actifs: { nombre: 31, sur: 65 },
      semaines: [
        {
          campagneId: 'c1',
          titre: 'Essai collectif',
          numero: 2,
          debut: '2026-12-07',
          fin: '2026-12-13',
          part: { nombre: 9, sur: 12 },
        },
      ],
      doublons: 1204,
      messages: { nombre: 2, sur: 3 },
      codes: [
        {
          marqueId: 'm1',
          marque: 'Marque d’essai',
          avantage: 'Dix pour cent',
          lus: 6,
          declares: null,
          declaresLe: null,
        },
        {
          marqueId: 'm1',
          marque: 'Marque d’essai',
          avantage: 'Livraison',
          lus: 11,
          declares: 7,
          declaresLe: '2026-12-20T15:00:00.000Z',
        },
      ],
    };
    const lues = await lignes();
    for (const phrase of [
      '75 % (30 sur 40)',
      '48 % (12 sur 25)',
      'Décembre 2026',
      'Moins de 5 comptes',
      'Pas encore',
      '50 % (20 sur 40)',
      '48 % (31 sur 65)',
      'Du 7 au 13 décembre 2026',
      '9 sur 12',
      '1 204',
      '2 sur 3',
      'Pas encore déclarées',
      '7, au 20 décembre 2026',
    ]) {
      expect(lues, phrase).toContain(phrase);
    }
    expect(lues.join(' ')).not.toContain('3 sur 4');
    const html = await rendre(Page);
    expect(liens(html)).toEqual(
      expect.arrayContaining(['/administration', '/administration/challenges/c1', '/administration/partenaires/m1']),
    );
  });

  it('le document reprend chaque définition, mot pour mot', () => {
    const document = readFileSync('docs/indicateurs.md', 'utf8').replace(/\s+/g, ' ').replaceAll('’', "'");
    for (const { nom, texte, mesure } of Object.values(DEFINITIONS)) {
      const attendu = `| ${nom} | ${mesure ? '' : 'Non mesuré. '}${texte} |`;
      expect(document, nom).toContain(attendu.replace(/\s+/g, ' ').replaceAll('’', "'"));
    }
  });
});
