/**
 * GROK-49 : droits de l’équipe sur les comptes. Un membre ne cherche ni ne supprime.
 * Horloge fixe. Comptes fictifs.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chercherCompte, supprimerCompteParEquipe } from '@/lib/serveur/equipe';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { insererUsagers, stockageJsonDeTest, usagerDeTest, type StockageDeTest } from '../partages/stockages';

vi.mock('server-only', () => ({}));

const EQUIPE = { usagerId: 'equipe', estAdmin: true };
const MEMBRE = { usagerId: 'ana', estAdmin: false };
const MAINTENANT = new Date('2027-03-15T15:00:00.000Z');

let base: StockageDeTest;
const options = () => ({
  stockage: base.stockage,
  maintenant: MAINTENANT,
  journal: { info: () => undefined },
  administrateurs: ['equipe@example.test', 'collegue@example.test'] as const,
});

beforeEach(async () => {
  base = await stockageJsonDeTest();
  await insererUsagers(
    base.stockage,
    usagerDeTest('equipe', 'test-equipe'),
    usagerDeTest('collegue', 'test-collegue'),
    usagerDeTest('ana', 'test-ana'),
    usagerDeTest('bo', 'test-bo'),
  );
});
afterEach(async () => {
  await base.fermer();
});

describe('RBAC équipe', () => {
  it('refuse une saisie trop longue, un membre ordinaire et un visiteur', async () => {
    await expect(chercherCompte(EQUIPE, 'x'.repeat(255), options())).rejects.toThrow(
      'Cette saisie est trop longue pour un pseudo ou une adresse.',
    );
    await expect(chercherCompte(MEMBRE, 'test-bo', options())).rejects.toBeInstanceOf(ErreurMetier);
    await expect(chercherCompte({ usagerId: null, estAdmin: true }, 'test-bo', options())).rejects.toBeInstanceOf(
      ErreurMetier,
    );
  });

  it('interdit à l’équipe de se supprimer elle-même, de supprimer un collègue, ou avec un mauvais pseudo', async () => {
    await expect(supprimerCompteParEquipe(EQUIPE, 'equipe', 'test-equipe', options())).rejects.toThrow(
      'Pour supprimer votre propre compte',
    );
    await expect(supprimerCompteParEquipe(EQUIPE, 'collegue', 'test-collegue', options())).rejects.toThrow(
      'Ce compte fait partie de l’équipe',
    );
    await expect(supprimerCompteParEquipe(EQUIPE, 'bo', 'pas-le-bon-pseudo', options())).rejects.toThrow(
      'Le pseudo retapé ne correspond pas',
    );
    await expect(supprimerCompteParEquipe(MEMBRE, 'bo', 'test-bo', options())).rejects.toBeInstanceOf(ErreurMetier);
    await expect(supprimerCompteParEquipe(EQUIPE, 'absent', 'test-absent', options())).rejects.toThrow(
      'Ce compte n’existe plus.',
    );
  });

  it('supprime un compte membre et laisse l’autre compte intact', async () => {
    const pseudo = await supprimerCompteParEquipe(EQUIPE, 'bo', 'test-bo', options());
    expect(pseudo).toBe('test-bo');
    expect(await base.stockage.lire((d) => d.usagers.parId('bo'))).toBeNull();
    expect(await base.stockage.lire((d) => d.usagers.parId('ana'))).not.toBeNull();
  });
});
