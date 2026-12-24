import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { validerDescriptionSociale } from '@/lib/domain/social';
import type { Locale } from '@/lib/i18n/locales';
import { textes } from '../partages/pages-rendues';

/**
 * Textes écrits par une personne, sur les pages #141 : un message du fil athlète et coach, la description d'un club, d'un
 * challenge ou d'un événement. Ils se lisent tels qu'écrits, ligne par ligne, et un long mot ne sort pas de l'écran
 * (classe « texte-libre », app/styles/espace.css). Le compte, la langue et les données sont simulés.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  messages: [] as unknown[],
  estCreateur: false,
  participe: false,
}));
const LIGNES = 'Première ligne.\nSeconde ligne.';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/i18n/serveur', () => ({
  langueDeLaRequete: async () => etat.langue,
  adresseDansLaLangue: async (href: string) => href,
}));
vi.mock('@/lib/serveur/vue', () => ({
  exigerUsager: async () => ({ id: 'athlete' }),
  usagerCourant: async () => ({ id: 'equipe', estAdmin: true }),
}));
vi.mock('@/lib/serveur/suivi', () => {
  const fil = async () => ({
    athleteId: 'athlete',
    coachId: 'coach',
    affectationId: 'suivi',
    pseudos: { athlete: 'test-athlete', coach: 'test-coach' },
    messages: etat.messages,
    ecriture: true,
  });
  return { filPour: fil, filPourEquipe: fil, filsRecents: async () => [] };
});
vi.mock('@/lib/serveur/social', () => {
  const description = 'Première ligne.\nSeconde ligne.';
  const vue = () => ({ participants: 2, participe: etat.participe, estCreateur: etat.estCreateur });
  return {
    pageClub: async () => ({
      club: { id: 'club', nom: 'Club de test', description },
      membres: 2,
      estMembre: etat.participe,
      estSeulMembre: false,
      estCreateur: etat.estCreateur,
    }),
    pageChallenge: async () => ({
      challenge: { id: 'c', titre: 'Challenge de test', description, debut: '2026-12-01', fin: '2026-12-31' },
      ...vue(),
    }),
    pageEvenement: async () => ({
      evenement: { id: 'e', titre: 'Sortie de test', description, lieu: 'Parc de test', debutLe: '2026-12-31' },
      ...vue(),
    }),
    classementClub: async () => [],
    classementChallenge: async () => [],
  };
});
vi.mock('@/lib/actions/messages', () => ({ posterMessage: async () => ({}) }));
vi.mock('@/lib/actions/social', () => {
  const action = async () => ({});
  return {
    actionClub: action,
    actionChallenge: action,
    actionEvenement: action,
    actionCreerClub: action,
    actionCreerChallenge: action,
    actionCreerEvenement: action,
    actionModifierClub: action,
    actionModifierChallenge: action,
    actionModifierEvenement: action,
    actionSupprimerClub: action,
    actionSupprimerChallenge: action,
    actionSupprimerEvenement: action,
  };
});
vi.mock('@/lib/actions/communaute', () => ({ signalerContenu: async () => ({}) }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
}));

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const fil = await import('@/app/mon-espace/messages/[correspondant]/page');
const filEquipe = await import('@/app/administration/messages/page');
const club = await import('@/app/communaute/clubs/[id]/page');
const challenge = await import('@/app/communaute/challenges/[id]/page');
const evenement = await import('@/app/communaute/evenements/[id]/page');

/** Rendu d'une page dans une langue, sans les séparateurs de React, espaces insécables compris comme des espaces. */
async function rendre(langue: Locale, page: () => Promise<ReactNode>): Promise<string> {
  etat.langue = langue;
  const contenu = await page();
  return renderToStaticMarkup(createElement(FournisseurLangue, { langue, langues: ['fr', 'en'] }, contenu)).replace(
    /[\u00a0\u202f]/g,
    ' ',
  );
}

const libres = (html: string) => [...html.matchAll(/<p class="texte-libre">([^<]*)<\/p>/g)].map(([, texte]) => texte);
const parametres = { params: Promise.resolve({ id: 'x' }) };
const pageFil = () =>
  fil.default({ params: Promise.resolve({ correspondant: 'coach' }), searchParams: Promise.resolve({}) });

beforeEach(() => {
  etat.estCreateur = false;
  etat.participe = false;
  etat.messages = [
    {
      id: 'm1',
      auteurId: 'coach',
      auteur: 'coach',
      texte: LIGNES,
      creeLe: '2026-12-22T21:05:00.000Z',
      alerteCode: null,
    },
  ];
});

describe('textes écrits par une personne', () => {
  it('une description garde ses lignes : deux lignes ne se collent pas en une', () => {
    expect(validerDescriptionSociale('Première ligne.\r\nSeconde ligne.')).toEqual({ ok: true, valeur: LIGNES });
  });

  it('un message du fil se lit ligne par ligne, avec son jour et son heure, pour les deux personnes et pour l’équipe', async () => {
    const francais = await rendre('fr', pageFil);
    expect(libres(francais)).toEqual([LIGNES]);
    expect(textes(francais)).toContain('Coach · 22 décembre 2026 à 16 h 05');
    const anglais = await rendre('en', pageFil);
    expect(libres(anglais)).toEqual([LIGNES]);
    expect(textes(anglais)).toContain('Coach · December 22, 2026 at 4:05 p.m.');
    const equipe = await rendre('fr', () =>
      filEquipe.default({ searchParams: Promise.resolve({ athlete: 'athlete', coach: 'coach' }) }),
    );
    expect(libres(equipe)).toEqual([LIGNES]);
    expect(textes(equipe)).toContain('Coach · 22 décembre 2026 à 16 h 05');
  });

  it('un fil sans message ne laisse pas de liste vide', async () => {
    etat.messages = [];
    const html = await rendre('fr', pageFil);
    expect(textes(html)).toContain('Aucun message pour l’instant.');
    expect(html).not.toMatch(/<ol[^>]*><\/ol>/);
  });

  it('la description d’un club, d’un challenge et d’un événement se lit ligne par ligne', async () => {
    expect(libres(await rendre('fr', () => club.default(parametres)))).toEqual([LIGNES]);
    const unChallenge = await rendre('fr', () => challenge.default(parametres));
    expect(libres(unChallenge)).toEqual([LIGNES]);
    expect(textes(unChallenge)).toContain('Du 1er décembre 2026 au 31 décembre 2026.');
    const unEvenement = await rendre('en', () => evenement.default(parametres));
    expect(libres(unEvenement)).toEqual([LIGNES]);
    expect(textes(unEvenement)).toContain('Parc de test · December 31, 2026.');
  });
});

describe('rejoindre et quitter', () => {
  it('le bouton orange invite à rejoindre ; une fois inscrit, partir reste possible, sans être mis en avant', async () => {
    const bouton = (html: string) => /<button class="([^"]*)"[^>]* value="([^"]*)" name="geste"/.exec(html)?.slice(1);
    for (const page of [club, challenge, evenement]) {
      etat.participe = false;
      expect(bouton(await rendre('fr', () => page.default(parametres)))).toEqual(['btn btn--primary', 'rejoindre']);
      etat.participe = true;
      expect(bouton(await rendre('fr', () => page.default(parametres)))).toEqual(['btn btn--ghost', 'quitter']);
    }
  });
});

describe('suppression par la personne qui a créé le contenu', () => {
  it('se fait en deux gestes, comme pour une sortie ou un plan : ouvrir, lire l’avertissement, supprimer', async () => {
    etat.estCreateur = true;
    const suppression = (html: string) => textes(/<details[\s\S]*?<\/details>/.exec(html)?.[0] ?? '');
    expect(suppression(await rendre('fr', () => club.default(parametres)))).toEqual([
      'Supprimer le club',
      'La suppression est définitive : les membres, les challenges du club et leurs inscriptions partent avec.',
      'Supprimer définitivement',
    ]);
    expect(suppression(await rendre('en', () => challenge.default(parametres)))).toEqual([
      'Delete the challenge',
      'Deleting is final: the sign-ups go with it.',
      'Delete permanently',
    ]);
    expect(suppression(await rendre('fr', () => evenement.default(parametres)))[0]).toBe('Supprimer l’événement');
  });
});
