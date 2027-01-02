/**
 * GROK-49 : authentification, sessions et isolation entre comptes.
 * Stockage JSON temporaire, comptes fictifs en example.test. Horloge fixe : aucun jour réel.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  authentifier,
  bloquer,
  connecter,
  creerCompte,
  exporterDonnees,
  fermerSession,
  ouvrirSession,
  politiqueAcceptee,
  profilDe,
} from '@/lib/serveur/comptes';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { creerSortie, journalDe, sortieDeJournal } from '@/lib/serveur/journal';
import { empreinteJeton } from '@/lib/serveur/sessions';
import { QUEBEC, stockageJsonDeTest, type StockageDeTest } from '../partages/stockages';

vi.mock('server-only', () => ({}));

const MOT_DE_PASSE = 'une phrase de passe de test';
const MAINTENANT = new Date('2027-03-15T15:00:00.000Z');
const INSCRIPTION = {
  motDePasse: MOT_DE_PASSE,
  pays: QUEBEC.pays,
  ageMinimum: QUEBEC.ageMinimum,
};

let base: StockageDeTest;
const options = () => ({ stockage: base.stockage, maintenant: MAINTENANT });

beforeEach(async () => {
  base = await stockageJsonDeTest();
});
afterEach(async () => {
  await base.fermer();
});

async function compte(pseudo: string, courriel: string) {
  return creerCompte({ pseudo, courriel, ...INSCRIPTION }, options());
}

describe('authentification', () => {
  it('refuse un mot de passe faux et un courriel inconnu, sans ouvrir de session', async () => {
    await compte('test-ana', 'ana@example.test');
    expect(
      await authentifier({ courriel: 'ana@example.test', motDePasse: 'mauvais-mot-de-passe' }, options()),
    ).toBeNull();
    expect(await authentifier({ courriel: 'inconnu@example.test', motDePasse: MOT_DE_PASSE }, options())).toBeNull();
    expect(await connecter({ courriel: 'ana@example.test', motDePasse: 'mauvais-mot-de-passe' }, options())).toBeNull();
  });

  it('ouvre une session seulement après un mot de passe exact, puis la ferme', async () => {
    const cree = await compte('test-ana', 'ana@example.test');
    const ouverte = await connecter({ courriel: 'ana@example.test', motDePasse: MOT_DE_PASSE }, options());
    expect(ouverte?.usagerId).toBe(cree.usagerId);
    expect(ouverte?.jeton).toBeTruthy();
    const empreinte = empreinteJeton(ouverte!.jeton);
    expect(await base.stockage.lire((d) => d.sessions.parEmpreinte(empreinte))).not.toBeNull();
    await fermerSession(ouverte!.jeton, options());
    expect(await base.stockage.lire((d) => d.sessions.parEmpreinte(empreinte))).toBeNull();
  });

  it('n’ouvre pas de session pour un compte disparu', async () => {
    expect(await ouvrirSession('compte-absent', options())).toBeNull();
  });

  it('un compte inconnu n’a ni profil ni version de politique', async () => {
    expect(await profilDe('compte-absent', options())).toBeNull();
    expect(await politiqueAcceptee('compte-absent', options())).toBe('');
  });
});

describe('isolation des données', () => {
  it('le journal et l’export d’Ana restent invisibles pour Bo', async () => {
    const ana = await compte('test-ana', 'ana@example.test');
    const bo = await compte('test-bo', 'bo@example.test');
    const sortie = await creerSortie(
      ana.usagerId,
      {
        type: 'facile',
        sport: 'course',
        terrain: null,
        deniveleM: null,
        ressenti: '',
        rpe: 5,
        date: '2027-03-15',
        titre: 'Sortie privée d’Ana',
        notes: 'Note confidentielle d’Ana',
        distanceM: 5000,
        dureeS: 1800,
      },
      'saisie',
      options(),
    );

    expect((await journalDe(ana.usagerId, options())).map((s) => s.id)).toContain(sortie);
    expect(await journalDe(bo.usagerId, options())).toEqual([]);
    expect(await sortieDeJournal(bo.usagerId, sortie, options())).toBeNull();

    const exportAna = JSON.stringify(await exporterDonnees(ana.usagerId, options()));
    const exportBo = JSON.stringify(await exporterDonnees(bo.usagerId, options()));
    expect(exportAna).toContain('Note confidentielle d’Ana');
    expect(exportBo).not.toContain('Note confidentielle d’Ana');
    expect(exportBo).not.toContain('Sortie privée d’Ana');
    expect(exportAna).not.toContain(MOT_DE_PASSE);
  });

  it('refuse l’export d’un compte absent, le blocage de soi-même et d’un membre introuvable', async () => {
    const ana = await compte('test-ana', 'ana@example.test');
    await expect(exporterDonnees('compte-absent', options())).rejects.toBeInstanceOf(ErreurMetier);
    await expect(bloquer(ana.usagerId, ana.usagerId, options())).rejects.toThrow(
      'Vous ne pouvez pas vous bloquer vous-même.',
    );
    await expect(bloquer(ana.usagerId, 'membre-absent', options())).rejects.toThrow('Ce membre est introuvable.');
  });
});
