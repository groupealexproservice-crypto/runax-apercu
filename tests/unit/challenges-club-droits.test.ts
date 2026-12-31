import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { creerClub, quitterClub, rejoindreClub } from '@/lib/serveur/clubs';
import {
  challengesVisibles,
  classementChallenge,
  creerChallenge,
  pageChallenge,
  rejoindreChallenge,
} from '@/lib/serveur/social';
import { textesSocial } from '@/lib/i18n/textes/social';
import { insererUsagers, stockageJsonDeTest, usagerDeTest, type StockageDeTest } from '../partages/stockages';

describe('challenge réservé à un club', () => {
  let essai: StockageDeTest;

  beforeEach(async () => {
    essai = await stockageJsonDeTest();
    await insererUsagers(essai.stockage, usagerDeTest('createur'), usagerDeTest('membre'), usagerDeTest('temoin'));
  });

  afterEach(async () => {
    await essai.fermer();
  });

  const options = () => ({ stockage: essai.stockage });

  it('reste fermé à qui n’est pas membre, classement compris, et se rouvre seulement au membre', async () => {
    const { id: clubId } = await creerClub(
      'createur',
      { nom: 'Club fictif', description: 'Club de test', acces: 'membres' },
      options(),
    );
    const challengeId = await creerChallenge(
      'createur',
      {
        titre: 'Challenge du club',
        description: '',
        debut: '2026-12-20',
        fin: '2026-12-31',
        clubId,
      },
      options(),
    );

    expect(await pageChallenge('temoin', challengeId, options())).toBeNull();
    expect(await classementChallenge(challengeId, 'temoin', options())).toEqual([]);
    expect((await challengesVisibles('temoin', options())).map((challenge) => challenge.id)).not.toContain(challengeId);
    await expect(rejoindreChallenge('temoin', challengeId, options())).rejects.toMatchObject({
      cle: 'social.challengeMembersOnly',
    });

    await rejoindreClub('membre', clubId, options());
    expect(await pageChallenge('membre', challengeId, options())).toMatchObject({ participe: false });
    expect((await challengesVisibles('membre', options())).map((challenge) => challenge.id)).toContain(challengeId);

    await rejoindreChallenge('membre', challengeId, options());
    expect(await pageChallenge('membre', challengeId, options())).toMatchObject({ participe: true });

    await quitterClub('membre', clubId, options());
    expect(await pageChallenge('membre', challengeId, options())).toBeNull();
    expect(await classementChallenge(challengeId, 'membre', options())).toEqual([]);
  });

  it('dit sur la liste qu’un challenge de club reste aux membres', () => {
    expect(textesSocial.fr.challenges.lead).toMatch(/membres du club/);
    expect(textesSocial.en.challenges.lead).toMatch(/club’s members/);
  });
});
