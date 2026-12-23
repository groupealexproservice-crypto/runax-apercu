import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locale } from '@/lib/i18n/locales';

/**
 * Envoi d'un message, par l'athlète ou son coach, et par l'équipe : chaque formulaire appelle la fonction qui vérifie
 * ses droits, le texte écrit revient après un refus, et la limite est de 60 messages par heure. Le compte, la langue, la
 * limite et le serveur sont simulés ; ce que le serveur ouvre ou refuse est dans tests/partages/protection-donnees.ts.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  usager: null as { id: string; estAdmin: boolean } | null,
  autorise: true,
  limites: [] as unknown[][],
  envois: [] as unknown[][],
  erreur: null as Error | null,
}));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }));
vi.mock('@/lib/i18n/serveur', () => ({ langueDeLaRequete: async () => etat.langue }));
vi.mock('@/lib/serveur/vue', () => ({ usagerCourant: async () => etat.usager }));
vi.mock('@/lib/serveur/limitation', () => ({
  autoriser: async (...demande: unknown[]) => {
    etat.limites.push(demande);
    return etat.autorise;
  },
}));
vi.mock('@/lib/serveur/suivi', () => {
  const envoyer =
    (nom: string) =>
    async (...parametres: unknown[]) => {
      if (etat.erreur) throw etat.erreur;
      etat.envois.push([nom, ...parametres]);
    };
  return { envoyerMessage: envoyer('personne'), envoyerMessageEquipe: envoyer('equipe') };
});

const { posterMessage } = await import('@/lib/actions/messages');
const { ErreurMetier } = await import('@/lib/serveur/erreurs');

function formulaire(champs: Record<string, string>): FormData {
  const donnees = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) donnees.set(nom, valeur);
  return donnees;
}
const MESSAGE = { correspondant: 'coach-test', texte: 'Message de test.' };
const DE_L_EQUIPE = { correspondant: '', athlete: 'athlete-test', coach: 'coach-test', texte: 'Message de test.' };

beforeEach(() => {
  etat.langue = 'fr';
  etat.usager = { id: 'compte-test', estAdmin: false };
  etat.autorise = true;
  etat.erreur = null;
  etat.limites.length = 0;
  etat.envois.length = 0;
});

describe('envoi d’un message', () => {
  it('l’athlète ou le coach écrit à son correspondant, 60 fois par heure au plus', async () => {
    expect(await posterMessage({}, formulaire(MESSAGE))).toEqual({ reussi: true, message: 'Message envoyé.' });
    expect(etat.envois).toEqual([['personne', 'compte-test', 'coach-test', 'Message de test.']]);
    expect(etat.limites).toEqual([['message:compte-test', 60, 60 * 60 * 1000]]);
    etat.langue = 'en';
    expect(await posterMessage({}, formulaire(MESSAGE))).toEqual({ reussi: true, message: 'Message sent.' });
  });

  it('le formulaire de l’administration passe par la fonction de l’équipe, avec le rôle du compte', async () => {
    etat.usager = { id: 'equipe-test', estAdmin: true };
    expect(await posterMessage({}, formulaire(DE_L_EQUIPE))).toEqual({ reussi: true, message: 'Message envoyé.' });
    const fil = { athleteId: 'athlete-test', coachId: 'coach-test' };
    expect(etat.envois).toEqual([['equipe', 'equipe-test', fil, true, 'Message de test.']]);
    // Un compte ordinaire qui forge ce formulaire est transmis comme tel : la fonction de l'équipe le refuse.
    etat.usager = { id: 'compte-test', estAdmin: false };
    await posterMessage({}, formulaire(DE_L_EQUIPE));
    expect(etat.envois.at(-1)).toEqual(['equipe', 'compte-test', fil, false, 'Message de test.']);
  });

  it('un refus rend le texte écrit, dans la langue de la page, et rien ne part', async () => {
    const valeurs = { texte: MESSAGE.texte };
    for (const [langue, limite, ferme] of [
      [
        'fr',
        'Vous avez envoyé beaucoup de messages en peu de temps. Réessayez dans une heure.',
        'Ce fil ne vous est pas ouvert.',
      ],
      [
        'en',
        'You have sent a lot of messages in a short time. Try again in an hour.',
        'This thread is not open to you.',
      ],
    ] as const) {
      etat.langue = langue;
      etat.autorise = false;
      expect(await posterMessage({}, formulaire(MESSAGE)), langue).toEqual({ message: limite, valeurs });
      etat.autorise = true;
      etat.erreur = ErreurMetier.traduite('coaching.thread.closed');
      expect(await posterMessage({}, formulaire(MESSAGE)), langue).toEqual({ message: ferme, valeurs });
      etat.erreur = null;
    }
    expect(etat.envois).toEqual([]);
  });

  it('sans connexion, rien ne part ; une erreur imprévue n’est pas maquillée en message', async () => {
    etat.usager = null;
    expect((await posterMessage({}, formulaire(MESSAGE))).reussi).toBeUndefined();
    expect(etat.envois).toEqual([]);
    etat.usager = { id: 'compte-test', estAdmin: false };
    etat.erreur = new Error('panne imprévue');
    await expect(posterMessage({}, formulaire(MESSAGE))).rejects.toThrow('panne imprévue');
  });
});
