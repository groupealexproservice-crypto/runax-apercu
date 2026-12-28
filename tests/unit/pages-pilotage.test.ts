import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EtatForm } from '@/lib/actions/formulaire';
import type { Locale } from '@/lib/i18n/locales';
import { textes, verifierAnglais } from '../partages/pages-rendues';

/**
 * Poste de pilotage et Académie de Mon espace, rendus par le serveur dans chaque langue, et leurs formulaires : un refus se
 * lit sous son champ et rend la saisie ; une réponse reste à l'écran même quand le rappel lu, ou le bouton du module,
 * disparaît. Le compte, la langue, les données et la réponse d'une action sont simulés ; règles du serveur dans
 * tests/unit/pilotage.test.ts et tests/partages, parcours complets dans tests/e2e/langues.spec.ts.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  /** État laissé par l'envoi précédent d'un formulaire (useActionState). */
  formulaire: {} as EtatForm,
  rappels: [] as { id: string; motif: string; luLe: string | null }[],
  modulesTermines: '',
  erreur: null as Error | null,
}));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }));
vi.mock('react', async (importOriginal) => {
  const react = await importOriginal<typeof import('react')>();
  return { ...react, useActionState: (action: unknown) => [etat.formulaire, action, false] };
});
vi.mock('@/lib/i18n/serveur', () => ({
  langueDeLaRequete: async () => etat.langue,
  adresseDansLaLangue: async (href: string) => href,
}));
vi.mock('@/lib/serveur/vue', () => ({
  exigerUsager: async () => ({ id: 'membre' }),
  usagerCourant: async () => ({ id: 'membre' }),
}));
vi.mock('@/lib/serveur/pilotage', () => {
  const ecrire = async () => {
    if (etat.erreur) throw etat.erreur;
  };
  return {
    posteDe: async () => ({
      synthese: { fin: '2026-12-23', seancesRpe: 1, charge: null, suffisant: false },
      alertes: [],
      preference: { actif: true, delaiJours: 3 },
      rappels: etat.rappels,
    }),
    definirPreferenceRappel: ecrire,
    marquerRappelLu: ecrire,
  };
});
vi.mock('@/lib/serveur/journal', () => ({ journalDe: async () => [{ rpe: 5 }] }));
vi.mock('@/lib/serveur/suivi', () => ({
  profilCoureurDe: async () => ({
    discipline: '10-km',
    niveau: 'intermediaire',
    modulesTermines: etat.modulesTermines,
  }),
}));
vi.mock('@/lib/serveur/academie', () => ({
  bilansDesQuiz: async () => () => ({ questions: 3, gardees: null, dernier: null, sansErreur: false }),
}));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
}));

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const pilotage = await import('@/app/mon-espace/pilotage/page');
const academie = await import('@/app/mon-espace/academie/page');
const { enregistrerPreference } = await import('@/lib/actions/pilotage');
const { ErreurMetier } = await import('@/lib/serveur/erreurs');
const { modulesProposes } = await import('@/lib/domain/academie');

/** Rendu d'une page dans une langue, sans les séparateurs de React, espaces insécables compris comme des espaces. */
async function rendre(langue: Locale, page: () => Promise<ReactNode>): Promise<string> {
  etat.langue = langue;
  const contenu = await page();
  return renderToStaticMarkup(createElement(FournisseurLangue, { langue, langues: ['fr', 'en'] }, contenu)).replace(
    /[\u00a0\u202f]/g,
    ' ',
  );
}

function formulaire(champs: Record<string, string>): FormData {
  const donnees = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) donnees.set(nom, valeur);
  return donnees;
}

beforeEach(() => {
  etat.langue = 'fr';
  etat.formulaire = {};
  etat.rappels = [];
  etat.modulesTermines = '';
  etat.erreur = null;
});

describe('Poste de pilotage', () => {
  it('un rappel d’un jour s’écrit au singulier, dans la langue de la page, même gardé avec l’ancien texte', async () => {
    etat.rappels = [
      { id: 'r1', motif: 'Aucune séance notée depuis 1 jours.', luLe: null },
      { id: 'r2', motif: 'Aucune séance notée depuis 1 jour.', luLe: null },
      { id: 'r3', motif: 'Aucune séance notée depuis 4 jours.', luLe: null },
    ];
    const motifs = (html: string, debut: string) => textes(html).filter((texte) => texte.startsWith(debut));
    expect(motifs(await rendre('fr', pilotage.default), 'Aucune séance')).toEqual([
      'Aucune séance notée depuis 1 jour.',
      'Aucune séance notée depuis 1 jour.',
      'Aucune séance notée depuis 4 jours.',
    ]);
    const anglais = await rendre('en', pilotage.default);
    expect(motifs(anglais, 'No session')).toEqual([
      'No session logged for 1 day.',
      'No session logged for 1 day.',
      'No session logged for 4 days.',
    ]);
    verifierAnglais(anglais);
  });

  it('chaque bouton « Marquer comme lu » est décrit par son rappel', async () => {
    etat.rappels = [
      { id: 'r1', motif: 'Aucune séance notée depuis 3 jours.', luLe: null },
      { id: 'r2', motif: 'Aucune séance notée depuis 6 jours.', luLe: null },
    ];
    const html = await rendre('fr', pilotage.default);
    const decrits = [...html.matchAll(/<button [^>]*aria-describedby="([^"]*)"[^>]*>Marquer comme lu/g)].map(
      ([, id = '']) => new RegExp(`id="${id}"[^>]*>([^<]*)<`).exec(html)?.[1],
    );
    expect(decrits).toEqual(['Aucune séance notée depuis 3 jours.', 'Aucune séance notée depuis 6 jours.']);
  });

  it('le dernier rappel lu sort de la liste, et la réponse reste à l’écran', async () => {
    etat.rappels = [{ id: 'r1', motif: 'Aucune séance notée depuis 3 jours.', luLe: '2026-12-23T12:00:00.000Z' }];
    etat.formulaire = { reussi: true, message: 'Réponse de test.' };
    const html = await rendre('fr', pilotage.default);
    expect(textes(html)).toContain('Aucun rappel en attente.');
    // Une fois sous le réglage du rappel, une fois sous la liste : les deux formulaires simulés ont le même état.
    expect(textes(html).filter((texte) => texte === 'Réponse de test.')).toHaveLength(2);
  });

  it('un délai refusé se lit sous son champ, dans la langue de la page, et la saisie est rendue', async () => {
    etat.langue = 'en';
    etat.erreur = ErreurMetier.traduite('coaching.reminder.delay');
    const reponse = await enregistrerPreference({}, formulaire({ actif: 'on', delai: '20' }));
    expect(reponse).toEqual({
      message: 'Correct the fields shown.',
      erreurs: { delai: 'The reminder delay must be a number of days between 1 and 14.' },
      valeurs: { actif: 'on', delai: '20' },
    });
    etat.formulaire = reponse;
    const html = await rendre('en', pilotage.default);
    const champ = /<input [^>]*name="delai"[^>]*>/.exec(html)?.[0] ?? '';
    expect(champ).toContain('value="20"');
    expect(champ).toContain('aria-invalid="true"');
    expect(/<input [^>]*name="actif"[^>]*>/.exec(html)?.[0]).toContain('checked=""');
    expect(textes(html)).toContain('From 1 to 14 days.');
  });

  it('une case décochée avant un refus reste décochée', async () => {
    etat.erreur = ErreurMetier.traduite('coaching.reminder.delay');
    etat.formulaire = await enregistrerPreference({}, formulaire({ delai: '0' }));
    const html = await rendre('fr', pilotage.default);
    expect(/<input [^>]*name="actif"[^>]*>/.exec(html)?.[0]).not.toContain('checked');
  });

  it('un compte introuvable n’accuse pas le délai', async () => {
    etat.erreur = ErreurMetier.traduite('coaching.reminder.accountMissing');
    expect(await enregistrerPreference({}, formulaire({ actif: 'on', delai: '3' }))).toEqual({
      message: 'Compte introuvable.',
      valeurs: { actif: 'on', delai: '3' },
    });
  });
});

describe('Académie', () => {
  const premier = modulesProposes({ discipline: '10-km', niveau: 'intermediaire' })[0]?.id ?? '';

  it('un module lu ne montre plus de bouton ; la réponse prend la place de « Terminé. »', async () => {
    const carte = async (langue: Locale) =>
      textes(/<article [\s\S]*?<\/article>/.exec(await rendre(langue, academie.default))?.[0] ?? '');
    expect(await carte('fr')).toContain('Marquer comme lu');
    etat.modulesTermines = premier;
    expect((await carte('fr')).at(-1)).toBe('Terminé.');
    etat.formulaire = { reussi: true, message: 'Module marqué comme lu.' };
    expect((await carte('fr')).at(-1)).toBe('Module marqué comme lu.');
    expect(await carte('fr')).not.toContain('Marquer comme lu');
  });
});
