import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { catalogueClubs, creerClub, gestionClub, pageClub, rejoindreClub } from '@/lib/serveur/clubs';
import { proposerSortie } from '@/lib/serveur/sorties-club';
import { textesClubs } from '@/lib/i18n/textes/clubs';
import { insererUsagers, stockageJsonDeTest, usagerDeTest, type StockageDeTest } from '../partages/stockages';

const MAINTENANT = new Date('2026-12-31T15:00:00.000Z');
const SORTIE = {
  titre: 'Footing fictif',
  lieu: 'Parc du quartier',
  debutLe: '2027-01-10',
  heure: '09:00',
  description: 'Allure facile.',
};

describe('droits d’un club pour qui n’en est pas membre', () => {
  let essai: StockageDeTest;

  beforeEach(async () => {
    essai = await stockageJsonDeTest();
    await insererUsagers(essai.stockage, usagerDeTest('createur'), usagerDeTest('membre'), usagerDeTest('temoin'));
  });

  afterEach(async () => {
    await essai.fermer();
  });

  const options = () => ({ stockage: essai.stockage, maintenant: MAINTENANT });

  it('montre le jour d’une sortie publique, sans le lieu, l’heure ni les noms', async () => {
    const { id, slug } = await creerClub(
      'createur',
      { nom: 'Club public fictif', description: 'Club de test', acces: 'public' },
      options(),
    );
    await proposerSortie('createur', id, SORTIE, options());

    const vue = await pageClub('temoin', slug, options());
    expect(vue).toMatchObject({
      estMembre: false,
      membres: [],
      publications: [],
      regularite: [],
      challenges: [],
    });
    expect(vue?.sorties).toEqual([
      expect.objectContaining({ titre: 'Footing fictif', debutLe: '2027-01-10', lieu: null, heure: null }),
    ]);
    expect(JSON.stringify(vue)).not.toMatch(/Parc du quartier|09:00|test-createur|test-membre/);

    await rejoindreClub('membre', id, options());
    expect((await pageClub('membre', slug, options()))?.sorties).toEqual([
      expect.objectContaining({ lieu: 'Parc du quartier', heure: '09:00' }),
    ]);
  });

  it('ferme un club privé et la gestion à qui n’encadre pas le club', async () => {
    const prive = await creerClub('createur', { nom: 'Club privé fictif', description: '', acces: 'prive' }, options());
    expect(await pageClub('temoin', prive.slug, options())).toBeNull();
    expect((await catalogueClubs('temoin', options())).map((club) => club.slug)).not.toContain(prive.slug);
    expect((await catalogueClubs(null, options())).map((club) => club.slug)).not.toContain(prive.slug);
    await expect(rejoindreClub('temoin', prive.id, options())).rejects.toMatchObject({ cle: 'social.clubUnavailable' });

    const ouvert = await creerClub('createur', { nom: 'Club des membres', description: '' }, options());
    await rejoindreClub('membre', ouvert.id, options());
    expect(await gestionClub('membre', ouvert.slug, options())).toBeNull();
    expect(await gestionClub('temoin', ouvert.slug, options())).toBeNull();
    expect(await gestionClub('createur', ouvert.slug, options())).toMatchObject({ administre: true });
  });

  it('dit sur le catalogue que le lieu et l’heure restent aux membres', () => {
    expect(textesClubs.fr.catalogue.lead).toMatch(/lieu et l’heure/);
    expect(textesClubs.en.catalogue.lead).toMatch(/place and time/);
  });
});
