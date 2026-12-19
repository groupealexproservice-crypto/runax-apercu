import { describe, expect, it } from 'vitest';
import { CAMPS_PUBLIES, annuler, inscrire, placesPrises, type Camp, type InscriptionCamp } from '@/lib/domain/camps';

const camp: Camp = {
  id: 'stage-test',
  nom: 'Stage fictif',
  lieu: 'Lieu fictif',
  debut: '2026-07-01',
  fin: '2026-07-05',
  places: 2,
  listeAttente: true,
  ouvert: true,
  prixCents: null,
};

describe('stages', () => {
  it('ne publie aucun stage inventé', () => {
    expect(CAMPS_PUBLIES).toEqual([]);
  });

  it('refuse un stage fermé et une deuxième inscription', () => {
    expect(inscrire({ ...camp, ouvert: false }, [], 'a', '2026-01-01').ok).toBe(false);
    const premiere = inscrire(camp, [], 'a', '2026-01-01');
    expect(premiere.ok).toBe(true);
    if (!premiere.ok) return;
    const deuxieme = inscrire(camp, [premiere.inscription], 'a', '2026-01-02');
    expect(deuxieme).toEqual({ ok: false, raison: 'deja' });
  });

  it('met en attente quand c’est complet, et promeut la personne la plus ancienne', () => {
    const a = inscrire(camp, [], 'a', '2026-01-01');
    const b = inscrire(camp, a.ok ? [a.inscription] : [], 'b', '2026-01-02');
    const base = [a, b].flatMap((r) => (r.ok ? [r.inscription] : []));
    expect(placesPrises(base, camp.id)).toBe(2);
    const attente = inscrire(camp, base, 'c', '2026-01-03');
    const plusTard = inscrire(camp, attente.ok ? [...base, attente.inscription] : base, 'd', '2026-01-04');
    expect(attente.ok && attente.inscription.statut).toBe('attente');
    expect(plusTard.ok && plusTard.inscription.statut).toBe('attente');
    const sansListe = inscrire({ ...camp, listeAttente: false }, base, 'e', '2026-01-05');
    expect(sansListe).toEqual({ ok: false, raison: 'complet' });

    const toutes: InscriptionCamp[] = [
      ...base,
      ...(attente.ok ? [attente.inscription] : []),
      ...(plusTard.ok ? [plusTard.inscription] : []),
    ];
    const apres = annuler(toutes, camp.id, 'a');
    expect(apres.find((i) => i.athleteId === 'a')?.statut).toBe('annule');
    expect(apres.find((i) => i.athleteId === 'c')?.statut).toBe('inscrit');
    expect(apres.find((i) => i.athleteId === 'd')?.statut).toBe('attente');
    expect(placesPrises(apres, camp.id)).toBe(2);
  });
});
