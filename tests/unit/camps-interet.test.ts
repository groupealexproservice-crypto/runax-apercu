import { describe, expect, it } from 'vitest';
import { CAMPS_PUBLIES, placesPrises } from '@/lib/domain/camps';
import { initialiserInteret, modifierInteret, vueInteret, type CampInteret } from '@/lib/domain/camps-interet';

const camp: CampInteret = Object.freeze({
  id: 'stage-fictif',
  debut: '2030-07-01T13:00:00.000Z',
  fin: '2030-07-05T20:00:00.000Z',
  fuseau: 'America/Toronto',
  niveau: 'regulier',
  capacite: 2,
  disponibilite: 'offerte',
});
const maintenant = '2030-06-01T00:00:00.000Z';
const initial = initialiserInteret(camp.id);
const exprimer = { revision: 1, action: 'exprimer' } as const;

describe('intérêt stage fictif, sans réservation', () => {
  it('conserve catalogue vide et compteur existant à zéro', () => {
    const r = modifierInteret(camp, initial, exprimer, maintenant);
    expect(r).toEqual({ ok: true, etat: { ...initial, revision: 1, interet: true } });
    expect(CAMPS_PUBLIES).toEqual([]);
    expect(placesPrises([], camp.id)).toBe(0);
    expect(initial).toEqual(initialiserInteret(camp.id));
    expect(camp.capacite).toBe(2);
  });

  it.each([{ capacite: null }, { disponibilite: 'inconnue' as const }, { disponibilite: 'complete' as const }])(
    'refuse les états non confirmés ou complets : %j',
    (delta) => {
      const autre = { ...camp, ...delta };
      expect(modifierInteret(autre, initial, exprimer, maintenant)).toEqual({
        ok: false,
        raison: autre.disponibilite === 'complete' ? 'complete' : 'inconnue',
        etat: initial,
      });
    },
  );

  it.each([
    { capacite: 0 },
    { capacite: 2.5 },
    { capacite: -1 },
    { capacite: Infinity },
    { debut: '2030-02-30T13:00:00.000Z' },
    { fin: camp.debut },
    { fuseau: 'Not/AZone' },
    { fuseau: '+04:00' },
    { niveau: 'diagnostic' as CampInteret['niveau'] },
  ])('refuse une offre invalide : %j', (delta) => {
    const autre = { ...camp, ...delta };
    expect(vueInteret(autre, 'fr')).toBeNull();
    expect(modifierInteret(autre, initial, exprimer, maintenant)).toEqual({
      ok: false,
      raison: 'invalide',
      etat: initial,
    });
  });

  it('refuse période commencée et instant non canonique', () => {
    expect(modifierInteret(camp, initial, exprimer, camp.debut)).toMatchObject({ ok: false, raison: 'periode' });
    expect(modifierInteret(camp, initial, exprimer, '2030-06-01')).toMatchObject({ ok: false, raison: 'invalide' });
  });

  it('rejeu exact idempotent, conflit et révision sautée refusés, retrait possible même après fermeture', () => {
    const actif = modifierInteret(camp, initial, exprimer, maintenant).etat;
    expect(modifierInteret(camp, actif, exprimer, maintenant)).toEqual({ ok: true, etat: actif });
    expect(modifierInteret(camp, actif, { revision: 1, action: 'retirer' }, maintenant)).toMatchObject({
      ok: false,
      raison: 'revision',
    });
    expect(modifierInteret(camp, actif, { revision: 3, action: 'retirer' }, maintenant)).toMatchObject({
      ok: false,
      raison: 'revision',
    });
    const retirer = { revision: 2, action: 'retirer' } as const;
    const ferme = { ...camp, capacite: null, disponibilite: 'inconnue' as const };
    const retire = modifierInteret(ferme, actif, retirer, camp.fin).etat;
    expect(retire).toEqual({ ...initial, revision: 2 });
    expect(modifierInteret(ferme, retire, retirer, camp.fin)).toEqual({ ok: true, etat: retire });
    expect(modifierInteret(camp, retire, exprimer, maintenant)).toMatchObject({
      ok: false,
      raison: 'revision',
      etat: retire,
    });
    expect(modifierInteret(ferme, retire, { revision: 3, action: 'exprimer' }, maintenant)).toMatchObject({
      ok: false,
      raison: 'inconnue',
    });
  });

  it('refuse le croisement de stages et ne projette pas de données supplémentaires', () => {
    expect(modifierInteret({ ...camp, id: 'autre' }, initial, exprimer, maintenant)).toMatchObject({
      ok: false,
      raison: 'invalide',
    });
    const extra = { ...camp, contact: 'fixture', prix: 999 };
    expect(vueInteret(extra, 'en')).not.toHaveProperty('contact');
    expect(vueInteret(extra, 'en')).not.toHaveProperty('prix');
  });

  it('FR/EN, fuseau affiché et heure locale distincte UTC; aucune promesse', () => {
    const fr = vueInteret(camp, 'fr');
    const en = vueInteret(camp, 'en');
    expect(fr).toMatchObject({
      fuseau: 'America/Toronto',
      niveau: 'Pratique régulière',
      libelle: 'Intérêt possible',
      avertissement: 'Intérêt uniquement. Aucune place réservée ou garantie.',
    });
    expect(en).toMatchObject({
      niveau: 'Regular practice',
      libelle: 'Interest possible',
      avertissement: 'Interest only. No place reserved or guaranteed.',
    });
    expect(fr?.debut).toMatch(/09? h |9 h/);
    expect(en?.debut).toMatch(/9:00/);
    expect(vueInteret({ ...camp, capacite: null }, 'en')).toMatchObject({
      capacite: null,
      disponibilite: 'inconnue',
      libelle: 'Availability unknown',
    });
    expect(vueInteret({ ...camp, disponibilite: 'complete' }, 'fr')).toMatchObject({ libelle: 'Complet' });
  });
});
