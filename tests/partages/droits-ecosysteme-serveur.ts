/**
 * Droits de l’écosystème, joués sur les deux stockages : club, challenge de club, événement, modération et connexion d’essai.
 * Usagers A et B, visiteur, membre et encadrement. Données fictives seulement.
 */
import { afterEach, beforeEach, expect, it } from 'vitest';
import type { Vue } from '@/lib/domain/communaute';
import type { SortieValidee } from '@/lib/domain/sorties';
import { catalogueClubs, creerClub, gestionClub, pageClub, quitterClub, rejoindreClub } from '@/lib/serveur/clubs';
import { signaler, traiterSignalement } from '@/lib/serveur/communaute';
import { connecterEssai, etatConnexions } from '@/lib/serveur/connexions';
import { creerSortie, definirPartage } from '@/lib/serveur/journal';
import { contesterDecision, decisionsPourAuteur, signalementsDe } from '@/lib/serveur/moderation';
import {
  challengesVisibles,
  classementChallenge,
  creerChallenge,
  creerEvenement,
  definirSocialMasque,
  evenementsVisibles,
  modifierChallenge,
  modifierEvenement,
  pageChallenge,
  pageEvenement,
  rejoindreChallenge,
  rejoindreEvenement,
  supprimerChallengeCree,
  supprimerEvenementCree,
} from '@/lib/serveur/social';
import { proposerSortie } from '@/lib/serveur/sorties-club';
import { COURSE, insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const MAINTENANT = new Date('2026-12-31T15:00:00.000Z');
const EQUIPE: Vue = { usagerId: 'equipe', estAdmin: true };
const TEMOIN: Vue = { usagerId: 'temoin', estAdmin: false };
const EXPLICATION = 'Texte de test : lien commercial répété dans les notes de la sortie.';
const SORTIE_CLUB = {
  titre: 'Footing fictif',
  lieu: 'Parc du quartier',
  debutLe: '2027-01-10',
  heure: '09:00',
  description: 'Allure facile.',
};
const SORTIE: SortieValidee = {
  date: '2026-12-10',
  type: 'facile',
  ...COURSE,
  titre: 'Sortie fictive à modérer',
  distanceM: 8000,
  dureeS: 2700,
  deniveleM: 20,
  notes: 'Donnée de test, sans valeur réelle.',
  ressenti: '',
  rpe: null,
};

export function suiteDroitsEcosysteme(fabrique: FabriqueStockage): void {
  let essai: StockageDeTest;

  beforeEach(async () => {
    essai = await fabrique();
    await insererUsagers(
      essai.stockage,
      usagerDeTest('createur'),
      usagerDeTest('membre'),
      usagerDeTest('temoin'),
      usagerDeTest('autrice'),
      usagerDeTest('equipe'),
      usagerDeTest('autre'),
      usagerDeTest('ana'),
      usagerDeTest('bo'),
    );
  });

  afterEach(async () => {
    await essai.fermer();
  });

  const options = () => ({ stockage: essai.stockage, maintenant: MAINTENANT });

  it('cache au visiteur et au témoin le lieu, l’heure et les noms d’un club public', async () => {
    const { id, slug } = await creerClub(
      'createur',
      { nom: 'Club public fictif', description: 'Club de test', acces: 'public' },
      options(),
    );
    await proposerSortie('createur', id, SORTIE_CLUB, options());

    for (const lecteur of [null, 'temoin'] as const) {
      const vue = await pageClub(lecteur, slug, options());
      expect(vue).toMatchObject({ estMembre: false, membres: [], publications: [], regularite: [], challenges: [] });
      expect(vue?.sorties).toEqual([
        expect.objectContaining({ titre: 'Footing fictif', debutLe: '2027-01-10', lieu: null, heure: null }),
      ]);
      expect(JSON.stringify(vue)).not.toMatch(/Parc du quartier|09:00|test-createur/);
    }

    await rejoindreClub('membre', id, options());
    expect((await pageClub('membre', slug, options()))?.sorties).toEqual([
      expect.objectContaining({ lieu: 'Parc du quartier', heure: '09:00' }),
    ]);
    expect(await gestionClub('membre', slug, options())).toBeNull();
    expect(await gestionClub('createur', slug, options())).toMatchObject({ administre: true });
  });

  it('ferme un club privé, et le challenge du club, à qui n’en est pas membre', async () => {
    const prive = await creerClub('createur', { nom: 'Club privé fictif', description: '', acces: 'prive' }, options());
    expect(await pageClub(null, prive.slug, options())).toBeNull();
    expect(await pageClub('temoin', prive.slug, options())).toBeNull();
    expect((await catalogueClubs(null, options())).map((club) => club.slug)).not.toContain(prive.slug);

    const club = await creerClub('createur', { nom: 'Club des membres', description: '', acces: 'membres' }, options());
    const challengeId = await creerChallenge(
      'createur',
      { titre: 'Challenge du club', description: '', debut: '2026-12-20', fin: '2026-12-31', clubId: club.id },
      options(),
    );
    expect(await pageChallenge('temoin', challengeId, options())).toBeNull();
    expect(await classementChallenge(challengeId, 'temoin', options())).toEqual([]);
    expect((await challengesVisibles('temoin', options())).map((challenge) => challenge.id)).not.toContain(challengeId);
    await expect(rejoindreChallenge('temoin', challengeId, options())).rejects.toMatchObject({
      cle: 'social.challengeMembersOnly',
    });

    await rejoindreClub('membre', club.id, options());
    await rejoindreChallenge('membre', challengeId, options());
    expect(await pageChallenge('membre', challengeId, options())).toMatchObject({ participe: true });
    await quitterClub('membre', club.id, options());
    expect(await pageChallenge('membre', challengeId, options())).toBeNull();
    expect(await classementChallenge(challengeId, 'membre', options())).toEqual([]);
  });

  it('laisse un challenge ouvert aux membres, et refuse sa modification à une autre personne', async () => {
    const challengeId = await creerChallenge(
      'createur',
      { titre: 'Challenge ouvert fictif', description: '', debut: '2026-12-20', fin: '2027-01-15', clubId: '' },
      options(),
    );
    expect((await challengesVisibles('temoin', options())).map((challenge) => challenge.id)).toContain(challengeId);
    expect(await pageChallenge('temoin', challengeId, options())).toMatchObject({
      participe: false,
      estCreateur: false,
    });
    await expect(
      modifierChallenge(
        'temoin',
        challengeId,
        { titre: 'Titre pris', description: '', debut: '2026-12-20', fin: '2027-01-16' },
        options(),
      ),
    ).rejects.toMatchObject({ cle: 'social.notCreator' });
    await expect(supprimerChallengeCree('temoin', challengeId, options())).rejects.toMatchObject({
      cle: 'social.notCreator',
    });
    expect(await pageChallenge('createur', challengeId, options())).toMatchObject({ estCreateur: true });

    await essai.stockage.transaction((d) => definirSocialMasque(d, 'challenge', challengeId, true));
    expect(await pageChallenge('createur', challengeId, options())).toBeNull();
    expect(await pageChallenge('temoin', challengeId, options())).toBeNull();
    expect(await classementChallenge(challengeId, 'temoin', options())).toEqual([]);
    expect((await challengesVisibles('temoin', options())).map((challenge) => challenge.id)).not.toContain(challengeId);
    await expect(rejoindreChallenge('temoin', challengeId, options())).rejects.toMatchObject({
      cle: 'social.challengeUnavailable',
    });
  });

  it('garde les événements ouverts entre membres, hors des sorties de club, et refuse l’écriture à une autre personne', async () => {
    const evenementId = await creerEvenement(
      'createur',
      { titre: 'Sortie ouverte fictive', lieu: 'Parc fictif', debutLe: '2027-01-15', description: '' },
      options(),
    );
    expect((await evenementsVisibles('temoin', options())).map((evenement) => evenement.id)).toContain(evenementId);
    expect(await pageEvenement('temoin', evenementId, options())).toMatchObject({
      participe: false,
      estCreateur: false,
    });
    await expect(
      modifierEvenement(
        'temoin',
        evenementId,
        { titre: 'Titre pris', lieu: 'Ailleurs', debutLe: '2027-01-16', description: '' },
        options(),
      ),
    ).rejects.toMatchObject({ cle: 'social.notCreator' });
    await expect(supprimerEvenementCree('temoin', evenementId, options())).rejects.toMatchObject({
      cle: 'social.notCreator',
    });
    expect(await pageEvenement('createur', evenementId, options())).toMatchObject({ estCreateur: true });

    const club = await creerClub('createur', { nom: 'Club des sorties', description: '', acces: 'public' }, options());
    const sortieId = await proposerSortie('createur', club.id, SORTIE_CLUB, options());
    expect((await evenementsVisibles('createur', options())).map((evenement) => evenement.id)).not.toContain(sortieId);
    expect((await evenementsVisibles('temoin', options())).map((evenement) => evenement.id)).not.toContain(sortieId);
    expect(await pageEvenement('createur', sortieId, options())).toBeNull();
    expect(await pageEvenement('temoin', sortieId, options())).toBeNull();
    await expect(rejoindreEvenement('temoin', sortieId, options())).rejects.toMatchObject({
      cle: 'social.eventUnavailable',
    });

    await essai.stockage.transaction((d) => definirSocialMasque(d, 'evenement', evenementId, true));
    expect(await pageEvenement('createur', evenementId, options())).toBeNull();
    expect(await pageEvenement('temoin', evenementId, options())).toBeNull();
    expect((await evenementsVisibles('temoin', options())).map((evenement) => evenement.id)).not.toContain(evenementId);
    await expect(rejoindreEvenement('temoin', evenementId, options())).rejects.toMatchObject({
      cle: 'social.eventUnavailable',
    });
  });

  it('cache à l’auteur qui a signalé, et refuse la lecture et la contestation à une autre personne', async () => {
    const sortieId = await creerSortie('autrice', SORTIE, 'saisie', options());
    await definirPartage('autrice', sortieId, 'membres', true, options());
    await signaler(TEMOIN, { type: 'sortie', id: sortieId, sortieId: null }, 'spam', '', options());
    const signalementId =
      (await essai.stockage.lire((d) => d.signalements.envoyesPar('temoin'))).find((g) => g.cibleId === sortieId)?.id ??
      '';
    await traiterSignalement(EQUIPE, signalementId, 'masquer', { regle: 'spam', explication: EXPLICATION }, options());

    const decisions = await decisionsPourAuteur('autrice', 'fr', options());
    expect(decisions).toHaveLength(1);
    const vuParAuteur = JSON.stringify(decisions);
    for (const interdit of ['temoin', 'test-temoin', 'equipe', 'test-equipe', 'signalementId']) {
      expect(vuParAuteur).not.toContain(interdit);
    }
    expect(JSON.stringify(await signalementsDe('temoin', 'fr', options()))).not.toContain(EXPLICATION);
    expect(await decisionsPourAuteur('autre', 'fr', options())).toEqual([]);
    await expect(
      contesterDecision(
        'autre',
        decisions[0]?.id ?? '',
        'Texte de test : cette sortie n’est pas de la publicité.',
        options(),
      ),
    ).rejects.toThrow(/introuvable/);
  });

  it('ne montre à une personne que sa propre connexion d’essai', async () => {
    await connecterEssai('ana', options());
    const siennes = await etatConnexions('ana', options());
    expect(siennes).toMatchObject([{ usagerId: 'ana', fournisseur: 'essai', statut: 'active' }]);
    expect(await etatConnexions('bo', options())).toEqual([]);
    expect(JSON.stringify(await etatConnexions('bo', options()))).not.toContain(siennes[0]?.compteExterne ?? 'essai-');
  });
}
