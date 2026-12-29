import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locale } from '@/lib/i18n/locales';
import { typographier } from '@/lib/i18n/typographie';

/**
 * Commentaires suspendus par une reprise, vus de Mon espace › Confidentialité : la section, ses deux gestes et leurs
 * réponses, dans la langue de la page. Les gestes eux-mêmes sont joués sur les deux stockages par
 * tests/partages/commentaires-suspendus.ts.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  usager: null as { id: string; politiqueAJour: boolean } | null,
  suspendus: 0,
  gestes: [] as string[],
  rafraichies: [] as string[],
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/i18n/serveur', () => ({ langueDeLaRequete: async () => etat.langue }));
vi.mock('@/lib/serveur/vue', () => ({ usagerConnecte: async () => etat.usager }));
vi.mock('@/lib/serveur/commentaires-suspendus', () => {
  const geste = (nom: string) => async (usagerId: string) => {
    etat.gestes.push(`${nom} ${usagerId}`);
    return etat.suspendus;
  };
  return { remettreMesCommentaires: geste('remettre'), effacerMesCommentairesSuspendus: geste('effacer') };
});
vi.mock('next/cache', () => ({ revalidatePath: (chemin: string) => void etat.rafraichies.push(chemin) }));

const { effacerCommentairesSuspendus, remettreCommentairesSuspendus } =
  await import('@/lib/actions/commentaires-suspendus');
const { CommentairesSuspendus } = await import('@/components/compte/CommentairesSuspendus');
const { FournisseurLangue } = await import('@/components/i18n/Langue');

const RAFRAICHIES = ['/mon-espace/confidentialite', '/communaute'];

beforeEach(() => {
  etat.usager = { id: 'compte-test', politiqueAJour: true };
  etat.suspendus = 2;
  etat.gestes.length = 0;
  etat.rafraichies.length = 0;
});

describe('commentaires suspendus : les deux gestes', () => {
  it('visent la personne connectée seule, et répondent dans la langue de la page', async () => {
    for (const [langue, remis, effaces, aucun] of [
      [
        'fr',
        'Vos commentaires sont remis.',
        'Vos commentaires suspendus sont effacés.',
        'Aucun de vos commentaires n’est suspendu : rien n’a changé.',
      ],
      [
        'en',
        'Your comments are restored.',
        'Your suspended comments are erased.',
        'None of your comments is suspended: nothing has changed.',
      ],
    ] as const) {
      Object.assign(etat, { langue, suspendus: 2 });
      expect(await remettreCommentairesSuspendus({}, new FormData()), langue).toEqual({
        reussi: true,
        message: remis,
      });
      expect(await effacerCommentairesSuspendus({}, new FormData()), langue).toEqual({
        reussi: true,
        message: effaces,
      });
      // Deuxième clic, ou geste déjà fait dans un autre onglet.
      etat.suspendus = 0;
      const reponse = { reussi: true, message: langue === 'fr' ? typographier(aucun) : aucun };
      expect(await remettreCommentairesSuspendus({}, new FormData()), langue).toEqual(reponse);
      expect(await effacerCommentairesSuspendus({}, new FormData()), langue).toEqual(reponse);
    }
    expect(new Set(etat.gestes)).toEqual(new Set(['remettre compte-test', 'effacer compte-test']));
    expect(etat.rafraichies.slice(0, 2)).toEqual(RAFRAICHIES);
  });

  it('sans l’accord à la politique en vigueur, effacer reste possible ; remettre, qui republie, attend cet accord', async () => {
    Object.assign(etat, { langue: 'fr', usager: { id: 'compte-test', politiqueAJour: false } });
    const refus = await remettreCommentairesSuspendus({}, new FormData());
    expect(refus.reussi).toBeUndefined();
    expect(refus.message).toContain('Acceptez d’abord');
    expect((await effacerCommentairesSuspendus({}, new FormData())).reussi).toBe(true);
    expect(etat.gestes).toEqual(['effacer compte-test']);

    etat.usager = null;
    for (const geste of [remettreCommentairesSuspendus, effacerCommentairesSuspendus]) {
      expect(await geste({}, new FormData())).toEqual({ message: 'Connectez-vous pour gérer vos commentaires.' });
    }
    expect(etat.gestes).toEqual(['effacer compte-test']);
  });
});

describe('commentaires suspendus : la section', () => {
  const rendre = (langue: Locale, nombre: number) =>
    renderToStaticMarkup(
      createElement(
        FournisseurLangue,
        { langue, langues: ['fr', 'en'] },
        createElement(CommentairesSuspendus, { nombre }),
      ),
    ).replace(/[\u00a0\u202f]/g, ' ');

  it('dit combien, propose les deux gestes, et n’affiche rien sans commentaire suspendu', () => {
    for (const [langue, un, trois, boutons] of [
      [
        'fr',
        '1 commentaire est suspendu.',
        '3 commentaires sont suspendus.',
        ['Remettre tous mes commentaires', 'Effacer mes commentaires suspendus'],
      ],
      [
        'en',
        '1 comment is suspended.',
        '3 comments are suspended.',
        ['Restore all my comments', 'Erase my suspended comments'],
      ],
    ] as const) {
      expect(rendre(langue, 0)).toBe('');
      expect(rendre(langue, 1)).toContain(un);
      const html = rendre(langue, 3);
      expect(html).toContain(trois);
      expect(html).toContain('id="suspendus-titre"');
      expect([...html.matchAll(/<button type="submit"[^>]*>([^<]+)<\/button>/g)].map((m) => m[1])).toEqual(boutons);
    }
  });
});
