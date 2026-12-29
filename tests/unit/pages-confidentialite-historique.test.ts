import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { Locale } from '@/lib/i18n/locales';
import type { ConsentementStocke } from '@/lib/serveur/modele';
import { textes } from '../partages/pages-rendues';

const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  compte: 'historique-athlete',
  historique: [] as ConsentementStocke[],
}));
const appels = vi.hoisted(() => ({ historique: vi.fn() }));

vi.mock('@/lib/i18n/serveur', () => ({ langueDeLaRequete: async () => etat.langue }));
vi.mock('@/lib/serveur/vue', () => ({ exigerUsager: async () => ({ id: etat.compte }) }));
vi.mock('@/lib/serveur/consentements', () => ({
  consentementsDe: async (id: string) => {
    appels.historique(id);
    return etat.historique.filter((c) => c.usagerId === id);
  },
}));
vi.mock('@/lib/serveur/journal', () => ({ journalDe: async () => [] }));
vi.mock('@/lib/serveur/recuperation', () => ({ bilansDe: async () => [] }));
vi.mock('@/lib/serveur/commentaires-suspendus', () => ({ commentairesSuspendusDe: async () => 0 }));
vi.mock('@/components/compte/AccordSante', () => ({ AccordSante: () => null }));
vi.mock('@/components/compte/AccordRecuperation', () => ({ AccordRecuperation: () => null }));
vi.mock('@/components/compte/CommentairesSuspendus', () => ({ CommentairesSuspendus: () => null }));
vi.mock('@/components/compte/FormulaireSuppression', () => ({ FormulaireSuppression: () => null }));

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const { default: Page } = await import('@/app/mon-espace/confidentialite/page');

const ACCORD: ConsentementStocke = {
  id: 'historique-accord',
  usagerId: 'historique-athlete',
  type: 'sante',
  version: '2026-12-22',
  langue: 'fr',
  accordeLe: '2026-12-23T15:00:00.000Z',
  retireLe: '2026-12-28T15:00:00.000Z',
};

describe('page de confidentialité : historique des causes de fin', () => {
  it.each([
    ['fr', 'Fin de l’accord', 'Remplacé le', 'Retiré le', 'Fin le', 'Cause inconnue', 'En cours'],
    ['en', 'End of consent', 'Replaced on', 'Withdrawn on', 'Ended on', 'Reason unknown', 'Active'],
  ] as const)(
    'affiche les quatre états distincts (%s), seulement pour le compte connecté',
    async (langue, colonne, remplace, retire, fin, inconnu, actif) => {
      etat.langue = langue;
      appels.historique.mockClear();
      etat.historique = [
        { ...ACCORD, causeFin: 'renouvellement' },
        { ...ACCORD, id: 'historique-retire', version: '2026-12-24', causeFin: 'retrait' },
        { ...ACCORD, id: 'historique-inconnu', version: '2026-12-25' },
        { ...ACCORD, id: 'historique-actif', version: '2026-12-27', retireLe: null, causeFin: null },
        { ...ACCORD, id: 'historique-tiers', version: '2026-01-01', usagerId: 'historique-autre', causeFin: 'retrait' },
      ];
      const html = renderToStaticMarkup(
        createElement(FournisseurLangue, { langue, langues: ['fr', 'en'] }, await Page()),
      );
      const table = /<table[\s\S]*?<\/table>/.exec(html)?.[0] ?? '';
      const lignes = [...table.matchAll(/<tr>[\s\S]*?<\/tr>/g)].map(([ligne]) =>
        textes(ligne)
          .join(' ')
          .replace(/[\u00a0\u202f]/g, ' '),
      );
      expect(lignes).toHaveLength(5);
      expect(lignes[0]).toContain(colonne);
      expect(lignes[1]).toContain(remplace);
      expect(lignes[1]).not.toContain(retire);
      expect(lignes[2]).toContain(retire);
      expect(lignes[3]).toContain(fin);
      expect(lignes[3]).toContain(inconnu);
      expect(lignes[3]).not.toContain(retire);
      expect(lignes[4]).toContain(actif);
      expect(table).not.toContain('2026-01-01');
      expect(appels.historique).toHaveBeenCalledExactlyOnceWith(etat.compte);
    },
  );
});
