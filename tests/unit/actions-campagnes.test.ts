import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EtatForm } from '@/lib/actions/formulaire';
import { REGLES_PAR_DEFAUT } from '@/lib/domain/campagnes';
import type { Locale } from '@/lib/i18n/locales';

/**
 * Formulaires des challenges collectifs : la personne lit une réponse dans sa langue et revient sur le challenge après la
 * connexion ; l'équipe lit chaque refus sous son champ et garde ce qu'elle a écrit. Le compte, la langue, la limite et le
 * serveur sont simulés ; ses règles sont dans tests/partages/campagnes-serveur.ts.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  usager: null as { id: string; estAdmin: boolean } | null,
  autorise: true,
  dejaInscrit: false,
  erreur: null as Error | null,
  appels: [] as [string, ...unknown[]][],
  rafraichis: [] as string[],
  bilan: { lignes: 0, avant: 5000, apres: 5000 },
}));

class Redirection extends Error {}

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: (chemin: string) => void etat.rafraichis.push(chemin) }));
vi.mock('next/navigation', () => ({
  redirect: (adresse: string) => {
    throw new Redirection(adresse);
  },
}));
vi.mock('@/lib/i18n/serveur', async () => {
  const { cibleDuLien } = await import('@/lib/i18n/pages');
  return {
    langueDeLaRequete: async () => etat.langue,
    adresseDansLaLangue: async (href: string) => cibleDuLien(etat.langue, href).href,
  };
});
vi.mock('@/lib/serveur/vue', () => ({
  usagerCourant: async () => etat.usager,
  vueDe: (usager: { id: string; estAdmin: boolean }) => ({ usagerId: usager.id, estAdmin: usager.estAdmin }),
}));
vi.mock('@/lib/serveur/limitation', () => ({ autoriser: async () => etat.autorise }));
vi.mock('@/lib/serveur/campagnes', () => {
  const repondre =
    (nom: string, valeur: () => unknown = () => undefined) =>
    async (...args: unknown[]) => {
      etat.appels.push([nom, ...args]);
      if (etat.erreur) throw etat.erreur;
      return valeur();
    };
  return {
    rejoindreCampagne: repondre('rejoindre', () => (etat.dejaInscrit ? 'deja' : 'inscrit')),
    quitterCampagne: repondre('quitter'),
    creerCampagne: repondre('creer', () => 'nouveau'),
    creerPilote: repondre('pilote', () => 'pilote-1'),
    modifierCampagne: repondre('modifier'),
    definirRegles: repondre('regles'),
    publierCampagne: repondre('publier'),
    archiverCampagne: repondre('archiver'),
    supprimerBrouillon: repondre('supprimer'),
    cloreSemaine: repondre('clore'),
    reconcilierCampagne: repondre('reconcilier', () => etat.bilan),
  };
});

const actions = await import('@/lib/actions/campagnes');
const equipe = await import('@/lib/actions/campagnes-equipe');
const { ErreurMetier } = await import('@/lib/serveur/erreurs');

function formulaire(champs: Record<string, string>): FormData {
  const donnees = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) donnees.set(nom, valeur);
  return donnees;
}

/** Réponse d'une action, ses espaces insécables remplacés par des espaces ordinaires pour la comparer. */
async function reponse(action: Action, champs: Record<string, string>): Promise<EtatForm> {
  const recue = await action({}, formulaire(champs));
  return JSON.parse(JSON.stringify(recue).replaceAll('\u00a0', ' ')) as EtatForm;
}

type Action = typeof actions.participerAuChallenge;
async function destination(action: Action, champs: Record<string, string>): Promise<string | null> {
  try {
    await action({}, formulaire(champs));
    return null;
  } catch (erreur) {
    if (erreur instanceof Redirection) return erreur.message;
    throw erreur;
  }
}

beforeEach(() => {
  etat.langue = 'fr';
  etat.usager = { id: 'ana', estAdmin: false };
  etat.autorise = true;
  etat.dejaInscrit = false;
  etat.erreur = null;
  etat.appels = [];
  etat.rafraichis = [];
});

describe('rejoindre et quitter un challenge collectif', () => {
  const rejoindre = { campagneId: 'c1', slug: 'decembre-ensemble', geste: 'rejoindre' };

  it('rejoint dans la langue de la page, sans se tromper au second clic', async () => {
    expect(await reponse(actions.participerAuChallenge, rejoindre)).toEqual({
      reussi: true,
      message: 'C’est fait : vous participez au challenge.',
    });
    expect(etat.appels).toEqual([['rejoindre', 'ana', 'c1', 'fr']]);
    expect(etat.rafraichis).toEqual(expect.arrayContaining(['/challenges/decembre-ensemble', '/mon-espace']));
    etat.dejaInscrit = true;
    etat.langue = 'en';
    expect(await reponse(actions.participerAuChallenge, rejoindre)).toEqual({
      reussi: true,
      message: 'You are already taking part in this challenge.',
    });
  });

  it('quitte, ou dit pourquoi ce n’est pas possible', async () => {
    expect(await reponse(actions.participerAuChallenge, { ...rejoindre, geste: 'quitter' })).toEqual({
      reussi: true,
      message: 'C’est fait : vous ne participez plus au challenge.',
    });
    etat.erreur = ErreurMetier.traduite('campaigns.over');
    expect(await reponse(actions.participerAuChallenge, rejoindre)).toEqual({
      message: 'Ce challenge est terminé : les inscriptions sont closes.',
    });
    etat.erreur = null;
    etat.autorise = false;
    expect(await reponse(actions.participerAuChallenge, rejoindre)).toEqual({
      message: 'Trop d’inscriptions en peu de temps. Réessayez dans une heure.',
    });
    etat.autorise = true;
    etat.erreur = new Error('Panne');
    await expect(actions.participerAuChallenge({}, formulaire(rejoindre))).rejects.toThrow('Panne');
  });

  it('sans compte, la connexion ramène au challenge ; une adresse forgée ramène au catalogue', async () => {
    etat.usager = null;
    expect(await destination(actions.participerAuChallenge, rejoindre)).toBe(
      '/compte/connexion?suite=%2Fchallenges%2Fdecembre-ensemble',
    );
    expect(await destination(actions.participerAuChallenge, { ...rejoindre, slug: '../../ailleurs' })).toBe(
      '/compte/connexion?suite=%2Fchallenges',
    );
    expect(etat.appels).toEqual([]);
  });
});

describe('gestes de l’équipe', () => {
  const SAISIE = {
    slug: 'hiver-ensemble',
    titreFr: 'Hiver ensemble',
    titreEn: 'Winter together',
    accrocheFr: 'Accroche.',
    accrocheEn: 'Tagline.',
    descriptionFr: 'Description.',
    descriptionEn: 'Description.',
    debut: '2027-01-04',
    fin: '2027-01-31',
    fuseau: 'America/Montreal',
    objectifKm: '2 000',
  };
  const REGLEMENT = {
    campagneId: 'c1',
    distanceMinKm: '1',
    'sport-course': 'on',
    saisieManuelle: 'on',
    depuis: 'inscription',
    plafondJourKm: '',
    delaiCorrectionJours: '3',
  };

  beforeEach(() => {
    etat.usager = { id: 'equipe', estAdmin: true };
  });

  it('refuse toute personne hors de l’équipe, sans rien appeler', async () => {
    for (const usager of [null, { id: 'ana', estAdmin: false }]) {
      etat.usager = usager;
      for (const action of [
        equipe.enregistrerChallenge,
        equipe.creerPiloteMontreal,
        equipe.enregistrerReglement,
        equipe.gererChallenge,
      ]) {
        const reponse = await action({}, formulaire({ campagneId: 'c1', geste: 'publier' }));
        expect(reponse.message).toMatch(/réservée à l’équipe/);
        expect(reponse.reussi).toBeUndefined();
      }
    }
    expect(etat.appels).toEqual([]);
  });

  it('crée puis ouvre la fiche ; un refus se lit sous son champ, et la saisie reste', async () => {
    expect(await destination(equipe.enregistrerChallenge, SAISIE)).toBe('/administration/challenges/nouveau?avis=cree');
    expect(etat.appels[0]?.[0]).toBe('creer');
    etat.appels = [];
    const refus = await equipe.enregistrerChallenge({}, formulaire({ ...SAISIE, titreFr: '', objectifKm: 'beaucoup' }));
    expect(Object.keys(refus.erreurs ?? {}).sort()).toEqual(['objectifKm', 'titreFr']);
    expect(refus.valeurs).toMatchObject({ objectifKm: 'beaucoup', titreEn: 'Winter together' });
    expect(etat.appels).toEqual([]);
    etat.erreur = new ErreurMetier('Cette adresse est déjà prise par un autre challenge.');
    expect(await equipe.enregistrerChallenge({}, formulaire({ ...SAISIE, campagneId: 'c1' }))).toMatchObject({
      message: 'Cette adresse est déjà prise par un autre challenge.',
      valeurs: { slug: 'hiver-ensemble' },
    });
    expect(etat.appels[0]?.[0]).toBe('modifier');
  });

  it('écrit un règlement complet ; une case décochée reste décochée après un refus', async () => {
    const reponse = await equipe.enregistrerReglement({}, formulaire(REGLEMENT));
    expect(reponse).toMatchObject({ reussi: true });
    expect(etat.appels[0]).toEqual([
      'regles',
      { usagerId: 'equipe', estAdmin: true },
      'c1',
      REGLES_PAR_DEFAUT,
      { effetLe: '', resumeFr: '', resumeEn: '' },
    ]);
    // Une case décochée n'est pas envoyée par le navigateur.
    const sansCase = formulaire(REGLEMENT);
    for (const nom of ['sport-course', 'saisieManuelle']) sansCase.delete(nom);
    const refus = await equipe.enregistrerReglement({}, sansCase);
    expect(refus.erreurs).toEqual({ sports: 'Choisissez au moins une activité.' });
    expect(refus.valeurs).toMatchObject({ 'sport-course': '', saisieManuelle: '', distanceMinKm: '1' });
  });

  it('publie, archive, recalcule et supprime ; le pilote ouvre sa fiche', async () => {
    const geste = (nom: string, champs: Record<string, string> = {}) =>
      reponse(equipe.gererChallenge, { campagneId: 'c1', geste: nom, ...champs });
    etat.bilan = { lignes: 2, avant: 5000, apres: 7500 };
    expect((await geste('recalculer')).message).toBe('Total recalculé : 5 km avant, 7,5 km après.');
    // Des lignes corrigées sans que la somme change se disent aussi : rien n'est donné pour juste à tort.
    etat.bilan = { lignes: 1, avant: 5000, apres: 5000 };
    expect((await geste('recalculer')).message).toBe('Total recalculé : 5 km avant, 5 km après.');
    etat.bilan = { lignes: 0, avant: 5000, apres: 5000 };
    expect((await geste('recalculer')).message).toBe('Total vérifié : 5 km, rien à corriger.');
    expect((await geste('clore', { periodeId: 'p1' })).message).toBe('Semaine close : ses sommes ne changent plus.');
    expect((await geste('inconnu')).message).toBe('Geste inconnu.');
    expect(etat.appels.map(([nom]) => nom)).toEqual(['reconcilier', 'reconcilier', 'reconcilier', 'clore']);
    for (const [nom, avis] of [
      ['publier', 'publie'],
      ['archiver', 'archive'],
    ]) {
      expect(await destination(equipe.gererChallenge, { campagneId: 'c1', geste: nom ?? '' })).toBe(
        `/administration/challenges/c1?avis=${avis}`,
      );
      expect(etat.appels.at(-1)?.[0]).toBe(nom);
    }
    expect(await destination(equipe.gererChallenge, { campagneId: 'c1', geste: 'supprimer' })).toBe(
      '/administration/challenges?avis=supprime',
    );
    expect(await destination(equipe.creerPiloteMontreal, {})).toBe('/administration/challenges/pilote-1?avis=pilote');
  });
});
