/**
 * Connexions, à l'écran et dans leurs formulaires : la personne lit ce qui est arrivé, ce qui attend, ce qui est en échec
 * et qui a retiré l'accès ; l'équipe relance ou abandonne un message sans jamais voir de qui il vient. Le compte, la
 * langue et le serveur sont simulés ; ses règles sont dans tests/partages/connecteurs-serveur.ts.
 */
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EtatForm } from '@/lib/actions/formulaire';
import type { Locale } from '@/lib/i18n/locales';
import type { EtatConnexion } from '@/lib/serveur/connexions';
import type { FileReceptions } from '@/lib/serveur/receptions';
import { cartes, liens, textes, verifierAnglais } from '../partages/pages-rendues';

const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  usager: { id: 'ana', estAdmin: false } as { id: string; estAdmin: boolean } | null,
  autorise: true,
  connexions: [] as EtatConnexion[],
  file: { nombres: { attente: 0, appliquee: 0, ignoree: 0, echec: 0 }, echecs: [] } as FileReceptions,
  issue: 'appliquee' as string | null,
  erreur: null as Error | null,
  appels: [] as unknown[][],
  rafraichis: [] as string[],
}));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: (chemin: string) => void etat.rafraichis.push(chemin) }));
vi.mock('react', async (importOriginal) => {
  const react = await importOriginal<typeof import('react')>();
  return { ...react, useActionState: (action: unknown) => [{}, action, false] };
});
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
vi.mock('@/lib/i18n/serveur', () => ({
  langueDeLaRequete: async () => etat.langue,
  adresseDansLaLangue: async (href: string) => href,
}));
vi.mock('@/lib/serveur/vue', () => ({
  exigerUsager: async () => etat.usager,
  usagerCourant: async () => etat.usager,
  vueDe: (usager: { id: string; estAdmin: boolean }) => ({ usagerId: usager.id, estAdmin: usager.estAdmin }),
}));
vi.mock('@/lib/serveur/limitation', () => ({ autoriser: async () => etat.autorise }));
const { noter } = vi.hoisted(() => ({
  noter:
    (nom: string, valeur: () => unknown = () => undefined) =>
    async (...args: unknown[]) => {
      etat.appels.push([nom, ...args]);
      if (etat.erreur) throw etat.erreur;
      return valeur();
    },
}));
vi.mock('@/lib/serveur/connexions', () => ({
  etatConnexions: async () => etat.connexions,
  connecterEssai: noter('connecter'),
  retirerAcces: noter('retirer'),
}));
vi.mock('@/lib/serveur/receptions', () => ({
  receptionsPourEquipe: async () => etat.file,
  relancerReception: noter('relancer', () => etat.issue),
  abandonnerReception: noter('abandonner'),
}));

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const { ErreurMetier } = await import('@/lib/serveur/erreurs');
const { deciderReception, gererConnexion } = await import('@/lib/actions/connexions');
const page = await import('@/app/mon-espace/connexions/page');
const equipe = await import('@/app/administration/receptions/page');

const ordinaires = (texte: string) => texte.replace(/[\u00a0\u202f]/g, ' ');
async function rendre(langue: Locale, contenu: () => Promise<ReactNode>): Promise<string> {
  etat.langue = langue;
  const enfant = await contenu();
  return ordinaires(renderToStaticMarkup(createElement(FournisseurLangue, { langue, langues: ['fr', 'en'] }, enfant)));
}
/** Carte du connecteur d'essai, ou null si la page n'en parle pas. */
async function carte(langue: Locale = 'fr'): Promise<string | null> {
  const html = await rendre(langue, page.default);
  return cartes(html).find((c) => /Connecteur d’essai|Test connector/.test(c)) ?? null;
}
async function envoyer(
  action: typeof gererConnexion,
  champs: Record<string, string>,
  langue: Locale = 'fr',
): Promise<EtatForm> {
  etat.langue = langue;
  const donnees = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) donnees.set(nom, valeur);
  return JSON.parse(ordinaires(JSON.stringify(await action({}, donnees)))) as EtatForm;
}

function connexion(champs: Partial<EtatConnexion> = {}): EtatConnexion {
  return {
    usagerId: 'ana',
    fournisseur: 'essai',
    compteExterne: 'essai-0a1b2c',
    statut: 'active',
    ouverteLe: '2026-12-10T15:00:00.000Z',
    retireeLe: null,
    retireePar: null,
    dernierMessageLe: null,
    enAttente: 0,
    enEchec: 0,
    sorties: 0,
    ...champs,
  };
}

beforeEach(() => {
  Object.assign(etat, {
    langue: 'fr',
    usager: { id: 'ana', estAdmin: false },
    autorise: true,
    connexions: [],
    issue: 'appliquee',
    erreur: null,
    appels: [],
    rafraichis: [],
  });
  etat.file = { nombres: { attente: 0, appliquee: 0, ignoree: 0, echec: 0 }, echecs: [] };
  vi.stubEnv('RUNAX_CONNECTEUR_ESSAI_SECRET', 'secret-de-test-0123456789-0123456789');
  vi.stubEnv('RUNAX_ENVIRONNEMENT', 'developpement');
  vi.stubEnv('NEXT_PUBLIC_INDEXABLE', 'false');
});
afterEach(() => vi.unstubAllEnvs());

describe('Mon espace › Connexions', () => {
  it('fermé, le connecteur d’essai n’apparaît pas ; aucun vrai service n’est dit ouvert', async () => {
    vi.stubEnv('RUNAX_CONNECTEUR_ESSAI_SECRET', '');
    expect(await carte()).toBeNull();
    const html = await rendre('fr', page.default);
    expect(textes(html).filter((texte) => texte === 'Disponible')).toHaveLength(1);
  });

  it('ouvert et jamais relié : il dit ce qu’il est, et propose de se connecter', async () => {
    const lu = textes((await carte()) ?? '');
    expect(lu).toContain('Non connecté');
    expect(lu.join(' ')).toContain('Il n’envoie que des données fictives');
    expect(lu.at(-1)).toBe('Connecter');
  });

  it('relié : le compte, le dernier message, les sorties reçues, et le retrait en deux gestes', async () => {
    etat.connexions = [connexion({ dernierMessageLe: '2026-12-10T17:32:00.000Z', sorties: 3 })];
    const lu = textes((await carte()) ?? '');
    expect(lu).toEqual(expect.arrayContaining(['Connecté', 'essai-0a1b2c', '10 décembre 2026 à 12 h 32', '3']));
    expect(lu.slice(-4)).toEqual([
      'Retirer l’accès',
      'Le service ne pourra plus rien envoyer, et ce qui attend encore sera effacé.',
      'Supprimer aussi de mon journal les 3 sorties reçues de ce service',
      'Retirer l’accès',
    ]);
  });

  it('dit ce qui attend et ce qui est en échec, sans laisser croire que tout est à jour', async () => {
    etat.connexions = [connexion({ enAttente: 1, enEchec: 2 })];
    const lu = textes((await carte()) ?? '');
    expect(lu).toContain('1 message n’a pas encore pu être traité. Un nouvel essai aura lieu de lui-même.');
    expect(lu).toContain('2 messages restent en échec après plusieurs essais. L’équipe peut les relancer.');
  });

  it.each([
    ['personne' as const, 'Vous avez retiré l’accès le 11 décembre 2026.'],
    ['source' as const, 'Le service a retiré l’accès le 11 décembre 2026.'],
  ])('retiré (%s) : qui, quand, et ce que deviennent les sorties', async (retireePar, phrase) => {
    const retiree = { statut: 'retiree', retireeLe: '2026-12-11T15:00:00.000Z', retireePar } as const;
    etat.connexions = [connexion({ ...retiree, sorties: 1 })];
    const lu = textes((await carte()) ?? '');
    expect(lu).toContain('Accès retiré');
    expect(lu).toContain(`${phrase} Plus aucune sortie n’est reçue. La sortie déjà reçue reste dans votre journal.`);
    expect(lu).toContain('Connecter de nouveau');
    expect(lu).toContain('Supprimer la sortie reçue');
  });

  it('fermé après avoir servi : l’accès se retire encore, sans proposer de se reconnecter', async () => {
    vi.stubEnv('RUNAX_CONNECTEUR_ESSAI_SECRET', '');
    etat.connexions = [connexion({ sorties: 1 })];
    const lu = textes((await carte()) ?? '');
    expect(lu).toContain('Retirer l’accès');
    expect(lu).not.toContain('Connecter');
  });

  it('se lit en anglais dans chaque état', async () => {
    const retiree = { statut: 'retiree', retireeLe: '2026-12-11T15:00:00.000Z' } as const;
    for (const connexions of [
      [],
      [connexion({ enAttente: 2, enEchec: 1, sorties: 2, dernierMessageLe: '2026-12-10T17:32:00.000Z' })],
      [connexion({ ...retiree, retireePar: 'source', sorties: 2 })],
      [connexion({ ...retiree, retireePar: 'personne' })],
    ]) {
      etat.connexions = connexions;
      verifierAnglais((await carte('en')) ?? 'carte absente');
    }
  });
});

describe('formulaire d’une connexion', () => {
  it('connecte, retire, et retire avec les sorties, dans la langue de la page', async () => {
    expect(await envoyer(gererConnexion, { geste: 'connecter', fournisseur: 'essai' })).toEqual({
      reussi: true,
      message: 'Connexion ouverte.',
    });
    expect(await envoyer(gererConnexion, { geste: 'retirer', fournisseur: 'essai' }, 'en')).toEqual({
      reussi: true,
      message: 'Access removed.',
    });
    const avec = { geste: 'retirer', fournisseur: 'essai', avecSorties: 'on' };
    expect((await envoyer(gererConnexion, avec)).message).toBe('Accès retiré, et sorties supprimées de votre journal.');
    expect(etat.appels).toEqual([
      ['connecter', 'ana'],
      ['retirer', 'ana', 'essai', false],
      ['retirer', 'ana', 'essai', true],
    ]);
    expect(etat.rafraichis).toContain('/mon-espace/connexions');
  });

  it('refuse sans compte, au-delà de la limite, un service inconnu, un connecteur fermé', async () => {
    const connecter = { geste: 'connecter', fournisseur: 'essai' };
    etat.usager = null;
    expect((await envoyer(gererConnexion, connecter)).message).toBe('Connectez-vous pour continuer.');
    etat.usager = { id: 'ana', estAdmin: false };
    etat.autorise = false;
    expect((await envoyer(gererConnexion, connecter)).message).toMatch(/Réessayez dans une heure/);
    etat.autorise = true;
    const ferme = 'Cette connexion n’est pas ouverte.';
    expect((await envoyer(gererConnexion, { ...connecter, fournisseur: 'strava' })).message).toBe(ferme);
    vi.stubEnv('RUNAX_CONNECTEUR_ESSAI_SECRET', '');
    expect((await envoyer(gererConnexion, connecter)).message).toBe(ferme);
    expect(etat.appels).toEqual([]);
  });

  it('montre le refus du serveur dans la langue de la page', async () => {
    etat.erreur = ErreurMetier.traduite('connections.notFound');
    const reponse = await envoyer(gererConnexion, { geste: 'retirer', fournisseur: 'essai' }, 'en');
    expect(reponse).toEqual({ message: 'There is no access to remove for this service.' });
  });
});

describe('Administration › Messages des connecteurs', () => {
  const echec = {
    id: 'r-1',
    fournisseur: 'essai',
    geste: 'activite',
    emisLe: '2026-12-10T12:30:00.000Z',
    recueLe: '2026-12-10T15:00:00.000Z',
    traiteeLe: '2026-12-10T16:21:00.000Z',
    essais: 5,
  } as const;

  it('n’existe pas hors de l’équipe', async () => {
    await expect(rendre('fr', equipe.default)).rejects.toThrow('page introuvable');
    etat.usager = null;
    await expect(rendre('fr', equipe.default)).rejects.toThrow(
      'redirection vers /compte/connexion?suite=/administration/receptions',
    );
  });

  it('compte les messages, et propose de relancer ou d’abandonner chaque échec', async () => {
    etat.usager = { id: 'equipe', estAdmin: true };
    etat.file = { nombres: { attente: 2, appliquee: 1240, ignoree: 7, echec: 1 }, echecs: [echec] };
    const html = await rendre('fr', equipe.default);
    const lu = textes(html);
    expect(lu).toEqual(expect.arrayContaining(['En attente', '2', 'Appliqués', '1 240', 'Laissés de côté', '7']));
    expect(lu.join(' ')).toContain('Activité créée ou corrigée');
    expect(lu.filter((texte) => ['Relancer', 'Abandonner'].includes(texte))).toEqual(['Relancer', 'Abandonner']);
    expect(liens(html)).toContain('/administration');
  });

  it('sans échec, elle le dit', async () => {
    etat.usager = { id: 'equipe', estAdmin: true };
    expect(textes(await rendre('fr', equipe.default)).join(' ')).toContain('Aucun message en échec.');
  });

  it('relance : la réponse dit ce qui s’est passé, pas ce qu’on espérait', async () => {
    etat.usager = { id: 'equipe', estAdmin: true };
    const relancer = { geste: 'relancer', receptionId: 'r-1' };
    const attendues: [string | null, boolean, RegExp][] = [
      ['appliquee', true, /^Message appliqué\.$/],
      ['ignoree', true, /laissé de côté/],
      ['attente', false, /a encore échoué/],
      [null, false, /déjà été traité/],
    ];
    for (const [issue, reussi, message] of attendues) {
      etat.issue = issue;
      const reponse = await envoyer(deciderReception, relancer);
      expect([reponse.reussi ?? false, reponse.message], String(issue)).toEqual([
        reussi,
        expect.stringMatching(message),
      ]);
    }
    expect(etat.appels[0]).toEqual(['relancer', { usagerId: 'equipe', estAdmin: true }, 'r-1']);
  });

  it('abandonne, ou refuse à qui n’est pas de l’équipe', async () => {
    const abandonner = { geste: 'abandonner', receptionId: 'r-1' };
    expect((await envoyer(deciderReception, abandonner)).message).toMatch(/réservée à l’équipe/);
    expect(etat.appels).toEqual([]);
    etat.usager = { id: 'equipe', estAdmin: true };
    expect(await envoyer(deciderReception, abandonner)).toEqual({
      reussi: true,
      message: 'Message abandonné : son contenu est effacé.',
    });
  });
});
