import { beforeEach, describe, expect, it, vi } from 'vitest';
import { donnerAccordRecuperation, retirerAccordRecuperation } from '@/lib/actions/consentements';
import { enregistrerBilan } from '@/lib/actions/recuperation';

const m = vi.hoisted(() => ({
  revalidate: vi.fn(),
  connecte: vi.fn(),
  courant: vi.fn(),
  accorder: vi.fn(),
  retirer: vi.fn(),
  enregistrer: vi.fn(),
}));
vi.mock('next/cache', () => ({ revalidatePath: m.revalidate }));
vi.mock('@/lib/i18n/serveur', () => ({ langueDeLaRequete: async () => 'fr' }));
vi.mock('@/lib/serveur/vue', () => ({ usagerConnecte: m.connecte, usagerCourant: m.courant }));
vi.mock('@/lib/serveur/consentements', () => ({
  accorderConsentement: m.accorder,
  retirerConsentement: m.retirer,
}));
vi.mock('@/lib/serveur/recuperation', () => ({ enregistrerBilanDuJour: m.enregistrer }));

function formulaire(champs: Record<string, string>) {
  const f = new FormData();
  for (const [cle, valeur] of Object.entries(champs)) f.set(cle, valeur);
  return f;
}

describe('récupération : actions serveur et invalidation du cache', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    m.connecte.mockResolvedValue({ id: 'athlete-a', politiqueAJour: true });
    m.courant.mockResolvedValue({ id: 'athlete-a', politiqueAJour: true });
    m.retirer.mockResolvedValue(true);
  });

  it('accord exprès du compte session uniquement, rafraîchit page intelligence', async () => {
    const f = formulaire({ accord: 'on', usagerId: 'athlete-b' });
    expect((await donnerAccordRecuperation({}, f)).reussi).toBe(true);
    expect(m.accorder).toHaveBeenCalledExactlyOnceWith('athlete-a', 'recuperation', 'fr');
    expect(m.revalidate).toHaveBeenCalledWith('/mon-espace/intelligence');
    expect(m.revalidate).toHaveBeenCalledWith('/mon-espace/recuperation');
  });

  it('refuse accord sans case cochée ou sans session, sans cache invalidé', async () => {
    expect((await donnerAccordRecuperation({}, formulaire({}))).reussi).not.toBe(true);
    m.connecte.mockResolvedValue(null);
    expect((await donnerAccordRecuperation({}, formulaire({ accord: 'on' }))).reussi).not.toBe(true);
    expect(m.accorder).not.toHaveBeenCalled();
    expect(m.revalidate).not.toHaveBeenCalled();
  });

  it('retire accord du compte session même si politique non à jour et rafraîchit intelligence', async () => {
    m.connecte.mockResolvedValue({ id: 'athlete-a', politiqueAJour: false });
    expect((await retirerAccordRecuperation({}, formulaire({ usagerId: 'athlete-b' }))).reussi).toBe(true);
    expect(m.retirer).toHaveBeenCalledExactlyOnceWith('athlete-a', 'recuperation');
    expect(m.revalidate).toHaveBeenCalledWith('/mon-espace/intelligence');
    expect(m.revalidate).toHaveBeenCalledWith('/mon-espace/recuperation');
  });

  it('sans session, refus du retrait direct', async () => {
    m.connecte.mockResolvedValue(null);
    expect((await retirerAccordRecuperation({}, formulaire({ usagerId: 'athlete-b' }))).reussi).not.toBe(true);
    expect(m.retirer).not.toHaveBeenCalled();
    expect(m.revalidate).not.toHaveBeenCalled();
  });

  it('bilan validé du compte session rafraîchit intelligence', async () => {
    expect((await enregistrerBilan({}, formulaire({ fatigue: '5', usagerId: 'athlete-b' }))).reussi).toBe(true);
    expect(m.enregistrer).toHaveBeenCalledExactlyOnceWith('athlete-a', {
      fatigue: 5,
      sommeilMin: null,
      qualiteSommeil: null,
      note: null,
    });
    expect(m.revalidate).toHaveBeenCalledWith('/mon-espace/intelligence');
    expect(m.revalidate).toHaveBeenCalledWith('/mon-espace/recuperation');
  });

  it('sans session ou bilan invalide, aucune écriture ni invalidation', async () => {
    expect((await enregistrerBilan({}, formulaire({ fatigue: '6' }))).reussi).not.toBe(true);
    m.courant.mockResolvedValue(null);
    expect((await enregistrerBilan({}, formulaire({ fatigue: '5', usagerId: 'athlete-b' }))).reussi).not.toBe(true);
    expect(m.enregistrer).not.toHaveBeenCalled();
    expect(m.revalidate).not.toHaveBeenCalled();
  });
});
